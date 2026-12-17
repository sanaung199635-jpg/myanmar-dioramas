// Captures the nine finished city dioramas for their voxel miniatures on the national map.
// For each: an orthographic top view in colour at noon and at night, a height image of the same
// view, and a side view through the slab (its earth layers). tools/build_minis.py turns these
// into data/minis.webp + data/minis.json.
//
//   python -m http.server 8123          (in the folder above the repo)
//   node myanmar-map/tools/capture_minis.mjs http://localhost:8123/myanmar-dioramas/ <out folder>
//
// Needs Google Chrome; set CHROME to its path if it is not in the default Windows place.
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// an optional third argument names the cities to capture (comma-separated); the others keep their files
const [BASE, OUT, ONLY] = process.argv.slice(2);
if (!BASE || !OUT) throw new Error('usage: node capture_minis.mjs <site base url> <out folder> [id,id]');
mkdirSync(OUT, { recursive: true });
const RES = 768;
// [map id, diorama folder, half width of the captured square in the diorama's own units]
const LIST = [
  ['bagan', 'bagan-diorama', 175], ['taunggyi', 'taunggyi-diorama', 175], ['mandalay', 'mandalay-diorama', 200],
  ['lashio', 'lashio-diorama', 185], ['naypyidaw', 'naypyidaw-diorama', 175], ['myeik', 'myeik-diorama', 175],
  ['myitkyina', 'myitkyina-diorama', 175], ['tachileik', 'tachileik-diorama', 320], ['yangon', 'shwedagon-diorama', 19],
  ['mawlamyine', 'mawlamyine-diorama', 320], ['myawaddy', 'myawaddy-diorama', 320], ['muse', 'muse-diorama', 320],
  ['rih', 'rih-diorama', 320],
].filter(([id]) => !ONLY || ONLY.split(',').includes(id));

