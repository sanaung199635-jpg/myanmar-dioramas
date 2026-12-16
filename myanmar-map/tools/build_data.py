"""Build the map data of Mini Myanmar from public geographic sources.

    python tools/build_data.py <raw-folder>

<raw-folder> holds what the sources publish (see DATA.md for the addresses):
  ne_10m_*.geojson           Natural Earth 1:10m layers (public domain)
  osm.json, osm_rivers.json  OpenStreetMap extracts from the Overpass API (ODbL)
  dem/7_<x>_<y>.png          Terrain Tiles, terrarium encoding, zoom 7 (AWS Open Data)

Everything is kept in WGS84 longitude/latitude; the page projects it (src/geo.js).
Writes into ../data: height.webp, albedo.jpg, masks.png, geo.json.
"""
import json
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage
from shapely import affinity
from shapely.geometry import LineString, MultiLineString, MultiPolygon, Point, Polygon, box, mapping, shape
from shapely.ops import linemerge, polygonize, unary_union

RAW = Path(sys.argv[1])
OUT = Path(__file__).resolve().parent.parent / 'data'
OUT.mkdir(exist_ok=True)

# the grid: north-up, west-left. Heights every 1/80 degree, colour and masks every 1/160.
W0, W1, S0, N0 = 91.0, 101.6, 9.0, 28.8
HR, AR = 80, 160
HW, HH = round((W1 - W0) * HR), round((N0 - S0) * HR)
AW, AH = round((W1 - W0) * AR), round((N0 - S0) * AR)


def load(name):
    return json.load(open(RAW / f'ne_10m_{name}.geojson', encoding='utf-8'))['features']


# ---------------------------------------------------------------- country, regions
countries = load('admin_0_countries')
mmr = next(shape(f['geometry']) for f in countries if f['properties']['ADM0_A3'] == 'MMR')
frame = box(W0, S0, W1, N0)
foreign = unary_union([shape(f['geometry']) for f in countries
                       if f['properties']['ADM0_A3'] != 'MMR' and shape(f['geometry']).intersects(frame)]).intersection(frame)

REGIONS = [  # id, Natural Earth name, zh, en, my, kind
    (1, 'Kachin', '克钦邦', 'Kachin State', 'ကချင်ပြည်နယ်', 'state'),
    (2, 'Kayah', '克耶邦', 'Kayah State', 'ကယားပြည်နယ်', 'state'),
    (3, 'Kayin', '克伦邦', 'Kayin State', 'ကရင်ပြည်နယ်', 'state'),
    (4, 'Chin', '钦邦', 'Chin State', 'ချင်းပြည်နယ်', 'state'),
    (5, 'Mon', '孟邦', 'Mon State', 'မွန်ပြည်နယ်', 'state'),
    (6, 'Rakhine', '若开邦', 'Rakhine State', 'ရခိုင်ပြည်နယ်', 'state'),
    (7, 'Shan', '掸邦', 'Shan State', 'ရှမ်းပြည်နယ်', 'state'),
    (8, 'Yangon', '仰光省', 'Yangon Region', 'ရန်ကုန်တိုင်းဒေသကြီး', 'region'),
    (9, 'Mandalay', '曼德勒省', 'Mandalay Region', 'မန္တလေးတိုင်းဒေသကြီး', 'region'),
    (10, 'Sagaing', '实皆省', 'Sagaing Region', 'စစ်ကိုင်းတိုင်းဒေသကြီး', 'region'),
    (11, 'Bago', '勃固省', 'Bago Region', 'ပဲခူးတိုင်းဒေသကြီး', 'region'),
    (12, 'Magway', '马圭省', 'Magway Region', 'မကွေးတိုင်းဒေသကြီး', 'region'),
    (13, 'Ayeyarwady', '伊洛瓦底省', 'Ayeyarwady Region', 'ဧရာဝတီတိုင်းဒေသကြီး', 'region'),
    (14, 'Tanintharyi', '德林达依省', 'Tanintharyi Region', 'တနင်္သာရီတိုင်းဒေသကြီး', 'region'),
    (15, None, '内比都联邦区', 'Naypyidaw Union Territory', 'နေပြည်တော် ပြည်ထောင်စုနယ်မြေ', 'territory'),
]
admin1 = {f['properties']['name']: shape(f['geometry']) for f in load('admin_1_states_provinces') if f['properties']['adm0_a3'] == 'MMR'}

