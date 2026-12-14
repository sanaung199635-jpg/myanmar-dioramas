// Chinese / Burmese / English interface, one language on screen at a time. Elements that
// carry text name their Chinese label in data-t; everything else goes through tr().
const ORDER = ['zh', 'en', 'my'];
const NAME = { zh: '中文', en: 'EN', my: 'မြန်မာ' };
const HTML_LANG = { zh: 'zh-CN', en: 'en', my: 'my' };
const TITLE = {
  zh: '蒲甘 · 阿南达寺',
  en: 'Bagan · Ananda Temple',
  my: 'ပုဂံ · အာနန္ဒာဘုရား',
};
// zh: [English, Burmese]
const WORDS = {
  蒲甘: ['Bagan', 'ပုဂံ'], 阿南达寺: ['Ananda Temple', 'အာနန္ဒာဘုရား'], '正在搭建沙盘…': ['Building the diorama…', 'ပုံစံငယ်ကို တည်ဆောက်နေသည်…'],
  日出: ['Sunrise', 'နေထွက်ချိန်'], 白天: ['Day', 'နေ့ခင်း'], 日落: ['Sunset', 'နေဝင်ချိန်'], 夜晚: ['Night', 'ညအချိန်'],
  天气: ['Weather', 'ရာသီဥတု'], 下雪: ['Snow', 'နှင်းကျ'], 下雨: ['Rain', 'မိုးရွာ'], 晨雾: ['Mist', 'မြူဆိုင်း'],
  晴天: ['Clear', 'နေသာ'], 多云: ['Cloudy', 'တိမ်ထူ'], 微风: ['Breeze', 'လေညင်း'], 沙尘: ['Sandstorm', 'သဲမုန်တိုင်း'], 雨后彩虹: ['Rainbow', 'သက်တံ'],
  关闭: ['Off', 'ပိတ်'], 小雪: ['Light', 'အနည်းငယ်'], 中雪: ['Medium', 'အသင့်အတင့်'], 暴雪: ['Blizzard', 'သည်းထန်'],
  风速: ['Wind', 'လေအား'], 积雪厚度: ['Snow depth', 'နှင်းအထူ'], 音量: ['Volume', 'အသံ'],
  热气球: ['Balloons', 'မီးပုံးပျံ'], 环境音: ['Ambience', 'သဘာဝအသံ'],
  漫游: ['Explore', 'လှည့်လည်'], 自动旋转: ['Auto-rotate', 'အလိုအလျောက်'], 默认视角: ['Home view', 'မူလမြင်ကွင်း'],
  保存: ['Save', 'သိမ်းဆည်း'], 全屏: ['Full screen', 'မျက်နှာပြင်အပြည့်'], 时间: ['Time', 'အချိန်'],
  释放热气球: ['Launch one', 'တစ်လုံးလွှတ်'], 热气球群升空: ['Launch a fleet', 'အုပ်စုလိုက်လွှတ်'], 跟随热气球: ['Follow a balloon', 'လိုက်ကြည့်'], 隐藏热气球: ['Hide balloons', 'ဖျောက်ထား'],
  第一人称: ['Walk', 'လမ်းလျှောက်'], 气球航拍: ['Balloon view', 'ကောင်းကင်မှ'], 马车跟随: ['Ride along', 'မြင်းလှည်းနောက်လိုက်'], 电影镜头: ['Film', 'ရုပ်ရှင်ပုံစံ'],
  静音: ['Mute', 'အသံပိတ်'], 敲钟: ['Ring the bell', 'ခေါင်းလောင်းထိုး'],
  '阿南达寺 GLB': ['Ananda GLB', 'ဘုရားမော်ဒယ်'], '整个沙盘 GLB': ['Whole scene GLB', 'မော်ဒယ်အပြည့်'], '4K 截图': ['4K image', '4K ဓာတ်ပုံ'], '8K 截图': ['8K image', '8K ဓာတ်ပုံ'],
  低: ['Low', 'နိမ့်'], 中: ['Mid', 'လတ်'], 高: ['High', 'မြင့်'], 极致: ['Ultra', 'အမြင့်ဆုံး'],
  流速: ['Speed', 'အမြန်နှုန်း'],
  凌晨: ['Dawn', 'အရုဏ်'], 上午: ['Morning', 'နံနက်'], 正午: ['Noon', 'မွန်းတည့်'], 下午: ['Afternoon', 'နေ့လယ်'], 黄昏: ['Dusk', 'ညနေ'], 入夜: ['Evening', 'ညဦး'], 深夜: ['Late', 'ညဉ့်နက်'],
};
// hover titles and screen-reader labels: [selector, attribute, zh, en, my]
const ATTRS = [
  ['#stage', 'aria-label', '蒲甘阿南达寺 3D 体素沙盘', '3D voxel diorama of Ananda Temple, Bagan', 'ပုဂံ အာနန္ဒာဘုရား 3D ပုံစံငယ်'],
  ['.quality', 'aria-label', '画质', 'Quality', 'ရုပ်ပုံအရည်အသွေး'],
  ['#fps', 'title', '帧率', 'Frames per second', 'FPS'],
  ['#hide', 'title', '隐藏界面（H）', 'Hide the interface (H)', 'ခလုတ်များ ဖျောက်ရန် (H)'],
  ['#hide', 'aria-label', '隐藏界面', 'Hide the interface', 'ခလုတ်များ ဖျောက်ရန်'],
  ['#show', 'title', '显示界面（H）', 'Show the interface (H)', 'ခလုတ်များ ပြရန် (H)'],
  ['#show', 'aria-label', '显示界面', 'Show the interface', 'ခလုတ်များ ပြရန်'],
  ['#info .x', 'aria-label', '关闭', 'Close', 'ပိတ်ရန်'],
  ['#play', 'title', '暂停 / 继续时间', 'Pause / resume time', 'အချိန် ရပ်ရန် / ဆက်ရန်'],
  ['#play', 'aria-label', '暂停或继续时间', 'Pause or resume time', 'အချိန် ရပ်ရန် သို့မဟုတ် ဆက်ရန်'],
  ['#now', 'title', '时间与流速', 'Time and speed', 'အချိန်နှင့် အမြန်နှုန်း'],
  ['#hour', 'aria-label', '时间', 'Time of day', 'အချိန်'],
  ['#speed', 'aria-label', '时间流速', 'Time speed', 'အချိန် အမြန်နှုန်း'],
  ['#dock', 'aria-label', '控制面板', 'Controls', 'ထိန်းချုပ်ခလုတ်များ'],
  ['[data-k="w"]', 'aria-label', '前进', 'Forward', 'ရှေ့သို့'],
  ['[data-k="s"]', 'aria-label', '后退', 'Back', 'နောက်သို့'],
  ['[data-k="a"]', 'aria-label', '左移', 'Left', 'ဘယ်သို့'],
  ['[data-k="d"]', 'aria-label', '右移', 'Right', 'ညာသို့'],
];

export let lang = 'zh';
try {
  const s = localStorage.getItem('bagan-lang');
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
  document.querySelectorAll('.pop').forEach((p) => p.setAttribute('aria-label', p.querySelector('h2').textContent));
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
    localStorage.setItem('bagan-lang', lang);
  } catch (e) { /* private mode */ }
  applyLang();
}

applyLang(); // before the scene loads, so the curtain already speaks the right language
