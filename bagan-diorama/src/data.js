// Words for the cards: the people on the plain, animals, carts, boats and balloons.
// Every text is [zh, en, my]. All people are fictional.

export const ROLES = {
  monk: ['僧侣', 'Monk', 'ရဟန်းတော်'],
  novice: ['小沙弥', 'Novice monk', 'ကိုရင်'],
  pilgrim: ['朝圣者', 'Pilgrim', 'ဘုရားဖူး'],
  villager: ['村民', 'Villager', 'ရွာသား'],
  devotee: ['信众', 'Devotee', 'ဒါယကာ'],
  tourist: ['游客', 'Visitor', 'ခရီးသည်'],
  crew: ['热气球地勤', 'Balloon crew', 'မီးပုံးပျံအဖွဲ့'],
  seller: ['摊主', 'Stallholder', 'ဈေးသည်'],
};

export const STATUS = {
  alms: ['沿环路托钵化缘', 'On the alms round along the ring road', 'ဆွမ်းခံလမ်းတွင် ကြွနေသည်'],
  circle: ['绕寺经行', 'Walking around the temple', 'ဘုရားပတ်လည် လှည့်လည်နေသည်'],
  stroll: ['在寺院里参观', 'Looking round the temple yard', 'ဘုရားဝင်းထဲ လှည့်ကြည့်နေသည်'],
  path: ['走在寺庙与村庄之间的小路上', 'On the path between temple and village', 'ဘုရားနှင့် ရွာကြား လမ်းပေါ်တွင် လျှောက်နေသည်'],
  street: ['走在村里的街上', 'Walking down the village street', 'ရွာလမ်းပေါ်တွင် လျှောက်နေသည်'],
  hike: ['背着背包徒步看塔', 'Hiking from temple to temple', 'ဘုရားတစ်ဆူမှ တစ်ဆူ လမ်းလျှောက်နေသည်'],
  kneel: ['跪拜祈福', 'Kneeling in prayer', 'ဒူးထောက် ဝတ်ပြုနေသည်'],
  offer: ['在门廊前献花', 'Offering flowers at the porch', 'မုခ်ရှေ့တွင် ပန်းကပ်လှူနေသည်'],
  photo: ['举起相机拍照', 'Taking photographs', 'ဓာတ်ပုံ ရိုက်နေသည်'],
  look: ['仰望热气球', 'Watching the balloons', 'မီးပုံးပျံများကို မော့ကြည့်နေသည်'],
  sell: ['在摊前招呼客人', 'Minding the stall', 'ဆိုင်တွင် ဈေးရောင်းနေသည်'],
};

const H = {
  oldBagan: ['老蒲甘', 'Old Bagan', 'ပုဂံမြို့ဟောင်း'],
  newBagan: ['新蒲甘', 'New Bagan', 'ပုဂံမြို့သစ်'],
  nyaungu: ['娘乌', 'Nyaung-U', 'ညောင်ဦး'],
  myinkaba: ['敏卡巴村', 'Myinkaba', 'မြင်းကပါ'],
  minnanthu: ['敏南都村', 'Minnanthu', 'မင်းနန္သူ'],
  pakokku: ['木各具', 'Pakokku', 'ပခုက္ကူ'],
  salay: ['沙列', 'Salay', 'စလေ'],
  chauk: ['稍埠', 'Chauk', 'ချောက်'],
  popa: ['波巴山', 'Mount Popa', 'ပုပ္ပား'],
  mandalay: ['曼德勒', 'Mandalay', 'မန္တလေး'],
  yangon: ['仰光', 'Yangon', 'ရန်ကုန်'],
  bago: ['勃固', 'Bago', 'ပဲခူး'],
  monywa: ['蒙育瓦', 'Monywa', 'မုံရွာ'],
  france: ['法国', 'France', 'ပြင်သစ်'],
  japan: ['日本', 'Japan', 'ဂျပန်'],
  thailand: ['泰国', 'Thailand', 'ထိုင်း'],
  germany: ['德国', 'Germany', 'ဂျာမနီ'],
  china: ['中国', 'China', 'တရုတ်'],
  australia: ['澳大利亚', 'Australia', 'ဩစတြေးလျ'],
  korea: ['韩国', 'Korea', 'ကိုရီးယား'],
  italy: ['意大利', 'Italy', 'အီတလီ'],
  canada: ['加拿大', 'Canada', 'ကနေဒါ'],
};
const FOREIGN = new Set(['france', 'japan', 'thailand', 'germany', 'china', 'australia', 'korea', 'italy', 'canada']);