# Natural Earth has 14 first-level units; the union territory comes from OpenStreetMap (relation 5996482)
osm = json.load(open(RAW / 'osm.json', encoding='utf-8'))['elements']


def relation_polygon(rel):
    lines = [LineString([(p['lon'], p['lat']) for p in m['geometry']]) for m in rel['members']
             if m['type'] == 'way' and m.get('role') in ('outer', '') and m.get('geometry')]
    polys = list(polygonize(linemerge(lines)))
    return unary_union(polys)


npt = relation_polygon(next(e for e in osm if e['type'] == 'relation' and e['id'] == 5996482)).intersection(mmr)
regions = {}
for rid, ne, *_ in REGIONS:
    g = npt if ne is None else admin1[ne].difference(npt)
    regions[rid] = g.intersection(mmr).buffer(0)

# ---------------------------------------------------------------- the slab: Myanmar plus a sea apron
coast_regions = unary_union([regions[i] for i in (6, 8, 13, 5, 14, 11)])
apron = coast_regions.buffer(1.9).buffer(-1.05).intersection(coast_regions.buffer(1.5)).union(mmr.buffer(0.04)).intersection(frame)
# the Gulf of Martaban and the Andaman coast: close the bay between the delta and Tanintharyi
south = unary_union([regions[13], regions[8], regions[5], regions[14].intersection(box(90, 12.6, 102, 20))]).convex_hull
apron = apron.union(south.intersection(coast_regions.buffer(1.5)))
apron = apron.difference(foreign.buffer(0.02))
# keep the pieces that touch Myanmar (drops slivers between foreign islands)
pieces = apron.geoms if isinstance(apron, MultiPolygon) else [apron]
apron = unary_union([p for p in pieces if p.intersects(mmr)])
slab = unary_union([mmr, apron]).buffer(0.06).buffer(-0.06).simplify(0.004)
if isinstance(slab, MultiPolygon):
    slab = max(slab.geoms, key=lambda p: p.area)
slab = Polygon(slab.exterior)  # no holes: lakes and lagoons are water on the top, not holes through the slab
print('slab area', round(slab.area, 2), 'outline points', len(slab.exterior.coords))

# ---------------------------------------------------------------- heights from the terrain tiles
Z = 7
NT = 2 ** Z
tiles = {}


def tile(x, y):
    if (x, y) not in tiles:
        im = np.asarray(Image.open(RAW / 'dem' / f'{Z}_{x}_{y}.png').convert('RGB')).astype(np.float64)
        tiles[(x, y)] = im[..., 0] * 256 + im[..., 1] + im[..., 2] / 256 - 32768
    return tiles[(x, y)]


def merc(lon, lat):
    px = (lon + 180) / 360 * NT * 256
    r = np.radians(lat)
    py = (1 - np.log(np.tan(r) + 1 / np.cos(r)) / math.pi) / 2 * NT * 256
    return px, py


