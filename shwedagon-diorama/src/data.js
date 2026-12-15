// Bilingual content: UI strings, building history (from published reference sources)
// and clearly-labelled FICTIONAL demo characters.

export const SOURCES = {
  zh: '参考资料：Wikipedia「Shwedagon Pagoda」词条；Encyclopaedia Britannica「Shwedagon Pagoda」条目。模型为艺术化简，建筑数量与位置不代表实际布局。',
  en: 'Sources: Wikipedia, "Shwedagon Pagoda"; Encyclopaedia Britannica, "Shwedagon Pagoda". The model is a stylised simplification — counts and positions of structures are not the real layout.',
};

export const BUILDINGS = {
  main: {
    zh: {
      kicker: '主塔 · Zedi',
      title: '瑞光大金塔',
      sub: 'Shwedagon Pagoda · 高约 99 米',
      body: [
        '大金塔矗立在仰光的丹固达拉山（Singuttara Hill）上，高约 99 米，是缅甸最神圣的佛塔。',
        '按照传统说法，塔内供奉着佛陀的八根头发等圣物，历史可追溯到 2500 多年前；考古学者则普遍认为，它最初由孟族人在公元 6 至 10 世纪之间建造。',
        '此后历代君主多次加高、重修：15 世纪的信修浮女王（Shin Sawbu）加高佛塔，并捐出与自身体重相等的黄金用于贴金；1768 年地震后，辛标信王（Hsinbyushin）将塔重建到接近今天的高度。1871 年，敏东王（Mindon Min）捐献了新的塔顶宝伞（hti）。',
        '塔身覆盖金箔与金板，塔顶镶嵌数千颗钻石与红宝石，最顶端的"钻石蕾"上据记载镶有一颗约 76 克拉的钻石。',
      ],
    },
    en: {
      kicker: 'Main stupa · Zedi',
      title: 'Shwedagon Pagoda',
      sub: 'Yangon, Myanmar · about 99 m tall',
      body: [
        'The Shwedagon stands on Singuttara Hill in Yangon. At about 99 m it is the most sacred Buddhist pagoda in Myanmar.',
        'Tradition holds that it enshrines relics including eight strands of hair of the Buddha and is more than 2,500 years old; archaeologists generally estimate it was first built by the Mon between the 6th and 10th centuries CE.',
        'Successive rulers raised and rebuilt it. In the 15th century Queen Shin Sawbu raised the stupa and gave her body weight in gold for gilding; after an earthquake in 1768 King Hsinbyushin rebuilt it to roughly its present height. In 1871 King Mindon Min donated a new crowning umbrella (hti).',
        'The stupa is covered in gold leaf and plates, and its crown is set with thousands of diamonds and rubies; the topmost "diamond bud" is recorded as tipped with a 76-carat diamond.',
      ],
    },
  },
  adoration: {
    zh: {
      kicker: '礼拜殿 · Tazaung',
      title: '塔基礼拜殿',
      sub: 'Prayer halls around the base',
      body: [
        '大金塔塔基四周设有多座供奉佛像的礼拜殿（tazaung），信众在这里献花、点烛、诵经和礼佛。',
        '本模型在塔基四个斜角各放置了一座带发光佛龛的礼拜殿，用来表现这种围绕主塔礼拜的空间关系。',
      ],
    },
    en: {
      kicker: 'Prayer hall · Tazaung',
      title: 'Prayer halls at the base',
      sub: 'Shrines housing Buddha images',
      body: [
        'Around the base of the Shwedagon stand prayer halls (tazaung) housing Buddha images, where devotees offer flowers and candles, chant and pay homage.',
        'In this model one large shrine with a glowing niche sits on each diagonal of the base to suggest that ring of devotional spaces.',
      ],
    },
  },
  satellites: {
    zh: {
      kicker: '环塔佛塔',
      title: '环绕主塔的小佛塔',
      sub: 'Satellite stupas & planetary posts',
      body: [
        '据记载，大金塔塔基周围环绕着 64 座小佛塔，四个正方向上还各有一座较大的佛塔。本模型中的佛塔数量和位置经过简化。',
        '塔基周围还设有对应一周八天的"星宿角"（planetary posts，星期三分为上午与下午）。缅甸人按照自己出生是星期几，到对应的角落浇水、献花礼佛。',
      ],
    },
    en: {
      kicker: 'Satellite stupas',
      title: 'Stupas around the main zedi',
      sub: 'Satellite stupas & planetary posts',
      body: [
        'The base of the Shwedagon is described as being encircled by 64 small stupas, with four larger ones at the cardinal points. Counts and positions are simplified in this model.',
        'Around the base are also eight "planetary posts", one for each day of the Burmese eight-day week (Wednesday is split into morning and afternoon). People pour water and offer flowers at the post of the weekday they were born on.',
      ],
    },
  },
  tazaung: {
    zh: {
      kicker: '礼拜亭 · Pyatthat',
      title: '多层尖顶礼拜亭',
      sub: 'Tazaung pavilions with pyatthat roofs',
      body: [
        '大金塔平台上分布着许多由信众捐建的礼拜亭（tazaung），亭内供奉佛像，供人休憩与礼佛。',
        '它们多采用缅甸传统的 pyatthat 多层尖顶：屋檐层层收分，层数通常为奇数。在传统上，这种屋顶是宗教建筑与王宫才使用的形制。',
      ],
    },
    en: {
      kicker: 'Pavilion · Pyatthat',
      title: 'Tiered-roof pavilions',
      sub: 'Tazaung with pyatthat roofs',
      body: [
        'The platform is dotted with devotional pavilions (tazaung) donated by the faithful, sheltering Buddha images and offering a place to rest and pray.',
        'Many carry the traditional Burmese pyatthat — a tapering multi-tiered roof, usually with an odd number of tiers, historically reserved for religious buildings and royal palaces.',
      ],
    },
  },
  stairway: {
    zh: {
      kicker: '入口',
      title: '阶梯入口',
      sub: 'Stairways to the platform',
      body: [
        '大金塔有东、南、西、北四条带顶棚的阶梯长廊通往山顶平台，沿途有出售鲜花、香烛和佛具的摊位，如今也设有电梯。',
        '进入平台须脱鞋赤足。本模型将入口简化为两处露天台阶与尖塔门殿。',
      ],
    },
    en: {
      kicker: 'Entrance',
      title: 'Stairway entrances',
      sub: 'Approaches to the platform',
      body: [
        'Four covered stairways — north, south, east and west — climb to the hilltop platform, lined with stalls selling flowers, candles and devotional items; lifts are also available today.',
        'Visitors go barefoot on the platform. The model simplifies the entrances into two open stairs topped by spired gate shrines.',
      ],
    },
  },
  chinthe: {
    zh: {
      kicker: '守护神兽',
      title: 'Chinthe 守护狮',
      sub: 'Guardian lions',
      body: [
        'Chinthe 是缅甸佛教寺院入口常见的神话守护狮兽，通常成对立在入口两侧。',
        '大金塔的入口阶梯前也立有巨大的 chinthe 雕像，守护通往佛塔的道路。',
      ],
    },
    en: {
      kicker: 'Guardian',
      title: 'Chinthe',
      sub: 'Guardian lions',
      body: [
        'The chinthe is the mythical lion that guards Burmese temple entrances, usually standing in pairs on either side of a gateway.',
        'Giant chinthe statues guard the entrance stairways of the Shwedagon as well.',
      ],
    },
  },
  lantern: {
    zh: {
      kicker: '供养',
      title: '供灯与灯龛',
      sub: 'Lamps & candle offerings',
      body: [
        '点燃蜡烛与油灯是缅甸佛教常见的供养方式。',
        '在点灯节（Thadingyut）等满月节日，大金塔平台上会点亮成千上万盏灯。',
      ],
    },
    en: {
      kicker: 'Offerings',
      title: 'Lamps & lanterns',
      sub: 'Candle and lamp offerings',
      body: [
        'Lighting candles and oil lamps is a common offering in Burmese Buddhism.',
        'On full-moon festivals such as Thadingyut, the Festival of Lights, thousands of lamps are lit across the Shwedagon platform.',
      ],
    },
  },
  platform: {
    zh: {
      kicker: '导览',
      title: '仰光大金塔 · 微缩沙盘',
      sub: 'Shwedagon Pixel Diorama',
      body: [
        '大金塔建于丹固达拉山顶的大理石平台上。按照佛教传统，信众沿顺时针方向绕塔礼拜，以示恭敬。',
        '操作：拖动旋转视角，滚轮或双指缩放，右键或双指拖动平移。点击人物或建筑可查看介绍，人物卡片中可以触发站立、合十、跪拜、低头礼佛、起身等动作。',
        '画面中的人物均为虚构的演示角色。',
      ],
    },
    en: {
      kicker: 'Guide',
      title: 'Shwedagon Pixel Diorama',
      sub: 'A miniature of the hilltop platform',
      body: [
        'The Shwedagon rises from a marble platform on top of Singuttara Hill. Following Buddhist custom, devotees walk around the stupa clockwise as a sign of respect.',
        'Controls: drag to orbit, scroll or pinch to zoom, right-drag or two-finger drag to pan. Click a person or building for details; person cards let you trigger standing, hands-together, kneeling prostration, head-bow and rising animations.',
        'All people in the scene are fictional demo characters.',
      ],
    },
  },
};

