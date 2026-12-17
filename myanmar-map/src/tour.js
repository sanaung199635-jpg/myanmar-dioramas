// EXPLORE MYANMAR: the national journey, twenty shots from the whole country down to the
// reef off Myeik and back up to the country at night under falling snow. Durations are for
// the 3-minute version and scale for 60 s and 5 min; "loop" repeats for ever.
// shot: { at: city id | [lon, lat], dist, el (deg above the ground), az (deg, 0 = from the south), hour, weather, fx }
export const JOURNEY = [
  { at: [96.6, 19.4], dist: 2550, el: 52, az: 0, hour: 9, dur: 8, cap: ['一座悬浮的微缩国家', 'A floating miniature country', 'လေထဲပျံနေသော ပုံစံငယ်နိုင်ငံ'] },
  { at: 'yangon', dist: 150, el: 34, az: 20, hour: 16.8, dur: 10, cap: ['仰光 · 瑞光大金塔', 'Yangon · Shwedagon Pagoda', 'ရန်ကုန် · ရွှေတိဂုံ'] },
  { at: [95.3, 18.4], dist: 520, el: 30, az: -25, hour: 17.2, dur: 9, fx: 'river', cap: ['沿伊洛瓦底江北上', 'North along the Ayeyarwady', 'ဧရာဝတီမြစ်တစ်လျှောက် မြောက်ဘက်သို့'] },
  { at: 'naypyidaw', dist: 140, el: 28, az: 180, hour: 7.6, dur: 9, cap: ['内比都 · 白色大佛', 'Naypyidaw · the white Buddha', 'နေပြည်တော် · ဗုဒ္ဓရုပ်ပွားတော်'] },
  { at: 'bagan', dist: 170, el: 18, az: -60, hour: 6.7, dur: 10, weather: 'clear', cap: ['蒲甘 · 热气球日出', 'Bagan · balloons at sunrise', 'ပုဂံ · နေထွက်ချိန် မီးပုံးပျံ'] },
  { at: 'mandalay', dist: 150, el: 40, az: 30, hour: 10, dur: 9, cap: ['曼德勒 · 皇宫与护城河', 'Mandalay · palace and moat', 'မန္တလေး · နန်းတော်နှင့် ကျုံး'] },
  { at: 'rih', dist: 120, el: 34, az: 60, hour: 7.2, dur: 9, cap: ['钦邦 · 心形湖', 'Chin State · the heart-shaped Rih Lake', 'ချင်းပြည်နယ် · ရိဒ်ကန်'] },
  { at: 'myitsone', dist: 150, el: 36, az: -20, hour: 9.5, dur: 9, cap: ['密松 · 两江交汇成伊洛瓦底江', 'Myitsone · two rivers become the Ayeyarwady', 'မြစ်ဆုံ'] },
  { at: 'myitkyina', dist: 95, el: 30, az: 40, hour: 11, dur: 9, cap: ['密支那 · 目瑙纵歌', 'Myitkyina · the Manau dance', 'မြစ်ကြီးနား · မနောပွဲ'] },
  { at: 'muse', dist: 130, el: 34, az: 160, hour: 13, dur: 8, cap: ['木姐 · 中缅边境口岸', 'Muse · the border gate', 'မူဆယ် · နယ်စပ်ဂိတ်'] },
  { at: 'lashio', dist: 120, el: 26, az: -40, hour: 7, dur: 8, weather: 'cloudsea', cap: ['腊戍 · 云海中的曼苏寺', 'Lashio · Mansu above the clouds', 'လားရှိုး · တိမ်ပင်လယ်'] },
  { at: 'taunggyi', dist: 150, el: 24, az: 120, hour: 19.2, dur: 9, cap: ['东枝 · 夜空中的热气球', 'Taunggyi · fire balloons at night', 'တောင်ကြီး · မီးပုံးပျံ'] },
  { at: 'tachileik', dist: 110, el: 32, az: 200, hour: 20, dur: 9, weather: 'drizzle', cap: ['大其力 · 金三角环岛的雨夜', 'Tachileik · a rainy night at the Golden Triangle', 'တာချီလိတ် · ရွှေတြိဂံ'] },
  { at: 'myawaddy', dist: 110, el: 30, az: 90, hour: 18.6, dur: 8, cap: ['妙瓦底 · 泰缅友谊桥', 'Myawaddy · the Friendship Bridge', 'မြဝတီ · ချစ်ကြည်ရေးတံတား'] },
  { at: 'mawlamyine', dist: 110, el: 26, az: -100, hour: 17.6, dur: 9, cap: ['毛淡棉 · 山脊佛塔与江口落日', 'Mawlamyine · ridge pagodas and a river-mouth sunset', 'မော်လမြိုင် · ကျိုက်သံလန်နှင့် နေဝင်ချိန်'] },
  { at: 'myeik', dist: 150, el: 30, az: 30, hour: 11, dur: 9, weather: 'clear', cap: ['丹老群岛 · 翡翠色的海', 'The Mergui Archipelago', 'မြိတ်ကျွန်းစု'] },
  { at: 'myeik', dist: 26, el: -6, az: 70, hour: 11.5, dur: 10, fx: 'dive', cap: ['潜入海底：珊瑚与海龟', 'Under the sea: coral and turtles', 'ပင်လယ်အောက် · သန္တာနှင့် လိပ်'] },
  { at: [97.4, 17.5], dist: 1200, el: 45, az: 10, hour: 16, dur: 8, cap: ['镜头缓缓升高', 'Rising slowly', 'အပေါ်သို့'] },
  { at: [96.6, 19.4], dist: 2400, el: 55, az: -10, hour: 21.5, dur: 10, cap: ['夜晚的缅甸', 'Myanmar by night', 'ညအချိန် မြန်မာနိုင်ငံ'] },
  { at: [96.6, 19.4], dist: 2550, el: 50, az: 15, hour: 22, dur: 12, fx: 'snow', cap: ['白雪缓缓飘落', 'Snow falls over Myanmar', 'နှင်းများ ကျလာ'] },
];
export const JOURNEY_SECONDS = JOURNEY.reduce((a, s) => a + s.dur, 0);
