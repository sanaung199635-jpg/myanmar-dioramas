// Floating names over the map. Each frame they are projected, sorted by importance and
// placed greedily so none overlaps another; less important names appear as you zoom in.
import * as THREE from 'three';
import { lang, pick } from './i18n.js';

const v = new THREE.Vector3();

export class Labels {
  constructor(root) {
    this.root = root;
    this.items = [];
    this.showEn = localStorage.getItem('mm-map-en') === '1';
    this.layers = { city: true, region: false, physical: true, town: true };
  }
  /** kind: city | region | physical | town; names: [zh, en, my]; maxDist: hidden beyond this camera distance */
  add({ kind, names, pos, prio = 1, maxDist = 1e9, minDist = 0, data = null, sub = '' }) {
    const el = document.createElement('div');
    el.className = `lbl lbl-${kind}`;
    if (data) el.dataset.id = data.id;
    this.root.appendChild(el);
    const it = { kind, names, pos, prio, maxDist, minDist, data, el, sub, w: 0, h: 0, on: false };
    this.items.push(it);
    this.render(it);
    return it;
  }
  render(it) {
    const [zh, en, my] = it.names;
    if (it.kind === 'city') {
      // default: Chinese and Burmese; English as a third line when switched on (or as the UI language)
      const lines = [];
      if (lang !== 'en') lines.push(`<b>${zh}</b>`);
      if (lang === 'en' || this.showEn) lines.push(`<i>${en.toUpperCase()}</i>`);
      lines.push(`<span lang="my">${my}</span>`);
      if (lang === 'en') lines.reverse();
      it.el.innerHTML = lines.join('');
    } else if (it.kind === 'town') {
      it.el.textContent = en;
    } else {
      it.el.innerHTML = `<b>${pick(it.names)}</b>${it.kind === 'region' && lang !== 'my' ? `<span lang="my">${my}</span>` : ''}`;
    }
    it.w = it.h = 0;
  }
  refresh() {
    this.items.forEach((it) => this.render(it));
  }
  setEn(on) {
    this.showEn = on;
    localStorage.setItem('mm-map-en', on ? '1' : '0');
    this.refresh();
  }
  update(camera, w, h, dist, hidden = false) {
    const placed = [];
    const list = this.items.slice().sort((a, b) => b.prio - a.prio);
    for (const it of list) {
      let show = !hidden && !it.hidden && this.layers[it.kind] !== false && dist < it.maxDist && dist >= it.minDist;
      if (show) {
        v.copy(it.pos).project(camera);
        if (v.z > 1 || v.x < -1.1 || v.x > 1.1 || v.y < -1.1 || v.y > 1.1) show = false;
      }
      if (show) {
        if (!it.w) {
          it.w = it.el.offsetWidth || 60;
          it.h = it.el.offsetHeight || 20;
        }
        const x = (v.x * 0.5 + 0.5) * w, y = (-v.y * 0.5 + 0.5) * h;
        const box = [x - it.w / 2 - 4, y - it.h - 6, x + it.w / 2 + 4, y + 2];
        if (placed.some((b) => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1])) show = false;
        else {
          placed.push(box);
          it.el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -100%)`;
        }
      }
      if (show !== it.on) {
        it.on = show;
        it.el.classList.toggle('on', show);
      }
    }
  }
}