x0, y0 = merc(W0, N0)
x1, y1 = merc(W1, S0)
tx0, ty0, tx1, ty1 = int(x0 // 256), int(y0 // 256), int(x1 // 256), int(y1 // 256)
mosaic = np.zeros(((ty1 - ty0 + 1) * 256, (tx1 - tx0 + 1) * 256))
for ty in range(ty0, ty1 + 1):
    for tx in range(tx0, tx1 + 1):
        mosaic[(ty - ty0) * 256:(ty - ty0 + 1) * 256, (tx - tx0) * 256:(tx - tx0 + 1) * 256] = tile(tx, ty)


def sample_grid(w, h):
    lon = W0 + (np.arange(w) + 0.5) / w * (W1 - W0)
    lat = N0 - (np.arange(h) + 0.5) / h * (N0 - S0)
    LON, LAT = np.meshgrid(lon, lat)
    px, py = merc(LON, LAT)
    px -= tx0 * 256
    py -= ty0 * 256
    return ndimage.map_coordinates(mosaic, [py - 0.5, px - 0.5], order=1, mode='nearest'), LON, LAT


# ---------------------------------------------------------------- rasters
def to_px(lon, lat, w, h):
    return ((lon - W0) / (W1 - W0) * w, (N0 - lat) / (N0 - S0) * h)


def raster(geom, w, h, value=255, img=None, mode='L'):
    img = img or Image.new(mode, (w, h), 0)
    d = ImageDraw.Draw(img)
    polys = geom.geoms if hasattr(geom, 'geoms') else [geom]
    for p in polys:
        if p.is_empty or p.geom_type != 'Polygon':
            continue
        d.polygon([to_px(x, y, w, h) for x, y in p.exterior.coords], fill=value)
        for r in p.interiors:
            d.polygon([to_px(x, y, w, h) for x, y in r.coords], fill=0)
    return img


def lines_raster(lines, w, h, width_fn, img=None):
    img = img or Image.new('L', (w, h), 0)
    d = ImageDraw.Draw(img)
    for coords, wd in lines:
        d.line([to_px(x, y, w, h) for x, y in coords], fill=255, width=max(1, round(width_fn(wd))), joint='curve')
    return img


land_a = np.asarray(raster(mmr, AW, AH)) > 127
slab_a = np.asarray(raster(slab, AW, AH)) > 127
region_img = Image.new('L', (AW, AH), 0)
for rid, *_ in REGIONS:
    raster(regions[rid], AW, AH, rid, region_img)
region_a = np.asarray(region_img).copy()
# fill tiny gaps between region polygons inside the country with the nearest region
gap = land_a & (region_a == 0)
if gap.any():
    idx = ndimage.distance_transform_edt(region_a == 0, return_distances=False, return_indices=True)
    region_a[gap] = region_a[idx[0][gap], idx[1][gap]]
region_a[~land_a] = 0

# ---------------------------------------------------------------- rivers and lakes
RIVERS = {  # Natural Earth name -> id, zh, en, my, width class
    'Ayeyarwady': ('irrawaddy', '伊洛瓦底江', 'Ayeyarwady River', 'ဧရာဝတီမြစ်', 3),
    'Irrawaddy Delta': ('irrawaddy', '伊洛瓦底江', 'Ayeyarwady River', 'ဧရာဝတီမြစ်', 3),
    'Chindwin': ('chindwin', '钦敦江', 'Chindwin River', 'ချင်းတွင်းမြစ်', 2),
    'Salween': ('salween', '丹伦江（萨尔温江）', 'Thanlwin River', 'သံလွင်မြစ်', 3),
    'Nu': ('salween', '丹伦江（萨尔温江）', 'Thanlwin River', 'သံလွင်မြစ်', 3),
    'Sittong': ('sittaung', '锡当河', 'Sittaung River', 'စစ်တောင်းမြစ်', 2),
    'Nmai': ('nmai', '恩梅开江', "N'Mai Hka", 'မေခမြစ်', 2),
    'Mytinge': ('myitnge', '密埃河', 'Myitnge River', 'မြစ်ငယ်မြစ်', 1),
    'Mytitha': ('myittha', '密沙河', 'Myittha River', 'မစ်သားမြစ်', 1),
    'Kaladan': ('kaladan', '加拉丹河', 'Kaladan River', 'ကုလားတန်မြစ်', 1),
}
rivers = []
for f in load('rivers_lake_centerlines'):
    p = f['properties']
    if p['name'] not in RIVERS:
        continue
    g = shape(f['geometry']).intersection(slab.buffer(0.02))
    if g.is_empty:
        continue
    rid, zh, en, my, wc = RIVERS[p['name']]
    for ln in (g.geoms if hasattr(g, 'geoms') else [g]):
        if ln.geom_type == 'LineString' and ln.length > 0.05:
            rivers.append({'id': rid, 'w': wc, 'pts': list(ln.coords)})
# the Mali Hka (and the upper N'Mai) from OpenStreetMap; Natural Earth has no Mali Hka
for e in json.load(open(RAW / 'osm_rivers.json', encoding='utf-8'))['elements']:
    name = e['tags'].get('name:en', '')
    rid = 'mali' if 'Mali' in name else 'nmai'
    ln = LineString([(q['lon'], q['lat']) for q in e['geometry']]).simplify(0.003)
    rivers.append({'id': rid, 'w': 2, 'pts': list(ln.coords)})
RIVER_NAMES = {v[0]: v[1:4] for v in RIVERS.values()}
RIVER_NAMES['mali'] = ('迈立开江', 'Mali Hka', 'မလိခမြစ်')

lakes = []
for e in osm:
    t = e.get('tags', {})
    if t.get('natural') != 'water':
        continue
    if e['type'] == 'way':
        g = Polygon([(q['lon'], q['lat']) for q in e['geometry']])
    else:
        g = relation_polygon(e)
    en = t.get('name:en')
    zh = {'Inle Lake': '茵莱湖', 'Rih Lake': '心形湖（日湖）', 'Indawgyi Lake': '因多吉湖'}.get(en, en)
    my = {'Inle Lake': 'အင်းလေးကန်', 'Rih Lake': 'ရိဒ်ကန်', 'Indawgyi Lake': 'အင်းတော်ကြီးကန်'}.get(en, '')
    lakes.append({'id': en.split()[0].lower(), 'zh': zh, 'en': en, 'my': my, 'geom': g.buffer(0)})

river_img = lines_raster([(r['pts'], r['w']) for r in rivers], AW, AH, lambda w: [0, 1.5, 2.5, 4][w])
lake_img = Image.new('L', (AW, AH), 0)
for lk in lakes:
    raster(lk['geom'], AW, AH, 255, lake_img)
water_a = (np.asarray(river_img) > 0) | (np.asarray(lake_img) > 0)

# ---------------------------------------------------------------- heights
hgt_h, _, _ = sample_grid(HW, HH)
land_h = np.asarray(raster(mmr, HW, HH)) > 127
foreign_h = np.asarray(raster(foreign, HW, HH)) > 127
hgt_h = np.where(land_h | foreign_h, np.maximum(hgt_h, 2), np.minimum(hgt_h, -12))
height = np.clip(np.round(hgt_h), -8000, 8000).astype('<i2')
print('height', HW, HH, 'max', height.max(), 'min', height.min())

# ---------------------------------------------------------------- colour of the land (albedo)
hgt, LON, LAT = sample_grid(AW, AH)
rng = np.random.default_rng(7)


def noise(scale, octaves=4, seed=1):
    r = np.random.default_rng(seed)
    out = np.zeros((AH, AW))
    amp, tot = 1.0, 0.0
    for o in range(octaves):
        s = max(2, int(AW / scale * 2 ** o))
        sm = r.random((int(s * AH / AW) + 2, s + 2))
        z = ndimage.zoom(sm, (AH / sm.shape[0], AW / sm.shape[1]), order=3)[:AH, :AW]
        out += z * amp
        tot += amp
        amp *= 0.5
    return out / tot


n1, n2, n3 = noise(60, 5, 1), noise(14, 3, 2), noise(220, 3, 3)
gy, gx = np.gradient(hgt, 1)
slope = np.hypot(gx, gy) / 700.0  # metres per ~0.7 km pixel

C = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], dtype=np.float64) / 255

