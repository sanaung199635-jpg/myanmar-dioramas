// Chinese / English / Burmese / Thai interface, one language on screen at a time. Elements
// that carry text name their Chinese label in data-t; everything else goes through tr().
const ORDER = ['zh', 'en', 'my'];
const NAME = { zh: '中文', en: 'EN', my: 'မြန်မာ', th: 'ไทย' };
const HTML_LANG = { zh: 'zh-CN', en: 'en', my: 'my', th: 'th' };
const TITLE = {
  zh: '心形湖 · 钦邦边境 | 缅甸微缩景观',
  en: 'Rih Dil · Chin State border | Mini Myanmar',
  my: 'ရိဒ်ကန် · ချင်းပြည်နယ် နယ်စပ် | မြန်မာ ပုံစံငယ်',
};
// zh: [English, Burmese, Thai]
const WORDS = {
  '缅甸微缩景观 · 心形湖': ['Mini Myanmar · Rih Dil', 'မြန်မာ ပုံစံငယ် · ရိဒ်ကန်'],
  '心形湖 · 钦邦边境': ['Rih Dil · Chin State border', 'ရိဒ်ကန် · ချင်းပြည်နယ် နယ်စပ်'],
  提奥河: ['Tiau River', 'တီယိုမြစ်'], 犀鸟环岛: ['Hornbill', 'အောင်လောင်းငှက်'], 边境桥: ['Border bridge', 'နယ်စပ်တံတား'],
  对岸佐卡塔: ['Zokhawthar side', 'ဇိုခေါ်သာဘက်'], 心形湖: ['Rih Dil', 'ရိဒ်ကန်'], 湖边: ['Lakeside', 'ကန်ဘေး'], 上山阶梯: ['Hill stair', 'တောင်တက်လှေကား'],
  小镇教堂: ['Church', 'ဘုရားကျောင်း'], 山间瀑布: ['Waterfall', 'ရေတံခွန်'], 湖边日落: ['Lake sunset', 'ကန်ဘေး နေဝင်'],
  敲教堂钟: ['Church bell', 'ခေါင်းလောင်း'], 教堂钟声: ['Bells', 'ခေါင်းလောင်း'],
  '犀鸟地标 GLB': ['Landmark GLB', 'အထိမ်းအမှတ် GLB'], '心形湖 GLB': ['Lake GLB', 'ကန် GLB'], '边境桥 GLB': ['Bridge GLB', 'တံတား GLB'],
  'W/S 油门与倒车 · A/D 转向 · 空格 刹车 · F 车灯 · C 视角 · Esc 下车。缅甸靠右行驶，过桥后印度靠左。': ['W/S drive and reverse · A/D steer · Space brake · F lamps · C camera · Esc get out. Myanmar keeps right; across the bridge India keeps left.', 'W/S မောင်း/နောက်ဆုတ် · A/D လှည့် · Space ဘရိတ် · F မီး · C ကင်မရာ · Esc ဆင်း။ မြန်မာ ညာမောင်း၊ အိန္ဒိယ ဘယ်မောင်း။'],
  '声音有方位：靠近教堂听见钟声，靠近夜市听见人声和音乐。': ['Sound has a place: near the church you hear its bell, near the market its crowd and music.', 'အသံများ နေရာရှိသည်- ဘုရားကျောင်းနား ခေါင်းလောင်းသံ၊ ဈေးနား လူသံ။'],
  '大其力 · 金三角门户': ['Tachileik · Gateway to the Golden Triangle', 'တာချီလိတ် · ရွှေတြိဂံ တံခါးဝ', 'ท่าขี้เหล็ก · ประตูสู่สามเหลี่ยมทองคำ'],
  '正在搭建沙盘…': ['Building the diorama…', 'ပုံစံငယ်ကို တည်ဆောက်နေသည်…', 'กำลังสร้างโมเดลเมือง…'],
  流畅: ['Smooth', 'မြန်', 'ลื่น'], 标准: ['Standard', 'ပုံမှန်', 'มาตรฐาน'], 高清: ['HD', 'HD', 'HD'], 极致: ['Ultra', 'အမြင့်ဆုံး', 'สูงสุด'],
  天气: ['Weather', 'ရာသီဥတု', 'สภาพอากาศ'], 晴天: ['Clear', 'နေသာ', 'แจ่มใส'], 多云: ['Cloudy', 'တိမ်ထူ', 'มีเมฆ'], 晨雾: ['Mist', 'မြူ', 'หมอก'],
  小雨: ['Drizzle', 'မိုးဖွဲ', 'ฝนปรอย'], 大雨: ['Rain', 'မိုးသည်း', 'ฝนตกหนัก'], 雷暴: ['Storm', 'မိုးကြိုး', 'พายุฝน'], 下雪: ['Snow', 'နှင်းကျ', 'หิมะ'],
  大风: ['Gale', 'လေပြင်း', 'ลมแรง'], 下雨: ['Rain', 'မိုးရွာ', 'ฝนตก'],
  风力大小: ['Wind', 'လေအား', 'แรงลม'], 云量: ['Cloud', 'တိမ်', 'เมฆ'],
  '天气会慢慢过渡；白天雨停后会出现彩虹。': ['Weather changes gradually; after daytime rain a rainbow appears.', 'ရာသီဥတု တဖြည်းဖြည်း ပြောင်းသည်။ နေ့ခင်း မိုးတိတ်လျှင် သက်တံ ထွက်သည်။', 'อากาศเปลี่ยนอย่างค่อยเป็นค่อยไป ฝนหยุดตอนกลางวันจะมีรุ้ง'],
  关闭: ['Off', 'ပိတ်', 'ปิด'], 小雪: ['Light', 'အနည်းငယ်', 'เบา'], 中雪: ['Medium', 'အလယ်', 'ปานกลาง'], 大雪: ['Heavy', 'သည်းထန်', 'หนัก'], 暴雪: ['Blizzard', 'နှင်းမုန်တိုင်း', 'พายุหิมะ'],
  降雪量: ['Amount', 'ပမာဏ', 'ปริมาณ'], 雪花大小: ['Flake size', 'နှင်းပွင့်', 'ขนาดเกล็ด'], 下落速度: ['Fall speed', 'ကျနှုန်း', 'ความเร็วตก'],
  积雪厚度: ['Depth', 'အထူ', 'ความหนา'], 融化速度: ['Melting', 'အရည်ပျော်', 'การละลาย'],
  '积雪只落在露天处，屋檐下没有；行人和车辆会留下脚印与车辙。': ['Snow settles only where the sky can reach, never under eaves; people and vehicles leave footprints and tyre tracks.', 'နှင်းသည် ကောင်းကင်ပွင့်ရာတွင်သာ စုသည်၊ အမိုးအောက်တွင် မစုပါ။ လူနှင့်ယာဉ်များ ခြေရာ၊ ဘီးရာ ချန်ခဲ့သည်။', 'หิมะเกาะเฉพาะที่โล่ง ไม่เกาะใต้ชายคา คนและรถทิ้งรอยเท้าและรอยล้อ'],
  萨伊河: ['Sai River', 'သာယီမြစ်', 'แม่น้ำสาย'], 河流: ['River', 'မြစ်', 'แม่น้ำ'], 旱季: ['Dry', 'နွေ', 'แล้ง'], 常水位: ['Normal', 'ပုံမှန်', 'ปกติ'], 雨季: ['Monsoon', 'မိုးရာသီ', 'หน้าฝน'],
  水位: ['Level', 'ရေမျက်နှာ', 'ระดับน้ำ'], 流速: ['Flow', 'စီးနှုန်း', 'กระแสน้ำ'], 清澈度: ['Clarity', 'ကြည်လင်မှု', 'ความใส'],
  '点击河面会荡起涟漪。': ['Click the river to make ripples.', 'မြစ်ပြင်ကို နှိပ်လျှင် လှိုင်းဂယက် ထသည်။', 'คลิกที่แม่น้ำเพื่อให้เกิดระลอกคลื่น'],
  驾驶: ['Drive', 'မောင်း', 'ขับ'], 驾驶三轮车: ['Drive a tuk-tuk', 'သုံးဘီးကား မောင်းရန်', 'ขับรถตุ๊กตุ๊ก'], 自己驾驶: ['Drive it myself', 'ကိုယ်တိုင်မောင်း', 'ขับเอง'],
  城市环游: ['City loop', 'မြို့ပတ်', 'รอบเมือง'], 夜市之旅: ['Night market', 'ညဈေး', 'ตลาดกลางคืน'], 山顶日落: ['Hilltop sunset', 'တောင်ထိပ်နေဝင်', 'อาทิตย์ตกบนเขา'],
  跨国过桥: ['Across the border', 'နယ်စပ်ဖြတ်', 'ข้ามพรมแดน'], 夜游全城: ['Night cruise', 'ညမြို့ပတ်', 'ล่องเมืองยามค่ำ'],
  'W/S 油门与倒车 · A/D 转向 · 空格 刹车 · F 车灯 · C 视角 · Esc 下车。缅甸靠右行驶，过桥后泰国靠左。': ['W/S drive and reverse · A/D steer · Space brake · F lamps · C camera · Esc get out. Myanmar drives on the right; across the bridge Thailand keeps left.', 'W/S မောင်း၊ နောက်ဆုတ် · A/D ကွေ့ · Space ဘရိတ် · F မီး · C ကင်မရာ · Esc ဆင်း။ မြန်မာတွင် ညာဘက်၊ တံတားကူးပြီး ထိုင်းတွင် ဘယ်ဘက်မောင်းသည်။', 'W/S เดินหน้าและถอย · A/D เลี้ยว · Space เบรก · F ไฟ · C มุมกล้อง · Esc ลงรถ เมียนมาร์ขับชิดขวา ข้ามสะพานแล้วไทยขับชิดซ้าย'],
  'W/S 油门与倒车 · A/D 转向 · 空格 刹车': ['W/S drive · A/D steer · Space brake', 'W/S မောင်း · A/D ကွေ့ · Space ဘရိတ်', 'W/S ขับ · A/D เลี้ยว · Space เบรก'],
  车灯: ['Lamps', 'မီး', 'ไฟ'], 视角: ['Camera', 'ကင်မရာ', 'มุมกล้อง'], 下车: ['Get out', 'ဆင်း', 'ลงรถ'], 刹车: ['Brake', 'ဘရိတ်', 'เบรก'], 油门: ['Go', 'မောင်း', 'เร่ง'],
  泼水节: ['Thingyan', 'သင်္ကြန်', 'สงกรานต์'], 开始泼水节: ['Water festival', 'သင်္ကြန်ပွဲ', 'เทศกาลสาดน้ำ'], 下一个节目: ['Next act', 'နောက်အစီအစဉ်', 'การแสดงถัดไป'],
  夜市: ['Market', 'ညဈေး', 'ตลาด'], 夜市开张: ['Open the market', 'ညဈေးဖွင့်', 'เปิดตลาด'], 敲寺钟: ['Temple gong', 'ခေါင်းလောင်း', 'ตีระฆัง'],
  '缅历新年（四月）：街边的泼水台、舞台上的传统舞蹈和长鼓队。夜市每天 18:30 自动开张。': ['Myanmar New Year in April: splashing stands along the avenue, dancers and long drums on the stage. The night market opens by itself at 18:30.', 'ဧပြီလ မြန်မာနှစ်သစ်- လမ်းဘေး ရေကစားမဏ္ဍပ်၊ စင်ပေါ်တွင် ရိုးရာအကနှင့် အိုးစည်ဗုံ။ ညဈေးသည် ၁၈:၃၀ တွင် အလိုအလျောက် ဖွင့်သည်။', 'ปีใหม่เมียนมาร์ในเดือนเมษายน: ซุ้มสาดน้ำริมถนน ระบำและกลองยาวบนเวที ตลาดกลางคืนเปิดเองเวลา 18:30'],
  声音: ['Sound', 'အသံ', 'เสียง'], 总音量: ['Volume', 'အသံအား', 'ระดับเสียง'], 城市街声: ['Street', 'လမ်း', 'ถนน'], 河流鸟虫: ['Nature', 'သဘာဝ', 'ธรรมชาติ'],
  寺院钟声: ['Temple', 'ဘုရား', 'วัด'], 风雨雷声: ['Weather', 'မိုးလေ', 'ลมฝน'], 节日音乐: ['Music', 'ဂီတ', 'ดนตรี'], 引擎: ['Engine', 'အင်ဂျင်', 'เครื่องยนต์'], 静音: ['Mute', 'အသံပိတ်', 'ปิดเสียง'],
  '声音有方位：靠近金塔听见风铃，靠近夜市听见人声和音乐。': ['Sound has a place: near the pagoda you hear its bells, near the market its crowd and music.', 'အသံများ နေရာရှိသည်- ဘုရားနားတွင် ဆည်းလည်းသံ၊ ညဈေးနားတွင် လူသံနှင့် ဂီတ။', 'เสียงมีทิศทาง: ใกล้เจดีย์ได้ยินกระดิ่ง ใกล้ตลาดได้ยินผู้คนและดนตรี'],
  漫游: ['Views', 'ရှုခင်း', 'มุมมอง'], 俯瞰全景: ['From above', 'အပေါ်စီး', 'มุมสูง'], 金三角环岛: ['Golden Triangle', 'ရွှေတြိဂံ', 'วงเวียนสามเหลี่ยม'],
  友谊大桥: ['Friendship Bridge', 'ချစ်ကြည်ရေးတံတား', 'สะพานมิตรภาพ'], 对岸美赛: ['Mae Sai', 'မယ်ဆိုင်', 'แม่สาย'], 山顶金塔: ['Hilltop pagoda', 'တောင်ထိပ်ဘုရား', 'เจดีย์บนเขา'],
  朝圣阶梯: ['Pilgrim stair', 'စောင်းတန်း', 'บันไดนาค'], 边境市场: ['Border market', 'နယ်စပ်ဈေး', 'ตลาดชายแดน'], 夜市街: ['Market street', 'ညဈေးလမ်း', 'ถนนตลาด'],
  酒店与商场: ['Hotels & mall', 'ဟိုတယ်နှင့် ဈေးဝယ်စင်တာ', 'โรงแรมและห้าง'], 茶园瀑布: ['Tea & waterfall', 'လက်ဖက်ခြံ ရေတံခွန်', 'ไร่ชาและน้ำตก'],
  河畔人家: ['Riverside', 'မြစ်ကမ်း', 'ริมน้ำ'], 街头视角: ['Street level', 'လမ်းမပေါ်', 'ระดับถนน'], 透视镜头: ['Perspective', 'ရှုထောင့်', 'มุมมองสามมิติ'], 自动旋转: ['Auto rotate', 'အလိုအလျောက်လှည့်', 'หมุนอัตโนมัติ'],
  电影: ['Film', 'ရုပ်ရှင်', 'ภาพยนตร์'], 导览: ['Guide', 'လမ်းညွှန်', 'แนะนำ'], 截图: ['Save', 'သိမ်း', 'บันทึก'], 全屏: ['Full screen', 'အပြည့်', 'เต็มจอ'], 复位: ['Reset', 'မူလ', 'รีเซ็ต'],
  截图与模型: ['Images & models', 'ပုံနှင့် မော်ဒယ်', 'ภาพและโมเดล'], '4K 截图': ['4K image', '4K ပုံ', 'ภาพ 4K'], '8K 截图': ['8K image', '8K ပုံ', 'ภาพ 8K'],
  '金三角地标 GLB': ['Landmark GLB', 'အထိမ်းအမှတ် GLB', 'อนุสาวรีย์ GLB'], '山顶金塔 GLB': ['Pagoda GLB', 'ဘုရား GLB', 'เจดีย์ GLB'], '友谊大桥 GLB': ['Bridge GLB', 'တံတား GLB', 'สะพาน GLB'],
  '整个沙盘 GLB': ['Whole diorama GLB', 'ပုံစံငယ်တစ်ခုလုံး GLB', 'ทั้งโมเดล GLB'],
  '截图按当前画面分块渲染；设置会自动保存在本机。': ['Images are rendered in tiles from the current view; settings are saved on this device.', 'ပုံများကို လက်ရှိမြင်ကွင်းမှ အပိုင်းလိုက် ဖော်သည်။ ဆက်တင်များ ဤစက်တွင် သိမ်းသည်။', 'ภาพเรนเดอร์เป็นส่วนจากมุมปัจจุบัน การตั้งค่าบันทึกในเครื่องนี้'],
  时间: ['Time', 'အချိန်', 'เวลา'], 黎明: ['Daybreak', 'မိုးသောက်', 'รุ่งสาง'], 日出: ['Sunrise', 'နေထွက်', 'ตะวันขึ้น'], 正午: ['Noon', 'မွန်းတည့်', 'เที่ยง'],
  黄昏: ['Dusk', 'ဆည်းဆာ', 'โพล้เพล้'], 夜晚: ['Night', 'ည', 'กลางคืน'], 深夜: ['Midnight', 'သန်းခေါင်', 'เที่ยงคืน'], 时间流速: ['Time speed', 'အချိန်နှုန်း', 'ความเร็วเวลา'],
  白天: ['Day', 'နေ့', 'กลางวัน'], 日落: ['Sunset', 'နေဝင်', 'ตะวันตก'],
  '拖动旋转 360°': ['Drag to turn 360°', '၃၆၀° လှည့်ရန် ဆွဲပါ', 'ลากเพื่อหมุน 360°'],
};
// hover titles and screen-reader labels: [selector, attribute, zh, en, my, th]
const ATTRS = [
  ['#stage', 'aria-label', '心形湖 3D 微缩沙盘', '3D miniature of Rih Dil and Rihkhawdar', 'ရိဒ်ကန် 3D ပုံစံငယ်', 'โมเดลเมืองท่าขี้เหล็กสามมิติ'],
  ['.quality', 'aria-label', '画质', 'Quality', 'ရုပ်ပုံအရည်အသွေး', 'คุณภาพภาพ'],
  ['#fps', 'title', '帧率', 'Frames per second', 'FPS', 'เฟรมต่อวินาที'],
  ['#card .x', 'aria-label', '关闭', 'Close', 'ပိတ်ရန်', 'ปิด'],
  ['#dock', 'aria-label', '控制面板', 'Controls', 'ထိန်းချုပ်ခလုတ်များ', 'แผงควบคุม'],
  ['#hide', 'aria-label', '隐藏界面', 'Hide the interface', 'မျက်နှာပြင်ကို ဖျောက်ရန်', 'ซ่อนเมนู'],
  ['#show', 'aria-label', '显示界面', 'Show the interface', 'မျက်နှာပြင်ကို ပြရန်', 'แสดงเมนู'],
  ['#fold', 'aria-label', '收起或展开工具栏', 'Fold or unfold the toolbar', 'ကိရိယာဘားကို ခေါက်ရန် သို့မဟုတ် ဖြန့်ရန်', 'พับหรือกางแถบเครื่องมือ'],
  ['#play', 'aria-label', '暂停或继续时间', 'Pause or run time', 'အချိန်ကို ရပ်ရန် သို့မဟုတ် ဆက်ရန်', 'หยุดหรือเดินเวลา'],
  ['#now', 'aria-label', '时间与流速', 'Time and speed', 'အချိန်နှင့် အမြန်နှုန်း', 'เวลาและความเร็ว'],
  ['#hour', 'aria-label', '时间', 'Time of day', 'အချိန်', 'เวลา'],
  ['#wheel', 'aria-label', '方向盘', 'Steering wheel', 'စတီယာရင်', 'พวงมาลัย'],
];

/** western digits to Burmese ones */
export const myNum = (s) => String(s).replace(/\d/g, (d) => '၀၁၂၃၄၅၆၇၈၉'[d]);
export let lang = 'zh';
try {
  const s = localStorage.getItem('rih-lang');
  if (ORDER.includes(s)) lang = s;
} catch (e) { /* private mode */ }

/** the text for the current language from a [zh, en, my, th] array (Thai falls back to English) */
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
  b.title = '中文 · EN · မြန်မာ · ไทย';
  b.setAttribute('aria-label', { zh: '切换到中文', en: 'Switch to English', my: 'မြန်မာဘာသာသို့ ပြောင်းရန်', th: 'เปลี่ยนเป็นภาษาไทย' }[next]);
  for (const f of heard) f();
}
export function nextLang() {
  lang = ORDER[(ORDER.indexOf(lang) + 1) % ORDER.length];
  try {
    localStorage.setItem('rih-lang', lang);
  } catch (e) { /* private mode */ }
  applyLang();
}

applyLang(); // before the scene loads, so the curtain already speaks the right language