// ---------------------------------------------------------------- fictional demo characters
export const ROLES = {
  devotee: { zh: '信众', en: 'Devotee' },
  pilgrim: { zh: '朝圣者', en: 'Pilgrim' },
  monk: { zh: '僧侣', en: 'Monk' },
  nun: { zh: '尼姑（thilashin）', en: 'Nun (thilashin)' },
};

const BIOS = {
  devotee: [
    { zh: '一位虚构的本地信众，清晨来到平台献花，在自己出生星期对应的星宿角浇水后，于此静坐祈祷。', en: 'A fictional local devotee who came early to offer flowers and pour water at the planetary post of their birth weekday, and now sits in quiet prayer.' },
    { zh: '虚构角色：带着家人的祝愿前来点灯供佛，祈求家人平安健康。', en: 'Fictional character: came to light a lamp on behalf of the family, praying for their health and safety.' },
    { zh: '虚构角色：每逢满月日都会来礼佛，习惯在主塔前跪坐诵经。', en: 'Fictional character: visits on every full-moon day and likes to kneel and chant before the main stupa.' },
    { zh: '虚构角色：刚从外地回到仰光，第一件事便是登上平台礼佛还愿。', en: 'Fictional character: just returned to Yangon, and the first stop was the platform to give thanks.' },
  ],
  pilgrim: [
    { zh: '虚构角色：远道而来的朝圣者，手捧鲜花，准备供奉在佛前。', en: 'Fictional character: a pilgrim from afar holding flowers to offer before the Buddha.' },
    { zh: '虚构角色：第一次来到大金塔，正站在台阶顶端合十致敬。', en: 'Fictional character: visiting the Shwedagon for the first time and pausing to pay respects.' },
  ],
  monk: [
    { zh: '虚构角色：一位沿顺时针方向绕塔经行的僧侣，以默念和慢步修习专注。', en: 'Fictional character: a monk walking clockwise around the stupa, practising mindful walking and recitation.' },
    { zh: '虚构角色：清晨托钵归来的年轻僧侣，正绕塔礼拜。', en: 'Fictional character: a young monk back from the morning alms round, circling the stupa in homage.' },
  ],
  nun: [
    { zh: '虚构角色：身着粉色袈裟的缅甸尼姑（thilashin），正在绕塔经行。', en: 'Fictional character: a Burmese nun (thilashin) in pink robes, walking around the stupa.' },
  ],
};

