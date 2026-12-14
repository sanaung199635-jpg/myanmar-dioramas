// Chinese / Burmese / English interface, one language on screen at a time. Elements that
// carry text name their Chinese label in data-t; everything else goes through tr().
const ORDER = ['zh', 'en', 'my'];
const NAME = { zh: '中文', en: 'EN', my: 'မြန်မာ' };
const HTML_LANG = { zh: 'zh-CN', en: 'en', my: 'my' };
const TITLE = {
  zh: '曼苏寺 · 云端佛寺 | 腊戍微缩景观',
  en: 'Mansu Monastery in the Clouds · Mini Myanmar, Lashio',
  my: 'မန်ဆူရှမ်းကျောင်း · လားရှိုးမြို့ပုံစံငယ်',
};
// zh: [English, Burmese]
const WORDS = {
  '缅甸微缩景观 · 腊戍': ['MINI MYANMAR · LASHIO', 'မြန်မာပုံစံငယ် · လားရှိုးမြို့'], '曼苏寺 · 云端佛寺': ['Mansu Monastery', 'မန်ဆူရှမ်းကျောင်း'], '正在搭建沙盘…': ['Building the diorama…', 'ပုံစံငယ်ကို တည်ဆောက်နေသည်…'],
  日出: ['Sunrise', 'နေထွက်ချိန်'], 白天: ['Day', 'နေ့ခင်း'], 日落: ['Sunset', 'နေဝင်ချိန်'], 夜晚: ['Night', 'ညအချိန်'],
  清晨: ['Dawn', 'အရုဏ်'], 正午: ['Noon', 'မွန်းတည့်'], 黄昏: ['Dusk', 'ဆည်းဆာ'], 深夜: ['Late night', 'ညဉ့်နက်'],
  天气: ['Weather', 'ရာသီဥတု'], 下雪: ['Snow', 'နှင်းကျ'], 下雨: ['Rain', 'မိုးရွာ'], 晨雾: ['Mist', 'မြူဆိုင်း'], 云海: ['Cloud sea', 'တိမ်ပင်လယ်'], 彩虹: ['Rainbow', 'သက်တံ'],
  晴天: ['Clear', 'နေသာ'], 多云: ['Cloudy', 'တိမ်ထူ'], 小雨: ['Light rain', 'မိုးဖွဲ'], 雷雨: ['Storm', 'မိုးကြိုးမုန်တိုင်း'], 山风: ['Wind', 'တောင်လေ'],
  云雾: ['Mist and cloud', 'မြူနှင့် တိမ်'], 关闭云雾: ['No mist', 'မြူမရှိ'], 轻薄晨雾: ['Light mist', 'မြူပါး'], 山间浓雾: ['Dense mist', 'မြူထူ'], 云海模式: ['Sea of cloud', 'တိမ်ပင်လယ်'],
  云雾密度: ['Density', 'မြူအသိပ်'], 云层高度: ['Height', 'တိမ်အမြင့်'], 云雾速度: ['Drift', 'ရွေ့နှုန်း'],
  关闭: ['Off', 'ပိတ်'], 小雪: ['Light', 'အနည်းငယ်'], 中雪: ['Medium', 'အသင့်'], 暴雪: ['Blizzard', 'သည်းထန်'],
  风力大小: ['Wind', 'လေအား'], 积雪厚度: ['Depth', 'နှင်းအထူ'], 降雪密度: ['Snowfall', 'နှင်းအသိပ်'], 雪花尺寸: ['Flake size', 'နှင်းပွင့်အရွယ်'], 积雪速度: ['Build-up', 'နှင်းစုနှုန်း'],
  '雪景是幻想玩法，腊戍实际很少见雪': ['Snow is a fantasy here, not the real climate of Lashio', 'နှင်းသည် စိတ်ကူးယဉ်ဖြစ်ပြီး လားရှိုး၏ တကယ့်ရာသီဥတု မဟုတ်ပါ'],
  森林: ['Forest', 'သစ်တော'], 瀑布: ['Falls', 'ရေတံခွန်'], 萤火虫: ['Fireflies', 'ပိုးစုန်းကြူး'], 铜钟: ['Bell', 'ခေါင်းလောင်း'], 冥想: ['Meditate', 'တရားထိုင်ခြင်း'],
  环境音: ['Sound', 'သဘာဝအသံ'], 漫游: ['Explore', 'လှည့်လည်'], 旋转: ['Rotate', 'လှည့်'], 电影: ['Film', 'ရုပ်ရှင်'], 截图: ['Capture', 'ဓာတ်ပုံ'], 截图与模型: ['Images and models', 'ဓာတ်ပုံနှင့် မော်ဒယ်'], 全屏: ['Full', 'အပြည့်'], 复位: ['Reset', 'မူလ'], 时间: ['Time', 'အချိန်'],
  森林漫步: ['Forest walk', 'တောလမ်းလျှောက်'], 跟随僧侣: ['Follow a monk', 'ရဟန်းနောက်လိုက်'], 山顶俯瞰: ['Summit view', 'တောင်ထိပ်ရှုခင်း'], 瀑布观景: ['Waterfall', 'ရေတံခွန်'], 佛殿内部: ['Inside the hall', 'ဘုရားဆောင်တွင်း'], 鸟瞰山谷: ['Bird view', 'အပေါ်စီးမြင်ကွင်း'], 环绕金塔: ['Circle the stupa', 'စေတီပတ်လည်'], 山脚村庄: ['Village', 'တောင်ခြေရွာ'],
  清晨森林: ['Morning forest', 'နံနက်သစ်တော'], 雨中寺庙: ['Temple in rain', 'မိုးထဲကျောင်း'], 夜晚萤火虫: ['Fireflies', 'ညပိုးစုန်းကြူး'], 雪山佛寺: ['Snowy temple', 'နှင်းတောင်ကျောင်း'], 云海日出: ['Cloud sunrise', 'တိမ်ပင်လယ်နေထွက်'],
  '5 分': ['5 min', '၅ မိနစ်'], '10 分': ['10 min', '၁၀ မိနစ်'], '15 分': ['15 min', '၁၅ မိနစ်'], '30 分': ['30 min', '၃၀ မိနစ်'], 循环: ['Endless', 'အဆုံးမဲ့'], 开始冥想: ['Begin', 'စတင်ရန်'],
  静音: ['Mute', 'အသံပိတ်'], 总音量: ['Volume', 'အသံ'], 寺庙: ['Temple', 'ကျောင်း'], 流水: ['Water', 'ရေစီးသံ'], 林间: ['Forest', 'သစ်တော'], 风雨: ['Weather', 'မိုးလေ'], 村庄: ['Village', 'ရွာ'],
  '曼苏寺 GLB': ['Temple GLB', 'ကျောင်း GLB'], '僧舍 GLB': ['Lodge GLB', 'သံဃာ့ဆောင် GLB'], '钟亭 GLB': ['Bell GLB', 'ခေါင်းလောင်းစင် GLB'], '山门 GLB': ['Gate GLB', 'မုခ်ဦး GLB'], '观景亭 GLB': ['Pavilion GLB', 'ရှုခင်းဆောင် GLB'], '高脚屋 GLB': ['House GLB', 'အိမ် GLB'], '木桥 GLB': ['Bridge GLB', 'တံတား GLB'], '整个沙盘 GLB': ['Whole scene', 'အပြည့် GLB'], '4K 截图': ['4K image', '4K ဓာတ်ပုံ'], '8K 截图': ['8K image', '8K ဓာတ်ပုံ'],
  低: ['Low', 'နိမ့်'], 中: ['Mid', 'လတ်'], 高: ['High', 'မြင့်'], 极致: ['Ultra', 'အမြင့်ဆုံး'],
  流速: ['Speed', 'အမြန်နှုန်း'],
};
// hover titles and screen-reader labels: [selector, attribute, zh, en, my]
const ATTRS = [
  ['#stage', 'aria-label', '腊戍曼苏寺 3D 体素沙盘', '3D voxel diorama of Mansu Monastery, Lashio', 'လားရှိုးမြို့ မန်ဆူကျောင်း 3D ပုံစံငယ်'],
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
  const s = localStorage.getItem('lashio-lang');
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
    localStorage.setItem('lashio-lang', lang);
  } catch (e) { /* private mode */ }
  applyLang();
}

applyLang(); // before the scene loads, so the curtain already speaks the right language