forest = C('#2f5a2c')
jungle = C('#244d26')
hillgreen = C('#4f7436')
dryzone = C('#a88d5c')
dryfield = C('#8c8a4c')
paddy = C('#7ea64a')
paddy2 = C('#5f9140')
plateau = C('#6d8240')
pine = C('#36553a')
rock = C('#7b7468')
snow = C('#f4f6f8')
sand = C('#d8c49a')
mangrove = C('#3e5a33')
seafloor_shallow = C('#c9c1a0')
seafloor_deep = C('#355466')

img = np.zeros((AH, AW, 3))
reg = region_a
soft = lambda ids, s=22: ndimage.gaussian_filter(np.isin(reg, ids).astype(float), s)
mix = lambda a, b, t: a * (1 - t[..., None]) + b * t[..., None]
sm = lambda e0, e1, x: np.clip((x - e0) / (e1 - e0), 0, 1) ** 2 * (3 - 2 * np.clip((x - e0) / (e1 - e0), 0, 1))

base = mix(np.broadcast_to(jungle, img.shape), np.broadcast_to(hillgreen, img.shape), n1)
# lowland farmland: the delta and the Sittaung/Bago plains are paddy country
low = sm(120, 20, hgt)
fields = (np.sin(LON * 900 + n2 * 9) * np.sin(LAT * 900 + n2 * 7) > 0).astype(float)
paddies = mix(np.broadcast_to(paddy, img.shape), np.broadcast_to(paddy2, img.shape), fields * 0.6 + n2 * 0.4)
base = mix(base, paddies, low * soft([8, 13, 11, 5, 6, 3]) * (0.55 + 0.45 * n1))
# the central dry zone (Magway, Mandalay, southern Sagaing, Naypyidaw) below ~500 m
dry = sm(650, 250, hgt + (n2 - 0.5) * 300) * soft([12, 9, 15, 10], 40)
dry *= sm(23.8 + n1 * 0.6, 22.4, LAT)
dry *= 1 - np.clip(0.55 * ndimage.gaussian_filter(np.asarray(river_img).astype(float) / 255, 5) * 4, 0, 0.6)  # green river corridors
dryc = mix(np.broadcast_to(dryzone, img.shape), np.broadcast_to(dryfield, img.shape), fields * 0.5 + n2 * 0.5)
base = mix(base, dryc, dry * (0.65 + 0.35 * n1))
# the Shan plateau: open, olive, tea gardens and pine on the ridges
pl = soft([7, 2], 30) * sm(700, 1000, hgt)
base = mix(base, np.broadcast_to(plateau, img.shape), pl * (0.4 + 0.5 * n2))
base = mix(base, np.broadcast_to(pine, img.shape), pl * sm(1500, 1900, hgt) * 0.7)
# high mountains: conifer, then rock, then snow (Hkakabo Razi and the Kachin peaks keep it all year)
base = mix(base, np.broadcast_to(pine, img.shape), sm(1800, 2800, hgt) * 0.8)
base = mix(base, np.broadcast_to(rock, img.shape), sm(3000, 3900, hgt + n1 * 500) * 0.9 + np.clip(slope - 0.9, 0, 1) * 0.4)
base = mix(base, np.broadcast_to(snow, img.shape), sm(4100, 4700, hgt + n1 * 600 + slope * -300))
# the deep south: rainforest
base = mix(base, np.broadcast_to(forest, img.shape), soft([14, 3]) * sm(30, 120, hgt) * 0.6)