const MY_DIGITS = '၀၁၂၃၄၅၆၇၈၉';
export function makePersonData(id, role, seed) {
  const bios = BIOS[role];
  const num = String(id).padStart(2, '0');
  return {
    id: `P-${num}`,
    role,
    name: { zh: `演示角色 · ${ROLES[role].zh} ${num}`, en: `Demo · ${ROLES[role].en} #${num}`, my: `သရုပ်ပြ · ${ROLES[role].my} ${num.replace(/\d/g, (d) => MY_DIGITS[d])}` },
    bio: bios[seed % bios.length],
  };
}

export const STATUS = {
  pray: { zh: '跪坐合十祈祷', en: 'Kneeling in prayer' },
  prostrate: { zh: '跪拜叩首', en: 'Prostrating' },
  stand: { zh: '静立', en: 'Standing' },
  standPray: { zh: '站立合十', en: 'Standing, hands together' },
  walk: { zh: '绕塔经行', en: 'Walking around the stupa' },
  bowHead: { zh: '低头礼佛', en: 'Bowing the head' },
  gassho: { zh: '双手合十', en: 'Joining hands' },
  kneel: { zh: '跪下礼拜', en: 'Kneeling to prostrate' },
  rise: { zh: '起身', en: 'Rising' },
};

export const ACTIONS = [
  { id: 'stand', zh: '站立', en: 'Stand' },
  { id: 'gassho', zh: '双手合十', en: 'Hands together' },
  { id: 'kneel', zh: '跪拜', en: 'Prostrate' },
  { id: 'bowHead', zh: '低头礼佛', en: 'Bow head' },
  { id: 'rise', zh: '起身', en: 'Rise' },
];

