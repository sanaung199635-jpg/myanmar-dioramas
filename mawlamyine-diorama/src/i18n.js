// Chinese / English / Burmese interface, one language on screen at a time. Elements
// that carry text name their Chinese label in data-t; everything else goes through tr().
const ORDER = ['zh', 'en', 'my'];
const NAME = { zh: '中文', en: 'EN', my: 'မြန်မာ' };
const HTML_LANG = { zh: 'zh-CN', en: 'en', my: 'my' };
const TITLE = {
  zh: '毛淡棉 · 孟邦首府 | 缅甸微缩景观',
  en: 'Mawlamyine · Capital of Mon State | Mini Myanmar',
  my: 'မော်လမြိုင် · မွန်ပြည်နယ် မြို့တော် | မြန်မာ ပုံစံငယ်',
};
// zh: [English, Burmese, Thai]
const WORDS = {
  '缅甸微缩景观 · 毛淡棉': ['Mini Myanmar · Mawlamyine', 'မြန်မာ ပုံစံငယ် · မော်လမြိုင်'],
  '毛淡棉 · 孟邦首府': ['Mawlamyine · Capital of Mon State', 'မော်လမြိုင် · မွန်ပြည်နယ် မြို့တော်'],
  '正在搭建沙盘…': ['Building the diorama…', 'ပုံစံငယ်ကို တည်ဆောက်နေသည်…'],
  流畅: ['Smooth', 'မြန်'], 标准: ['Standard', 'ပုံမှန်'], 高清: ['HD', 'HD', 'HD'], 极致: ['Ultra', 'အမြင့်ဆုံး'],
  天气: ['Weather', 'ရာသီဥတု'], 晴天: ['Clear', 'နေသာ'], 多云: ['Cloudy', 'တိမ်ထူ'], 晨雾: ['Mist', 'မြူ'],
  小雨: ['Drizzle', 'မိုးဖွဲ'], 大雨: ['Rain', 'မိုးသည်း'], 雷暴: ['Storm', 'မိုးကြိုး'], 下雪: ['Snow', 'နှင်းကျ'],
  大风: ['Gale', 'လေပြင်း'], 下雨: ['Rain', 'မိုးရွာ'],
  风力大小: ['Wind', 'လေအား'], 云量: ['Cloud', 'တိမ်'],
  '天气会慢慢过渡；白天雨停后会出现彩虹。': ['Weather changes gradually; after daytime rain a rainbow appears.', 'ရာသီဥတု တဖြည်းဖြည်း ပြောင်းသည်။ နေ့ခင်း မိုးတိတ်လျှင် သက်တံ ထွက်သည်။'],
  关闭: ['Off', 'ပိတ်'], 小雪: ['Light', 'အနည်းငယ်'], 中雪: ['Medium', 'အလယ်'], 大雪: ['Heavy', 'သည်းထန်'], 暴雪: ['Blizzard', 'နှင်းမုန်တိုင်း'],
  降雪量: ['Amount', 'ပမာဏ'], 雪花大小: ['Flake size', 'နှင်းပွင့်'], 下落速度: ['Fall speed', 'ကျနှုန်း'],
  积雪厚度: ['Depth', 'အထူ'], 融化速度: ['Melting', 'အရည်ပျော်'],
  '积雪只落在露天处，屋檐下没有；行人和车辆会留下脚印与车辙。': ['Snow settles only where the sky can reach, never under eaves; people and vehicles leave footprints and tyre tracks.', 'နှင်းသည် ကောင်းကင်ပွင့်ရာတွင်သာ စုသည်၊ အမိုးအောက်တွင် မစုပါ။ လူနှင့်ယာဉ်များ ခြေရာ၊ ဘီးရာ ချန်ခဲ့သည်။'],
  萨尔温江: ['Thanlwin River', 'သံလွင်မြစ်'], 河流: ['River', 'မြစ်'], 旱季: ['Dry', 'နွေ'], 常水位: ['Normal', 'ပုံမှန်'], 雨季: ['Monsoon', 'မိုးရာသီ'],
  水位: ['Level', 'ရေမျက်နှာ'], 流速: ['Flow', 'စီးနှုန်း'], 清澈度: ['Clarity', 'ကြည်လင်မှု'],
  '点击河面会荡起涟漪。': ['Click the river to make ripples.', 'မြစ်ပြင်ကို နှိပ်လျှင် လှိုင်းဂယက် ထသည်။'],
  驾驶: ['Drive', 'မောင်း'], 驾驶三轮车: ['Drive a tuk-tuk', 'သုံးဘီးကား မောင်းရန်'], 自己驾驶: ['Drive it myself', 'ကိုယ်တိုင်မောင်း'],
  城市环游: ['City loop', 'မြို့ပတ်'], 夜市之旅: ['Night market', 'ညဈေး'], 山顶日落: ['Hilltop sunset', 'တောင်ထိပ်နေဝင်'],
  跨江过桥: ['Over the bridge', 'တံတားဖြတ်', 'Over the bridge'], 夜游全城: ['Night cruise', 'ညမြို့ပတ်'],
  'W/S 油门与倒车 · A/D 转向 · 空格 刹车 · F 车灯 · C 视角 · Esc 下车。缅甸靠右行驶；过江只能走大桥。': ['W/S drive and reverse · A/D steer · Space brake · F lamps · C camera · Esc get out. Myanmar drives on the right; the bridge is the only way across the river.', 'W/S မောင်း၊ နောက်ဆုတ် · A/D ကွေ့ · Space ဘရိတ် · F မီး · C ကင်မရာ · Esc ဆင်း။ မြန်မာတွင် ညာဘက်မောင်းသည်။ မြစ်ကူးရန် တံတားတစ်ခုတည်းသာ ရှိသည်။'],
  'W/S 油门与倒车 · A/D 转向 · 空格 刹车': ['W/S drive · A/D steer · Space brake', 'W/S မောင်း · A/D ကွေ့ · Space ဘရိတ်'],
  车灯: ['Lamps', 'မီး'], 视角: ['Camera', 'ကင်မရာ'], 下车: ['Get out', 'ဆင်း'], 刹车: ['Brake', 'ဘရိတ်'], 油门: ['Go', 'မောင်း'],
  泼水节: ['Thingyan', 'သင်္ကြန်'], 开始泼水节: ['Water festival', 'သင်္ကြန်ပွဲ'], 下一个节目: ['Next act', 'နောက်အစီအစဉ်'],
  夜市: ['Market', 'ညဈေး'], 夜市开张: ['Open the market', 'ညဈေးဖွင့်'], 敲寺钟: ['Temple gong', 'ခေါင်းလောင်း'],
  '缅历新年（四月）：街边的泼水台、舞台上的传统舞蹈和长鼓队。夜市每天 18:30 自动开张。': ['Myanmar New Year in April: splashing stands along the avenue, dancers and long drums on the stage. The night market opens by itself at 18:30.', 'ဧပြီလ မြန်မာနှစ်သစ်- လမ်းဘေး ရေကစားမဏ္ဍပ်၊ စင်ပေါ်တွင် ရိုးရာအကနှင့် အိုးစည်ဗုံ။ ညဈေးသည် ၁၈:၃၀ တွင် အလိုအလျောက် ဖွင့်သည်။'],
  声音: ['Sound', 'အသံ'], 总音量: ['Volume', 'အသံအား'], 城市街声: ['Street', 'လမ်း'], 河流鸟虫: ['Nature', 'သဘာဝ'],
  寺院钟声: ['Temple', 'ဘုရား'], 风雨雷声: ['Weather', 'မိုးလေ'], 节日音乐: ['Music', 'ဂီတ'], 引擎: ['Engine', 'အင်ဂျင်'], 静音: ['Mute', 'အသံပိတ်'],
  '声音有方位：靠近金塔听见风铃，靠近夜市听见人声和音乐。': ['Sound has a place: near the pagoda you hear its bells, near the market its crowd and music.', 'အသံများ နေရာရှိသည်- ဘုရားနားတွင် ဆည်းလည်းသံ၊ ညဈေးနားတွင် လူသံနှင့် ဂီတ။'],
  漫游: ['Views', 'ရှုခင်း'], 俯瞰全景: ['From above', 'အပေါ်စီး'], 神鹅环岛: ['Hintha roundabout', 'ဟင်္သာ အဝိုင်း'],
  萨尔温江大桥: ['Thanlwin Bridge', 'သံလွင်တံတား'], 对岸莫塔马: ['Mottama', 'မုတ္တမ'], 吉丹兰佛塔: ['Kyaikthanlan', 'ကျိုက်သံလန်'],
  朝圣长廊: ['Covered stairway', 'စောင်းတန်း'], 毛淡棉大市场: ['Zeigyi market', 'ဈေးကြီး'], 滨江夜市: ['Strand night market', 'ကမ်းနား ညဈေး'],
  酒店与商场: ['Hotels & plaza', 'ဟိုတယ်နှင့် ပလာဇာ'], 乌兹纳佛塔: ['U Zina Pagoda', 'ဦးဇိနဘုရား'],
  比卢岛渡口: ['Bilu ferry', 'ဘီလူးကျွန်း ကူးတို့'], 洗发岛: ['Shampoo Island', 'ခေါင်းဆေးကျွန်း'],
  河畔人家: ['Riverside', 'မြစ်ကမ်း'], 街头视角: ['Street level', 'လမ်းမပေါ်'], 透视镜头: ['Perspective', 'ရှုထောင့်'], 自动旋转: ['Auto rotate', 'အလိုအလျောက်လှည့်'],
  电影: ['Film', 'ရုပ်ရှင်'], 导览: ['Guide', 'လမ်းညွှန်'], 截图: ['Save', 'သိမ်း'], 全屏: ['Full screen', 'အပြည့်'], 复位: ['Reset', 'မူလ'],
  截图与模型: ['Images & models', 'ပုံနှင့် မော်ဒယ်'], '4K 截图': ['4K image', '4K ပုံ'], '8K 截图': ['8K image', '8K ပုံ'],
  '神鹅地标 GLB': ['Landmark GLB', 'အထိမ်းအမှတ် GLB'], '吉丹兰佛塔 GLB': ['Pagoda GLB', 'ဘုရား GLB'], '萨尔温江大桥 GLB': ['Bridge GLB', 'တံတား GLB'],
  '整个沙盘 GLB': ['Whole diorama GLB', 'ပုံစံငယ်တစ်ခုလုံး GLB'],
  '截图按当前画面分块渲染；设置会自动保存在本机。': ['Images are rendered in tiles from the current view; settings are saved on this device.', 'ပုံများကို လက်ရှိမြင်ကွင်းမှ အပိုင်းလိုက် ဖော်သည်။ ဆက်တင်များ ဤစက်တွင် သိမ်းသည်။'],
  时间: ['Time', 'အချိန်'], 黎明: ['Daybreak', 'မိုးသောက်'], 日出: ['Sunrise', 'နေထွက်'], 正午: ['Noon', 'မွန်းတည့်'],
  黄昏: ['Dusk', 'ဆည်းဆာ'], 夜晚: ['Night', 'ည'], 深夜: ['Midnight', 'သန်းခေါင်'], 时间流速: ['Time speed', 'အချိန်နှုန်း'],
  白天: ['Day', 'နေ့'], 日落: ['Sunset', 'နေဝင်'],
  '拖动旋转 360°': ['Drag to turn 360°', '၃၆၀° လှည့်ရန် ဆွဲပါ'],
};
// hover titles and screen-reader labels: [selector, attribute, zh, en, my, th]
const ATTRS = [
  ['#stage', 'aria-label', '毛淡棉 3D 微缩城市沙盘', '3D miniature city of Mawlamyine', 'မော်လမြိုင် 3D ပုံစံငယ်မြို့'],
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
  ['#wheel', 'aria-label', '方向盘', 'Steering wheel', 'စတီယာရင်'],
];

/** western digits to Burmese ones */
export const myNum = (s) => String(s).replace(/\d/g, (d) => '၀၁၂၃၄၅၆၇၈၉'[d]);
export let lang = 'zh';
try {
  const s = localStorage.getItem('mawlamyine-lang');
  if (ORDER.includes(s)) lang = s;
} catch (e) { /* private mode */ }

/** the text for the current language from a [zh, en, my] array */
export const tr = (t) => t[ORDER.indexOf(lang)] ?? t[1] ?? t[0];
export const LANGS = ORDER;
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
    localStorage.setItem('mawlamyine-lang', lang);
  } catch (e) { /* private mode */ }
  applyLang();
}

applyLang(); // before the scene loads, so the curtain already speaks the right language