land_any = land_a | (np.asarray(raster(foreign, AW, AH)) > 127)
coast_d = ndimage.distance_transform_edt(land_any)
# beaches on the Rakhine and Tanintharyi coasts, mangroves in the delta
beach = (coast_d < 2.2) * np.isin(reg, [6, 14, 5]) * sm(25, 4, hgt)
base = mix(base, np.broadcast_to(sand, img.shape), beach * (0.5 + 0.5 * n2))
mang = (coast_d < 9) * np.isin(reg, [13, 8]) * sm(8, 1, hgt)
base = mix(base, np.broadcast_to(mangrove, img.shape), mang * 0.55)

# small-scale variation so the forest is not one flat colour
base *= (0.86 + 0.28 * n2[..., None]) * (0.94 + 0.12 * n3[..., None])
# the sea floor under the water
depth = np.clip(-hgt, 0, 4000)
sea = mix(np.broadcast_to(seafloor_shallow, img.shape), np.broadcast_to(seafloor_deep, img.shape), sm(0, 180, depth))
img = np.where(land_any[..., None], base, sea)
# river beds and lakes: the water surface is drawn on top, the bed shows through its edges
riverbed = C('#5f6a4a')
img = np.where(water_a[..., None] & land_any[..., None], mix(img, np.broadcast_to(riverbed, img.shape), np.full((AH, AW), 0.85)), img)
Image.fromarray(np.clip(img * 255, 0, 255).astype(np.uint8)).save(OUT / 'albedo.jpg', quality=88, optimize=True)

