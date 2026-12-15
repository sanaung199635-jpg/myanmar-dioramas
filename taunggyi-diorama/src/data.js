// Words for the cards: the people on the hill, animals, balloons. Every text is [zh, en, my].
// All people are fictional.

export const ROLES = {
  monk: ['僧侣', 'Monk', 'ရဟန်းတော်'],
  novice: ['小沙弥', 'Novice monk', 'ကိုရင်'],
  visitor: ['朝圣者', 'Pilgrim', 'ဘုရားဖူး'],
  villager: ['村民', 'Villager', 'ရွာသား'],
  devotee: ['信众', 'Devotee', 'ဒါယကာ'],
  tourist: ['游客', 'Visitor', 'ခရီးသည်'],
  seller: ['卖花人', 'Flower seller', 'ပန်းသည်'],
};

export const STATUS = {
  stairs: ['走在朝圣石阶上', 'Walking the pilgrim stairway', 'စောင်းတန်းပေါ်တွင် လျှောက်နေသည်'],
  circle: ['绕寺经行', 'Walking around the temple', 'ဘုရားပတ်လည် လှည့်လည်နေသည်'],
  climb: ['登山朝圣', 'Climbing to the temple', 'ဘုရားသို့ တက်နေသည်'],
  road: ['走在村路上', 'Walking along the village road', 'ရွာလမ်းပေါ်တွင် လျှောက်နေသည်'],
  kneel: ['跪拜祈福', 'Kneeling in prayer', 'ဒူးထောက် ဝတ်ပြုနေသည်'],
  photo: ['举起相机拍照', 'Taking photographs', 'ဓာတ်ပုံ ရိုက်နေသည်'],
  look: ['远眺掸邦群山', 'Looking out over the Shan hills', 'ရှမ်းတောင်တန်းများကို မျှော်ကြည့်နေသည်'],
  sell: ['在摊前卖花', 'Selling flowers at a stall', 'ဆိုင်တွင် ပန်းရောင်းနေသည်'],
};

