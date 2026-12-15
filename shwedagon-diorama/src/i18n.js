// Chinese / English / Burmese interface, one language on screen at a time. Elements that
// carry text name their Chinese label in data-t; everything else goes through tr().
const ORDER = ['zh', 'en', 'my'];
const NAME = { zh: '中文', en: 'EN', my: 'မြန်မာ' };
const HTML_LANG = { zh: 'zh-CN', en: 'en', my: 'my' };
const TITLE = {
  zh: '仰光大金塔 · 瑞光金塔 | 缅甸微缩景观',
  en: 'Shwedagon Pagoda · Mini Myanmar, Yangon',
  my: 'ရွှေတိဂုံစေတီတော် · မြန်မာပုံစံငယ်၊ ရန်ကုန်',
};
// zh: [English, Burmese]
const WORDS = {
  '缅甸微缩景观 · 仰光': ['MINI MYANMAR · YANGON', 'မြန်မာပုံစံငယ် · ရန်ကုန်'], '仰光大金塔 · 瑞光金塔': ['Shwedagon Pagoda', 'ရွှေတိဂုံစေတီတော်'], '正在搭建沙盘…': ['Building the diorama…', 'ပုံစံငယ်ကို တည်ဆောက်နေသည်…'],
  日出: ['Sunrise', 'နေထွက်ချိန်'], 白天: ['Day', 'နေ့ခင်း'], 日落: ['Sunset', 'နေဝင်ချိန်'], 夜晚: ['Night', 'ညအချိန်'],
  清晨: ['Dawn', 'အရုဏ်'], 正午: ['Noon', 'မွန်းတည့်'], 黄昏: ['Dusk', 'ဆည်းဆာ'], 深夜: ['Late night', 'ညဉ့်နက်'],
  天气: ['Weather', 'ရာသီဥတု'], 下雪: ['Snow', 'နှင်းကျ'], 下雨: ['Rain', 'မိုးရွာ'], 晨雾: ['Mist', 'မြူဆိုင်း'], 彩虹: ['Rainbow', 'သက်တံ'],
  晴天: ['Clear', 'နေသာ'], 多云: ['Cloudy', 'တိမ်ထူ'], 雷雨: ['Storm', 'မိုးကြိုး'], 季风: ['Monsoon', 'မုတ်သုံ'],
  关闭: ['Off', 'ပိတ်'], 小雪: ['Light', 'အနည်းငယ်'], 中雪: ['Medium', 'အသင့်'], 大雪: ['Heavy', 'ထူထပ်'],
  风力大小: ['Wind', 'လေအား'], 云量: ['Clouds', 'တိမ်'],
  '雪景是幻想玩法，仰光并不下雪': ['Snow is a fantasy here: Yangon never sees any', 'နှင်းသည် စိတ်ကူးယဉ်ဖြစ်ပြီး ရန်ကုန်တွင် နှင်းမကျပါ'],
  礼佛: ['Offerings', 'ပူဇော်'], 点灯: ['Lamp', 'ဆီမီး'], 敲钟: ['Bell', 'ခေါင်းလောင်း'], 千灯: ['Lights', 'ဆီမီးပွဲ'],
  茉莉花: ['Jasmine', 'စံပယ်'], 檀香紫檀花: ['Padauk', 'ပိတောက်'], 玫瑰: ['Rose', 'နှင်းဆီ'], 莲花: ['Lotus', 'ကြာ'],
  点一盏灯: ['Light a lamp', 'ဆီမီးထွန်း'], 星宿角浇水: ['Pour water', 'ရေသပ္ပာယ်'], 放飞白鸽: ['Free doves', 'ချိုးဖြူလွှတ်'],
  环境音: ['Sound', 'သဘာဝအသံ'], 漫游: ['Explore', 'လှည့်လည်'], 旋转: ['Rotate', 'လှည့်'], 电影: ['Film', 'ရုပ်ရှင်'], 导览: ['Guide', 'လမ်းညွှန်'], 截图: ['Capture', 'ဓာတ်ပုံ'], 截图与模型: ['Images and models', 'ဓာတ်ပုံနှင့် မော်ဒယ်'], 全屏: ['Full', 'အပြည့်'], 复位: ['Reset', 'မူလ'], 时间: ['Time', 'အချိန်'],
  主塔仰望: ['Look up', 'မော့ကြည့်'], 礼拜殿: ['Shrine hall', 'တန်ဆောင်း'], 跟随僧侣: ['Follow a monk', 'ရဟန်းနောက်လိုက်'], 礼拜亭: ['Pavilion', 'ပြာသာဒ်ဆောင်'], 阶梯入口: ['Stairway', 'စောင်းတန်း'], 守护狮: ['Chinthe', 'ခြင်္သေ့'], 俯瞰全景: ['From above', 'အပေါ်စီး'], 丹固达拉山: ['The hill', 'သိင်္ဂုတ္တရကုန်း'],
  静音: ['Mute', 'အသံပိတ်'], 总音量: ['Volume', 'အသံ'], 塔铃: ['Hti bells', 'ဆည်းလည်း'], 诵经: ['Chanting', 'ပရိတ်သံ'], 鸟虫: ['Birds', 'ငှက်သံ'], 风雨: ['Weather', 'မိုးလေ'], 人声: ['People', 'လူသံ'],
  '大金塔 GLB': ['Pagoda GLB', 'စေတီ GLB'], '礼拜亭 GLB': ['Pavilion GLB', 'ပြာသာဒ် GLB'], '守护狮 GLB': ['Chinthe GLB', 'ခြင်္သေ့ GLB'], '环塔佛龛 GLB': ['Shrine GLB', 'စေတီငယ် GLB'], '整个沙盘 GLB': ['Whole scene', 'အပြည့် GLB'], '4K 截图': ['4K image', '4K ဓာတ်ပုံ'], '8K 截图': ['8K image', '8K ဓာတ်ပုံ'],
  复古: ['Retro', 'ရိုးရိုး'], 标准: ['Std', 'ပုံမှန်'], 高清: ['HD', 'ကြည်'], 极致: ['Ultra', 'အမြင့်ဆုံး'],
  流速: ['Speed', 'အမြန်နှုန်း'],
};
// hover titles and screen-reader labels: [selector, attribute, zh, en, my]
const ATTRS = [
  ['#stage', 'aria-label', '仰光大金塔像素风 3D 沙盘', 'Pixel-art 3D diorama of the Shwedagon Pagoda, Yangon', 'ရွှေတိဂုံစေတီတော် 3D ပုံစံငယ်'],
  ['#fold', 'title', '收起或展开工具栏', 'Fold or unfold the tools', 'ခလုတ်တန်း ခေါက်ရန် / ဖြန့်ရန်'],
  ['#fold', 'aria-label', '收起或展开工具栏', 'Fold or unfold the tools', 'ခလုတ်တန်း ခေါက်ရန် / ဖြန့်ရန်'],
  ['.quality', 'aria-label', '画质', 'Quality', 'ရုပ်ပုံအရည်အသွေး'],
  ['#fps', 'title', '帧率', 'Frames per second', 'FPS'],
  ['#hide', 'title', '隐藏界面（H）', 'Hide the interface (H)', 'ခလုတ်များ ဖျောက်ရန် (H)'],
  ['#hide', 'aria-label', '隐藏界面', 'Hide the interface', 'ခလုတ်များ ဖျောက်ရန်'],
  ['#show', 'title', '显示界面（H）', 'Show the interface (H)', 'ခလုတ်များ ပြရန် (H)'],
  ['#show', 'aria-label', '显示界面', 'Show the interface', 'ခလုတ်များ ပြရန်'],
  ['#play', 'title', '暂停 / 继续时间', 'Pause / resume time', 'အချိန် ရပ်ရန် / ဆက်ရန်'],
  ['#play', 'aria-label', '暂停或继续时间', 'Pause or resume time', 'အချိန် ရပ်ရန် သို့မဟုတ် ဆက်ရန်'],
  ['#now', 'title', '时间与流速', 'Time and speed', 'အချိန်နှင့် အမြန်နှုန်း'],
  ['#hour', 'aria-label', '时间', 'Time of day', 'အချိန်'],
  ['#speed', 'aria-label', '时间流速', 'Time speed', 'အချိန် အမြန်နှုန်း'],
  ['#dock', 'aria-label', '控制面板', 'Controls', 'ထိန်းချုပ်ခလုတ်များ'],
  ['.card-close', 'aria-label', '关闭', 'Close', 'ပိတ်ရန်'],
];

export let lang = 'zh';
try {
  const s = localStorage.getItem('pagoda-lang');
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
    localStorage.setItem('pagoda-lang', lang);
  } catch (e) { /* private mode */ }
  applyLang();
}

applyLang(); // before the scene loads, so the curtain already speaks the right language
