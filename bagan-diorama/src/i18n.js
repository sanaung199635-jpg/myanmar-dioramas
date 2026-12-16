// Chinese / Burmese / English interface, one language on screen at a time. Elements that
// carry text name their Chinese label in data-t; everything else goes through tr().
const ORDER = ['zh', 'en', 'my'];
const NAME = { zh: '中文', en: 'EN', my: 'မြန်မာ' };
const HTML_LANG = { zh: 'zh-CN', en: 'en', my: 'my' };
const TITLE = {
  zh: '蒲甘 · 阿南达寺 | 缅甸微缩景观',
  en: 'Bagan · Ananda Temple | Mini Myanmar',
  my: 'ပုဂံ · အာနန္ဒာဘုရား | မြန်မာ့ပုံစံငယ်',
};
// zh: [English, Burmese]
const WORDS = {
  '缅甸微缩景观 · 蒲甘': ['Mini Myanmar · Bagan', 'မြန်မာ့ပုံစံငယ် · ပုဂံ'], '蒲甘 · 阿南达寺': ['Bagan · Ananda Temple', 'ပုဂံ · အာနန္ဒာဘုရား'], '正在搭建沙盘…': ['Building the diorama…', 'ပုံစံငယ်ကို တည်ဆောက်နေသည်…'],
  流畅: ['Smooth', 'ချောမွေ့'], 标准: ['Standard', 'ပုံမှန်'], 高清: ['HD', 'HD'], 极致: ['Ultra', 'အမြင့်ဆုံး'],
  日出: ['Sunrise', 'နေထွက်'], 白天: ['Day', 'နေ့'], 日落: ['Sunset', 'နေဝင်'], 夜晚: ['Night', 'ည'],
  天气: ['Weather', 'ရာသီဥတု'], 下雪: ['Snow', 'နှင်း'], 下雨: ['Rain', 'မိုး'], 晨雾: ['Mist', 'မြူ'],
  晴天: ['Clear', 'နေသာ'], 多云: ['Cloudy', 'တိမ်ထူ'], 微风: ['Breeze', 'လေညင်း'], 沙尘: ['Dust storm', 'သဲမုန်တိုင်း'], 彩虹: ['Rainbow', 'သက်တံ'],
  风力大小: ['Wind', 'လေအား'], '天气可以叠加，点“晴天”清除全部。雨停后会出现彩虹。': ['Weathers can be combined; “Clear” resets them all. A rainbow follows the rain.', 'ရာသီဥတုများကို ပေါင်းနိုင်သည်။ “နေသာ” ကိုနှိပ်လျှင် အားလုံး ပျောက်သည်။ မိုးစဲလျှင် သက်တံ ပေါ်သည်။'],
  关闭: ['Off', 'ပိတ်'], 小雪: ['Light', 'အနည်းငယ်'], 中雪: ['Medium', 'အလယ်အလတ်'], 暴雪: ['Blizzard', 'သည်းထန်'],
  积雪厚度: ['Snow depth', 'နှင်းအထူ'], '蒲甘地处热带，雪景是幻想模式。行人留下脚印，马车留下车辙。': ['Bagan is tropical, so the snow is make-believe. Walkers leave footprints and carts leave tracks.', 'ပုဂံသည် အပူပိုင်းဒေသဖြစ်၍ နှင်းကျခြင်းမှာ စိတ်ကူးယဉ်သာ ဖြစ်သည်။ လမ်းလျှောက်သူများက ခြေရာ၊ လှည်းများက ဘီးရာ ချန်ခဲ့သည်။'],
  放飞热气球: ['Launch a balloon', 'မီးပုံးပျံ လွှတ်ရန်'], 金纹: ['Kanote', 'ကနုတ်'], 红白: ['Red & white', 'အနီအဖြူ'], 金色: ['Gold', 'ရွှေ'], 酒红: ['Burgundy', 'ဝိုင်နီ'], 深绿: ['Green', 'အစိမ်း'], 橙色: ['Orange', 'လိမ္မော်'], 莲花: ['Lotus', 'ကြာ'], 随机: ['Random', 'ကျပန်း'],
  热气球群升空: ['Launch a fleet', 'အုပ်စုလိုက် လွှတ်'], 点灯节: ['Festival of lights', 'မီးထွန်းပွဲ'], 敲寺钟: ['Ring the bell', 'ခေါင်းလောင်းထိုး'], 隐藏热气球: ['Hide balloons', 'မီးပုံးပျံ ဖျောက်'],
  环境音: ['Sound', 'အသံ'], 总音量: ['Volume', 'အသံအား'], 平原风鸟: ['Wind and birds', 'လေနှင့် ငှက်'], 寺院钟声: ['Temple bells', 'ခေါင်းလောင်း'], 马蹄与热气球: ['Hooves and burners', 'မြင်းခွာနှင့် မီးပုံးပျံ'], 风雨沙雪: ['Rain, sand, snow', 'မိုး၊ သဲ၊ နှင်း'], 静音: ['Mute', 'အသံပိတ်'],
  漫游: ['Explore', 'လှည့်လည်'], 阿南达寺: ['Ananda Temple', 'အာနန္ဒာ'], 金色塔顶: ['Golden spire', 'ရွှေကွန်းမွန်း'], 南门廊: ['South porch', 'တောင်မုခ်'],
  达玛央吉寺: ['Dhammayangyi', 'ဓမ္မရံကြီး'], 苏拉玛尼寺: ['Sulamani', 'စူဠာမဏိ'], 他冰瑜寺: ['Thatbyinnyu', 'သဗ္ဗညု'], 瑞山陀塔: ['Shwesandaw', 'ရွှေဆံတော်'], 瑞西光塔: ['Shwezigon', 'ရွှေစည်းခုံ'],
  江畔小塔: ['Riverbank stupa', 'မြစ်ကမ်းစေတီ'], 江水源头: ['The spring', 'ရေထွက်ရာ'], 江水飞瀑: ['The falls', 'ရေတံခွန်'], 热气球起飞场: ['Balloon field', 'မီးပုံးပျံကွင်း'], 木屋村庄: ['Village', 'ရွာ'],
  俯瞰全景: ['From above', 'အပေါ်စီးမှ'], 乘热气球: ['Balloon ride', 'မီးပုံးပျံစီး'], 马车跟随: ['Ride a cart', 'လှည်းစီး'], 第一人称: ['Walk', 'လမ်းလျှောက်'], 跟随僧侣: ['Follow a monk', 'ရဟန်းနောက်လိုက်'],
  截图与模型: ['Images and models', 'ပုံနှင့် မော်ဒယ်'], '4K 截图': ['4K image', '4K ပုံ'], '8K 截图': ['8K image', '8K ပုံ'], '阿南达寺 GLB': ['Ananda GLB', 'အာနန္ဒာ GLB'], '热气球 GLB': ['Balloons GLB', 'မီးပုံးပျံ GLB'], '整个沙盘 GLB': ['Whole diorama GLB', 'အားလုံး GLB'],
  时间: ['Time', 'အချိန်'], 凌晨: ['Dawn', 'အရုဏ်'], 上午: ['Morning', 'နံနက်'], 正午: ['Noon', 'မွန်းတည့်'], 下午: ['Afternoon', 'နေ့လယ်'], 黄昏: ['Dusk', 'ညနေ'], 入夜: ['Evening', 'ညဦး'], 深夜: ['Midnight', 'သန်းခေါင်'], 流速: ['Speed', 'အမြန်နှုန်း'],
  放飞: ['Launch', 'လွှတ်'], 跟随升空: ['Fly along', 'လိုက်ပျံ'], 点灯: ['Lamps', 'မီးထွန်း'], 漫步: ['Walk', 'လမ်းလျှောက်'], 旋转: ['Rotate', 'လှည့်'], 电影: ['Film', 'ရုပ်ရှင်'], 导览: ['Guide', 'လမ်းညွှန်'],
  截图: ['Save', 'သိမ်း'], 全屏: ['Full screen', 'အပြည့်'], 复位: ['Home', 'မူလ'],
};
// hover titles and screen-reader labels: [selector, attribute, zh, en, my]
const ATTRS = [
  ['#stage', 'aria-label', '蒲甘阿南达寺 3D 体素沙盘', '3D voxel diorama of Ananda Temple, Bagan', 'ပုဂံ အာနန္ဒာဘုရား 3D ပုံစံငယ်'],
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
  ['[data-k="w"]', 'aria-label', '前进', 'Forward', 'ရှေ့သို့'],
  ['[data-k="s"]', 'aria-label', '后退', 'Back', 'နောက်သို့'],
  ['[data-k="a"]', 'aria-label', '左移', 'Left', 'ဘယ်သို့'],
  ['[data-k="d"]', 'aria-label', '右移', 'Right', 'ညာသို့'],
];

/** western digits to Burmese ones */
export const myNum = (s) => String(s).replace(/\d/g, (d) => '၀၁၂၃၄၅၆၇၈၉'[d]);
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
    localStorage.setItem('bagan-lang', lang);
  } catch (e) { /* private mode */ }
  applyLang();
}

applyLang(); // before the scene loads, so the curtain already speaks the right language
