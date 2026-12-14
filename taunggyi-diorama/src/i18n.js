// Chinese / Burmese / English interface, one language on screen at a time. Elements that
// carry text name their Chinese label in data-t; everything else goes through tr().
const ORDER = ['zh', 'en', 'my'];
const NAME = { zh: '中文', en: 'EN', my: 'မြန်မာ' };
const HTML_LANG = { zh: 'zh-CN', en: 'en', my: 'my' };
const TITLE = { zh: '东枝 · 苏拉穆尼寺', en: 'Taunggyi · Sulamuni Temple', my: 'တောင်ကြီးမြို့ · စူဠာမုနိဘုရား' };
// zh: [English, Burmese]
const WORDS = {
  东枝: ['Taunggyi', 'တောင်ကြီးမြို့'], 苏拉穆尼寺: ['Sulamuni Temple', 'စူဠာမုနိဘုရား'], '正在搭建沙盘…': ['Building the diorama…', 'ပုံစံငယ်ကို တည်ဆောက်နေသည်…'],
  清晨: ['Dawn', 'အရုဏ်ဦး'], 白天: ['Day', 'နေ့ခင်း'], 日落: ['Sunset', 'နေဝင်ချိန်'], 夜晚: ['Night', 'ညအချိန်'],
  下雪: ['Snow', 'နှင်းကျ'], 下雨: ['Rain', 'မိုးရွာ'], 云雾: ['Mist', 'မြူဆိုင်း'],
  关闭: ['Off', 'ပိတ်'], 小雪: ['Light', 'အနည်းငယ်'], 中雪: ['Medium', 'အသင့်အတင့်'], 大雪: ['Heavy', 'သည်းထန်'],
  放飞气球: ['Balloon', 'မီးပုံးပျံ'], 热气球节: ['Festival', 'ပွဲတော်'], 跟随升空: ['Follow', 'လိုက်ကြည့်'],
  环境音: ['Sound', 'အသံ'], 自动旋转: ['Auto-rotate', 'အလိုအလျောက်'], 默认视角: ['Home view', 'မူလမြင်ကွင်း'], 全屏: ['Full screen', 'မျက်နှာပြင်အပြည့်'],
  低: ['Low', 'နိမ့်'], 中: ['Mid', 'လတ်'], 高: ['High', 'မြင့်'],
};
// hover titles and screen-reader labels: [selector, attribute, zh, en, my]
const ATTRS = [
  ['#stage', 'aria-label', '东枝苏拉穆尼寺 3D 体素沙盘', '3D voxel diorama of Sulamuni Temple, Taunggyi', 'တောင်ကြီး စူဠာမုနိဘုရား 3D ပုံစံငယ်'],
  ['.quality', 'aria-label', '画质', 'Quality', 'ရုပ်ပုံအရည်အသွေး'],
  ['#fps', 'title', '帧率', 'Frames per second', 'FPS'],
  ['#info .x', 'aria-label', '关闭', 'Close', 'ပိတ်ရန်'],
  ['#levels', 'aria-label', '降雪等级', 'Snowfall', 'နှင်းကျနှုန်း'],
  ['#dock', 'aria-label', '控制面板', 'Controls', 'ထိန်းချုပ်ခလုတ်များ'],
];

export let lang = 'zh';
try {
  const s = localStorage.getItem('taunggyi-lang');
  if (ORDER.includes(s)) lang = s;
} catch (e) { /* private mode */ }

/** the text for the current language; an [zh, en, my] array */
export const tr = (t) => t[ORDER.indexOf(lang)];
const heard = new Set();
/** called with no arguments whenever the language changes */
export const onLang = (f) => heard.add(f);

export function applyLang() {
  const root = document.documentElement;
  root.lang = HTML_LANG[lang];
  root.dataset.lang = lang;
  document.title = TITLE[lang];
  for (const e of document.querySelectorAll('[data-t]')) {
    const zh = e.dataset.t;
    if (!WORDS[zh]) console.warn('no translation for', zh);
    else e.textContent = tr([zh, ...WORDS[zh]]);
  }
  for (const [sel, attr, ...t] of ATTRS) document.querySelectorAll(sel).forEach((e) => e.setAttribute(attr, tr(t)));
  // phones show icons alone, so every tool also carries its name
  document.querySelectorAll('.tools button').forEach((b) => ['title', 'aria-label'].forEach((a) => b.setAttribute(a, b.querySelector('span').textContent)));
  // the round button names the language it switches to
  const b = document.querySelector('#lang'), next = ORDER[(ORDER.indexOf(lang) + 1) % ORDER.length];
  b.textContent = NAME[next];
  b.lang = HTML_LANG[next];
  b.title = '中文 · EN · မြန်မာ';
  b.setAttribute('aria-label', { zh: '切换到中文', en: 'Switch to English', my: 'မြန်မာဘာသာသို့ ပြောင်းရန်' }[next]);
  for (const f of heard) f();
}
export function nextLang() {
  lang = ORDER[(ORDER.indexOf(lang) + 1) % ORDER.length];
  try {
    localStorage.setItem('taunggyi-lang', lang);
  } catch (e) { /* private mode */ }
  applyLang();
}

applyLang(); // before the scene loads, so the curtain already speaks the right language