// runs inside the diorama page: (half, res, cx, cz, 'col' | 'h') => JSON
const CAPTURE = `(async (HALF, RES, CX, CZ, MODE) => {
  const THREE = await import('three');
  const D = window.diorama || window.mandalay || window.lashio;
  const up = (o) => { while (o && o.parent) o = o.parent; return o && o.isScene ? o : null; };
  const scan = (o, depth = 0) => { if (!o || typeof o !== 'object' || depth > 2) return null; if (o.isObject3D) { const s = up(o); if (s) return s; } for (const k of Object.keys(o)) { let v; try { v = o[k]; } catch (e) { continue; } if (v && typeof v === 'object' && !(v instanceof Node)) { const r = scan(v, depth + 1); if (r) return r; } } return null; };
  const findR = (o, depth = 0) => { if (!o || typeof o !== 'object' || depth > 2) return null; if (o.isWebGLRenderer) return o; for (const k of Object.keys(o)) { let v; try { v = o[k]; } catch (e) { continue; } if (v && typeof v === 'object' && !(v instanceof Node)) { const r = findR(v, depth + 1); if (r) return r; } } return null; };
  const scene = D.scene && D.scene.isScene ? D.scene : scan(D);
  const R = D.renderer && D.renderer.isWebGLRenderer ? D.renderer : findR(D);
  scene.updateMatrixWorld(true);
  const hidden = [];
  // whole systems that fly or float: balloons, the sky and its clouds, effects, birds
  const flyers = new Set();
  const big = (o) => { try { const b = new THREE.Box3().setFromObject(o); const s = b.getSize(new THREE.Vector3()); return Math.max(s.x, s.z) > HALF * 1.2; } catch (e) { return true; } };
  const grab = (o, d = 0) => { if (!o || typeof o !== 'object' || d > 4) return; if (o.isObject3D) { if (!o.isScene && !o.isCamera && !o.isLight && !big(o)) flyers.add(o); return; } if (o.isBufferGeometry || o.isMaterial || o.isTexture) return; if (Array.isArray(o)) { o.slice(0, 400).forEach((v) => grab(v, d + 1)); return; } for (const k of Object.keys(o)) { let v; try { v = o[k]; } catch (e) { continue; } if (v && typeof v === 'object' && !(v instanceof Node)) grab(v, d + 1); } };
  for (const k of ['balloons', 'sky', 'fx', 'clouds', 'birds', 'lanterns', 'fauna', 'snow', 'rain', 'kites']) { try { grab(D[k]); } catch (e) {} }
  const pathOf = (o) => { const n = []; while (o && !o.isScene) { n.push(o.name || ''); o = o.parent; } return n.join('/'); };
  const FLY = /cloud|balloon|bird|firefl|petal|kite|smoke|spark|\\bstars?\\b|\\bmoon\\b|\\bsun\\b/i;
  scene.traverse((o) => {
    if (!o.visible) return;
    let hide = o.isPoints || o.isSprite || o.isLine;
    if (o.isMesh) {
      const m = Array.isArray(o.material) ? o.material[0] : o.material;
      if (m && m.transparent && (m.depthWrite === false || m.opacity < 1) && !/river|water|sea|lake|moat|pond|ocean|pool|canal/i.test(pathOf(o))) hide = true;
      if (FLY.test(pathOf(o))) hide = true;
      let p = o; while (p) { if (flyers.has(p)) hide = true; p = p.parent; }
      try {
        const b = o.isInstancedMesh ? (o.computeBoundingBox(), o.boundingBox.clone()) : (o.geometry.computeBoundingBox(), o.geometry.boundingBox.clone());
        b.applyMatrix4(o.matrixWorld);
        const s = b.getSize(new THREE.Vector3());
        if (Math.max(s.x, s.z) > HALF * 2.6) hide = true;
      } catch (e) {}
    }
    if (hide) { hidden.push(o); o.visible = false; }
  });
  const cam = new THREE.OrthographicCamera(-HALF, HALF, HALF, -HALF, 1, 4000);
  cam.position.set(CX, 2000, CZ); cam.up.set(0, 0, -1); cam.lookAt(CX, 0, CZ); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
  const keep = { tm: R.toneMapping, bg: scene.background, fog: scene.fog, ov: scene.overrideMaterial, auto: R.autoClear, env: scene.environment };
  R.autoClear = true; scene.fog = null;
  const b64 = (buf) => { let s = ''; const u = new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength); for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
  const out = { hidden: hidden.length };
  if (MODE === 'col') {
    const rt = new THREE.WebGLRenderTarget(RES, RES, { type: THREE.UnsignedByteType });
    rt.texture.colorSpace = THREE.SRGBColorSpace;
    scene.background = null; R.toneMapping = THREE.ACESFilmicToneMapping;
    R.setRenderTarget(rt); R.setClearColor(0x000000, 0); R.clear(); R.render(scene, cam);
    const px = new Uint8Array(RES * RES * 4); R.readRenderTargetPixels(rt, 0, 0, RES, RES, px);
    out.col = b64(px);
    // a side view through the slab's front edge, for its earth layers
    const side = new THREE.OrthographicCamera(-HALF, HALF, HALF, -HALF, 1, 4000);
    side.position.set(CX, 0, CZ + 2000); side.lookAt(CX, 0, CZ); side.updateMatrixWorld(); side.updateProjectionMatrix();
    R.setRenderTarget(rt); R.clear(); R.render(scene, side);
    R.readRenderTargetPixels(rt, 0, 0, RES, RES, px);
    out.side = b64(px);
  } else {
    const rt = new THREE.WebGLRenderTarget(RES, RES, { type: THREE.FloatType });
    scene.background = null; scene.environment = null;
    scene.overrideMaterial = new THREE.ShaderMaterial({
      vertexShader: 'varying float vY; void main(){ vec4 p = vec4(position,1.0);\\n#ifdef USE_INSTANCING\\n p = instanceMatrix * p;\\n#endif\\n vec4 w = modelMatrix * p; vY = w.y; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: 'varying float vY; void main(){ gl_FragColor = vec4(vY + 10000.0, 0.0, 0.0, 1.0); }',
      side: THREE.DoubleSide,
    });
    R.toneMapping = THREE.NoToneMapping;
    R.setRenderTarget(rt); R.setClearColor(0x000000, 0); R.clear(); R.render(scene, cam);
    const px = new Float32Array(RES * RES * 4); R.readRenderTargetPixels(rt, 0, 0, RES, RES, px);
    const h = new Float32Array(RES * RES); for (let i = 0; i < h.length; i++) h[i] = px[i * 4];
    out.h = b64(h);
  }
  R.setRenderTarget(null);
  Object.assign(scene, { background: keep.bg, fog: keep.fog, overrideMaterial: keep.ov, environment: keep.env });
  R.toneMapping = keep.tm; R.autoClear = keep.auto;
  hidden.forEach((o) => (o.visible = true));
  return JSON.stringify(out);
})`;