// one entry per person, in the order the crowd creates them:
// 9 monks on the alms round (two novices), 5 monks in the yard, 4 visitors in the yard, 4 on the path,
// 6 villagers, 1 hiker, 6 kneeling and 3 offering devotees, 5 photographers, 6 balloon watchers, 7 stallholders
// [name zh, en, my, age, home, bio zh, bio en, bio my, role, status]
// prettier-ignore
const LIST = [
  ['吴般若达马', 'U Pyinnya Dhamma', 'ဦးပညာဓမ္မ', 64, 'myinkaba', '手持棕榈叶扇走在托钵队伍最前面，这条路他已经走了四十年。', 'He leads the alms round with a palm-leaf fan. He has walked this road for forty years.', 'ထန်းရွက်ယပ်ကို ကိုင်၍ ဆွမ်းခံတန်း၏ ရှေ့ဆုံးမှ ကြွနေသည်။ ဤလမ်းကို နှစ်လေးဆယ် လျှောက်ခဲ့ပြီ။', 'monk', 'alms'],
  ['吴奥巴萨', 'U Obhasa', 'ဦးဩဘာသ', 47, 'pakokku', '在木各具学习经典，如今教小沙弥读巴利文。', 'He studied the scriptures in Pakokku and now teaches the novices to read Pali.', 'ပခုက္ကူတွင် စာပေသင်ယူခဲ့ပြီး ယခု ကိုရင်များကို ပါဠိစာ သင်ပေးသည်။', 'monk', 'alms'],
  ['吴坎达', 'U Khanda', 'ဦးခန္ဓာ', 39, 'nyaungu', '知道路上哪一户人家会早早端着米饭等在门口。', 'He knows which houses along the road will be waiting at the door with rice.', 'လမ်းတစ်လျှောက် မည်သည့်အိမ်က ထမင်းနှင့် တံခါးဝတွင် စောင့်နေမည်ကို သိသည်။', 'monk', 'alms'],
  ['吴德加', 'U Tejaka', 'ဦးတေဇက', 52, 'salay', '来自下游沙列的寺院，擅长修补古老的贝叶经。', 'He came from the monasteries of Salay downriver and mends old palm-leaf manuscripts.', 'မြစ်အောက်ပိုင်း စလေကျောင်းမှ ကြွလာပြီး ပေစာဟောင်းများကို ပြုပြင်တတ်သည်။', 'monk', 'alms'],
  ['吴苏玛纳', 'U Sumana', 'ဦးသုမန', 33, 'mandalay', '曼德勒人，每天日出前先把寺院的庭院扫一遍。', 'Born in Mandalay, he sweeps the temple yard every day before sunrise.', 'မန္တလေးသားဖြစ်ပြီး နေ့စဉ် နေမထွက်မီ ဘုရားဝင်းကို တံမြက်လှည်းသည်။', 'monk', 'alms'],
  ['吴维苏达', 'U Visuddha', 'ဦးဝိသုဒ္ဓ', 28, 'chauk', '很喜欢日出时的热气球，嘴上只说“今天早上天空真热闹”。', 'He loves the sunrise balloons, though all he says is that the sky is busy this morning.', 'နံနက်မီးပုံးပျံများကို နှစ်သက်သော်လည်း “ဒီမနက် ကောင်းကင်စည်ကားတယ်” ဟုသာ ပြောသည်။', 'monk', 'alms'],
  ['吴因达卡', 'U Indaka', 'ဦးဣန္ဒက', 41, 'monywa', '光脚走在发烫的沙路上，步子一点也不慢。', 'He walks barefoot on the hot sand road without slowing down.', 'ပူနေသော သဲလမ်းပေါ်တွင် ဖိနပ်မပါဘဲ မနှေးမကွေး ကြွသည်။', 'monk', 'alms'],
  ['信苏里亚', 'Shin Thuriya', 'ရှင်သူရိယ', 11, 'nyaungu', '托钵队伍里年纪最小的，钵大得几乎抱不住。', 'The youngest on the round. His alms bowl is almost too big to carry.', 'ဆွမ်းခံတန်းတွင် အငယ်ဆုံးဖြစ်ပြီး သပိတ်ကို မနိုင့်တနိုင် ပိုက်ထားသည်။', 'novice', 'alms'],
  ['信纳加', 'Shin Naga', 'ရှင်နာဂ', 12, 'minnanthu', '一路数路边的佛塔，数到一百多就乱了。', 'He counts the stupas along the road and loses track somewhere past a hundred.', 'လမ်းဘေးစေတီများကို ရေတွက်ရင်း တစ်ရာကျော်တွင် မှားသွားတတ်သည်။', 'novice', 'alms'],
  ['吴悉拉', 'U Thila', 'ဦးသီလ', 70, 'oldBagan', '阿南达寺最年长的僧人，每天清晨绕寺三圈。', 'The oldest monk at Ananda. He walks round the temple three times every morning.', 'အာနန္ဒာတွင် သက်တော်အကြီးဆုံး ရဟန်းဖြစ်ပြီး နံနက်တိုင်း ဘုရားကို သုံးပတ် လှည့်သည်။', 'monk', 'circle'],
  ['吴戈维达', 'U Kovida', 'ဦးကောဝိဒ', 45, 'yangon', '曾是仰光的工程师，如今边走边默诵经文。', 'Once an engineer in Yangon, he now recites the suttas under his breath as he walks.', 'ရန်ကုန်တွင် အင်ဂျင်နီယာ ဖြစ်ခဲ့ပြီး ယခု ကြွရင်း သုတ်ကို တိုးတိုး ရွတ်သည်။', 'monk', 'circle'],
  ['吴泽雅', 'U Zeya', 'ဦးဇေယျ', 36, 'bago', '熟悉四尊立佛的故事，谁问他都愿意讲。', 'He knows the story of each of the four standing Buddhas and tells it to anyone who asks.', 'ရပ်တော်မူဘုရားလေးဆူ၏ ဇာတ်လမ်းကို သိပြီး မေးသူတိုင်းကို ပြောပြသည်။', 'monk', 'circle'],
  ['吴梅达', 'U Medha', 'ဦးမေဓာ', 58, 'pakokku', '负责回廊里的油灯，熟悉老墙上的每一道裂缝。', 'He tends the oil lamps in the corridors and knows every crack in the old walls.', 'စင်္ကြံရှိ ဆီမီးများကို စောင့်ရှောက်ပြီး နံရံဟောင်းရှိ အက်ကြောင်းတိုင်းကို သိသည်။', 'monk', 'circle'],
  ['吴达马萨米', 'U Dhammasami', 'ဦးဓမ္မသာမိ', 31, 'popa', '在波巴山脚长大，说蒲甘是他住过最平坦的地方。', 'He grew up at the foot of Mount Popa and says Bagan is the flattest place he has ever lived.', 'ပုပ္ပားတောင်ခြေတွင် ကြီးပြင်းခဲ့ပြီး ပုဂံသည် သူနေဖူးသမျှတွင် အပြန့်ပြူးဆုံးနေရာဟု ဆိုသည်။', 'monk', 'circle'],
  ['克莱尔', 'Claire', 'ကလဲယား', 34, 'france', '法国建筑师，在小本子上画阿南达寺的十字形平面。', 'An architect from France, sketching Ananda’s cross-shaped plan in a small notebook.', 'ပြင်သစ်ဗိသုကာပညာရှင်ဖြစ်ပြီး အာနန္ဒာ၏ ကြက်ခြေခတ်ပုံစံကို မှတ်စုစာအုပ်ထဲ ပုံကြမ်းဆွဲနေသည်။', 'tourist', 'stroll'],
  ['佐藤健太', 'Kenta Sato', 'ကင်တာ ဆာတို', 52, 'japan', '第三次来蒲甘，说每次来这里的光都不一样。', 'On his third visit. He says the light here is different every time.', 'တတိယအကြိမ် လာရောက်ခြင်းဖြစ်ပြီး လာတိုင်း အလင်းရောင် မတူဟု ဆိုသည်။', 'tourist', 'stroll'],
  ['苏妮达', 'Sunida', 'ဆူနီဒါ', 26, 'thailand', '泰国学生，正在数外回廊里的佛像。', 'A student from Thailand, counting the Buddha images in the outer corridor.', 'ထိုင်းကျောင်းသူဖြစ်ပြီး အပြင်စင်္ကြံရှိ ဆင်းတုတော်များကို ရေတွက်နေသည်။', 'tourist', 'stroll'],
  ['杜钦钦', 'Daw Khin Khin', 'ဒေါ်ခင်ခင်', 61, 'yangon', '带孙辈从仰光来，看看她外婆当年礼佛的地方。', 'She brought her grandchildren from Yangon to see where her own grandmother came to pray.', 'ရန်ကုန်မှ မြေးများကို ခေါ်လာပြီး သူ့အဘွား ဘုရားဝတ်ပြုခဲ့သည့်နေရာကို ပြနေသည်။', 'pilgrim', 'stroll'],
  ['玛埃埃', 'Ma Aye Aye', 'မအေးအေး', 24, 'nyaungu', '捧着黄色的紫檀花，要献给南门廊的佛像。', 'She carries yellow padauk flowers to offer at the southern porch.', 'ပိတောက်ပန်းဝါများကို တောင်ဘက်မုခ်တွင် ကပ်လှူရန် ယူလာသည်။', 'pilgrim', 'path'],
  ['杜敏敏', 'Daw Myint Myint', 'ဒေါ်မြင့်မြင့်', 55, 'myinkaba', '每逢月圆日都会带粉色莲花来。', 'She brings pink lotus flowers on every full-moon day.', 'လပြည့်နေ့တိုင်း ကြာပန်းနုရောင်များ ယူလာသည်။', 'pilgrim', 'path'],
  ['玛丁丁', 'Ma Tin Tin', 'မတင်တင်', 30, 'newBagan', '头顶一盘水果，要供养寺里的僧人。', 'She balances a tray of fruit for the monks on her head.', 'ရဟန်းတော်များအတွက် သစ်သီးဗန်းကို ခေါင်းပေါ်တွင် ရွက်လာသည်။', 'pilgrim', 'path'],
  ['哥昂', 'Ko Aung', 'ကိုအောင်', 37, 'pakokku', '放假的中学老师，戴草帽遮太阳。', 'A schoolteacher on holiday, wearing a straw hat against the sun.', 'ကျောင်းပိတ်ရက်တွင် လာသော ဆရာဖြစ်ပြီး နေပူကာ ကောက်ရိုးဦးထုပ် ဆောင်းထားသည်။', 'pilgrim', 'path'],
  ['吴巴丁', 'U Ba Tin', 'ဦးဘတင်', 66, 'myinkaba', '村里的老漆匠，戴着草帽去集市买竹子。', 'The village’s old lacquer craftsman, off to market for bamboo.', 'ရွာ၏ ယွန်းထည်ဆရာကြီးဖြစ်ပြီး ဝါးဝယ်ရန် ဈေးသို့ သွားနေသည်။', 'villager', 'street'],
  ['杜拉', 'Daw Hla', 'ဒေါ်လှ', 48, 'myinkaba', '端着一盘罗望子和棕榈糖去卖。', 'She carries a tray of tamarind and palm sugar to sell.', 'မန်ကျည်းနှင့် ထန်းလျက်ဗန်းကို ရောင်းရန် ယူသွားသည်။', 'villager', 'street'],
  ['哥丹温', 'Ko Than Win', 'ကိုသန်းဝင်း', 35, 'minnanthu', '平时给游客赶马车，今天轮到表弟驾车。', 'He usually drives a horse cart for visitors; today his cousin has the reins.', 'ခရီးသည်များအတွက် မြင်းလှည်းမောင်းလေ့ရှိပြီး ယနေ့ ဝမ်းကွဲညီက မောင်းသည်။', 'villager', 'street'],
  ['貌觉', 'Maung Kyaw', 'မောင်ကျော်', 14, 'minnanthu', '沿着沙路去上学，照例又快迟到了。', 'On his way to school along the sandy road, nearly late as usual.', 'သဲလမ်းအတိုင်း ကျောင်းသို့ သွားနေပြီး ထုံးစံအတိုင်း နောက်ကျလုနီး ဖြစ်နေသည်။', 'villager', 'street'],
  ['玛桑', 'Ma San', 'မစန်း', 27, 'nyaungu', '在早市上用托盘卖蔬菜。', 'She sells vegetables from a tray at the morning market.', 'နံနက်ဈေးတွင် ဟင်းသီးဟင်းရွက်ဗန်း ရောင်းသည်။', 'villager', 'street'],
  ['吴佐', 'U Zaw', 'ဦးဇော်', 59, 'myinkaba', '在古塔之间种花生和芝麻的农民。', 'A farmer who grows peanuts and sesame between the old temples.', 'ဘုရားဟောင်းများကြားတွင် မြေပဲနှင့် နှမ်း စိုက်သော တောင်သူ ဖြစ်သည်။', 'villager', 'street'],
  ['卢卡斯', 'Lukas', 'လူးကပ်စ်', 29, 'germany', '骑车逛了一天的塔，现在步行去江边。', 'He cycled from temple to temple all day and is now walking down to the river.', 'တစ်နေကုန် စက်ဘီးဖြင့် ဘုရားလှည့်ခဲ့ပြီး ယခု မြစ်ကမ်းသို့ လမ်းလျှောက်သွားနေသည်။', 'tourist', 'hike'],
  ['杜埃', 'Daw Aye', 'ဒေါ်အေး', 72, 'oldBagan', '五十年来每天早上都在南面佛像前祈祷。', 'She has prayed before the southern Buddha every morning for fifty years.', 'နှစ်ငါးဆယ်လုံးလုံး နံနက်တိုင်း တောင်ဘက်ဘုရားရှေ့တွင် ဆုတောင်းခဲ့သည်။', 'devotee', 'kneel'],
  ['哥敏', 'Ko Min', 'ကိုမင်း', 33, 'yangon', '女儿出生后专程来还愿。', 'He came to give thanks after his daughter was born.', 'သမီးလေး မွေးဖွားပြီးနောက် ကျေးဇူးတင်ရန် လာရောက်သည်။', 'devotee', 'kneel'],
  ['玛苏苏', 'Ma Su Su', 'မစုစု', 21, 'mandalay', '考试前来祈福的大学生。', 'A university student praying before her exams.', 'စာမေးပွဲမတိုင်မီ ဆုတောင်းရန် လာသော တက္ကသိုလ်ကျောင်းသူ ဖြစ်သည်။', 'devotee', 'kneel'],
  ['吴拉貌', 'U Hla Maung', 'ဦးလှမောင်', 68, 'salay', '退休的船夫，年轻时在伊洛瓦底江上摆渡香客。', 'A retired boatman who once ferried pilgrims across the Irrawaddy.', 'ငယ်စဉ်က ဧရာဝတီမြစ်ကို ဘုရားဖူးများ ကူးပို့ခဲ့သော အငြိမ်းစား လှေသမား ဖြစ်သည်။', 'devotee', 'kneel'],
  ['杜内', 'Daw Nwe', 'ဒေါ်နွယ်', 46, 'chauk', '为家里的田地祈求雨水。', 'She is praying for rain for her family’s fields.', 'မိသားစု၏ လယ်ယာများအတွက် မိုးရွာရန် ဆုတောင်းနေသည်။', 'devotee', 'kneel'],
  ['貌温', 'Maung Win', 'မောင်ဝင်း', 17, 'nyaungu', '安静地跪在祖母身边。', 'He kneels quietly beside his grandmother.', 'အဘွားဘေးတွင် ငြိမ်ငြိမ်လေး ဒူးထောက်နေသည်။', 'devotee', 'kneel'],
  ['玛钦', 'Ma Khin', 'မခင်', 32, 'newBagan', '献上天亮前亲手串好的茉莉花环。', 'She offers jasmine garlands she threaded herself before dawn.', 'အရုဏ်မတက်မီ ကိုယ်တိုင်သီထားသော စံပယ်ပန်းကုံးကို ကပ်လှူသည်။', 'devotee', 'offer'],
  ['杜丹', 'Daw Than', 'ဒေါ်သန်း', 63, 'myinkaba', '每周都带自家院子里的花来。', 'She brings flowers from her own garden every week.', 'အပတ်တိုင်း ကိုယ်ပိုင်ခြံမှ ပန်းများ ယူလာသည်။', 'devotee', 'offer'],
  ['哥丁', 'Ko Tin', 'ကိုတင်', 40, 'bago', '为新开的小店献上黄色的花。', 'He offers yellow flowers for the little shop he has just opened.', 'ဖွင့်ခါစ ဆိုင်လေးအတွက် ပန်းဝါများ ကပ်လှူသည်။', 'devotee', 'offer'],
  ['王磊', 'Wang Lei', 'ဝမ်လေ့', 31, 'china', '为了拍到完美的热气球日出，已经连等了三个早上。', 'He has waited three mornings in a row for the perfect balloon sunrise.', 'မီးပုံးပျံ နေထွက်ပုံ အကောင်းဆုံးကို ရိုက်ရန် နံနက်သုံးကြိမ် ဆက်တိုက် စောင့်ခဲ့ပြီ။', 'tourist', 'photo'],
  ['艾玛', 'Emma', 'အမ်မာ', 27, 'australia', '比起风景，更爱拍砖雕的细节。', 'She photographs the carved brickwork more than the views.', 'ရှုခင်းထက် အုတ်ပန်းပုအသေးစိတ်ကို ပိုရိုက်သည်။', 'tourist', 'photo'],
  ['哥纽', 'Ko Nyo', 'ကိုညို', 38, 'nyaungu', '本地导游，如今也给新婚夫妇拍纪念照。', 'A local guide who now also photographs newly married couples.', 'ဒေသခံ ဧည့်လမ်းညွှန်ဖြစ်ပြီး ယခု မင်္ဂလာဓာတ်ပုံများပါ ရိုက်ပေးသည်။', 'villager', 'photo'],
  ['朴智恩', 'Park Ji-eun', 'ပတ်ဂျီအွန်း', 24, 'korea', '在给国内的朋友拍旅行视频。', 'She is filming a travel video for her friends back home.', 'နိုင်ငံရှိ သူငယ်ချင်းများအတွက် ခရီးသွားဗီဒီယို ရိုက်နေသည်။', 'tourist', 'photo'],
  ['马可', 'Marco', 'မာကို', 45, 'italy', '每天傍晚登上同一座塔台，等瑞山陀塔上最后一缕光。', 'Every evening he climbs the same terrace to catch the last light on Shwesandaw.', 'ညနေတိုင်း တူညီသော ပစ္စယာပေါ်တက်၍ ရွှေဆံတော်ပေါ်ရှိ နောက်ဆုံးအလင်းကို စောင့်သည်။', 'tourist', 'photo'],
  ['李雅', 'Li Ya', 'လီယာ', 9, 'china', '跟着妈妈来的小女孩，正指着热气球一个一个数。', 'A little girl here with her mother, pointing at the balloons and counting them one by one.', 'အမေနှင့်အတူ လာသော ကလေးမလေးဖြစ်ပြီး မီးပုံးပျံများကို တစ်လုံးချင်း လက်ညှိုးထိုး ရေတွက်နေသည်။', 'tourist', 'look'],
  ['陈静', 'Chen Jing', 'ချန်ကျင်း', 36, 'china', '答应女儿明年一起去坐热气球。', 'She has promised her daughter a balloon ride next year.', 'နောက်နှစ် မီးပုံးပျံ အတူစီးမည်ဟု သမီးကို ကတိပေးထားသည်။', 'tourist', 'look'],
  ['吉姆', 'Jim', 'ဂျင်မ်', 67, 'canada', '退休飞行员，对每只热气球的降落都要点评一番。', 'A retired pilot with an opinion on every balloon landing.', 'အငြိမ်းစား လေယာဉ်မှူးဖြစ်ပြီး မီးပုံးပျံ ဆင်းသက်ပုံတိုင်းကို ဝေဖန်တတ်သည်။', 'tourist', 'look'],
  ['哥觉觉', 'Ko Kyaw Kyaw', 'ကိုကျော်ကျော်', 34, 'nyaungu', '热气球地勤，盯着飞行员的手势。', 'Ground crew, watching for the pilot’s signal.', 'မြေပြင်အဖွဲ့ဝင်ဖြစ်ပြီး လေယာဉ်မှူး၏ အချက်ပြမှုကို စောင့်ကြည့်နေသည်။', 'crew', 'look'],
  ['玛蒂达', 'Ma Thida', 'မသီတာ', 25, 'nyaungu', '也是地勤，负责在吊篮里备好毯子和热茶。', 'Also ground crew: she packs the baskets with blankets and hot tea.', 'မြေပြင်အဖွဲ့ဝင်ပင်ဖြစ်ပြီး ခြင်းတောင်းထဲ စောင်နှင့် လက်ဖက်ရည်ပူ ပြင်ဆင်ပေးသည်။', 'crew', 'look'],
  ['吴觉', 'U Kyaw', 'ဦးကျော်', 50, 'salay', '爬上江岸高处，同时看江上的船和天上的热气球。', 'He climbed the high bank to watch the boats on the river and the balloons above at once.', 'မြစ်ကမ်းမြင့်ပေါ်တက်၍ မြစ်ထဲမှ လှေများနှင့် ကောင်းကင်မှ မီးပုံးပျံများကို တစ်ပြိုင်နက် ကြည့်နေသည်။', 'villager', 'look'],
  ['玛温', 'Ma Win', 'မဝင်း', 29, 'myinkaba', '卖临摹寺庙壁画的沙画。', 'She sells sand paintings copied from the temple murals.', 'ဘုရားနံရံဆေးရေးပန်းချီကို ကူးယူထားသော သဲပန်းချီများ ရောင်းသည်။', 'seller', 'sell'],
  ['杜桑', 'Daw San', 'ဒေါ်စံ', 57, 'myinkaba', '卖自家作坊做的红黑漆器碗。', 'She sells red and black lacquer bowls from her family’s workshop.', 'မိသားစု အလုပ်ရုံမှ ပြုလုပ်သော အနီအနက် ယွန်းထည်များ ရောင်းသည်။', 'seller', 'sell'],
  ['玛妙', 'Ma Myo', 'မမျိုး', 22, 'nyaungu', '给游客的脸颊画特纳卡图案。', 'She paints thanaka patterns on visitors’ cheeks.', 'ခရီးသည်များ၏ ပါးပြင်ပေါ်တွင် သနပ်ခါး လိမ်းပေးသည်။', 'seller', 'sell'],
  ['吴丹', 'U Than', 'ဦးသန်း', 64, 'popa', '卖波巴山来的棕榈糖。', 'He sells palm sugar from Mount Popa.', 'ပုပ္ပားတောင်မှ ထန်းလျက်များ ရောင်းသည်။', 'seller', 'sell'],
  ['杜努', 'Daw Nu', 'ဒေါ်နု', 49, 'newBagan', '在东门廊卖笼基和披肩。', 'She sells longyi and shawls by the eastern porch.', 'အရှေ့မုခ်အနီးတွင် လုံချည်နှင့် ပုဝါများ ရောင်းသည်။', 'seller', 'sell'],
  ['哥拉', 'Ko Hla', 'ကိုလှ', 33, 'minnanthu', '雕刻小木热气球和提线木偶。', 'He carves little wooden balloons and string puppets.', 'သစ်သားမီးပုံးပျံငယ်များနှင့် ရုပ်သေးရုပ်များ ထွင်းသည်။', 'seller', 'sell'],
  ['玛埃埃钦', 'Ma Ei Ei Khin', 'မအိအိခင်', 19, 'minnanthu', '在自家摊子卖冰椰子水。', 'She sells cold coconut water from her family’s stall.', 'မိသားစုဆိုင်တွင် အုန်းရည်အေး ရောင်းသည်။', 'seller', 'sell'],
];
export const PEOPLE = LIST.map(([zh, en, my, age, home, bz, be, bm, role, status]) => ({ name: [zh, en, my], age, home: H[home], bio: [bz, be, bm], role, status, foreign: FOREIGN.has(home) }));

