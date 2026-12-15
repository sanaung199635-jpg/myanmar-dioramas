// The light and sky over a day: keyframes at set hours, blended smoothly in between.
import * as THREE from 'three';

const P = {
  night: {
    sunDir: [0.3, 0.95, -0.45], sunColor: '#aebcff', sunInt: 1.3,
    hemiSky: '#6f80b8', hemiGround: '#2c3140', hemiInt: 1.25,
    glow: 1.35, lamps: 2.6, flood: 2.2, jewel: 2.5,
    tint: '#f2f4ff', sat: 0.95,
    skyTop: '#0b1430', skyMid: '#1b2a57', skyLow: '#33457a', stars: 1, disc: 0,
  },
  predawn: {
    sunDir: [0.95, 0.55, 0.1], sunColor: '#c9b4d8', sunInt: 1.6,
    hemiSky: '#9aa2cc', hemiGround: '#4a4652', hemiInt: 1.2,
    glow: 0.9, lamps: 1.8, flood: 1.2, jewel: 1.6,
    tint: '#f8f2ff', sat: 0.95,
    skyTop: '#26315f', skyMid: '#6c5f92', skyLow: '#e7a58e', stars: 0.35, disc: 0,
  },
  dawn: {
    sunDir: [0.9, 0.9, 0.2], sunColor: '#ffd9b0', sunInt: 3.4,
    hemiSky: '#e4e2f2', hemiGround: '#a39a84', hemiInt: 1.3,
    glow: 0.32, lamps: 0.45, flood: 0, jewel: 0.8,
    tint: '#fff8f2', sat: 0.98,
    skyTop: '#7d9ad0', skyMid: '#e6c3c6', skyLow: '#ffd7a8', stars: 0, disc: 1,
  },
  morning: {
    sunDir: [0.6, 1.0, 0.55], sunColor: '#ffeccc', sunInt: 3.6,
    hemiSky: '#eef1fb', hemiGround: '#ae9a74', hemiInt: 1.2,
    glow: 0.3, lamps: 0.2, flood: 0, jewel: 0.8,
    tint: '#fff7ee', sat: 1.02,
    skyTop: '#5f97d6', skyMid: '#a9cbe9', skyLow: '#e8eef0', stars: 0, disc: 1,
  },
  noon: {
    sunDir: [0.25, 1.0, 0.85], sunColor: '#ffe7c2', sunInt: 3.7,
    hemiSky: '#f3f1ff', hemiGround: '#b59a6c', hemiInt: 1.15,
    glow: 0.32, lamps: 0.2, flood: 0, jewel: 0.8,
    tint: '#fff6ea', sat: 1.04,
    skyTop: '#4f8fd8', skyMid: '#9cc6ec', skyLow: '#e4eef2', stars: 0, disc: 1,
  },
  afternoon: {
    sunDir: [-0.2, 1.0, 0.85], sunColor: '#ffdcae', sunInt: 3.9,
    hemiSky: '#f6ecdf', hemiGround: '#a68d68', hemiInt: 1.2,
    glow: 0.4, lamps: 0.3, flood: 0, jewel: 0.9,
    tint: '#fff4e6', sat: 1.04,
    skyTop: '#5a8fcf', skyMid: '#b5c9df', skyLow: '#f3e2c8', stars: 0, disc: 1,
  },
  dusk: {
    sunDir: [-0.5, 1.0, 0.8], sunColor: '#ffc68c', sunInt: 4.4,
    hemiSky: '#f6dccd', hemiGround: '#8f7d64', hemiInt: 1.25,
    glow: 0.6, lamps: 1.2, flood: 0.6, jewel: 1.2,
    tint: '#fff2e4', sat: 1.04,
    skyTop: '#5a5f9e', skyMid: '#e0909a', skyLow: '#ffc27c', stars: 0, disc: 1,
  },
  twilight: {
    sunDir: [-0.7, 0.8, 0.3], sunColor: '#d6a0b6', sunInt: 2.0,
    hemiSky: '#9c8fbf', hemiGround: '#4d4454', hemiInt: 1.25,
    glow: 1.0, lamps: 2.0, flood: 1.6, jewel: 2.0,
    tint: '#f8efff', sat: 0.98,
    skyTop: '#1f2654', skyMid: '#5a4a86', skyLow: '#d98a7e', stars: 0.4, disc: 0,
  },
};

// hour -> keyframe
const KEYS = [
  [0, 'night'], [4.6, 'night'], [5.6, 'predawn'], [6.6, 'dawn'], [8.6, 'morning'], [12, 'noon'],
  [15.4, 'afternoon'], [17.5, 'dusk'], [18.5, 'twilight'], [19.6, 'night'], [24, 'night'],
];

function makeState(p) {
  const s = {};
  for (const [k, v] of Object.entries(p)) {
    if (Array.isArray(v)) s[k] = new THREE.Vector3(...v).normalize();
    else if (typeof v === 'string') s[k] = new THREE.Color(v);
    else s[k] = v;
  }
  return s;
}
const STATES = Object.fromEntries(Object.entries(P).map(([k, v]) => [k, makeState(v)]));
export const newState = () => makeState(P.noon);

function lerpInto(out, a, b, k) {
  for (const key of Object.keys(a)) {
    const x = a[key], y = b[key];
    if (x.isVector3) out[key].copy(x).lerp(y, k).normalize();
    else if (x.isColor) out[key].copy(x).lerp(y, k);
    else out[key] = x + (y - x) * k;
  }
  return out;
}

/** the light at this hour, written into `out` */
export function stateAt(hour, out) {
  const h = ((hour % 24) + 24) % 24;
  let i = 0;
  while (i < KEYS.length - 2 && KEYS[i + 1][0] <= h) i++;
  const [h0, a] = KEYS[i], [h1, b] = KEYS[i + 1];
  const k = h1 > h0 ? (h - h0) / (h1 - h0) : 0;
  return lerpInto(out, STATES[a], STATES[b], k * k * (3 - 2 * k));
}

/** 0 by day, 1 by night */
export const nightAt = (h) => {
  h = ((h % 24) + 24) % 24;
  const s = (a, b, x) => Math.min(1, Math.max(0, (x - a) / (b - a)));
  return 1 - s(5.2, 6.6, h) * (1 - s(17.8, 19.4, h));
};