export const UI = {
  zh: {
    brand: '仰光大金塔',
    hint: '拖动旋转 · 滚轮缩放 · 点击人物或建筑查看介绍',
    scenes: { dawn: '晨曦礼佛', noon: '正午金光', dusk: '黄昏诵经', night: '夜色金塔' },
    quality: ['高清', '标准', '复古'],
    tools: { rotate: '旋转', zoomIn: '放大', zoomOut: '缩小', reset: '重置', auto: '自动', info: '信息' },
    snow: ['下雪', '小雪', '中雪', '大雪'],
    snowToast: ['雪停了，积雪慢慢融化', '小雪 · 细雪飘落', '中雪 · 金塔披白', '大雪 · 冰雪佛国'],
    role: '身份',
    status: '当前行为',
    actions: '互动动作',
    demo: '虚构演示内容',
    close: '关闭',
    lang: 'EN',
  },
  en: {
    brand: 'Pixel Diorama',
    hint: 'Drag to orbit · Scroll to zoom · Click people or buildings',
    scenes: { dawn: 'Dawn', noon: 'Noon', dusk: 'Dusk', night: 'Night' },
    quality: ['HD', 'Std', 'Retro'],
    tools: { rotate: 'Rotate', zoomIn: 'Zoom +', zoomOut: 'Zoom −', reset: 'Reset', auto: 'Auto', info: 'Info' },
    snow: ['Snow', 'Light', 'Medium', 'Heavy'],
    snowToast: ['The snow stops and slowly melts', 'Light snow', 'Steady snow', 'Heavy snow'],
    role: 'Role',
    status: 'Doing',
    actions: 'Actions',
    demo: 'Fictional demo content',
    close: 'Close',
    lang: '中',
  },
};

