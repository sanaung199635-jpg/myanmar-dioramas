// Chinese / Burmese / English interface, one language on screen at a time. Elements that
// carry text name their Chinese label in data-t; everything else goes through tr().
const ORDER = ['zh', 'en', 'my'];
const NAME = { zh: '中文', en: 'EN', my: 'မြန်မာ' };
const HTML_LANG = { zh: 'zh-CN', en: 'en', my: 'my' };
const TITLE = {
  zh: '密支那 · 双江交汇之城 | 缅甸微缩景观',
  en: 'Myitkyina · Where Two Rivers Meet | Mini Myanmar',
  my: 'မြစ်ကြီးနား · မြစ်ဆုံမြို့',
};
// zh: [English, Burmese]
const WORDS = {
  '缅甸微缩景观 · 密支那': ['MINI MYANMAR · MYITKYINA', 'မြန်မာပုံစံငယ် · မြစ်ကြီးနား'],
  '双江交汇 · 翡翠之乡': ['Where Two Rivers Meet', 'မြစ်ဆုံမြို့ · ကျောက်စိမ်းမြေ'],
  '正在搭建沙盘…': ['Building the diorama…', 'ပုံစံငယ်ကို တည်ဆောက်နေသည်…'],
  '低': ['Low', 'နိမ့်'],
  '中': ['Mid', 'လတ်'],
  '高': ['High', 'မြင့်'],
  '极致': ['Ultra', 'အမြင့်ဆုံး'],
  '日出': ['Sunrise', 'နေထွက်'],
  '白天': ['Day', 'နေ့ခင်း'],
  '日落': ['Sunset', 'နေဝင်'],
  '夜晚': ['Night', 'ည'],
  '黎明': ['Dawn', 'အရုဏ်'],
  '正午': ['Noon', 'မွန်းတည့်'],
  '深夜': ['Late night', 'ညဉ့်နက်'],
  '时间': ['Time', 'အချိန်'],
  '流速': ['Speed', 'အမြန်နှုန်း'],
  '天气': ['Weather', 'ရာသီဥတု'],
  '晴天': ['Clear', 'နေသာ'],
  '多云': ['Cloudy', 'တိမ်ထူ'],
  '山雾': ['Mist', 'မြူ'],
  '小雨': ['Rain', 'မိုးဖွဲ'],
  '雷雨': ['Storm', 'မိုးကြိုး'],
  '下雪': ['Snow', 'နှင်းကျ'],
  '云海': ['Cloud sea', 'တိမ်ပင်လယ်'],
  '彩虹': ['Rainbow', 'သက်တံ'],
  '山风': ['Wind', 'တောင်လေ'],
  '风力': ['Wind', 'လေအား'],
  '停雪': ['Stop', 'ရပ်'],
  '小雪': ['Light', 'အနည်းငယ်'],
  '中雪': ['Medium', 'အသင့်'],
  '暴雪': ['Blizzard', 'မုန်တိုင်း'],
  '积雪区域': ['Where it settles', 'နှင်းဖုံးမည့်နေရာ'],
  '雪山': ['Snow peak', 'နှင်းတောင်'],
  '森林': ['Forest', 'တော'],
  '城市': ['Town', 'မြို့'],
  '降雪密度': ['Snowfall', 'နှင်းအသိပ်'],
  '积雪厚度': ['Depth', 'နှင်းအထူ'],
  '雪停后低处慢慢融化，雪山保持白色': ['When it stops, the lowlands melt and the peaks stay white', 'နှင်းရပ်လျှင် ချိုင့်ဝှမ်းတွင် အရည်ပျော်၍ တောင်ထိပ် ဖြူနေဆဲ'],
  '季节': ['Season', 'ရာသီ'],
  '随天气': ['Weather', 'ရာသီဥတုအလိုက်'],
  '旱季': ['Dry', 'နွေ'],
  '雨季': ['Rainy', 'မိုး'],
  '江水水位': ['Water level', 'ရေအမြင့်'],
  '旱季露出卵石滩，雨季江水上涨，变成茶色': ['Dry season shows the shingle; the rains bring the river up, brown as tea', 'နွေတွင် ကျောက်စရစ်သောင် ပေါ်၍ မိုးတွင် ရေတက်ကာ လက်ဖက်ရည်ရောင် ဖြစ်သည်'],
  '江水': ['River', 'မြစ်'],
  '江水颜色': ['Colour', 'အရောင်'],
  '双色': ['Two', 'နှစ်ရောင်'],
  '翡翠': ['Jade', 'ကျောက်စိမ်း'],
  '蓝绿': ['Blue', 'အပြာ'],
  '清澈': ['Clear', 'ကြည်'],
  '透明度': ['Clarity', 'အကြည်'],
  '波纹': ['Ripples', 'လှိုင်းဂယက်'],
  '水雾': ['Mist', 'ရေမြူ'],
  '水位': ['Level', 'ရေအမြင့်'],
  '点击江面泛起涟漪，点击交汇处从正上方俯瞰': ['Tap the water for ripples; tap the confluence to look straight down', 'ရေပြင်ကို နှိပ်လျှင် ဂယက်ထ၍ မြစ်ဆုံကို နှိပ်လျှင် အပေါ်စီးမှ ကြည့်နိုင်သည်'],
  '河灯': ['Lanterns', 'မီးပုံး'],
  '放河灯': ['River lanterns', 'ရေမျောမီးပုံး'],
  '写下愿望': ['Your wish', 'ဆုတောင်း'],
  '放一盏': ['Float one', 'တစ်လုံး'],
  '连续放灯': ['One by one', 'ဆက်တိုက်'],
  '百灯齐放': ['A hundred', 'တစ်ရာ'],
  '清空河灯': ['Clear', 'ရှင်းရန်'],
  '河灯顺着江水漂向两江交汇处': ['The lanterns drift down to the confluence', 'မီးပုံးများ မြစ်ဆုံသို့ မျောပါသွားသည်'],
  '交汇处': ['Confluence', 'မြစ်ဆုံ'],
  '两江交汇': ['Confluence', 'မြစ်ဆုံ'],
  '目瑙': ['Manau', 'မနော'],
  '目瑙纵歌': ['Manau dance', 'မနောက'],
  '开始舞蹈': ['Dance', 'ကရန်'],
  '切换舞队': ['Next troupe', 'အဖွဲ့ပြောင်း'],
  '目瑙节': ['Festival', 'ပွဲတော်'],
  '夜间目瑙': ['Night festival', 'ညမနော'],
  '跟随领舞': ['Follow leader', 'ခေါင်းဆောင်နောက်'],
  '俯视舞队': ['From above', 'အပေါ်စီး'],
  '舞者人数': ['Dancers', 'ကချေသည်'],
  '点击任意舞者即可跟随': ['Tap any dancer to follow them', 'ကချေသည်ကို နှိပ်၍ နောက်လိုက်ပါ'],
  '挑选原石': ['Pick a stone', 'ကျောက်ကြမ်းရွေး'],
  '翡翠收藏': ['Collection', 'စုဆောင်းမှု'],
  '翡翠图鉴': ['Catalogue', 'အမျိုးအစားစာရင်း'],
  '翡翠市场': ['Jade market', 'ကျောက်စိမ်းဈေး'],
  '卵石': ['Pebbles', 'ကျောက်စရစ်'],
  '卵石滩': ['Shingle', 'ကျောက်စရစ်သောင်'],
  '走近卵石滩': ['Go closer', 'အနီးသွား'],
  '自然收藏': ['Nature', 'သဘာဝစုဆောင်းမှု'],
  '点击卵石把它捡起来，绿色的河石会放进翡翠收藏': ['Tap a pebble to pick it up; a green one goes to the jade collection', 'ကျောက်စရစ်ကို နှိပ်၍ ကောက်ပါ၊ အစိမ်းရောင်ကျောက်သည် ကျောက်စိမ်းစုဆောင်းမှုထဲ ရောက်မည်'],
  '火车': ['Train', 'ရထား'],
  '呼叫火车': ['Call it', 'ရထားခေါ်'],
  '跟随火车': ['Follow', 'နောက်လိုက်'],
  '火车站': ['Station', 'ဘူတာ'],
  '车头视角': ['From the engine', 'စက်ခေါင်းပေါ်မှ'],
  '动物': ['Animals', 'တိရစ္ဆာန်'],
  '大象': ['Elephant', 'ဆင်'],
  '水牛': ['Buffalo', 'ကျွဲ'],
  '赤麂': ['Barking deer', 'ဂျီ'],
  '野猪': ['Wild boar', 'တောဝက်'],
  '孔雀': ['Peafowl', 'ဒေါင်း'],
  '猕猴': ['Macaque', 'မျောက်'],
  '松鼠': ['Squirrel', 'ရှဉ့်'],
  '犀鸟': ['Hornbill', 'အောင်လောင်း'],
  '点击动物可以查看介绍并跟随': ['Tap an animal to read about it and follow it', 'တိရစ္ဆာန်ကို နှိပ်၍ ဖတ်ရှုပြီး နောက်လိုက်ပါ'],
  '探索': ['Explore', 'လှည့်လည်'],
  '目瑙广场': ['Manau ground', 'မနောကွင်း'],
  '克钦村寨': ['Village', 'ကချင်ရွာ'],
  '密支那城': ['Town', 'မြို့'],
  '观景台': ['Lookout', 'ရှုခင်းစင်'],
  '瀑布': ['Waterfall', 'ရေတံခွန်'],
  '吊桥': ['Rope bridge', 'ကြိုးတံတား'],
  '鸟瞰': ['Bird view', 'အပေါ်စီး'],
  '剖面': ['Cross-section', 'ဖြတ်ပိုင်း'],
  '城中漫步': ['Stroll', 'လမ်းလျှောက်'],
  '旋转': ['Rotate', 'လှည့်'],
  '电影': ['Film', 'ရုပ်ရှင်'],
  '截图': ['Capture', 'ဓာတ်ပုံ'],
  '截图与模型': ['Images and models', 'ဓာတ်ပုံနှင့် မော်ဒယ်'],
  '全屏': ['Full screen', 'အပြည့်'],
  '复位': ['Reset', 'မူလ'],
  '环境音': ['Sound', 'အသံ'],
  '总音量': ['Volume', 'အသံ'],
  '自然': ['Nature', 'သဘာဝ'],
  '城镇': ['Town', 'မြို့'],
  '鼓乐': ['Drums', 'ဗုံ'],
  '风雨': ['Weather', 'လေမိုး'],
  '静音': ['Mute', 'အသံပိတ်'],
  '4K 截图': ['4K image', '4K ဓာတ်ပုံ'],
  '8K 截图': ['8K image', '8K ဓာတ်ပုံ'],
  '示栋柱 GLB': ['Manau posts GLB', 'မနောတိုင် GLB'],
  '火车 GLB': ['Train GLB', 'ရထား GLB'],
  '长屋 GLB': ['Longhouse GLB', 'အိမ်ရှည် GLB'],
  '翡翠市场 GLB': ['Jade market GLB', 'ကျောက်စိမ်းဈေး GLB'],
  '整个沙盘 GLB': ['Whole scene', 'အပြည့် GLB'],
  '翡翠鉴赏': ['Jade viewer', 'ကျောက်စိမ်းကြည့်ရန်'],
  '换一块原石': ['New stone', 'ကျောက်အသစ်'],
  '手电照看': ['Torch', 'ဓာတ်မီး'],
  '转动观察': ['Turn', 'လှည့်'],
  '切开': ['Cut', 'ဖြတ်'],
  '抛光': ['Polish', 'ပွတ်'],
  '收藏': ['Keep', 'သိမ်း'],
  '光线': ['Light', 'အလင်း'],
  '拖动旋转，滚轮缩放，点击原石移动手电': ['Drag to turn, scroll to zoom, tap the stone to move the torch', 'ဆွဲ၍ လှည့်ပါ၊ လှိမ့်၍ ချဲ့ပါ၊ ကျောက်ကို နှိပ်၍ ဓာတ်မီး ရွှေ့ပါ'],
};
// hover titles and screen-reader labels: [selector, attribute, zh, en, my]
const ATTRS = [
  ['#stage', 'aria-label', '密支那 3D 体素沙盘', '3D voxel diorama of Myitkyina', 'မြစ်ကြီးနား 3D ပုံစံငယ်'],
  ['#fold', 'title', '收起或展开工具栏', 'Fold or unfold the tools', 'ခလုတ်တန်း ခေါက်ရန် / ဖြန့်ရန်'],
  ['#fold', 'aria-label', '收起或展开工具栏', 'Fold or unfold the tools', 'ခလုတ်တန်း ခေါက်ရန် / ဖြန့်ရန်'],
  ['.quality', 'aria-label', '画质', 'Quality', 'ရုပ်ပုံအရည်အသွေး'],
  ['#fps', 'title', '帧率', 'Frames per second', 'FPS'],
  ['#hide', 'title', '隐藏界面（H）', 'Hide the interface (H)', 'ခလုတ်များ ဖျောက်ရန် (H)'],
  ['#hide', 'aria-label', '隐藏界面', 'Hide the interface', 'ခလုတ်များ ဖျောက်ရန်'],
  ['#show', 'title', '显示界面（H）', 'Show the interface (H)', 'ခလုတ်များ ပြရန် (H)'],
  ['#show', 'aria-label', '显示界面', 'Show the interface', 'ခလုတ်များ ပြရန်'],
  ['#info .x', 'aria-label', '关闭', 'Close', 'ပိတ်ရန်'],
  ['#jade .x', 'aria-label', '关闭', 'Close', 'ပိတ်ရန်'],
  ['#play', 'title', '暂停 / 继续时间', 'Pause / resume time', 'အချိန် ရပ်ရန် / ဆက်ရန်'],
  ['#play', 'aria-label', '暂停或继续时间', 'Pause or resume time', 'အချိန် ရပ်ရန် သို့မဟုတ် ဆက်ရန်'],
  ['#now', 'title', '时间与流速', 'Time and speed', 'အချိန်နှင့် အမြန်နှုန်း'],
  ['#hour', 'aria-label', '时间', 'Time of day', 'အချိန်'],
  ['#speed', 'aria-label', '时间流速', 'Time speed', 'အချိန် အမြန်နှုန်း'],
  ['#dock', 'aria-label', '控制面板', 'Controls', 'ထိန်းချုပ်ခလုတ်များ'],
  ['#stick', 'aria-label', '摇杆', 'Joystick', 'လက်တံ'],
  ['#wish', 'placeholder', '例如：平安、健康', 'e.g. a safe journey', 'ဥပမာ - ကျန်းမာပါစေ'],
];

export let lang = 'zh';
try {
  const s = localStorage.getItem('myitkyina-lang');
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
    localStorage.setItem('myitkyina-lang', lang);
  } catch (e) { /* private mode */ }
  applyLang();
}

applyLang(); // before the scene loads, so the curtain already speaks the right language
