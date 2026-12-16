// Lettering for signs, plaques and labels, drawn on canvases. Burmese and Thai need their
// own fonts, which are loaded before anything is drawn so no sign is ever drawn in boxes.
import * as THREE from 'three';

export const FONT = {
  my: '"Noto Sans Myanmar", "Myanmar Text", "Padauk", sans-serif',
  th: '"Noto Sans Thai", "Leelawadee UI", "Tahoma", sans-serif',
  zh: '"PingFang SC", "Microsoft YaHei", "Noto Sans SC", "Noto Sans CJK SC", sans-serif',
  en: '"Inter", "Helvetica Neue", "Segoe UI", Arial, sans-serif',
  serif: '"Cinzel", "Trajan Pro", Georgia, "Times New Roman", serif',
};
export async function loadFonts() {
  const want = [
    ['400 40px "Noto Sans Myanmar"', 'တာချီလိတ်မြို့'],
    ['700 40px "Noto Sans Myanmar"', 'တာချီလိတ်မြို့'],
    ['400 40px "Noto Sans Thai"', 'แม่สาย ร้านกาแฟ'],
    ['700 40px "Noto Sans Thai"', 'แม่สาย ร้านกาแฟ'],
  ];
  const all = Promise.all(want.map(([f, t]) => document.fonts.load(f, t).catch(() => null)));
  await Promise.race([all, new Promise((r) => setTimeout(r, 6000))]);
}
/** script of a string, for the font */
export function scriptOf(s) {
  if (/[က-႟]/.test(s)) return 'my';
  if (/[฀-๿]/.test(s)) return 'th';
  if (/[一-鿿]/.test(s)) return 'zh';
  return 'en';
}
/** draw text centred in a box, shrinking it to fit */
export function fitText(ctx, text, x, y, w, h, { weight = 700, color = '#fff', font, stroke, shadow, max = 1 } = {}) {
  const sc = scriptOf(text);
  const fam = font || FONT[sc];
  let size = h * (sc === 'my' ? 0.62 : sc === 'th' ? 0.7 : 0.78) * max;
  ctx.font = `${weight} ${size}px ${fam}`;
  const tw = ctx.measureText(text).width;
  if (tw > w) {
    size *= w / tw;
    ctx.font = `${weight} ${size}px ${fam}`;
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const yy = y + h / 2 + (sc === 'my' ? size * 0.08 : sc === 'th' ? size * 0.04 : size * 0.02);
  if (shadow) {
    ctx.fillStyle = shadow;
    ctx.fillText(text, x + w / 2 + size * 0.04, yy + size * 0.05);
  }
  if (stroke) {
    ctx.lineWidth = size * 0.08;
    ctx.strokeStyle = stroke;
    ctx.strokeText(text, x + w / 2, yy);
  }
  ctx.fillStyle = color;
  ctx.fillText(text, x + w / 2, yy);
}
export function canvasTex(cv, srgb = true) {
  const t = new THREE.CanvasTexture(cv);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

/**
 * A texture atlas of shop signs. cells are 512 x 128; each add() returns the uv rectangle.
 */
export class SignAtlas {
  constructor(cols = 8, rows = 40) {
    this.cv = document.createElement('canvas');
    this.cw = 512;
    this.ch = 128;
    this.cv.width = cols * this.cw;
    this.cv.height = rows * this.ch;
    this.ctx = this.cv.getContext('2d');
    this.cols = cols;
    this.rows = rows;
    this.n = 0;
  }
  /** lines: [[text, colour, weight]] stacked; style: { bg, bg2, border, kind } */
  add(lines, style = {}) {
    const i = this.n++ % (this.cols * this.rows);
    const cx = (i % this.cols) * this.cw, cy = Math.floor(i / this.cols) * this.ch;
    const c = this.ctx, W = this.cw, H = this.ch;
    c.save();
    c.translate(cx, cy);
    c.clearRect(0, 0, W, H);
    // background: flat, gradient or light box
    if (style.bg2) {
      const g = c.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, style.bg);
      g.addColorStop(1, style.bg2);
      c.fillStyle = g;
    } else c.fillStyle = style.bg || '#b3261e';
    c.fillRect(0, 0, W, H);
    if (style.border) {
      c.strokeStyle = style.border;
      c.lineWidth = 7;
      c.strokeRect(5, 5, W - 10, H - 10);
    }
    if (style.stripe) {
      c.fillStyle = style.stripe;
      c.fillRect(0, H - 14, W, 14);
    }
    // a little grime and fading
    for (let k = 0; k < 60; k++) {
      c.fillStyle = `rgba(0,0,0,${Math.random() * 0.035})`;
      c.fillRect(Math.random() * W, Math.random() * H, 2 + Math.random() * 30, 1 + Math.random() * 6);
    }
    const n = lines.length;
    let y = 10;
    const total = lines.reduce((s, l) => s + (l[3] || 1), 0);
    for (const [text, color, weight, share] of lines) {
      const h = ((H - 20) * (share || 1)) / total;
      fitText(c, text, 18, y, W - 36, h, { color, weight: weight || 700, shadow: style.shadow ?? 'rgba(0,0,0,0.25)', stroke: style.stroke });
      y += h;
    }
    c.restore();
    const u0 = cx / this.cv.width, v0 = 1 - (cy + H) / this.cv.height;
    return [u0, v0, u0 + W / this.cv.width, v0 + H / this.cv.height];
  }
  texture() {
    return (this.tex ||= canvasTex(this.cv));
  }
}
/** uv mapper for Builder.add: maps a sign face (+z face of a box) onto an atlas cell */
export function faceUV(rect, w, h, d) {
  return (i, U, v) => {
    // uv from the box's own uv (BoxGeometry faces each get 0..1); only the front face matters
    const u = U ? U.getX(i) : 0, vv = U ? U.getY(i) : 0;
    return [rect[0] + u * (rect[2] - rect[0]), rect[1] + vv * (rect[3] - rect[1])];
  };
}
