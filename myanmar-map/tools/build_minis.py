"""Voxel miniatures of the nine city dioramas, for the national map.

Input: captures made by tools/capture_minis.mjs from the finished dioramas themselves
(an orthographic top view in colour at noon and at night, a height image of the same view,
and a side view through the slab for its earth layers).

Output:
  data/minis.webp   one row of three N x N tiles per city: colour | night glow | column height
  data/minis.json   per city: its row, the earth-layer colours up the slab side, the ground level

    python tools/build_minis.py <capture folder>
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image

N = 96              # columns along each side of a miniature
DEPTH = 9           # voxel layers of earth shown under the ground
CITIES = ['yangon', 'mandalay', 'naypyidaw', 'taunggyi', 'bagan', 'lashio', 'tachileik', 'myeik', 'myitkyina', 'mawlamyine', 'myawaddy', 'muse', 'rih']

HERE = Path(__file__).resolve().parent
OUT = HERE.parent / 'data'


def load(cap, cid):
    meta = json.loads((cap / f'{cid}.json').read_text())
    r = meta['res']

    def rgba(tag):
        a = np.frombuffer((cap / f'{cid}-{tag}.rgba').read_bytes(), np.uint8).reshape(r, r, 4)
        return a[::-1].astype(np.float32) / 255  # WebGL rows run bottom up

    h = np.frombuffer((cap / f'{cid}-h.f32').read_bytes(), np.float32).reshape(r, r)[::-1] - 10000
    return meta, rgba('day'), rgba('night'), rgba('day-side'), h


def slab_box(h):
    """the square the slab fills in the top view"""
    valid = h > -9000
    rows = np.where(valid.mean(1) > 0.3)[0]
    cols = np.where(valid.mean(0) > 0.3)[0]
    r0, r1, c0, c1 = rows[0], rows[-1] + 1, cols[0], cols[-1] + 1
    side = max(r1 - r0, c1 - c0)
    rc, cc = (r0 + r1) / 2, (c0 + c1) / 2
    return int(round(rc - side / 2)), int(round(cc - side / 2)), side


def lin(c):
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def srgb(c):
    c = np.clip(c, 0, 1)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)


def build(cap, cid):
    meta, day, night, side, h = load(cap, cid)
    res, half = meta['res'], meta['half']
    r0, c0, sp = slab_box(h)
    px_unit = 2 * half / res                  # diorama units per capture pixel
    cell = sp * px_unit / N                   # diorama units per voxel
    edges = np.linspace(0, sp, N + 1).round().astype(int)
    top = np.zeros((N, N), np.float32)
    col = np.zeros((N, N, 3), np.float32)
    glow = np.zeros((N, N, 3), np.float32)
    for i in range(N):
        for j in range(N):
            ys = slice(r0 + edges[i], r0 + edges[i + 1])
            xs = slice(c0 + edges[j], c0 + edges[j + 1])
            hb = h[ys, xs]
            ok = hb > -9000
            if ok.mean() < 0.5:
                top[i, j] = np.nan
                continue
            # the height most of the cell reaches: a spire thinner than a voxel does not
            # become a whole column
            t = float(np.percentile(hb[ok], 72))
            top[i, j] = t
            # the colour of the top surface: the pixels within a voxel of the highest point
            sel = ok & (hb >= t - cell * 0.75) & (hb <= t + cell)
            if not sel.any():  # the percentile fell in a gap between two levels
                gap = np.abs(hb - t)
                sel = ok & (gap <= gap[ok].min() + 1e-3)
            col[i, j] = srgb(lin(day[ys, xs, :3][sel]).mean(0))
            n = lin(night[ys, xs, :3][sel]).mean(0)
            d = lin(day[ys, xs, :3][sel]).mean(0)
            # what shines at night: lamps and floodlights are about as bright as by day,
            # while moonlight leaves even a white stupa at a fraction of its day colour
            lum, dl = n @ [0.2126, 0.7152, 0.0722], d @ [0.2126, 0.7152, 0.0722]
            k = np.clip((lum / max(dl, 0.02) - 0.3) / 0.4, 0, 1) * np.clip((lum - 0.03) / 0.12, 0, 1)
            glow[i, j] = srgb(n * k)
    ground = float(np.nanpercentile(top, 30))
    # the slab bottom: DEPTH layers of earth under the ground; a cell outside the slab
    # (a slab that is not square) has no column: 0
    base = ground - DEPTH * cell
    k = np.where(np.isnan(top), 0, np.clip(np.round((np.nan_to_num(top) - base) / cell), 1, 255)).astype(np.uint8)
    # earth layers: the side view's middle columns, one colour per voxel layer up to the ground
    sv = side[:, res // 2 - res // 16: res // 2 + res // 16]
    strata = []
    for L in range(DEPTH + 1):
        y = base + (L + 0.5) * cell
        r = int((half - y) / px_unit)
        r = min(max(r, 0), res - 1)
        band = sv[max(0, r - 1): r + 2].reshape(-1, 4)
        band = band[band[:, 3] > 0.5]
        c = srgb(lin(band[:, :3]).mean(0)) if len(band) else np.array([0.45, 0.33, 0.22])
        strata.append('#%02x%02x%02x' % tuple(int(v * 255 + 0.5) for v in c))
    info = {
        'ground': DEPTH,                       # the voxel layer the ground stands on
        'strata': strata,
        'cell': round(cell, 4),                # diorama units per voxel, for reference
        'span': round(sp * px_unit, 1),        # the slab's width in diorama units
    }
    return col, glow, k, info


def main():
    cap = Path(sys.argv[1])
    atlas = np.zeros((N * len(CITIES), N * 3, 3), np.uint8)
    meta = {'n': N, 'cities': {}}
    for row, cid in enumerate(CITIES):
        col, glow, k, info = build(cap, cid)
        y = row * N
        atlas[y:y + N, 0:N] = (col * 255 + 0.5).astype(np.uint8)
        atlas[y:y + N, N:2 * N] = (glow * 255 + 0.5).astype(np.uint8)
        atlas[y:y + N, 2 * N:3 * N, 0] = k
        meta['cities'][cid] = {'row': row, **info}
        print(cid, 'max layers', int(k.max()), 'span', info['span'], 'strata', info['strata'][:3])
    Image.fromarray(atlas).save(OUT / 'minis.webp', lossless=True, quality=100, method=6)
    (OUT / 'minis.json').write_text(json.dumps(meta, indent=1) + '\n', encoding='utf-8', newline='\n')
    print('minis.webp', (OUT / 'minis.webp').stat().st_size, 'bytes')


if __name__ == '__main__':
    main()