// one entry per person, in the order the crowd creates them:
// 10 monks, 5 pilgrims on the stairs, 5 villagers on the road, 5 devotees, 6 visitors, 4 flower sellers
// [name zh, name en, name my, age, home [zh,en,my], bio [zh,en,my], role override]
const H = {
  taunggyi: ['东枝', 'Taunggyi', 'တောင်ကြီး'],
  yangon: ['仰光', 'Yangon', 'ရန်ကုန်'],
  mandalay: ['曼德勒', 'Mandalay', 'မန္တလေး'],
  inle: ['茵莱湖', 'Inle Lake', 'အင်းလေးကန်'],
  kalaw: ['格劳', 'Kalaw', 'ကလော'],
  hopong: ['和邦', 'Hopong', 'ဟိုပုံး'],
  ayetharyar: ['阿耶达雅', 'Aye Thar Yar', 'အေးသာယာ'],
  kunming: ['昆明', 'Kunming', 'ကူမင်း'],
  berlin: ['柏林', 'Berlin', 'ဘာလင်'],
  osaka: ['大阪', 'Osaka', 'အိုဆာကာ'],
  bagan: ['蒲甘', 'Bagan', 'ပုဂံ'],
  pindaya: ['宾达雅', 'Pindaya', 'ပင်းတယ'],
};
const MONK_BIO = [
  ['每天清晨托钵下山，再沿石阶回寺。他说走完这三段石阶，心就静了。', 'Every morning he walks down with his alms bowl and climbs back up the stairs. Three flights of steps, he says, are enough to quiet the mind.', 'နံနက်တိုင်း ဆွမ်းခံကြွပြီး စောင်းတန်းမှ ပြန်တက်သည်။ လှေကားသုံးဆင့် တက်ပြီးလျှင် စိတ်ငြိမ်သွားသည်ဟု ဆိုသည်။'],
  ['在寺里教孩子们识字诵经，下雨天会把课堂搬到拱门下。', 'He teaches the village children to read and chant, and moves the class under the porch when it rains.', 'ရွာကလေးများကို စာသင်ပေးပြီး မိုးရွာလျှင် မုခ်ဦးအောက်သို့ ပြောင်းသင်သည်။'],
  ['每年点灯节前，他会帮村里人糊纸热气球，最拿手的是画佛塔图案。', 'Before every festival of lights he helps the villagers paste paper balloons. His speciality is painting pagodas on them.', 'တန်ဆောင်တိုင်မတိုင်မီ ရွာသားများနှင့်အတူ မီးပုံးပျံ ကပ်ပေးပြီး စေတီပုံ ဆွဲရာတွင် အတော်ဆုံးဖြစ်သည်။'],
  ['从山崖小塔那边走来，他说那里的日出是全东枝最早的。', 'He comes over from the clifftop stupa, where he says the sun rises first in all of Taunggyi.', 'တောင်ပေါ်စေတီဘက်မှ ကြွလာပြီး ထိုနေရာတွင် နေအရင်ဆုံး ထွက်သည်ဟု ဆိုသည်။'],
  ['出家第三年的小沙弥，走路总比师父快半步，又赶紧慢下来。', 'A novice in his third year. He always walks half a step ahead of his teacher, then quickly slows down.', 'ကိုရင်ဝတ် သုံးနှစ်ရှိပြီ။ ဆရာတော်ထက် ခြေတစ်လှမ်း ရှေ့ရောက်တတ်ပြီး ချက်ချင်း ပြန်နှေးသည်။'],
];
const PEOPLE_RAW = [
  // monks
  ['吴品雅', 'U Pyinnya', 'ဦးပညာ', 58, 'taunggyi', 0],
  ['吴底拉', 'U Thila', 'ဦးသီလ', 44, 'kalaw', 1],
  ['吴加维', 'U Kawi', 'ဦးကဝိ', 36, 'hopong', 2],
  ['阿欣南达', 'Ashin Nanda', 'အရှင်နန္ဒ', 29, 'taunggyi', 3],
  ['吴维玛拉', 'U Wimala', 'ဦးဝိမလ', 51, 'pindaya', 0],
  ['信图达', 'Shin Thuta', 'ရှင်သုတ', 12, 'ayetharyar', 4, 'novice'],
  ['阿欣桑达', 'Ashin Sanda', 'အရှင်စန္ဒ', 33, 'inle', 1],
  ['信泽亚', 'Shin Zeya', 'ရှင်ဇေယျ', 11, 'taunggyi', 4, 'novice'],
  ['吴欧达玛', 'U Ottama', 'ဦးဥတ္တမ', 63, 'mandalay', 2],
  ['吴佐瓦纳', 'U Zawana', 'ဦးဇဝန', 40, 'taunggyi', 3],
  // pilgrims on the stairs
  ['杜钦梅', 'Daw Khin May', 'ဒေါ်ခင်မေ', 61, 'yangon', ['从仰光坐了一夜的车来还愿，每走一段石阶都要停下来合十。', 'She rode the night bus from Yangon to give thanks for a wish come true, and stops to bow at every flight of steps.', 'ဆုတောင်းပြည့်၍ ရန်ကုန်မှ ညကားဖြင့် လာပြီး လှေကားတစ်ဆင့်ချင်းတွင် ရပ်၍ ရှိခိုးသည်။']],
  ['哥昂敏', 'Ko Aung Min', 'ကိုအောင်မင်း', 27, 'mandalay', ['在曼德勒做木雕，这次专门来看寺里的金色山花。', 'A woodcarver from Mandalay who came to study the golden pediments of the temple.', 'မန္တလေးမှ ပန်းပုဆရာဖြစ်ပြီး ဘုရား၏ ရွှေမုခ်ဦးလက်ရာကို လေ့လာရန် လာသည်။']],
  ['玛苏苏', 'Ma Su Su', 'မစုစု', 19, 'taunggyi', ['东枝的大学生，周末陪奶奶来拜佛，手里提着一串茉莉。', 'A student in Taunggyi who brings her grandmother here on weekends, with a string of jasmine in her hand.', 'တောင်ကြီးမှ ကျောင်းသူဖြစ်ပြီး စနေတနင်္ဂနွေတွင် အဖွားနှင့်အတူ စံပယ်ပန်းကိုင်ကာ ဘုရားဖူးလာသည်။']],
  ['赛坎', 'Sai Kham', 'စိုင်းခမ်း', 35, 'hopong', ['掸族茶农，带着新采的茶叶来供佛，说今年的春茶特别香。', 'A Shan tea farmer bringing fresh leaves as an offering. This spring’s tea, he says, is especially fragrant.', 'ရှမ်းလက်ဖက်စိုက်သူဖြစ်ပြီး လက်ဖက်ရွက်သစ်ကို လှူရန် ယူလာသည်။ ယခုနှစ် နွေဦးလက်ဖက် အထူးမွှေးသည်ဟု ဆိုသည်။']],
  ['南英', 'Nang Ying', 'နန်းယင်', 42, 'inle', ['从茵莱湖来的织布人，身上的筒裙是她自己用莲花丝织的。', 'A weaver from Inle Lake. The longyi she wears she wove herself from lotus thread.', 'အင်းလေးမှ ယက်ကန်းသည်ဖြစ်ပြီး ဝတ်ထားသော လုံချည်ကို ကြာချည်ဖြင့် ကိုယ်တိုင် ယက်ထားသည်။']],
  // villagers on the road
  ['坤吞', 'Khun Htun', 'ခွန်ထွန်း', 48, 'ayetharyar', ['勃欧族农夫，头上缠着橙色格子头巾，挑着刚收的卷心菜去集市。', 'A Pa-O farmer in an orange checked turban, carrying freshly cut cabbages to market.', 'လိမ္မော်ရောင်ကွက်ခေါင်းပေါင်းပေါင်းထားသော ပအိုဝ်းလယ်သမားဖြစ်ပြီး ဂေါ်ဖီထုပ်များကို ဈေးသို့ ထမ်းသွားသည်။']],
  ['杜埃', 'Daw Aye', 'ဒေါ်အေး', 55, 'taunggyi', ['在山脚开小茶铺，谁家孩子放气球比赛得奖，她第一个知道。', 'She runs a little tea shop at the foot of the hill, and always hears first whose balloon won the contest.', 'တောင်ခြေတွင် လက်ဖက်ရည်ဆိုင်ဖွင့်ထားပြီး မည်သူ့မီးပုံးပျံ ဆုရသည်ကို အရင်ဆုံး သိသည်။']],
  ['赛劳', 'Sai Lao', 'စိုင်းလောင်', 31, 'taunggyi', ['热气球队的点火手。他说放气球最难的是判断风，而不是点火。', 'The fire-keeper of a balloon team. The hard part, he says, is reading the wind, not lighting the fire.', 'မီးပုံးပျံအဖွဲ့၏ မီးထိုးသူဖြစ်ပြီး ခက်တာက မီးထိုးခြင်းမဟုတ်၊ လေကို ဖတ်ခြင်းဖြစ်သည်ဟု ဆိုသည်။']],
  ['南洪', 'Nang Hom', 'နန်းဟွမ်', 24, 'taunggyi', ['顶着一篮粉色鲜花回家，准备晚上做供佛的花串。', 'Carrying a basket of pink flowers home, to string garlands for the evening offering.', 'ညနေ ဘုရားပန်းကုံးသီရန် ပန်းနုရောင်ပန်းခြင်းကို ရွက်ကာ အိမ်ပြန်နေသည်။']],
  ['吴巴温', 'U Ba Win', 'ဦးဘဝင်း', 67, 'taunggyi', ['退休的邮差，四十年来走遍了东枝的每一条坡道。', 'A retired postman who has walked every slope in Taunggyi over forty years.', 'အငြိမ်းစား စာပို့သမားဖြစ်ပြီး နှစ်လေးဆယ်အတွင်း တောင်ကြီး၏ ကုန်းလမ်းတိုင်းကို လျှောက်ခဲ့ဖူးသည်။']],
  // devotees before the porch
  ['杜努', 'Daw Nu', 'ဒေါ်နု', 72, 'taunggyi', ['每天这个时候都来，跪在同一个位置，已经二十多年了。', 'She comes at this hour every day and kneels in the same spot, and has done for over twenty years.', 'နေ့တိုင်း ဤအချိန်တွင် လာ၍ တစ်နေရာတည်းတွင် ဒူးထောက်သည်မှာ နှစ်နှစ်ဆယ်ကျော်ပြီ။']],
  ['吴丁', 'U Tin', 'ဦးတင်', 50, 'kalaw', ['为远在外地工作的儿子祈求平安。', 'Praying for the safety of his son, who works far away.', 'အဝေးတွင် အလုပ်လုပ်နေသော သားအတွက် ဘေးကင်းရန် ဆုတောင်းနေသည်။']],
  ['玛宁', 'Ma Hnin', 'မနှင်း', 26, 'taunggyi', ['下个月就要出嫁，来求一个好日子。', 'She marries next month and has come to ask for a good day.', 'နောက်လတွင် လက်ထပ်မည်ဖြစ်၍ နေ့ကောင်းရက်သာ ဆုတောင်းလာသည်။']],
  ['哥德', 'Ko Thet', 'ကိုသက်', 33, 'yangon', ['在仰光开出租车，每年回乡都先来这里磕头。', 'He drives a taxi in Yangon, and every time he comes home he bows here first.', 'ရန်ကုန်တွင် တက္ကစီမောင်းပြီး ဇာတိပြန်တိုင်း ဤနေရာ၌ အရင်ဆုံး ကန်တော့သည်။']],
  ['杜盛', 'Daw Sein', 'ဒေါ်စိန်', 64, 'pindaya', ['带了自家做的糯米糕供佛，回头还要分给台阶上的孩子。', 'She brought home-made sticky rice cakes for the Buddha, and will share the rest with children on the steps.', 'အိမ်လုပ် ကောက်ညှင်းမုန့်ကို ဘုရားလှူပြီး ကျန်တာကို လှေကားပေါ်က ကလေးများကို ဝေမည်။']],
  // visitors
  ['林晓', 'Lin Xiao', 'လင်ရှောင်', 30, 'kunming', ['从昆明来的摄影师，专程等热气球节的夜景。', 'A photographer from Kunming, here for the night scenes of the balloon festival.', 'ကူမင်းမှ ဓာတ်ပုံဆရာဖြစ်ပြီး မီးပုံးပျံပွဲတော်၏ ညရှုခင်းအတွက် လာသည်။']],
  ['米娅', 'Mia', 'မီယာ', 27, 'berlin', ['在缅甸背包旅行一个月，最喜欢东枝凉爽的早晨。', 'Backpacking through Myanmar for a month. Her favourite thing is Taunggyi’s cool mornings.', 'မြန်မာပြည်တွင် တစ်လကြာ ခရီးထွက်နေပြီး တောင်ကြီး၏ အေးမြသော နံနက်ခင်းကို အကြိုက်ဆုံးဖြစ်သည်။']],
  ['健司', 'Kenji', 'ကင်ဂျီ', 45, 'osaka', ['研究佛塔建筑的老师，正在拍金塔“玉米穗”的每一道棱。', 'A teacher of pagoda architecture, photographing every rib of the corncob spire.', 'စေတီဗိသုကာ ဆရာဖြစ်ပြီး ပြောင်းဖူးပုံ စေတီ၏ အရိုးတိုင်းကို ဓာတ်ပုံရိုက်နေသည်။']],
  ['哥辛', 'Ko Zin', 'ကိုဇင်', 23, 'mandalay', ['第一次来高原，没想到这里晚上要穿外套。', 'His first time in the highlands. He did not expect to need a jacket at night.', 'ကုန်းမြင့်ဒေသသို့ ပထမဆုံးလာခြင်းဖြစ်ပြီး ညဘက် အင်္ကျီထူ ဝတ်ရမည်ဟု မထင်ခဲ့ပါ။']],
  ['安娜', 'Ana', 'အန်နာ', 34, 'berlin', ['画速写的旅人，本子里已经画满了东枝的红屋顶。', 'A sketching traveller whose notebook is already full of Taunggyi’s red roofs.', 'ပုံကြမ်းဆွဲသော ခရီးသည်ဖြစ်ပြီး မှတ်စုစာအုပ်ထဲ တောင်ကြီး၏ အမိုးနီများ ပြည့်နေပြီ။']],
  ['玛蒂丽', 'Ma Thiri', 'မသီရိ', 29, 'bagan', ['从蒲甘来的导游，说这座寺让她想起家乡的阿南达寺。', 'A guide from Bagan. This temple, she says, reminds her of Ananda at home.', 'ပုဂံမှ ဧည့်လမ်းညွှန်ဖြစ်ပြီး ဤဘုရားက ဇာတိ အာနန္ဒာဘုရားကို သတိရစေသည်ဟု ဆိုသည်။']],
  // flower sellers
  ['杜拉', 'Daw Hla', 'ဒေါ်လှ', 58, 'taunggyi', ['在石阶口卖了三十年花，熟客都叫她“花婆婆”。', 'She has sold flowers at the foot of the stairs for thirty years. Regulars call her Grandma Flower.', 'စောင်းတန်းအဝတွင် နှစ်သုံးဆယ် ပန်းရောင်းခဲ့ပြီး ဖောက်သည်များက ပန်းအဖွားဟု ခေါ်ကြသည်။']],
  ['玛昂', 'Ma Ohn', 'မအုန်း', 36, 'taunggyi', ['卖茉莉和蜡烛，节日夜里一晚能卖出几百支。', 'She sells jasmine and candles, and on festival nights sells hundreds of them.', 'စံပယ်ပန်းနှင့် ဖယောင်းတိုင် ရောင်းပြီး ပွဲတော်ညများတွင် ရာနှင့်ချီ ရောင်းရသည်။']],
  ['南坎', 'Nang Kham', 'နန်းခမ်း', 21, 'hopong', ['帮姑姑看摊，空闲时会编小小的竹灯笼。', 'Minding her aunt’s stall, she weaves tiny bamboo lanterns when it is quiet.', 'အဒေါ့်ဆိုင်ကို စောင့်ပေးရင်း အားလပ်ချိန်တွင် ဝါးမီးအိမ်ငယ်လေးများ ယက်သည်။']],
  ['杜妙', 'Daw Mya', 'ဒေါ်မြ', 49, 'taunggyi', ['在气球广场边卖花环，给每个升空的热气球挂一串。', 'She sells garlands by the festival ground and hangs one on every balloon before it lifts.', 'မီးပုံးပျံကွင်းဘေးတွင် ပန်းကုံးရောင်းပြီး တက်မည့် မီးပုံးပျံတိုင်းကို တစ်ကုံးစီ ဆွဲပေးသည်။']],
];
const ROLE_ORDER = [['monk', 10], ['visitor', 5], ['villager', 5], ['devotee', 5], ['tourist', 6], ['seller', 4]];