export const GREET = {
  monk: ['他微微点头：“愿你平安。”', 'He nods gently: “May you be well.”', '“ကျန်းမာချမ်းသာပါစေ” ဟု ခေါင်းညိတ်သည်။'],
  novice: ['小沙弥害羞地笑了笑。', 'The novice smiles shyly.', 'ကိုရင်လေး ရှက်ရှက်နှင့် ပြုံးသည်။'],
  seller: ['“来看看吧，便宜卖！”摊主笑着招呼。', '“Come and have a look, good price!” the stallholder smiles.', '“လာကြည့်ပါဦး၊ ဈေးသက်သာပါတယ်” ဟု ပြုံး၍ ခေါ်သည်။'],
  foreign: ['对方用不太熟练的缅语回答：“明格拉巴！”', '“Mingalaba!” comes the reply, in careful Burmese.', 'မြန်မာလို ဂရုတစိုက် “မင်္ဂလာပါ” ဟု ပြန်နှုတ်ဆက်သည်။'],
  other: ['“明格拉巴！”对方笑着回应。', '“Mingalaba!” comes the smiling reply.', '“မင်္ဂလာပါ” ဟု ပြုံး၍ ပြန်နှုတ်ဆက်သည်။'],
};

export const BEASTS = {
  cow: { name: ['瘤牛', 'Zebu', 'နွား'], tx: ['蒲甘的农民至今仍用这种背上有峰的牛犁地，种芝麻和花生。', 'Bagan’s farmers still plough their sesame and peanut fields with these humped cattle.', 'ပုဂံ တောင်သူများသည် ယနေ့တိုင် ဤနွားများဖြင့် နှမ်းနှင့် မြေပဲခင်းများကို ထွန်ယက်ကြသည်။'] },
  horse: { name: ['马', 'Horse', 'မြင်း'], tx: ['马拉着马车载游客往返各座寺塔，这一匹今天休息。', 'Horses pull the carts that carry visitors between the temples. This one has the day off.', 'မြင်းများသည် ဘုရားများကြား ခရီးသည်တင် လှည်းများကို ဆွဲကြသည်။ ဤမြင်းသည် ယနေ့ အနားယူနေသည်။'] },
  goat: { name: ['山羊', 'Goat', 'ဆိတ်'], tx: ['山羊在遗址周围啃干草，村里的孩子在一旁看着。', 'Goats graze the dry grass around the ruins while a village child keeps an eye on them.', 'ဆိတ်များသည် အပျက်အစီးများအနီး မြက်ခြောက်ကို စားနေပြီး ရွာကလေးတစ်ယောက်က စောင့်ကြည့်နေသည်။'] },
  dog: { name: ['村狗', 'Village dog', 'ရွာခွေး'], tx: ['好像每座寺庙都有一只在门廊阴凉里睡觉的狗。', 'Every temple seems to have a dog asleep in the shade of its porch.', 'ဘုရားတိုင်းတွင် မုခ်အရိပ်၌ အိပ်နေသော ခွေးတစ်ကောင် ရှိပုံရသည်။'] },
};