# ---------------------------------------------------------------- masks: slab edge, coast, region
def sdf(mask, scale=16):
    inside = ndimage.distance_transform_edt(mask)
    outside = ndimage.distance_transform_edt(~mask)
    d = np.where(mask, inside - 0.5, -(outside - 0.5))
    return np.clip(128 + d * scale, 0, 255).astype(np.uint8)


# the slab and coast edges are drawn at 4x and reduced, so the distance is sub-pixel accurate
def fine_sdf(geom, scale):
    k = 2
    m = np.asarray(raster(geom, AW * k, AH * k)) > 127
    inside = ndimage.distance_transform_edt(m)
    outside = ndimage.distance_transform_edt(~m)
    d = np.where(m, inside - 0.5, -(outside - 0.5)) / k
    d = d.reshape(AH, k, AW, k).mean(axis=(1, 3))
    return np.clip(128 + d * scale, 0, 255).astype(np.uint8)


R = fine_sdf(slab, 24)
G = fine_sdf(unary_union([mmr, foreign]).intersection(slab.buffer(0.1)), 24)
lake_mask = np.asarray(lake_img) > 0
Bm = np.where(lake_mask, 255, region_a).astype(np.uint8)
Image.fromarray(np.dstack([R, G, Bm])).save(OUT / 'masks.png', optimize=True)


def save_heights(height, slab_px, path):
    """Heights as WebP lossless, 5x smaller than raw Int16 even after gzip.
    R = high byte, G = low byte of (metres + 32768). Land is kept to 2 m steps, sea to 20 m
    and no deeper than 2600 m (the sea floor shape saturates there), and cells well outside
    the slab, which are never drawn, are set to that floor so they compress to nothing."""
    q = height.astype(np.int32)
    land = q > 0
    q[land] = np.maximum(np.round(q[land] / 2) * 2, 2)
    q[~land] = np.maximum(np.round(q[~land] / 20) * 20, -2600)
    q[~ndimage.binary_dilation(slab_px, iterations=4)] = -2600
    u = (q + 32768).astype(np.uint16)
    rgb = np.dstack([(u >> 8).astype(np.uint8), (u & 255).astype(np.uint8), np.zeros_like(u, dtype=np.uint8)])
    Image.fromarray(rgb).save(path, 'WEBP', lossless=True, method=6, quality=100)


save_heights(height, R.reshape(HH, 2, HW, 2).max(axis=(1, 3)) >= 100, OUT / 'height.webp')

# ---------------------------------------------------------------- vectors for the page
q = lambda v: round(v, 3)


def rings(g, tol=0.0):
    g = g.simplify(tol) if tol else g
    polys = g.geoms if hasattr(g, 'geoms') else [g]
    return [[[q(x), q(y)] for x, y in p.exterior.coords] for p in polys if p.geom_type == 'Polygon' and p.area > 0.0004]


def lines(g, tol=0.0):
    g = g.simplify(tol) if tol else g
    parts = g.geoms if hasattr(g, 'geoms') else [g]
    return [[[q(x), q(y)] for x, y in p.coords] for p in parts if p.geom_type == 'LineString' and len(p.coords) > 1]