const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const dir = mkdtempSync(join(tmpdir(), 'minicap-'));
const ch = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${dir}`, '--window-size=900,900', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--no-first-run', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const port = await new Promise((r) => { let s = ''; ch.stderr.on('data', (d) => { s += d; const m = s.match(/127\.0\.0\.1:(\d+)/); if (m) r(m[1]); }); });
const page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((x) => x.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0;
const wait = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) { wait.get(d.id)?.(d); wait.delete(d.id); } };
const send = (method, params = {}) => new Promise((r) => { const i = ++id; wait.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (e) => { const r = await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); if (r.result.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description); return r.result.result?.value; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const DIO = 'window.diorama || window.mandalay || window.lashio';
const setHour = (h) => `(() => { const D = ${DIO};
  try { D.S && ((D.S.speed = 0), (D.S.paused = true)); } catch (e) {}
  try { D.time && ((D.time.playing = false), (D.time.speed = 0)); } catch (e) {}
  try { D.setPlaying && D.setPlaying(false); } catch (e) {}
  try { if (D.setHour) D.setHour(${h}); else if (D.S && 'hour' in D.S) { D.S.hour = ${h}; D.S.jump = null; } } catch (e) {}
  try { D.time && (D.time.hour = ${h}); } catch (e) {}
  return 1; })()`;
try {
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 900, height: 900, deviceScaleFactor: 1, mobile: false });
  for (const [cid, folder, half] of LIST) {
    await send('Page.navigate', { url: new URL(folder + '/', BASE).href });
    for (let i = 0; i < 160 && !(await ev(`!!(${DIO})`)); i++) await sleep(500);
    await sleep(4000);
    const meta = { half, cx: 0, cz: 0, res: RES };
    for (const [tag, hour, mode] of [['day', 11.5, 'col'], ['h', 11.5, 'h'], ['night', 21, 'col']]) {
      await ev(setHour(hour));
      await sleep(tag === 'night' ? 5000 : 2500);
      // the result is large: keep it in the page and read it back in pieces
      const n = await ev(`(${CAPTURE})(${half}, ${RES}, 0, 0, '${mode}').then((s) => ((window.__cap = s), s.length))`);
      let s = '';
      for (let i = 0; i < n; i += 500000) s += await ev(`window.__cap.slice(${i}, ${i + 500000})`);
      const o = JSON.parse(s);
      if (o.col) writeFileSync(join(OUT, `${cid}-${tag}.rgba`), Buffer.from(o.col, 'base64'));
      if (o.side) writeFileSync(join(OUT, `${cid}-${tag}-side.rgba`), Buffer.from(o.side, 'base64'));
      if (o.h) writeFileSync(join(OUT, `${cid}-h.f32`), Buffer.from(o.h, 'base64'));
    }
    writeFileSync(join(OUT, `${cid}.json`), JSON.stringify(meta));
    console.log(cid, 'captured');
  }
} finally {
  ch.kill();
  process.exit(0);
}
