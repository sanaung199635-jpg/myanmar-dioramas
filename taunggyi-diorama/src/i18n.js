// Chinese / Burmese / English interface, one language on screen at a time. Elements that
// carry text name their Chinese label in data-t; everything else goes through tr().
const ORDER = ['zh', 'en', 'my'];
const NAME = { zh: '中文', en: 'EN', my: 'မြန်မာ' };
const HTML_LANG = { zh: 'zh-CN', en: 'en', my: 'my' };
const TITLE = { zh: '东枝 · 苏拉穆尼寺 | 缅甸微缩景观', en: 'Taunggyi · Sulamuni Temple | Mini Myanmar', my: 'တောင်ကြီး · စူဠာမုနိဘုရား | မြန်မာ ပုံစံငယ်' };
// zh: [English, Burmese]
const WORDS = {
  '缅甸微缩景观 · 东枝': ['Mini Myanmar · Taunggyi', 'မြန်မာ ပုံစံငယ် · တောင်ကြီး'],
  '东枝 · 苏拉穆尼寺': ['Taunggyi · Sulamuni Temple', 'တောင်ကြီး · စူဠာမုနိဘုရား'],
  '正在搭建沙盘…': ['Building the diorama…', 'ပုံစံငယ်ကို တည်ဆောက်နေသည်…'],
  流畅: ['Smooth', 'မြန်'], 标准: ['Standard', 'ပုံမှန်'], 高清: ['HD', 'HD'],
  天气: ['Weather', 'ရာသီဥတု'], 晴天: ['Clear', 'နေသာ'], 多云: ['Cloudy', 'တိမ်ထူ'], 晨雾: ['Mist', 'မြူ'], 下雨: ['Rain', 'မိုးရွာ'],
  雷雨: ['Storm', 'မိုးကြိုး'], 下雪: ['Snow', 'နှင်းကျ'], 彩虹: ['Rainbow', 'သက်တံ'], 大风: ['Gale', 'လေပြင်း'],
  风力大小: ['Wind', 'လေအား'], 云量: ['Cloud', 'တိမ်'],
  关闭: ['Off', 'ပိတ်'], 小雪: ['Light', 'အနည်းငယ်'], 中雪: ['Medium', 'အလယ်အလတ်'], 大雪: ['Heavy', 'သည်းထန်'],
  '积雪一格一格堆上屋顶和石阶，雪停后约 20 秒融化。': ['Snow settles voxel by voxel on roofs and steps, and melts about 20 seconds after it stops.', 'နှင်းများ အမိုးနှင့် လှေကားပေါ်တွင် တစ်ကွက်ချင်း စုလာပြီး ရပ်ပြီးနောက် စက္ကန့် ၂၀ ခန့်တွင် အရည်ပျော်သည်။'],
  放飞: ['Launch', 'လွှတ်'], 放飞热气球: ['Launch a balloon', 'မီးပုံးပျံ လွှတ်ရန်'],
  彩条: ['Rainbow', 'ရောင်စုံ'], 纸制: ['Paper', 'စက္ကူ'], 白象: ['Elephant', 'ဆင်ဖြူ'], 金灯: ['Golden', 'ရွှေမီး'],
  红白: ['Red-white', 'အနီအဖြူ'], 孔雀: ['Peacock', 'ဒေါင်း'], 晚霞: ['Sunset', 'ဆည်းဆာ'], 随机: ['Random', 'ကျပန်း'],
  放天灯: ['Sky lanterns', 'မီးပုံးငယ် လွှတ်'], 放烟花: ['Fireworks', 'မီးပန်း'], 敲寺钟: ['Temple bell', 'ခေါင်းလောင်း'],
  热气球节: ['Festival', 'ပွဲတော်'], 跟随升空: ['Follow', 'လိုက်ကြည့်'], 天灯: ['Lanterns', 'မီးပုံးငယ်'],
  环境音: ['Sound', 'အသံ'], 总音量: ['Volume', 'အသံအား'], 山风鸟虫: ['Nature', 'သဘာဝ'], 寺院钟声: ['Temple', 'ဘုရား'],
  节日鼓乐: ['Festival', 'ပွဲတော်'], 风雨雷声: ['Weather', 'မိုးလေ'], 静音: ['Mute', 'အသံပိတ်'],
  漫游: ['Views', 'ရှုခင်း'], 苏拉穆尼寺: ['The temple', 'စူဠာမုနိ'], 金色主塔: ['Golden spire', 'ရွှေစေတီ'], 拱门主佛: ['Porch', 'မုခ်ဦး'],
  朝圣石阶: ['Stairway', 'စောင်းတန်း'], 山门石狮: ['Gate & lions', 'ခြင်္သေ့'], 山崖小塔: ['Clifftop stupa', 'တောင်ပေါ်စေတီ'],
  气球广场: ['Festival ground', 'ပွဲကွင်း'], 山脚民居: ['Village', 'ရွာ'], 莲花池: ['Lotus pond', 'ကြာကန်'],
  俯瞰全景: ['From above', 'အပေါ်စီး'], 乘热气球: ['Ride a balloon', 'မီးပုံးပျံစီး'], 跟随僧侣: ['Walk with a monk', 'ရဟန်းနောက်လိုက်'],
  截图与模型: ['Images & models', 'ပုံနှင့် မော်ဒယ်'], 截图: ['Save', 'သိမ်း'], '4K 截图': ['4K image', '4K ပုံ'], '8K 截图': ['8K image', '8K ပုံ'],
  '苏拉穆尼寺 GLB': ['Temple GLB', 'ဘုရား GLB'], '七款热气球 GLB': ['7 balloons GLB', 'မီးပုံးပျံ ၇ မျိုး GLB'],
  '山门石狮 GLB': ['Gate & lions GLB', 'မုခ်ဦး GLB'], '山崖小塔 GLB': ['Clifftop stupa GLB', 'တောင်ပေါ်စေတီ GLB'], '整个沙盘 GLB': ['Whole diorama GLB', 'ပုံစံငယ်တစ်ခုလုံး GLB'],
  时间: ['Time', 'အချိန်'], 黎明: ['Daybreak', 'မိုးသောက်'], 日出: ['Sunrise', 'နေထွက်'], 正午: ['Noon', 'မွန်းတည့်'],
  黄昏: ['Dusk', 'ဆည်းဆာ'], 夜晚: ['Night', 'ည'], 深夜: ['Midnight', 'သန်းခေါင်'], 流速: ['Speed', 'အမြန်နှုန်း'],
  白天: ['Day', 'နေ့'], 日落: ['Sunset', 'နေဝင်'],
  旋转: ['Rotate', 'လှည့်'], 电影: ['Film', 'ရုပ်ရှင်'], 导览: ['Guide', 'လမ်းညွှန်'], 全屏: ['Full screen', 'အပြည့်'], 复位: ['Reset', 'မူလ'],
};
// hover titles and screen-reader labels: [selector, attribute, zh, en, my]
const ATTRS = [
  ['#stage', 'aria-label', '东枝苏拉穆尼寺 3D 体素沙盘', '3D voxel diorama of Sulamuni Temple, Taunggyi', 'တောင်ကြီး စူဠာမုနိဘုရား 3D ပုံစံငယ်'],
  ['.quality', 'aria-label', '画质', 'Quality', 'ရုပ်ပုံအရည်အသွေး'],
  ['#fps', 'title', '帧率', 'Frames per second', 'FPS'],
  ['#card .x', 'aria-label', '关闭', 'Close', 'ပိတ်ရန်'],
  ['#dock', 'aria-label', '控制面板', 'Controls', 'ထိန်းချုပ်ခလုတ်များ'],
  ['#hide', 'aria-label', '隐藏界面', 'Hide the interface', 'မျက်နှာပြင်ကို ဖျောက်ရန်'],
  ['#show', 'aria-label', '显示界面', 'Show the interface', 'မျက်နှာပြင်ကို ပြရန်'],
  ['#fold', 'aria-label', '收起或展开工具栏', 'Fold or unfold the toolbar', 'ကိရိယာဘားကို ခေါက်ရန် သို့မဟုတ် ဖြန့်ရန်'],
  ['#play', 'aria-label', '暂停或继续时间', 'Pause or run time', 'အချိန်ကို ရပ်ရန် သို့မဟုတ် ဆက်ရန်'],
  ['#now', 'aria-label', '时间与流速', 'Time and speed', 'အချိန်နှင့် အမြန်နှုန်း'],
  ['#hour', 'aria-label', '时间', 'Time of day', 'အချိန်'],
];

/** western digits to Burmese ones */
export const myNum = (s) => String(s).replace(/\d/g, (d) => '၀၁၂၃၄၅၆၇၈၉'[d]);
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
  document.querySelectorAll('.chips.balloons button').forEach((b) => b.setAttribute('aria-label', b.textContent));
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