export const PEOPLE = [];
{
  let i = 0;
  for (const [role, n] of ROLE_ORDER)
    for (let k = 0; k < n; k++, i++) {
      const [zh, en, my, age, home, bio, over] = PEOPLE_RAW[i];
      PEOPLE.push({ name: [zh, en, my], age, home: H[home], bio: typeof bio === 'number' ? MONK_BIO[bio] : bio, role: over || role });
    }
}

export const GREET = {
  monk: ['他微微点头：“愿你平安。”', 'He nods gently: “May you be well.”', '“ကျန်းမာချမ်းသာပါစေ” ဟု ခေါင်းညိတ်သည်။'],
  novice: ['小沙弥害羞地笑了笑。', 'The novice smiles shyly.', 'ကိုရင်လေး ရှက်ရှက်နှင့် ပြုံးသည်။'],
  other: ['“明格拉巴！”他们笑着回应。', '“Mingalaba!” comes the smiling reply.', '“မင်္ဂလာပါ” ဟု ပြုံး၍ ပြန်နှုတ်ဆက်သည်။'],
  shan: ['“迈松卡！”掸语的问候。', '“Mai soong kha!” A greeting in Shan.', '“မႂ်ႇသုင်ၶႃႈ” ဟု ရှမ်းလို နှုတ်ဆက်သည်။'],
};

