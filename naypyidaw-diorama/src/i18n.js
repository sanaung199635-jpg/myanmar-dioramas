// Chinese / Burmese / English interface, one language on screen at a time. Elements that
// carry text name their Chinese label in data-t; everything else goes through tr().
const ORDER = ['zh', 'en', 'my'];
const NAME = { zh: '中文', en: 'EN', my: 'မြန်မာ' };
const HTML_LANG = { zh: 'zh-CN', en: 'en', my: 'my' };
const TITLE = {
  zh: '白色大佛 · 千塔圣境 | 内比都微缩景观',
  en: 'Maravijaya Buddha · Mini Myanmar, Naypyidaw',
  my: 'မာရဝိဇယဗုဒ္ဓရုပ်ပွားတော်မြတ်ကြီး · နေပြည်တော်',
};
// zh: [English, Burmese]
const WORDS = {
  '缅甸微缩景观 · 内比都': ['MINI MYANMAR · NAYPYIDAW', 'မြန်မာပုံစံငယ် · နေပြည်တော်'], '白色大佛 · 千塔圣境': ['Maravijaya Buddha', 'မာရဝိဇယဗုဒ္ဓ'], '正在搭建沙盘…': ['Building the diorama…', 'ပုံစံငယ်ကို တည်ဆောက်နေသည်…'],
  日出: ['Sunrise', 'နေထွက်ချိန်'], 白天: ['Day', 'နေ့ခင်း'], 日落: ['Sunset', 'နေဝင်ချိန်'], 夜晚: ['Night', 'ညအချိန်'],
  清晨: ['Dawn', 'အရုဏ်'], 正午: ['Noon', 'မွန်းတည့်'], 黄昏: ['Dusk', 'ဆည်းဆာ'], 深夜: ['Late night', 'ညဉ့်နက်'],
  天气: ['Weather', 'ရာသီဥတု'], 下雪: ['Snow', 'နှင်းကျ'], 下雨: ['Rain', 'မိုးရွာ'], 晨雾: ['Mist', 'မြူဆိုင်း'], 彩虹: ['Rainbow', 'သက်တံ'], 花瓣雨: ['Petals', 'ပန်းမိုး'],
  晴天: ['Clear', 'နေသာ'], 多云: ['Cloudy', 'တိမ်ထူ'], 微风: ['Breeze', 'လေညင်း'],
  关闭: ['Off', 'ပိတ်'], 小雪: ['Light', 'အနည်းငယ်'], 中雪: ['Medium', 'အသင့်'], 大雪: ['Heavy', 'ထူထပ်'],
  风力大小: ['Wind', 'လေအား'], 积雪厚度: ['Depth', 'နှင်းအထူ'], 降雪密度: ['Snowfall', 'နှင်းအသိပ်'], 雪花尺寸: ['Flake size', 'နှင်းပွင့်အရွယ်'], 花瓣数量: ['Petals', 'ပွင့်ချပ်များ'],
  '雪景是幻想玩法，内比都并不下雪': ['Snow is a fantasy here: Naypyidaw never sees any', 'နှင်းသည် စိတ်ကူးယဉ်ဖြစ်ပြီး နေပြည်တော်တွင် နှင်းမကျပါ'],
  献花: ['Flowers', 'ပန်းကပ်လှူ'], 点灯: ['Lamp', 'ဆီမီးထွန်း'], 祈福: ['Wish', 'ဆုတောင်း'], 铜钟: ['Bell', 'ခေါင်းလောင်း'], 白鸽: ['Doves', 'ချိုးဖြူ'], 千灯: ['Lights', 'ဆီမီးပွဲ'], 冥想: ['Meditate', 'တရားထိုင်'],
  白莲: ['White lotus', 'ကြာဖြူ'], 粉莲: ['Pink lotus', 'ပန်းရောင်ကြာ'], 红莲: ['Red lotus', 'ကြာနီ'], 黄花: ['Yellow flower', 'ပန်းဝါ'],
  环境音: ['Sound', 'သဘာဝအသံ'], 漫游: ['Explore', 'လှည့်လည်'], 旋转: ['Rotate', 'လှည့်'], 电影: ['Film', 'ရုပ်ရှင်'], 截图: ['Capture', 'ဓာတ်ပုံ'], 截图与模型: ['Images and models', 'ဓာတ်ပုံနှင့် မော်ဒယ်'], 全屏: ['Full', 'အပြည့်'], 复位: ['Reset', 'မူလ'], 时间: ['Time', 'အချိန်'],
  礼佛正面: ['Before the Buddha', 'ဘုရားရှေ့တည့်တည့်'], 花园漫步: ['Garden walk', 'ဥယျာဉ်လမ်းလျှောက်'], 塔林穿行: ['Among stupas', 'စေတီများကြား'], 莲花湖畔: ['Lotus lake', 'ကြာကန်ဘေး'], 龙王护佛: ['Naga pond', 'မုစလိန္ဒကန်'], 跟随僧侣: ['Follow a monk', 'ရဟန်းနောက်လိုက်'], 鸟瞰全园: ['Bird view', 'အပေါ်စီးမြင်ကွင်း'], 环绕大佛: ['Circle the Buddha', 'ဘုရားပတ်လည်'],
  清晨佛光: ['First light', 'အရုဏ်ဦးဖူးမြော်'], 雨中静心: ['Quiet rain', 'မိုးသံငြိမ်း'], 雪夜白佛: ['Snowy night', 'နှင်းည'], 千灯佛国: ['Thousand lamps', 'ဆီမီးတစ်ထောင်'], 星空冥想: ['Under the stars', 'ကြယ်ရောင်အောက်'],
  '5 分': ['5 min', '၅ မိနစ်'], '10 分': ['10 min', '၁၀ မိနစ်'], '15 分': ['15 min', '၁၅ မိနစ်'], '30 分': ['30 min', '၃၀ မိနစ်'], '60 分': ['60 min', '၆၀ မိနစ်'], 循环: ['Endless', 'အဆုံးမဲ့'], 开始冥想: ['Begin', 'စတင်ရန်'],
  静音: ['Mute', 'အသံပိတ်'], 总音量: ['Volume', 'အသံ'], 钟磬: ['Bells', 'ခေါင်းလောင်း'], 湖水: ['Water', 'ရေသံ'], 园林: ['Garden', 'ဥယျာဉ်'], 风雨: ['Weather', 'မိုးလေ'], 人声: ['People', 'လူသံ'],
  '大佛 GLB': ['Buddha GLB', 'ရုပ်ပွားတော် GLB'], '宝座 GLB': ['Throne GLB', 'ပလ္လင် GLB'], '石经塔 GLB': ['Stupa GLB', 'စေတီ GLB'], '龙王护佛 GLB': ['Naga GLB', 'နဂါးရုံဘုရား GLB'], '山门 GLB': ['Gate GLB', 'မုခ်ဦး GLB'], '铜钟亭 GLB': ['Bell GLB', 'ခေါင်းလောင်းဆောင် GLB'], '整个沙盘 GLB': ['Whole scene', 'အပြည့် GLB'], '4K 截图': ['4K image', '4K ဓာတ်ပုံ'], '8K 截图': ['8K image', '8K ဓာတ်ပုံ'],
  低: ['Low', 'နိမ့်'], 中: ['Mid', 'လတ်'], 高: ['High', 'မြင့်'], 极致: ['Ultra', 'အမြင့်ဆုံး'],
  流速: ['Speed', 'အမြန်နှုန်း'],
};
// hover titles and screen-reader labels: [selector, attribute, zh, en, my]
const ATTRS = [
  ['#stage', 'aria-label', '内比都白色大佛 3D 体素沙盘', '3D voxel diorama of the Maravijaya Buddha, Naypyidaw', 'နေပြည်တော် မာရဝိဇယဗုဒ္ဓ 3D ပုံစံငယ်'],
  ['#fold', 'title', '收起或展开工具栏', 'Fold or unfold the tools', 'ခလုတ်တန်း ခေါက်ရန် / ဖြန့်ရန်'],
  ['#fold', 'aria-label', '收起或展开工具栏', 'Fold or unfold the tools', 'ခလုတ်တန်း ခေါက်ရန် / ဖြန့်ရန်'],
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
  const s = localStorage.getItem('naypyidaw-lang');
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
    localStorage.setItem('naypyidaw-lang', lang);
  } catch (e) { /* private mode */ }
  applyLang();
}

applyLang(); // before the scene loads, so the curtain already speaks the right language