export const CARTS = [
  { name: ['红顶马车', 'Red-roofed carriage', 'အမိုးနီ မြင်းလှည်း'], driver: ['吴登', 'U Thein', 'ဦးသိန်း'], status: ['绕着阿南达寺行驶', 'Circling Ananda Temple', 'အာနန္ဒာဘုရားကို ပတ်မောင်းနေသည်'] },
  { name: ['绿顶马车', 'Green-roofed carriage', 'အမိုးစိမ်း မြင်းလှည်း'], driver: ['哥佐敏', 'Ko Zaw Min', 'ကိုဇော်မင်း'], status: ['绕着阿南达寺行驶', 'Circling Ananda Temple', 'အာနန္ဒာဘုရားကို ပတ်မောင်းနေသည်'] },
  { name: ['牛车', 'Ox cart', 'နွားလှည်း'], driver: ['吴貌', 'U Maung', 'ဦးမောင်'], status: ['在村路上慢慢走', 'Plodding along the village road', 'ရွာလမ်းတစ်လျှောက် ဖြည်းဖြည်း သွားနေသည်'] },
];
export const CART_TX = {
  horse: ['几代人以来，马车一直载着游客往返蒲甘各座寺塔，车夫熟悉沙地里的每一条近路。', 'For generations, horse carts have carried visitors between Bagan’s temples, and the drivers know every shortcut through the sand.', 'မျိုးဆက်များစွာ မြင်းလှည်းများသည် ပုဂံဘုရားများကြား ခရီးသည်များကို တင်ဆောင်ခဲ့ပြီး လှည်းသမားများသည် သဲလမ်းကြား ဖြတ်လမ်းတိုင်းကို သိကြသည်။'],
  ox: ['木轮牛车仍在村路上运送芝麻、柴火和水罐。', 'Wooden-wheeled ox carts still carry sesame, firewood and water jars along the village road.', 'သစ်သားဘီး နွားလှည်းများသည် ရွာလမ်းတစ်လျှောက် နှမ်း၊ ထင်းနှင့် ရေအိုးများကို ယနေ့တိုင် သယ်ဆောင်ကြသည်။'],
};

