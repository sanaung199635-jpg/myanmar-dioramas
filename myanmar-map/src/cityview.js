// Entering a city: the finished city scene loads in the same page (an iframe, same site),
// behind a soft cloud veil, while the camera dives towards its landmark. Leaving removes the
// iframe, which frees all of its memory, and the country map takes over again.
export class CityView {
  constructor({ onExit }) {
    this.onExit = onExit;
    this.frame = null;
    this.city = null;
    this.veil = document.createElement('div');
    this.veil.id = 'veil';
    this.veil.innerHTML = '<div class="veil-cloud a"></div><div class="veil-cloud b"></div><div class="veil-cloud c"></div><div class="veil-text"></div>';
    document.body.appendChild(this.veil);
    this.pre = {};
    this.bar = document.createElement('div');
    this.bar.id = 'citybar';
    document.body.appendChild(this.bar);
  }
  get open() {
    return !!this.frame;
  }
  veilOn(text) {
    this.veil.querySelector('.veil-text').innerHTML = text;
    this.veil.classList.add('on');
  }
  veilOff() {
    this.veil.classList.remove('on');
  }
  /** progress shown under the city name on the veil: k in 0..1 and a short note */
  progress(k, note = '') {
    const bar = this.veil.querySelector('.vbar i'), msg = this.veil.querySelector('.vmsg');
    if (bar) bar.style.width = `${Math.round(Math.min(1, k) * 100)}%`;
    if (msg && note) msg.textContent = note;
  }
  /** fetch a city's page, styles and scripts into the browser cache ahead of time (on hover or
   *  when its card opens), so entering only has to build the scene; returns {p, st} */
  prefetch(city) {
    if (!city?.diorama) return null;
    if (this.pre[city.id]) return this.pre[city.id];
    const st = { done: 0, total: 1 };
    const base = new URL(`../${city.diorama}/`, location.href);
    const get = (u) => fetch(u, { priority: 'low' }).then((r) => r.blob());
    const p = (async () => {
      try {
        const html = await (await fetch(base, { priority: 'low' })).text();
        const urls = new Set();
        for (const m of html.matchAll(/(?:href|src)="(\.\/[^"]+\.(?:css|js)(?:\?v=\w+)?)"/g)) urls.add(m[1]);
        const im = html.match(/<script type="importmap">([\s\S]*?)<\/script>/);
        if (im) for (const u of Object.values(JSON.parse(im[1]).imports || {})) if (u.startsWith('./')) urls.add(u);
        st.total = urls.size + 1;
        st.done = 1;
        await Promise.all([...urls].map((u) => get(new URL(u, base)).catch(() => {}).finally(() => st.done++)));
      } catch (e) {
        st.done = st.total;
      }
    })();
    this.pre[city.id] = { p, st };
    return this.pre[city.id];
  }
  /** start loading early (while the camera flies): returns a promise that settles when the scene is ready */
  preload(city) {
    this.close(true);
    this.city = city;
    const f = document.createElement('iframe');
    f.className = 'cityframe';
    f.title = city.en;
    f.allow = 'fullscreen; autoplay';
    f.src = `../${city.diorama}/`;
    document.body.appendChild(f);
    this.frame = f;
    this.status = 'loading';
    return new Promise((resolve) => {
      const t0 = performance.now();
      const check = () => {
        if (this.frame !== f) return resolve(false);
        let ready = false;
        try {
          const d = f.contentDocument;
          const l = d && d.getElementById('loading');
          ready = d && d.readyState === 'complete' && (!l || l.classList.contains('done'));
          if (ready) this.hook(d);
          // the city's own loading note ("building the palace…") is shown on the veil
          const note = l?.querySelector('p')?.textContent?.trim();
          const k = 1 - Math.exp(-(performance.now() - t0) / 3500);
          this.onStage?.(0.5 + 0.47 * k, note);
        } catch (e) {
          ready = performance.now() - t0 > 4000;
        }
        if (ready || performance.now() - t0 > 20000) {
          this.status = 'ready';
          resolve(true);
        } else setTimeout(check, 150);
      };
      f.addEventListener('load', () => setTimeout(check, 50));
    });
  }
  /** links in the city page that lead back to the site's home page return to the map instead */
  hook(doc) {
    for (const a of doc.querySelectorAll('a[href]')) {
      const h = a.getAttribute('href');
      if (h === '../' || h === '../index.html' || h === '..' || h === './../') {
        a.addEventListener('click', (e) => {
          e.preventDefault();
          this.onExit?.();
        });
      }
    }
  }
  show(barHtml) {
    if (!this.frame) return;
    this.frame.classList.add('on');
    this.bar.innerHTML = barHtml;
    this.bar.classList.add('on');
    document.body.classList.add('incity');
    try {
      this.frame.contentWindow.focus();
    } catch (e) {}
  }
  close(now = false) {
    const f = this.frame;
    this.frame = null;
    this.city = null;
    this.bar.classList.remove('on');
    document.body.classList.remove('incity');
    if (!f) return;
    f.classList.remove('on');
    const gone = () => {
      try {
        f.src = 'about:blank';
      } catch (e) {}
      f.remove();
    };
    if (now) gone();
    else setTimeout(gone, 700);
  }
}
