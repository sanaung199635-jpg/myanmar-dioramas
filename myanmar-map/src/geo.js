// Geography: loading the prepared data and the one projection every object goes through.
// WGS84 lon/lat -> world: an equirectangular projection centred on Myanmar with the
// longitude scaled by cos(18.9°), so distances and directions stay true to within ~3 %.
//   x = east, y = up (height), z = south  (north is -z)
import * as THREE from 'three';

export const LON0 = 96.3, LAT0 = 18.9;
export const DEG = 100; // world units per degree of latitude (~1.11 km per unit)
export const KX = Math.cos((LAT0 * Math.PI) / 180) * DEG;
export const VEX = 8 / 1110; // vertical exaggeration x8: world units per metre of height
export const SEA = (m) => -Math.min(13, 0.26 * Math.sqrt(Math.max(0, -m))); // sea floor depth, compressed

export const project = (lon, lat, out = new THREE.Vector3()) => out.set((lon - LON0) * KX, 0, -(lat - LAT0) * DEG);
export const unproject = (x, z) => [x / KX + LON0, -z / DEG + LAT0];

/** great-circle distance in km (haversine) */
export function distanceKm(a, b) {
  const r = Math.PI / 180;
  const dLat = (b[1] - a[1]) * r, dLon = (b[0] - a[0]) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * r) * Math.cos(b[1] * r) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371.0088 * Math.asin(Math.sqrt(h));
}