export const BOAT = {
  name: ['伊洛瓦底江木船', 'Irrawaddy boat', 'ဧရာဝတီ လှေ'],
  tx: ['长长的木船傍晚载游客看江上日落，清早载村民去对岸的集市。', 'Long wooden boats take visitors out for the sunset and carry villagers to the market across the river in the morning.', 'လှေရှည်များသည် ညနေတွင် ခရီးသည်များကို နေဝင်ချိန် ကြည့်ရန် ခေါ်သွားပြီး နံနက်တွင် ရွာသားများကို တစ်ဖက်ကမ်း ဈေးသို့ ပို့သည်။'],
  up: ['逆流而上', 'Heading upstream', 'မြစ်ညာသို့ ဆန်နေသည်'],
  down: ['顺流而下', 'Drifting downstream', 'မြစ်အောက်သို့ စုန်နေသည်'],
};

export const BALLOON = {
  kicker: ['蒲甘热气球', 'Bagan balloons', 'ပုဂံ မီးပုံးပျံ'],
  state: {
    inflate: ['正在充热气', 'Filling with hot air', 'လေပူ ဖြည့်နေသည်'],
    rise: ['正在升空', 'Rising', 'တက်နေသည်'],
    cruise: ['在万塔上空巡游', 'Drifting over the temples', 'ဘုရားများအထက် ပျံဝဲနေသည်'],
    leave: ['随风飘远', 'Drifting away on the wind', 'လေနှင့်အတူ လွင့်သွားသည်'],
  },
  tx: ['每年十月到次年四月，热气球在日出时从平原升起，旺季时一个早上会有二十多只同时升空。', 'From October to April balloons rise from the plain at sunrise; at the height of the season more than twenty go up together.', 'နှစ်စဉ် အောက်တိုဘာမှ ဧပြီအထိ နေထွက်ချိန်တွင် မီးပုံးပျံများ လွင်ပြင်မှ တက်ကြပြီး အချိန်ကောင်းတွင် နှစ်ဆယ်ကျော် တစ်ပြိုင်နက် တက်ကြသည်။'],
};