export const BEASTS = {
  deer: { name: ['赤麂', 'Barking deer', 'ဂျီ'], tx: ['掸邦山林里常见的小鹿，受惊时会发出狗吠一样的叫声。', 'A small deer of the Shan forests. When startled it gives a call like a dog’s bark.', 'ရှမ်းတောင်တန်း သစ်တောများတွင် တွေ့ရသော သမင်ငယ်ဖြစ်ပြီး လန့်လျှင် ခွေးဟောင်သလို အော်သည်။'] },
  rabbit: { name: ['野兔', 'Hare', 'ယုန်'], tx: ['在林间空地上吃草，一有动静就钻回松林。', 'It grazes in the clearings and dives back into the pines at the slightest sound.', 'သစ်တောကွင်းလပ်တွင် မြက်စားပြီး အသံကြားသည်နှင့် ထင်းရှူးတောထဲ ပြန်ဝင်သည်။'] },
  dog: { name: ['寺庙小狗', 'Temple dog', 'ဘုရားခွေး'], tx: ['在山下广场打盹，僧侣们每天会分它一点饭。', 'It naps on the square below, and the monks share a little rice with it every day.', 'အောက်ရင်ပြင်တွင် အိပ်ငိုက်နေပြီး ရဟန်းများက နေ့စဉ် ထမင်းအနည်းငယ် ကျွေးကြသည်။'] },
};