export class Geo {
  async load(base, progress) {
    // the data files share this script's ?v= stamp (tools/stamp.py hashes data/ too), so a new
    // version never mixes with a cached old file
    const v = new URL(import.meta.url).searchParams.get('v');
    const get = (f) => fetch(base + f + (v ? `?v=${v}` : '')).then((r) => {
      if (!r.ok) throw new Error(`${f}: ${r.status}`);
      return r;
    });
    const [geo, cities, hbuf, masks, albedo, minisMeta, minisBitmap] = await Promise.all([
      get('geo.json').then((r) => r.json()),
      get('cities.json').then((r) => r.json()),
      get('height.webp').then((r) => r.blob()).then((b) => createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })),
      get('masks.png').then((r) => r.blob()).then((b) => createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })),
      get('albedo.jpg').then((r) => r.blob()).then((b) => createImageBitmap(b, { imageOrientation: 'flipY' })),
      // voxel miniatures of the finished city scenes (minis.js)
      get('minis.json').then((r) => r.json()),
      get('minis.webp').then((r) => r.blob()).then((b) => createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })),
    ]);
    progress?.(0.3);
    Object.assign(this, geo, { cities: cities.cities, albedoBitmap: albedo, minisMeta, minisBitmap });
    const g = this.grid;
    // heights arrive as WebP lossless: R = high byte, G = low byte of (metres + 32768)
    {
      const c = document.createElement('canvas');
      c.width = hbuf.width;
      c.height = hbuf.height;
      const ctx = c.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(hbuf, 0, 0);
      const d = ctx.getImageData(0, 0, c.width, c.height).data;
      this.metres = new Int16Array(c.width * c.height);
      for (let i = 0, k = 0; i < this.metres.length; i++, k += 4) this.metres[i] = d[k] * 256 + d[k + 1] - 32768;
    }
    // the masks are read back as bytes: R slab edge, G coast, B region id (255 = lake)
    const c = document.createElement('canvas');
    c.width = masks.width;
    c.height = masks.height;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(masks, 0, 0);
    this.maskData = ctx.getImageData(0, 0, c.width, c.height).data;
    this.maskBitmap = masks;
    // world-space extents of the grid
    const a = project(g.w0, g.n0), b = project(g.w1, g.s0);
    this.x0 = a.x; this.z0 = a.z; this.x1 = b.x; this.z1 = b.z;
    this.carve = new Float32Array(g.hw * g.hh); // river and lake beds cut into the terrain (world units, <= 0)
    return this;
  }
  /** height of the bare data in metres, bilinear */
  metresAt(x, z) {
    const g = this.grid;
    const u = ((x - this.x0) / (this.x1 - this.x0)) * g.hw - 0.5, v = ((z - this.z0) / (this.z1 - this.z0)) * g.hh - 0.5;
    const i = Math.max(0, Math.min(g.hw - 2, Math.floor(u))), j = Math.max(0, Math.min(g.hh - 2, Math.floor(v)));
    const fu = Math.max(0, Math.min(1, u - i)), fv = Math.max(0, Math.min(1, v - j));
    const m = this.metres, w = g.hw;
    const h00 = m[j * w + i], h10 = m[j * w + i + 1], h01 = m[(j + 1) * w + i], h11 = m[(j + 1) * w + i + 1];
    return (h00 * (1 - fu) + h10 * fu) * (1 - fv) + (h01 * (1 - fu) + h11 * fu) * fv;
  }
  /** world height of the ground (sea floor below 0) at grid vertex (i, j) */
  vertexY(i, j) {
    const m = this.metres[j * this.grid.hw + i];
    return (m > 0 ? m * VEX : SEA(m)) + this.carve[j * this.grid.hw + i];
  }
  /** world height of the ground at x, z, matching the terrain mesh (bilinear over the vertex heights) */
  heightAt(x, z) {
    const g = this.grid;
    const u = ((x - this.x0) / (this.x1 - this.x0)) * g.hw - 0.5, v = ((z - this.z0) / (this.z1 - this.z0)) * g.hh - 0.5;
    const i = Math.max(0, Math.min(g.hw - 2, Math.floor(u))), j = Math.max(0, Math.min(g.hh - 2, Math.floor(v)));
    const fu = Math.max(0, Math.min(1, u - i)), fv = Math.max(0, Math.min(1, v - j));
    return (this.vertexY(i, j) * (1 - fu) + this.vertexY(i + 1, j) * fu) * (1 - fv) + (this.vertexY(i, j + 1) * (1 - fu) + this.vertexY(i + 1, j + 1) * fu) * fv;
  }
  /** ground or water surface, whichever is higher */
  surfaceAt(x, z) {
    return Math.max(this.heightAt(x, z), 0);
  }
  mask(x, z) {
    const g = this.grid;
    const u = Math.floor(((x - this.x0) / (this.x1 - this.x0)) * g.aw), v = Math.floor(((z - this.z0) / (this.z1 - this.z0)) * g.ah);
    if (u < 0 || v < 0 || u >= g.aw || v >= g.ah) return [0, 0, 0];
    const k = (v * g.aw + u) * 4, d = this.maskData;
    return [d[k], d[k + 1], d[k + 2]];
  }
  onSlab(x, z) {
    return this.mask(x, z)[0] > 128;
  }
  isLand(x, z) {
    return this.mask(x, z)[1] > 128;
  }
  /** region id (1..15) under x, z; 0 = sea or abroad */
  regionAt(x, z) {
    const b = this.mask(x, z)[2];
    if (b !== 255) return b;
    // a lake: take the region of the nearest shore
    for (let r = 1; r < 20; r++)
      for (const [dx, dz] of [[r, 0], [-r, 0], [0, r], [0, -r]]) {
        const v = this.mask(x + dx * 0.6, z + dz * 0.6)[2];
        if (v && v !== 255) return v;
      }
    return 0;
  }
  region(id) {
    return this.regions.find((r) => r.id === id);
  }
  /** project a lon/lat polyline to world points lying on the ground */
  line(pts, lift = 0.1) {
    return pts.map(([lon, lat]) => {
      const p = project(lon, lat);
      p.y = this.surfaceAt(p.x, p.z) + lift;
      return p;
    });
  }
  /** resample a world polyline every `step` units, heights from the ground */
  resample(pts, step, lift = 0.1) {
    const out = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const n = Math.max(1, Math.ceil(a.distanceTo(b) / step));
      for (let k = 0; k < n; k++) {
        const p = a.clone().lerp(b, k / n);
        p.y = this.surfaceAt(p.x, p.z) + lift;
        out.push(p);
      }
    }
    const e = pts[pts.length - 1].clone();
    e.y = this.surfaceAt(e.x, e.z) + lift;
    out.push(e);
    return out;
  }
}