export const GUIDE = {
  kicker: ['导览', 'Guide', 'လမ်းညွှန်'],
  title: ['蒲甘 · 阿南达寺', 'Bagan · Ananda Temple', 'ပုဂံ · အာနန္ဒာဘုရား'],
  sub: ['伊洛瓦底江畔 · 三千五百多座古迹', 'On the Irrawaddy · more than 3,500 monuments', 'ဧရာဝတီမြစ်ကမ်း · ဘုရားပုထိုး ၃,၅၀၀ ကျော်'],
  tx: [
    ['蒲甘是十一至十三世纪蒲甘王朝的都城，平原上留下三千五百多座佛塔与寺庙，2019 年列入世界遗产。约 1105 年建成的阿南达寺是其中保存最好的一座。', 'Bagan was the capital of the Pagan kingdom from the eleventh to the thirteenth century. More than 3,500 temples and stupas remain on the plain, a World Heritage Site since 2019. Ananda, finished around 1105, is among the best preserved.', 'ပုဂံသည် ၁၁ ရာစုမှ ၁၃ ရာစုအထိ ပုဂံခေတ်၏ မြို့တော် ဖြစ်ခဲ့သည်။ လွင်ပြင်ပေါ်တွင် ဘုရားပုထိုး ၃,၅၀၀ ကျော် ကျန်ရှိပြီး ၂၀၁၉ ခုနှစ်တွင် ကမ္ဘာ့အမွေအနှစ် စာရင်းဝင်ခဲ့သည်။ ၁၁၀၅ ခုနှစ်ခန့်က ပြီးစီးသော အာနန္ဒာသည် အကောင်းဆုံး ထိန်းသိမ်းထားသော ဘုရားတစ်ဆူ ဖြစ်သည်။'],
    ['点一点寺塔、行人、动物、马车、木船和热气球，都会有介绍；拖动旋转，滚轮缩放，双击回到全景。', 'Click the temples, people, animals, carts, boats or balloons to learn about them. Drag to turn, scroll to zoom, double-click to see the whole plain again.', 'ဘုရားများ၊ လူများ၊ တိရစ္ဆာန်များ၊ လှည်းများ၊ လှေများ၊ မီးပုံးပျံများကို နှိပ်၍ ဖတ်ရှုနိုင်သည်။ ဆွဲ၍ လှည့်ပြီး ဘီးလှိမ့်၍ ချဲ့ချုံ့ကာ နှစ်ချက်နှိပ်၍ မူလမြင်ကွင်းသို့ ပြန်ပါ။'],
  ],
  go: ['去看看', 'Have a look', 'ကြည့်ရန်'],
};