export const BALLOON = {
  kicker: ['东枝热气球节', 'Taunggyi balloon festival', 'တောင်ကြီး မီးပုံးပျံပွဲ'],
  state: {
    inflate: ['正在充热气', 'Filling with hot air', 'လေပူ ဖြည့်နေသည်'],
    rise: ['正在升空', 'Rising', 'တက်နေသည်'],
    cruise: ['在山顶上空巡游', 'Drifting above the hill', 'တောင်ပေါ်တွင် ပျံဝဲနေသည်'],
    leave: ['随风飘远', 'Drifting away on the wind', 'လေနှင့်အတူ လွင့်သွားသည်'],
  },
  tx: ['每年缅历八月（约公历十一月）的点灯节，东枝各村用纸糊出巨大的热气球比赛。白天放动物造型，夜里放挂满灯笼和烟花的“灯火气球”。', 'Each year at the Tazaungdaing festival of lights, around November, the villages of Taunggyi compete with huge paper balloons: animal shapes by day, and at night balloons hung with lanterns and fireworks.', 'နှစ်စဉ် တန်ဆောင်မုန်းလ (နိုဝင်ဘာဝန်းကျင်) တန်ဆောင်တိုင်ပွဲတွင် တောင်ကြီးရွာများက စက္ကူမီးပုံးပျံကြီးများဖြင့် ယှဉ်ပြိုင်ကြသည်။ နေ့ဘက် တိရစ္ဆာန်ပုံ၊ ညဘက် မီးအိမ်နှင့် မီးရှူးမီးပန်းများ ဆွဲထားသော မီးပုံးပျံများ လွှတ်ကြသည်။'],
};