# shared borders between regions, each drawn once
border_lines = []
for i, (ra, *_) in enumerate(REGIONS):
    for rb, *_ in REGIONS[i + 1:]:
        s = regions[ra].boundary.intersection(regions[rb].buffer(0.003))
        if not s.is_empty and s.length > 0.02:
            border_lines += lines(linemerge(s) if s.geom_type == 'MultiLineString' else s, 0.006)

# roads and railways inside Myanmar
roads = []
for f in load('roads'):
    g = shape(f['geometry'])
    if not g.intersects(mmr):
        continue
    g = g.intersection(mmr.buffer(0.01))
    p = f['properties']
    for ln in lines(g, 0.003):
        roads.append({'t': p.get('type', ''), 'r': p.get('scalerank', 9), 'pts': ln})
rails = []
for f in load('railroads'):
    g = shape(f['geometry'])
    if not g.intersects(mmr):
        continue
    for ln in lines(g.intersection(mmr.buffer(0.01)), 0.003):
        rails.append(ln)
print('roads', len(roads), 'rails', len(rails))

towns = []
for f in load('populated_places_simple'):
    p = f['properties']
    if p['adm0_a3'] != 'MMR':
        continue
    towns.append({'n': p['name'], 'p': int(p.get('pop_max') or 0), 'c': [q(p['longitude']), q(p['latitude'])], 'cap': int(p.get('adm1cap') or 0) + 2 * int(p.get('adm0cap') or 0)})
towns.sort(key=lambda t: -t['p'])

# the Myitsone confluence: where the Mali Hka meets the N'Mai Hka
mali = unary_union([LineString(r['pts']) for r in rivers if r['id'] == 'mali'])
nmai = unary_union([LineString(r['pts']) for r in rivers if r['id'] == 'nmai'])
best = min(((Point(c).distance(nmai), c) for ln in (mali.geoms if hasattr(mali, 'geoms') else [mali]) for c in ln.coords))
print('Myitsone (Mali Hka nearest N\'Mai):', [round(v, 4) for v in best[1]], 'gap', round(best[0], 4))

geo = {
    'grid': {'w0': W0, 'w1': W1, 's0': S0, 'n0': N0, 'hw': HW, 'hh': HH, 'aw': AW, 'ah': AH},
    'slab': [[q(x), q(y)] for x, y in slab.exterior.coords],
    'regions': [{'id': rid, 'ne': ne or 'Naypyitaw', 'zh': zh, 'en': en, 'my': my, 'kind': kind,
                 'c': [q(regions[rid].representative_point().x), q(regions[rid].representative_point().y)],
                 'centroid': [q(regions[rid].centroid.x), q(regions[rid].centroid.y)],
                 'bbox': [q(v) for v in regions[rid].bounds],
                 'rings': rings(regions[rid], 0.008)} for rid, ne, zh, en, my, kind in REGIONS],
    'borders': border_lines,
    'country': rings(mmr, 0.004),
    'rivers': [{'id': r['id'], 'w': r['w'], 'pts': [[q(x), q(y)] for x, y in LineString(r['pts']).simplify(0.004).coords]} for r in rivers],
    'riverNames': RIVER_NAMES,
    'lakes': [{'id': lk['id'], 'zh': lk['zh'], 'en': lk['en'], 'my': lk['my'], 'rings': [[[round(x, 4), round(y, 4)] for x, y in r] for r in
              ([lk['geom'].exterior.coords] if lk['geom'].geom_type == 'Polygon' else [p.exterior.coords for p in lk['geom'].geoms])]} for lk in lakes],
    'roads': roads,
    'rails': rails,
    'towns': towns[:160],
    'myitsone': [round(v, 4) for v in best[1]],
}
(OUT / 'geo.json').write_text(json.dumps(geo, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
for f in sorted(OUT.iterdir()):
    print(f.name, f.stat().st_size)