// ---------------------------------------------------------------- Burmese
const MY = {
  main: {
    kicker: 'စေတီတော် · Zedi',
    title: 'ရွှေတိဂုံစေတီတော်',
    sub: 'ရန်ကုန်မြို့ · အမြင့် မီတာ ၉၉ ခန့်',
    body: [
      'ရွှေတိဂုံစေတီတော်သည် ရန်ကုန်မြို့ သိင်္ဂုတ္တရကုန်းတော်ပေါ်တွင် တည်ရှိပြီး အမြင့် မီတာ ၉၉ ခန့်ရှိကာ မြန်မာနိုင်ငံ၏ အမြင့်မြတ်ဆုံး စေတီတော် ဖြစ်သည်။',
      'ရိုးရာအဆိုအရ မြတ်စွာဘုရား၏ ဆံတော်ရှစ်ဆူ အပါအဝင် ဓာတ်တော်များကို ဌာပနာထားပြီး နှစ်ပေါင်း ၂၅၀၀ ကျော် သက်တမ်းရှိသည်ဟု ဆိုကြသည်။ ရှေးဟောင်းသုတေသီများကမူ အေဒီ ၆ ရာစုမှ ၁၀ ရာစုကြားတွင် မွန်လူမျိုးများ စတင်တည်ထားခဲ့သည်ဟု ယူဆကြသည်။',
      'ဘုရင်အဆက်ဆက် မြှင့်တင်ပြုပြင်ခဲ့ကြသည်။ ၁၅ ရာစုတွင် ရှင်စောပု ဘုရင်မက စေတီကို မြှင့်တင်ပြီး မိမိကိုယ်အလေးချိန်နှင့်ညီသော ရွှေကို လှူဒါန်းခဲ့သည်။ ၁၇၆၈ ခုနှစ် ငလျင်ပြီးနောက် ဆင်ဖြူရှင်မင်းက ယနေ့အမြင့်နီးပါး ပြန်လည်တည်ဆောက်ခဲ့ပြီး ၁၈၇၁ ခုနှစ်တွင် မင်းတုန်းမင်းက ထီးတော်သစ် လှူဒါန်းခဲ့သည်။',
      'စေတီတော်ကို ရွှေသင်္ကန်းနှင့် ရွှေပြားများဖြင့် ကပ်လှူထားပြီး ထီးတော်တွင် စိန်နှင့် ပတ္တမြား ထောင်ပေါင်းများစွာ စီခြယ်ထားသည်။ အထွတ်ဆုံး စိန်ဖူးတော်တွင် ကာရက် ၇၆ ခန့်ရှိ စိန်တစ်လုံး တပ်ဆင်ထားသည်ဟု မှတ်တမ်းရှိသည်။',
    ],
  },
  adoration: {
    kicker: 'တန်ဆောင်း · Tazaung',
    title: 'ခြေရင်းရှိ ဝတ်ပြုဆောင်များ',
    sub: 'ဆင်းတုတော်များ ကိုးကွယ်ရာ',
    body: [
      'စေတီတော်ခြေရင်းပတ်လည်တွင် ဆင်းတုတော်များ ကိုးကွယ်ထားသည့် တန်ဆောင်းများ ရှိပြီး ဘုရားဖူးများသည် ထိုနေရာတွင် ပန်းကပ်လှူ၊ ဆီမီးထွန်း၊ ပရိတ်ရွတ်၍ ဝတ်ပြုကြသည်။',
      'ဤပုံစံငယ်တွင် ထောင့်ဖြတ်လေးဘက်၌ အလင်းထွက်သော ဂူခန်းပါ တန်ဆောင်းကြီး တစ်ဆောင်စီ ထားရှိ၍ စေတီကို ဝန်းရံဝတ်ပြုသည့် ပုံသဏ္ဌာန်ကို ဖော်ပြထားသည်။',
    ],
  },
  satellites: {
    kicker: 'စေတီငယ်များ',
    title: 'စေတီတော်ကို ဝန်းရံသော စေတီငယ်များ',
    sub: 'စေတီငယ်များနှင့် ဂြိုဟ်ထောင့်များ',
    body: [
      'ရွှေတိဂုံစေတီတော်ခြေရင်းကို စေတီငယ် ၆၄ ဆူက ဝန်းရံထားပြီး အရပ်လေးမျက်နှာတွင် စေတီကြီး လေးဆူ ရှိသည်ဟု ဖော်ပြကြသည်။ ဤပုံစံငယ်တွင် အရေအတွက်နှင့် နေရာများကို ချုံ့ထားသည်။',
      'ခြေရင်းပတ်လည်တွင် မြန်မာ့ ရှစ်ရက်သတ္တပတ်အတွက် ဂြိုဟ်ထောင့် ရှစ်ခု ရှိသည် (ဗုဒ္ဓဟူးကို နံနက်နှင့် ညနေ ခွဲထားသည်)။ လူတို့သည် မိမိမွေးနေ့ ဂြိုဟ်ထောင့်တွင် ရေသပ္ပာယ်၍ ပန်းကပ်လှူကြသည်။',
    ],
  },
  tazaung: {
    kicker: 'ပြာသာဒ် · Pyatthat',
    title: 'ပြာသာဒ်ဆောင် တန်ဆောင်းများ',
    sub: 'အဆင့်ဆင့် အမိုးပါ တန်ဆောင်း',
    body: [
      'ပစ္စယာပေါ်တွင် သဒ္ဓါရှင်များ လှူဒါန်းထားသော တန်ဆောင်းများ အနှံ့ရှိပြီး ဆင်းတုတော်များ ကိုးကွယ်ရာ၊ နားနေ၍ ဝတ်ပြုရာ နေရာများ ဖြစ်သည်။',
      'အများစုမှာ မြန်မာ့ရိုးရာ ပြာသာဒ်ဆောင်ပါ ဖြစ်ပြီး အဆင့်ဆင့် ကျဉ်းသွားသော အမိုးအဆင့်များမှာ များသောအားဖြင့် မကိန်း ဖြစ်သည်။ ရှေးက ဘာသာရေး အဆောက်အဦနှင့် နန်းတော်များတွင်သာ သုံးသော ပုံစံ ဖြစ်သည်။',
    ],
  },
  stairway: {
    kicker: 'ဝင်ပေါက်',
    title: 'စောင်းတန်း',
    sub: 'ပစ္စယာသို့ တက်ရာလမ်း',
    body: [
      'အရှေ့၊ တောင်၊ အနောက်၊ မြောက် စောင်းတန်းလေးခုမှ ကုန်းတော်ထိပ်သို့ တက်ရောက်နိုင်ပြီး လမ်းတစ်လျှောက် ပန်း၊ ဖယောင်းတိုင်နှင့် ဝတ်ပြုပစ္စည်း ဆိုင်များ ရှိသည်။ ယနေ့ ဓာတ်လှေကားများလည်း ရှိသည်။',
      'ပစ္စယာပေါ်တွင် ဖိနပ်ချွတ်၍ သွားရသည်။ ဤပုံစံငယ်တွင် ဝင်ပေါက်များကို ပြာသာဒ်မုခ်ဦးပါ လှေကားနှစ်ခုအဖြစ် ချုံ့ထားသည်။',
    ],
  },
  chinthe: {
    kicker: 'အစောင့်',
    title: 'ခြင်္သေ့',
    sub: 'ဘုရားဝင်ပေါက် အစောင့်',
    body: [
      'ခြင်္သေ့သည် မြန်မာ ဘုရားကျောင်း ဝင်ပေါက်များကို စောင့်ရှောက်သော ဒဏ္ဍာရီလာ ခြင်္သေ့ဖြစ်ပြီး များသောအားဖြင့် ဝင်ပေါက်နှစ်ဖက်တွင် အစုံလိုက် ရပ်နေသည်။',
      'ရွှေတိဂုံ စောင်းတန်းများရှေ့တွင်လည်း ခြင်္သေ့ရုပ်ကြီးများက စေတီတော်သို့ သွားရာလမ်းကို စောင့်ရှောက်နေသည်။',
    ],
  },
  lantern: {
    kicker: 'ပူဇော်ခြင်း',
    title: 'ဆီမီးနှင့် မီးအိမ်',
    sub: 'ဖယောင်းတိုင်နှင့် ဆီမီး ပူဇော်ခြင်း',
    body: [
      'ဖယောင်းတိုင်နှင့် ဆီမီး ထွန်းညှိခြင်းသည် မြန်မာ့ဗုဒ္ဓဘာသာတွင် အဖြစ်များသော ပူဇော်မှု ဖြစ်သည်။',
      'သီတင်းကျွတ် မီးထွန်းပွဲကဲ့သို့ လပြည့်ပွဲတော်များတွင် ရွှေတိဂုံ ပစ္စယာပေါ်၌ ဆီမီး ထောင်သောင်းချီ ထွန်းညှိကြသည်။',
    ],
  },
  platform: {
    kicker: 'လမ်းညွှန်',
    title: 'ရွှေတိဂုံ · ပုံစံငယ်',
    sub: 'ကုန်းတော်ထိပ် ပစ္စယာ',
    body: [
      'ရွှေတိဂုံစေတီတော်သည် သိင်္ဂုတ္တရကုန်းတော်ထိပ်ရှိ စကျင်ကျောက် ပစ္စယာပေါ်တွင် တည်ရှိသည်။ ဗုဒ္ဓဘာသာ ဓလေ့အရ ဘုရားဖူးများသည် လက်ယာရစ် လှည့်ပတ်၍ ဝတ်ပြုကြသည်။',
      'ဆွဲ၍ လှည့်ပါ၊ ဘီး သို့မဟုတ် လက်နှစ်ချောင်းဖြင့် ချဲ့ချုံ့ပါ။ လူ သို့မဟုတ် အဆောက်အဦကို နှိပ်၍ အကြောင်းအရာ ကြည့်နိုင်ပြီး လူ၏ကတ်တွင် ရပ်၊ လက်အုပ်ချီ၊ ဦးချ၊ ခေါင်းညွှတ်၊ ထ စသည့် လှုပ်ရှားမှုများ ပြုလုပ်နိုင်သည်။',
      'မြင်ကွင်းထဲရှိ လူများအားလုံးသည် စိတ်ကူးယဉ် သရုပ်ပြ ဇာတ်ကောင်များ ဖြစ်သည်။',
    ],
  },
};
for (const k in MY) BUILDINGS[k].my = MY[k];
SOURCES.my = 'ကိုးကားချက်: Wikipedia «Shwedagon Pagoda»၊ Encyclopaedia Britannica «Shwedagon Pagoda»။ ပုံစံငယ်ကို ချုံ့ထားပြီး အဆောက်အဦ အရေအတွက်နှင့် နေရာများသည် အမှန်အတိုင်း မဟုတ်ပါ။';
Object.assign(ROLES.devotee, { my: 'ဘုရားဖူး' });
Object.assign(ROLES.pilgrim, { my: 'ဘုရားဖူးခရီးသည်' });
Object.assign(ROLES.monk, { my: 'ရဟန်းတော်' });
Object.assign(ROLES.nun, { my: 'သီလရှင်' });
const MY_BIOS = {
  devotee: [
    'စိတ်ကူးယဉ် ဒေသခံ ဘုရားဖူးတစ်ဦး၊ နံနက်စောစော ရောက်လာ၍ ပန်းကပ်လှူပြီး မိမိမွေးနေ့ ဂြိုဟ်ထောင့်တွင် ရေသပ္ပာယ်ကာ ယခု ငြိမ်သက်စွာ ဆုတောင်းနေသည်။',
    'စိတ်ကူးယဉ် ဇာတ်ကောင်: မိသားစုကိုယ်စား ဆီမီးထွန်းရန် လာပြီး မိသားစု ကျန်းမာချမ်းသာရန် ဆုတောင်းနေသည်။',
    'စိတ်ကူးယဉ် ဇာတ်ကောင်: လပြည့်နေ့တိုင်း ဘုရားလာဖူးပြီး စေတီတော်ရှေ့တွင် ဒူးထောက်၍ ပရိတ်ရွတ်လေ့ရှိသည်။',
    'စိတ်ကူးယဉ် ဇာတ်ကောင်: ရန်ကုန်သို့ ပြန်ရောက်လာပြီး ပထမဆုံး ပစ္စယာပေါ်တက်၍ ဘုရားဖူး ကျေးဇူးတင်နေသည်။',
  ],
  pilgrim: [
    'စိတ်ကူးယဉ် ဇာတ်ကောင်: ဝေးလံရာမှ လာသော ဘုရားဖူးတစ်ဦး၊ ဘုရားရှေ့တွင် ကပ်လှူရန် ပန်းကိုင်ထားသည်။',
    'စိတ်ကူးယဉ် ဇာတ်ကောင်: ရွှေတိဂုံကို ပထမဆုံးအကြိမ် ရောက်ဖူးပြီး ခေတ္တရပ်၍ ရှိခိုးနေသည်။',
  ],
  monk: [
    'စိတ်ကူးယဉ် ဇာတ်ကောင်: စေတီတော်ကို လက်ယာရစ် လှည့်ပတ်၍ သတိဖြင့် စင်္ကြံလျှောက်ကာ ပရိတ်ရွတ်နေသော ရဟန်းတော်။',
    'စိတ်ကူးယဉ် ဇာတ်ကောင်: နံနက် ဆွမ်းခံမှ ပြန်ကြွလာပြီး စေတီကို လှည့်ပတ်ဖူးမြော်နေသော ရဟန်းငယ်။',
  ],
  nun: ['စိတ်ကူးယဉ် ဇာတ်ကောင်: ပန်းရောင် သင်္ကန်းဝတ် သီလရှင်တစ်ပါး၊ စေတီတော်ကို လှည့်ပတ် စင်္ကြံလျှောက်နေသည်။'],
};
for (const k in MY_BIOS) MY_BIOS[k].forEach((t, i) => (BIOS[k][i].my = t));
const MY_STATUS = { pray: 'ဒူးထောက်၍ ဆုတောင်း', prostrate: 'ဦးချ ရှိခိုး', stand: 'ရပ်နေ', standPray: 'ရပ်၍ လက်အုပ်ချီ', walk: 'စေတီပတ်၍ စင်္ကြံလျှောက်', bowHead: 'ခေါင်းညွှတ် ရှိခိုး', gassho: 'လက်အုပ်ချီ', kneel: 'ဒူးထောက် ဦးချ', rise: 'ထ' };
for (const k in MY_STATUS) STATUS[k].my = MY_STATUS[k];
const MY_ACTIONS = { stand: 'ရပ်', gassho: 'လက်အုပ်ချီ', kneel: 'ဦးချ', bowHead: 'ခေါင်းညွှတ်', rise: 'ထ' };
for (const a of ACTIONS) a.my = MY_ACTIONS[a.id];
UI.my = { role: 'အခန်းကဏ္ဍ', status: 'လုပ်နေသည်', actions: 'လှုပ်ရှားမှု', demo: 'စိတ်ကူးယဉ် သရုပ်ပြ', close: 'ပိတ်ရန်' };
