// Chinese / Burmese / English interface, one language on screen at a time. Elements that
// carry text name their Chinese label in data-t; everything else goes through tr().
const ORDER = ['zh', 'en', 'my'];
const NAME = { zh: '中文', en: 'EN', my: 'မြန်မာ' };
const HTML_LANG = { zh: 'zh-CN', en: 'en', my: 'my' };
const TITLE = {
  zh: '翡翠群岛 · 安达曼之珠 | 丹老微缩景观',
  en: 'Myeik Archipelago · Pearl of the Andaman | Mini Myanmar',
  my: 'မြိတ်ကျွန်းစု · အန္ဒမန်၏ ပုလဲ',
};
// zh: [English, Burmese]
const WORDS = {
  '缅甸微缩景观 · 丹老': ['MINI MYANMAR · MYEIK', 'မြန်မာပုံစံငယ် · မြိတ်'], '翡翠群岛 · 安达曼之珠': ['Myeik Archipelago', 'မြိတ်ကျွန်းစု'], '正在搭建沙盘…': ['Building the diorama…', 'ပုံစံငယ်ကို တည်ဆောက်နေသည်…'],
  日出: ['Sunrise', 'နေထွက်'], 白天: ['Day', 'နေ့ခင်း'], 日落: ['Sunset', 'နေဝင်'], 夜晚: ['Night', 'ည'],
  黎明: ['Dawn', 'အရုဏ်'], 正午: ['Noon', 'မွန်းတည့်'], 深夜: ['Late night', 'ညဉ့်နက်'], 时间: ['Time', 'အချိန်'], 流速: ['Speed', 'အမြန်နှုန်း'],
  天气: ['Weather', 'ရာသီဥတု'], 晴天: ['Clear', 'နေသာ'], 多云: ['Cloudy', 'တိမ်ထူ'], 海雾: ['Sea fog', 'ပင်လယ်မြူ'], 小雨: ['Rain', 'မိုးဖွဲ'], 雷雨: ['Thunder', 'မိုးကြိုး'], 暴风雨: ['Tempest', 'မုန်တိုင်း'],
  彩虹: ['Rainbow', 'သက်တံ'], 下雪: ['Snow', 'နှင်းကျ'], 下雨: ['Rain', 'မိုးရွာ'], 海风: ['Sea wind', 'ပင်လယ်လေ'], 海风强度: ['Wind', 'လေအား'],
  关闭: ['Off', 'ပိတ်'], 小雪: ['Light', 'အနည်းငယ်'], 中雪: ['Medium', 'အသင့်'], 暴雪: ['Blizzard', 'မုန်တိုင်း'],
  降雪密度: ['Snowfall', 'နှင်းအသိပ်'], 积雪厚度: ['Depth', 'နှင်းအထူ'], 浮冰数量: ['Ice floes', 'ရေခဲပြင်'],
  '雪景是幻想玩法，热带的丹老从不下雪': ['Snow is a fantasy here: tropical Myeik never sees any', 'နှင်းသည် စိတ်ကူးယဉ်သာ ဖြစ်ပြီး မြိတ်တွင် နှင်းမကျပါ'],
  海洋: ['Sea', 'ပင်လယ်'], 浅海: ['Shallow', 'ရေတိမ်'], 翡翠海: ['Emerald', 'မြနီလာ'], 深蓝海: ['Deep blue', 'အပြာရင့်'],
  海水透明度: ['Clarity', 'ရေကြည်မှု'], 海浪高度: ['Waves', 'လှိုင်း'], 潮汐高度: ['Tide range', 'ဒီရေအမြင့်'], 潮汐速度: ['Tide speed', 'ဒီရေနှုန်း'],
  自动潮汐: ['Auto', 'အလိုအလျောက်'], 涨潮: ['High tide', 'ဒီရေတက်'], 退潮: ['Low tide', 'ဒီရေကျ'], 暂停: ['Pause', 'ရပ်'],
  '点击海面会泛起涟漪，鱼群会四散游开': ['Tap the water: ripples spread and the fish scatter', 'ရေပြင်ကို နှိပ်လျှင် လှိုင်းဂယက်ထ၍ ငါးများ ပြေးကြသည်'],
  荧光海: ['Glow sea', 'အလင်းပင်လယ်'], 开启荧光海: ['Glowing sea on', 'အလင်းပင်လယ် ဖွင့်'], 荧光强度: ['Glow', 'အလင်း'], 发光范围: ['Reach', 'အကျယ်'], 粒子数量: ['Sparks', 'အမှုန်'],
  海水颜色: ['Colour', 'အရောင်'], 冰蓝: ['Ice blue', 'ရေခဲပြာ'], 月白: ['Moon', 'လရောင်'], 翠绿: ['Green', 'စိမ်း'], 星紫: ['Violet', 'ခရမ်း'],
  游船: ['Boats', 'လှေ'], 驾驶小船: ['Drive a boat', 'လှေမောင်း'], 帆船旅行: ['Sailing trip', 'ရွက်လှေခရီး'], 环岛游览: ['Island tour', 'ကျွန်းပတ်'], 出海捕鱼: ['Go fishing', 'ငါးဖမ်းထွက်'], 返回码头: ['Back to port', 'ဆိပ်ကမ်းပြန်'],
  '驾驶：WASD 或摇杆，空格停船；点击任意船只可跟随': ['Steer with WASD or the stick, Space to stop; tap any boat to follow it', 'WASD သို့မဟုတ် လက်တံဖြင့် မောင်းပါ၊ လှေကို နှိပ်၍ နောက်လိုက်နိုင်သည်'],
  捕鱼: ['Fishing', 'ငါးဖမ်း'], 潜水: ['Dive', 'ရေငုပ်'], 珍珠: ['Pearls', 'ပုလဲ'], 海豚: ['Dolphins', 'လင်းပိုင်'], 海龟: ['Turtles', 'လိပ်'],
  打开贝壳: ['Open a shell', 'ခရုဖွင့်'], 采集珍珠: ['Collect', 'ပုလဲယူ'], 珍珠收藏: ['Collection', 'စုဆောင်းမှု'], 潜水观察: ['Dive to see', 'ငုပ်ကြည့်'],
  探索: ['Explore', 'လှည့်လည်'], 珊瑚礁: ['Coral reef', 'သန္တာ'], 海岛: ['Islands', 'ကျွန်းများ'], 海滩: ['Beach', 'ကမ်းခြေ'], 海鲜市场: ['Fish market', 'ငါးဈေး'],
  鸟瞰: ['Bird view', 'အပေါ်စီး'], 海洋剖面: ['Cross-section', 'ဖြတ်ပိုင်း'], 灯塔顶: ['Lighthouse top', 'မီးပြတိုက်ထိပ်'], 海滩漫步: ['Beach walk', 'ကမ်းခြေလမ်းလျှောက်'],
  跟随鲸鲨: ['Whale shark', 'ဝေလငါးမန်း'], 跟随海龟: ['Follow a turtle', 'လိပ်နောက်လိုက်'],
  旋转: ['Rotate', 'လှည့်'], 电影: ['Film', 'ရုပ်ရှင်'], 截图: ['Capture', 'ဓာတ်ပုံ'], 截图与模型: ['Images and models', 'ဓာတ်ပုံနှင့် မော်ဒယ်'], 全屏: ['Full', 'အပြည့်'], 复位: ['Reset', 'မူလ'],
  环境音: ['Sound', 'အသံ'], 总音量: ['Volume', 'အသံ'], 海浪: ['Surf', 'လှိုင်းသံ'], 自然: ['Nature', 'သဘာဝ'], 渔港: ['Harbour', 'ဆိပ်ကမ်း'], 风雨: ['Weather', 'မိုးလေ'], 静音: ['Mute', 'အသံပိတ်'],
  '4K 截图': ['4K image', '4K ဓာတ်ပုံ'], '8K 截图': ['8K image', '8K ဓာတ်ပုံ'], '灯塔 GLB': ['Lighthouse GLB', 'မီးပြတိုက် GLB'], '市场 GLB': ['Market GLB', 'ဈေး GLB'], '渔船 GLB': ['Boat GLB', 'လှေ GLB'],
  '珍珠养殖场 GLB': ['Pearl farm GLB', 'ပုလဲခြံ GLB'], '整个沙盘 GLB': ['Whole scene', 'အပြည့် GLB'],
  低: ['Low', 'နိမ့်'], 中: ['Mid', 'လတ်'], 高: ['High', 'မြင့်'], 极致: ['Ultra', 'အမြင့်ဆုံး'],
};
// hover titles and screen-reader labels: [selector, attribute, zh, en, my]
const ATTRS = [
  ['#stage', 'aria-label', '丹老群岛 3D 体素沙盘', '3D voxel diorama of the Myeik Archipelago', 'မြိတ်ကျွန်းစု 3D ပုံစံငယ်'],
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
  ['#stick', 'aria-label', '摇杆', 'Joystick', 'လက်တံ'],
  ['[data-k="up"]', 'aria-label', '上浮', 'Rise', 'အပေါ်တက်'],
  ['[data-k="down"]', 'aria-label', '下潜', 'Sink', 'အောက်ဆင်း'],
  ['#padE', 'aria-label', '互动', 'Interact', 'ထိတွေ့'],
];

export let lang = 'zh';
try {
  const s = localStorage.getItem('myeik-lang');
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
    localStorage.setItem('myeik-lang', lang);
  } catch (e) { /* private mode */ }
  applyLang();
}

applyLang(); // before the scene loads, so the curtain already speaks the right language