export const GUIDE = {
  kicker: ['导览', 'Guide', 'လမ်းညွှန်'],
  title: ['东枝 · 苏拉穆尼寺', 'Taunggyi · Sulamuni Temple', 'တောင်ကြီး · စူဠာမုနိဘုရား'],
  sub: ['掸邦高原 · 海拔约 1400 米', 'Shan plateau · about 1,400 m up', 'ရှမ်းကုန်းပြင်မြင့် · ပင်လယ်ရေမျက်နှာပြင်အထက် မီတာ ၁၄၀၀ ခန့်'],
  tx: [
    ['东枝是掸邦首府，“东枝”在缅语里意为“大山”。山顶的苏拉穆尼寺白墙金顶，四面门廊致敬蒲甘阿南达寺。', 'Taunggyi is the capital of Shan State; its name means “big mountain”. Sulamuni Temple on the hilltop has white walls, a golden spire and four porches that recall Ananda Temple in Bagan.', 'တောင်ကြီးသည် ရှမ်းပြည်နယ်၏ မြို့တော်ဖြစ်ပြီး “တောင်ကြီး” ဟု အဓိပ္ပာယ်ရသည်။ တောင်ထိပ်ရှိ စူဠာမုနိဘုရားသည် နံရံဖြူ၊ ရွှေစေတီနှင့် မုခ်လေးဖက်ပါရှိ၍ ပုဂံ အာနန္ဒာဘုရားကို အမှတ်ရစေသည်။'],
    ['点一点寺庙、石阶、山门、民居、行人、动物和热气球，都会有介绍；拖动旋转，滚轮缩放。', 'Click the temple, stairs, gate, houses, people, animals or balloons to learn about them. Drag to turn, scroll to zoom.', 'ဘုရား၊ လှေကား၊ မုခ်ဦး၊ အိမ်များ၊ လူများ၊ တိရစ္ဆာန်များ၊ မီးပုံးပျံများကို နှိပ်၍ ဖတ်ရှုနိုင်သည်။ ဆွဲ၍ လှည့်ပြီး ဘီးလှိမ့်၍ ချဲ့ချုံ့ပါ။'],
  ],
  go: ['去看看', 'Have a look', 'ကြည့်ရန်'],
};
