// نصوص التعليق بالعامية المصرية. كل حاجة هنا، عدّل براحتك.
// pickFresh بيمنع تكرار نفس الجملة ورا بعضها.

const lastUsed = new Map();
const usedThisMatch = new Map();

// بيتنادى في أول كل ماتش عشان الجُمل ما تتكررش في نفس الماتش
export function resetCommentary(){
  lastUsed.clear();
  usedThisMatch.clear();
}

function pickFresh(key, arr){
  const last = lastUsed.get(key);
  let used = usedThisMatch.get(key);
  if (!used){ used = new Set(); usedThisMatch.set(key, used); }
  let pool = arr.filter(x => x !== last && !used.has(x));
  if (!pool.length){
    used.clear();
    pool = arr.filter(x => x !== last);
  }
  if (!pool.length) pool = arr.slice();
  const chosen = pool[Math.floor(Math.random() * pool.length)];
  lastUsed.set(key, chosen);
  used.add(chosen);
  return chosen;
}
const pick = arr => pickFresh('g' + Math.random(), arr);

export function minuteWord(m){ return 'الدقيقة ' + m; }

export function scoreLine(home, away, sh, sa){
  return `${home} ${sh} مقابل ${sa} ${away}`;
}

export const C = {
  kickoff: (home, away) => pickFresh('kickoff', [
    `${home} و${away}. الحكم صفّر، والكورة بقت في الملعب.`,
    'بدأت الماتش، والجمهور عامل دوشة جامدة في المدرجات.',
    'صافرة البداية. يلا بينا نشوف هنعمل إيه النهاردة.',
    `${home} بيبدأ الهجمة الأولى. الحكم صفّر.`
  ]),
  secondHalf: (talkId) => {
    const plan = {
      'talk-push': 'والفريق طالع يضغط من أول دقيقة.',
      'talk-calm': 'والفريق بيلعب هادي وبيمسك الكورة.',
      'talk-direct': 'والكورة الطويلة بقت هي الخطة.'
    }[talkId] || '';
    return pickFresh('second', [
      `الحكم صفّر تاني، والشوط التاني بدأ. ${plan}`.trim(),
      `رجعت اللاعيبة للملعب. الشوط التاني على وشك. ${plan}`.trim(),
      `يلا، الشوط التاني بدأ. لسه كل حاجة ممكنة. ${plan}`.trim()
    ]);
  },
  halfTime: (home, away, sh, sa) => {
    const diff = sh - sa;
    const mood = diff === 0 ? 'الماتش متعادل، وكله محتاج يظبط.' : (diff > 0 ? `${home} متقدم، بس لسه في شوط كامل.` : `${away} متقدم، وفيه وقت ترجع فيه.`);
    return `${pickFresh('ht', ['انتهى الشوط الأول', 'صافرة نهاية الشوط الأول', 'خلص الشوط الأول'])}، والنتيجة ${home} ${sh} مقابل ${sa} ${away}. ${mood}`;
  },
  fullTime: (home, away, sh, sa) => {
    if (sh > sa) return pickFresh('ftw', [
      `صافرة النهاية! ${home} كسب ${sh} مقابل ${sa} ${away}. مبروك.`,
      `خلص الماتش. ${home} أحسن ${sa} مقابل ${sh} ${away}. شغل حلو.`,
      `صافرة النهاية، والفوز لـ${home} بنتيجة ${sh} مقابل ${sa}.`
    ]);
    if (sh < sa) return pickFresh('ftl', [
      `صافرة النهاية. ${home} خسر ${sh} مقابل ${sa} ${away}. مفيش مشكلة، الجاي أحسن.`,
      `خلص الماتش بخسارة ${sh} مقابل ${sa}. الماتش الجاي بتاعك.`,
      `صافرة النهاية. ${away} كسب ${sa} مقابل ${sh}.`
    ]);
    return pickFresh('ftd', [
      `صافرة النهاية، والتعادل ${sh} مقابل ${sa}. نقطة لكل واحد.`,
      `خلص الماتش على تعادل ${sh} مقابل ${sa}.`,
      `صافرة النهاية. تعادل ${sh} مقابل ${sa} بين ${home} و${away}.`
    ]);
  },

  buildup: (team, player) => pickFresh('buildup', [
    `${player} ماسك الكورة في النص لصالح ${team}.`,
    `${team} بيدوّر على مساحة، والكورة عند ${player}.`,
    `${player} بيحرّك الكورة في وسط الملعب.`,
    `الكورة بتتنقل بين لاعيبة ${team}، و${player} بيبص قدامه.`,
    `${player} بيستلم في النص، و${team} بيطلع ببطء.`,
    `${player} بيعدي من النص، والدفاع بيقفل.`
  ]),

  atmosphere: (minute) => pickFresh('atm', [
    'الجمهور بيغني، والملعب بقى حاجة تانية.',
    'اللعب هدي شوية، والكورة بتتنقل من غير خطورة.',
    'الحكم بيسيب اللعب ماشي، والخشونة زادت شوية.',
    'المدرب على الخط بيصرخ على لاعبيه.',
    'الجمهور بيصفق، وفيه أمل.',
    'اللعب اتحول لمعركة في النص، وكل كورة بقت مهمة.',
    'مفيش خطورة دلوقتي، والفريقين بيحاولوا يفتحوا اللعب.',
    'الكورة بتلف في النص، والجمهور مستني حاجة تحصل.',
    'إيقاع الماتش هدي، وكل واحد مستني غلطة التاني.',
    'اللعب بقى مفتوح شوية، والمساحات بتبان في النص.',
    'ضغط من غير كرة، ومحاولات من بعيد.',
    'مفيش فرص لحد دلوقتي، والدفاعين قافلين.',
    'الملعب هدي، والكرة مش بتوصل للمناطق.'
  ]),

  landmark: (minute) => {
    const map = {
      15: 'ربع ساعة خلص، واللعب لسه بيدوّر على أول فرصة حقيقية.',
      30: 'نص ساعة عدت. الوقت بيجري.',
      45: 'آخر دقايق الشوط الأول.',
      60: 'ساعة كاملة. النتيجة زي ما هي.',
      75: 'ربع ساعة فاضل. الدقايق بقت غالية.',
      85: 'خمس دقايق على النهاية، وكل كورة بقت مصير.'
    };
    return map[minute] || null;
  },

  chant: (clubShort) => pickFresh('chant', [
    `جمهور ${clubShort} بيغني في المدرجات.`,
    `الجمهور بيردد اسم ${clubShort}.`,
    `طبول في المدرجات، وجمهور ${clubShort} بيشجع.`,
    `مدرجات ${clubShort} بتردد الأغنية كلها في نفس واحد.`,
    `تصفيق منتظم من جمهور ${clubShort}، واللاعبين حاسين بيه.`,
    `جمهور ${clubShort} واقف بيشجع، والملعب بقى صوته أعلى.`,
    `هتاف واحد من المدرجات: ${clubShort}!`
  ]),

  attackChoices: (player, zone) => zone >= 2
    ? [
        { id: 'shoot', label: `سدد يا ${player}` },
        { id: 'cross', label: 'اعرض في المنطقة' },
        { id: 'through', label: 'مرر بين المدافعين' },
        { id: 'dribble', label: 'اركض بالكورة جوه المنطقة' }
      ]
    : [
        { id: 'forward', label: 'مرر للأمام' },
        { id: 'dribble', label: 'اركض بالكورة' },
        { id: 'shoot', label: 'جرّب تسديدة من بعيد' },
        { id: 'long', label: 'شوط طويل ورا الدفاع' }
      ],

  defendChoices: () => [
    { id: 'press', label: 'اضغط عليه وخد الكورة' },
    { id: 'contain', label: 'قف قدامه ومتسيبوش يعدي' },
    { id: 'tackle', label: 'دخل عليه بقوة' }
  ],

  goal: (scorer, team, minute, sh, sa, oppName, ctx = {}) => {
    const shout = pickFresh('goalShout', [
      `جوووول! ${scorer} بيحطها في الشبكة!`,
      `هدف! ${scorer} سدد والكورة دخلت!`,
      `جوووول! ${scorer} عملها ودخلت الشبكة!`,
      `دخلت! تسديدة ${scorer} ما سابش فرصة للحارس!`
    ]);
    let tail;
    if (ctx.equalizer) tail = `التعادل! ${sh} مقابل ${sa}، والماتش اتفتح تاني.`;
    else if (ctx.goAhead) tail = `التقدم دلوقتي لـ${team}! ${sh} مقابل ${sa}.`;
    else if (ctx.late) tail = `وفي الوقت ده بالظبط! ${sh} مقابل ${sa}. يا حلاوة!`;
    else if (ctx.hatTrick) tail = `هاتريك! تلاتة في ماتش واحد لـ${scorer}! ${sh} مقابل ${sa}.`;
    else tail = `${minuteWord(minute)}، والنتيجة ${sh} مقابل ${sa}.`;
    return `${shout} ${tail}`;
  },
  goalAgainst: (scorer, team, minute, sh, sa) => pickFresh('goalAgainst', [
    `هدف للخصم. ${scorer} سجل لـ${team}. الدقيقة ${minute}، والنتيجة ${sh} مقابل ${sa}.`,
    `${scorer} بيغلب الحارس ويسجل لـ${team}. ${sh} مقابل ${sa}. لازم نرجع.`,
    `دخلت في مرمانا. ${scorer} سجل. ${sh} مقابل ${sa}.`
  ]),
  savedShot: (keeper, shooter) => pickFresh('saved', [
    `${shooter} سدد، والحارس ${keeper} طلعها بصعوبة!`,
    `تسديدة من ${shooter}، و${keeper} بيصدّها بجسمه!`,
    `${shooter} بيجرب حظه، والحارس ${keeper} في مكانه وامسكها.`,
    `${shooter} ضربها قوية، و${keeper} طار وحوّلها للركنية.`
  ]),
  wide: (shooter) => pickFresh('wide', [
    `${shooter} سدد، والكورة عدت جانب المرمى.`,
    `تسديدة ${shooter} طلعت فوق العارضة.`,
    `${shooter} ضربها بعيد خالص عن المرمى.`,
    `${shooter} استعجل في التسديدة، والكورة برة.`
  ]),
  post: (shooter) => pickFresh('post', [
    `${shooter} سدد، والكورة في القائم! يا حلاوة اللي كنا هنشوفه!`,
    `قائم! ${shooter} كان قريب جدًا من الهدف.`,
    `العارضة! تسديدة ${shooter} رجعت من العارضة.`
  ]),
  blocked: (defender) => pickFresh('blocked', [
    `${defender} رمى نفسه قدام الكورة ومنع التسديدة.`,
    `الدفاع سدّد الكورة بجسمه، و${defender} كان في المكان الصح.`,
    `${defender} وقف في وش التسديدة، والكورة رجعت للنص.`
  ]),
  corner: (team) => pickFresh('corner', [
    `كورة ركنية لـ${team}.`,
    `${team} بياخد ركنية، والمنطقة اتملت لاعيبة.`,
    `ركنية لـ${team}، وفرصة جديدة.`
  ]),
  varRedCheck: (player) => pickFresh('varRed', [
    `الفار بيراجع الكارت الأحمر على ${player}. الحكم واقف مستني.`,
    `مراجعة فيديو على تدخل ${player}. ممكن الكارت يتغيّر.`,
    `الفار بيتأكد من قرار الطرد على ${player}.`
  ]),
  varRedDowngraded: (player) => pickFresh('varRedDown', [
    `الفار شاف التدخل مش يستاهل أحمر. ${player} هياخد أصفر بس، والفريق كمل بـ11.`,
    `القرار اتخفف: ${player} أخد أصفر بدل الأحمر.`
  ]),
  varRedStands: (player) => pickFresh('varRedOk', [
    `الفار أكّد القرار: ${player} مطرود، والفريق هيكمل بعشرة.`,
    `المراجعة خلصت، والأحمر ثابت على ${player}.`
  ]),
  varOffsideCheck: (player) => pickFresh('varOffside', [
    `الفار بيراجع التسلل على ${player}. استنى القرار.`,
    `الحكم رفع العلم، والفار بيتأكد من ${player}. لحظة توتر.`,
    `مراجعة فيديو على تسلل ${player}. المدرجات ساكتة.`
  ]),
  varOffsideOverturned: (player) => pickFresh('varOffTurn', [
    `الفار شاف إن ${player} كان في موقف سليم! مفيش تسلل، واللعبة كمّلت!`,
    `القرار اتقلب! ${player} مش متسلل، والهجمة لسه شغالة!`,
    `الفار أنقذ الموقف: مفيش تسلل على ${player}، والكورة معاه!`
  ]),
  varOffsideStands: (player) => pickFresh('varOffStand', [
    `الفار أكّد القرار: ${player} كان متسلل. التسلل ثابت.`,
    `المراجعة خلصت، والقرار زي ما هو: تسلل على ${player}.`,
    `مفيش تغيير. ${player} متسلل، والحكم كان صح.`
  ]),
  offside: (player) => pickFresh('offside', [
    `تسلل على ${player}! الحكم رفع العلم.`,
    `الحكم شايف إن ${player} كان متسلل، واللعبة وقفت.`,
    `علم مرفوع! ${player} سبق الدفاع، والقرار تسلل.`,
    `${player} كان متسلل بلحظة، والحكم وقّف اللعب.`,
    `تسلل واضح على ${player}، والكورة رجعت للخصم.`
  ]),
  passOk: (from, to) => pickFresh('passOk', [
    `${from} بيمرر لـ${to}، والكورة وصلت.`,
    `تمريرة حلوة من ${from} لـ${to}.`,
    `${to} استلم من ${from} وهو ماشي قدام.`,
    `${from} بيلعبها في المساحة، و${to} لحقها.`,
    `${from} بيفتحها لـ${to} على الجنب.`,
    `كرة بينية من ${from}، و${to} طلع بيها.`
  ]),
  passBad: (from, opp) => pickFresh('passBad', [
    `${from} غلط في التمريرة، و${opp} خد الكورة.`,
    `الكورة ضاعت من ${from}، و${opp} بيلحقها.`,
    `تمريرة ${from} كانت طويلة، و${opp} استلم.`
  ]),
  dribbleOk: (player) => pickFresh('dribOk', [
    `${player} عدّى مدافع وواحد كمان! جامد!`,
    `${player} بيعمل حركة حلوة ويسيب المدافع وراه.`,
    `${player} بيجري بالكورة وسايب الدفاع بيتفرج.`,
    `${player} بيلف بالكورة وبيعدي من الناحية التانية.`
  ]),
  dribbleBad: (player, opp) => pickFresh('dribBad', [
    `${player} حاول يعدي، و${opp} خد منه الكورة.`,
    `${player} اتزنق، والكورة ضاعت.`,
    `${player} زوّدها شوية، والمدافع خدها منه.`
  ]),
  longOk: (to) => pickFresh('longOk', [
    `شوط طويل ورا الدفاع، و${to} بيوصل قبلهم.`,
    `كورة طويلة على ${to}، والدفاع في مشكلة.`
  ]),
  longBad: (keeper) => pickFresh('longBad', [
    `الكورة الطويلة طلعت سهلة في إيد ${keeper}.`,
    `شوط طويل زيادة، والحارس ${keeper} امسكها من غير تعب.`
  ]),
  tackleOk: (player) => pickFresh('tackleOk', [
    `${player} دخل في التوقيت الصح وخد الكورة!`,
    `تدخل نضيف من ${player}، والكورة في رجله.`,
    `${player} شال الكورة من تحت رجل الخصم، ودخل نضيف.`,
    `${player} قفل الطريق تمامًا وخد الكورة لوحده.`,
    `تدخل قوي من ${player}، والحكم سايبه يلعب.`,
    `${player} قطع الكورة في النص وطلع بيها.`
  ]),
  foul: (player, against) => pickFresh('foul', [
    `${player} عمل خطأ على ${against}، والحكم صفّر.`,
    `خطأ لـ${against}، بعد تدخل من ${player}.`,
    `الحكم وقف اللعب، خطأ على ${against}.`
  ]),
  yellow: (player) => pickFresh('yellow', [
    `كارت أصفر لـ${player}. خد باله بقى.`,
    `الحكم طلع الأصفر في وش ${player}.`,
    `${player} دخل متأخر، وأخد أصفر.`
  ]),
  red: (player) => pickFresh('red', [
    `كارت أحمر! ${player} خرج من الملعب!`,
    `الحكم طرده! ${player} كمل الماتش واقف في الدكة.`,
    `أحمر في وش ${player}! وفريقه هيكمل بعشرة.`
  ]),
  freeKick: (team) => `ضربة حرة لـ${team}.`,
  penalty: (team) => pickFresh('pen', [
    `بينالتي! الحكم أشار للنقطة! ${team} هيسدد من علامة الجزاء.`,
    `الحكم بيشاور على النقطة. بينالتي لـ${team}!`
  ]),
  penaltyChoices: () => [
    { id: 'pen-left', label: 'سدد على الشمال' },
    { id: 'pen-center', label: 'سدد في النص' },
    { id: 'pen-right', label: 'سدد على اليمين' }
  ],
  penGoal: (player) => pickFresh('penGoal', [
    `${player} سددها قوية ودخلت! هدف من البينالتي!`,
    `${player} بيحطها في الركن، والحارس مش لاحق. هدف!`
  ]),
  penMiss: (keeper) => pickFresh('penMiss', [
    `الحارس ${keeper} صدّها! البينالتي ضاع!`,
    `${keeper} طار في الاتجاه الصح وصد البينالتي!`
  ]),
  penOut: () => pickFresh('penOut', [
    `التسديدة طلعت برة! يا خسارة البينالتي.`,
    `ضربها فوق المرمى! البينالتي ضاع.`
  ]),
  pressOk: (player) => pickFresh('pressOk', [
    `${player} ضغط صح وخد الكورة في نص الملعب!`,
    `ضغط عالي من ${player}، والخصم غلط وضاعت منه.`,
    `${player} جري وراه وخلاه يغلط، والكورة بقت لك!`
  ]),
  pressBad: (opp) => pickFresh('pressBad', [
    `الضغط ما نجحش، و${opp} عدّى من النص.`,
    `${opp} خد الكورة من ورا الضغط وطلع بيها.`,
    `${opp} فك الضغط بتمريرة واحدة، وطلع من النص.`,
    `الضغط كان متأخر شوية، و${opp} استغل المساحة.`,
    `${opp} لعبها بسرعة من ورا الضغط، وخد المساحة كلها.`
  ]),
  containOk: (player) => pickFresh('containOk', [
    `${player} قفل المكان، والخصم اضطر يرجع بالكورة.`,
    `الدفاع واقف صح، والكورة رجعت لوسط الملعب.`
  ]),
  shotAgainst: (shooter, keeper) => `${shooter} سدد، و${keeper} صدّها!`,
  sub: (outP, inP) => `تبديل: ${inP} دخل مكان ${outP}.`,
  stamina: (player) => pickFresh('stamina', [
    `${player} باين عليه التعب، جريانه قل.`,
    `${player} بيتنفس بصعوبة، محتاج تبديل.`
  ]),
  added: (n) => `الحكم حسب ${n} دقايق وقت بدل ضايع.`,
  tension: () => pickFresh('tension', [
    'الجمهور واقف على رجله، والدقايق بتعدي.',
    'اللعب اتوتر خالص، وكل كورة بقت مهمة.',
    'الوقت بيخلص، وكل واحد في الملعب مركز.',
    'الملعب ساكت، والكل خايف يغلط.'
  ]),
  encourage: () => pickFresh('enc', [
    'يلا، لسه في وقت.',
    'ركّز، الفرصة جاية.',
    'الجمهور معاك، كمّل.'
  ]),
  buildUp: (stadium, crowdNote) => pickFresh('buildUp', [
    `${stadium}، والجمهور مالي المدرجات.`,
    `إحنا في ${stadium}. الأجواء حامية من أول دقيقة.`,
    `${stadium} بيتردد فيه اسم الفريقين، والمدرجات مليانة.`
  ]),
  stakes: (kind, a, b) => {
    if (kind === 'top') return 'ماتش قمة! الاتنين فوق في الجدول، ومحدش عايز يخسر.';
    if (kind === 'close') return 'ماتش قريب في الجدول، والنقاط هنا غالية.';
    if (kind === 'underdog') return 'الخصم من الكبار، ودي فرصة تبان فيها.';
    if (kind === 'cup') return 'ماتش كأس، والخسارة معناها خروج. مفيش تعويض.';
    return '';
  },
  seasonSummary: (champ, myPos, w, d, l, gf, ga) =>
    `خلص الموسم. البطل ${champ}. إنت خلصت في المركز ${myPos}: ${w} فوز، ${d} تعادل، ${l} خسارة، وسجلت ${gf} وجالك ${ga}.`,
  scout: (oppName, styleName, note) => `الخصم ${oppName}. ${styleName}: ${note}.`,
  injury: (name) => pickFresh('injury', [
    `${name} وقع على الأرض وبيمسك في رجله. الجهاز الطبي دخل الملعب.`,
    `${name} اتعور في كرة مشتركة، ومش قادر يكمل.`,
    `${name} بيشاور للدكة إنه عايز يخرج.`
  ]),
  injuryStay: (name) => `${name} قرر يكمّل، بس باين عليه إنه مش في حالته.`,
  varCheck: () => pickFresh('varCheck', [
    'الكورة في الشبكة! بس الحكم واقف بيسمع حد في ودنيه... الفار بيراجع.',
    'دخلت! استنى... الحكم بيعمل علامة الفار، والمراجعة جارية.',
    'هدف مبدئي، والفار بيراجع دلوقتي. المدرجات واقفة.',
    'الكورة جوه، لكن القرار موقوف على المراجعة.',
    'الحكم مش بيثبت الهدف لسه، والفار شغال.'
  ]),
  varGoal: () => pickFresh('varGoal', ['الفار أكد الهدف! الهدف صحيح.', 'المراجعة خلصت، والهدف محسوب.', 'الفار شاف الصورة وقال: الهدف سليم.', 'مفيش تسلل ولا لمسة يد، الهدف ثابت.', 'المراجعة دقيقة وخلصت لصالح الهدف.']),
  varNoGoal: (name) => pickFresh('varNoGoal', [
    `الفار لغى الهدف! تسلل على ${name}. النتيجة زي ما هي.`,
    `الهدف اتلغى بقرار الفار. مفيش هدف.`
  ]),
  freekickChoices: () => [
    { id: 'fk-shoot', label: 'سدد الفاول مباشرة' },
    { id: 'fk-cross', label: 'اعرض في المنطقة' },
    { id: 'fk-short', label: 'مرر قصير وكمّل' }
  ],
  cupSemiIntro: (myShort, rivalShort) => pickFresh('cupSemi', [
    `نصف نهائي الكأس. ${myShort} و${rivalShort}، والفايز يروح النهائي.`,
    `دور قبل النهائي: ${myShort} ضد ${rivalShort}. خطوة واحدة وتبقى في النهائي.`
  ]),
  cupFinalIntro: (stadium, myShort, rivalShort) => pickFresh('cupFinal', [
    `النهائي! ${stadium}، والكاس قدامك. ${myShort} ضد ${rivalShort}.`,
    `ماتش النهائي في ${stadium}. ${myShort} و${rivalShort}، ومحدش فيهم جه النهاردة يخسر.`,
    `نهائي كأس النيل في ${stadium}. جمهور الفريقين مالي المدرجات، والكاس على الطاولة.`
  ]),
  cupCeremonyWin: (clubShort, coach) => pickFresh('cupCerWin', [
    `الكاس في إيد ${clubShort}! ${coach} دخل الملعب، واللاعيبة شايلين الكاس، والجمهور مش ساكت.`,
    `صافرة النهاية، والكاس لـ${clubShort}. ${coach} بيعيط من الفرحة، والملعب كله بيغني.`,
    `${clubShort} أبطال كأس النيل! ${coach} رفع الكاس، والجمهور نزل الملعب.`
  ]),
  cupCeremonyLose: (clubShort, rivalShort) => pickFresh('cupCerLose', [
    `الكاس راح لـ${rivalShort}. لاعيبة ${clubShort} قاعدين على الأرض، بس الجمهور بيصفق لهم.`,
    `${rivalShort} رفعوا الكاس. خسارة نهائي صعبة، بس الفريق وصل لآخر خطوة.`
  ]),
  derbyIntro: (myShort, rivalShort) => pickFresh('derbyIntro', [
    `ديربي! ${myShort} ضد ${rivalShort}. المدرجات مليانة، والجمهور مش هيسامح حد.`,
    `ماتش الغريم. ${myShort} و${rivalShort}. النهاردة مفيش أعذار، والجمهور عايز الفوز بس.`,
    `ديربي ${myShort} و${rivalShort}. الاتنين بيكرهوا الخسارة في الماتش ده أكتر من أي ماتش تاني.`
  ]),
  derbyStakes: (rivalShort) => pickFresh('derbyStakes', [
    `الفوز على ${rivalShort} بيساوي أكتر من تلات نقاط: بيساوي سنة كاملة من الكلام في المدينة.`,
    `الخسارة في الديربي مش بتتنسي. الجمهور بيفضل يفتكرها لآخر الموسم.`
  ]),
  derbyLine: (myShort, rivalShort, winning) => winning
    ? `جمهور ${myShort} بيغني في وش جمهور ${rivalShort}. الديربي في إيدك لحد دلوقتي.`
    : `جمهور ${rivalShort} بيشتّم وبيزعّق. الديربي مش ماشي زي ما إحنا عايزين.`,
  crowdMoodLine: (mood, short) => {
    if (mood === 'push') return pickFresh('crowdPush', [
      `جمهور ${short} حس بالخطر ونزل بالصوت كله، وبقى بيشد الفريق.`,
      `المدرجات كلها واقفة، وجمهور ${short} بيزعّق عشان الفريق يرجع.`,
      `الجمهور ساب الكراسي، وصوت ${short} بقى أعلى من أي حاجة في الملعب.`
    ]);
    if (mood === 'nervous') return pickFresh('crowdNervous', [
      `الجمهور بقى قلقان، والصوت هدي، وكل واحد بيمسك في نفسه.`,
      `المدرجات سكتت شوية، والقلق باين على وشوش جمهور ${short}.`,
      `جمهور ${short} بيشد نفسه، والدقايق بقت تقيلة.`
    ]);
    if (mood === 'hype') return pickFresh('crowdHype', [
      `جمهور ${short} في قمة الحماس، والملعب بيترج.`,
      `المدرجات مش ساكتة، و${short} بيلعبوا على موجة الجمهور.`
    ]);
    return null;
  },
  counterStart: (player, short) => pickFresh('ctStart', [
    `الكورة بقت لـ${short}، و${player} طالع بيها بسرعة. هجمة مرتدة!`,
    `${player} خد الكورة وبيجري. الدفاع لسه راجع. هجمة مرتدة!`,
    `مرتدة! ${short} طالعين بسرعة، و${player} على الكورة.`,
    `لحظة مرتدة لـ${short}: ${player} انطلق والدفاع اتفتح.`,
    `${short} في مرتدة، و${player} بيمشي بسرعة بالكورة.`,
    `الكورة طلعت بسرعة لـ${player}، و${short} في هجمة مرتدة.`
  ]),
  counterChoices: () => [
    { id: 'ct-run', label: 'انطلق بالكورة وعدّيهم' },
    { id: 'ct-wide', label: 'مررها على الطرف واعرض' },
    { id: 'ct-through', label: 'العبها ورا الدفاع' },
    { id: 'ct-hold', label: 'ارجع بالكورة وهدّي اللعب' }
  ],
  counterRunOk: (player) => pickFresh('ctRunOk', [
    `${player} جري بالكورة وعدّى مدافع، وبقى قريب من المنطقة.`,
    `${player} انطلق بسرعة والدفاع بيتفرج. بقى في نص ملعبهم.`
  ]),
  counterRunBad: (defender) => pickFresh('ctRunBad', [
    `${defender} لحقه ودخل فيه وخد الكورة. المرتدة اتقتلت.`,
    `${defender} وقف في طريقه، والمرتدة خلصت.`
  ]),
  counterWideOk: (player, header) => pickFresh('ctWideOk', [
    `${player} مررها على الطرف، والعرضية وصلت لـ${header}.`,
    `كورة على الطرف بسرعة، والعرضية في المنطقة عند ${header}.`
  ]),
  counterWideBad: (defender) => pickFresh('ctWideBad', [
    `${defender} قطع العرضية، والمرتدة خلصت.`,
    `العرضية كانت ضعيفة، و${defender} شالها.`
  ]),
  counterThroughOk: (player) => pickFresh('ctThroughOk', [
    `تمريرة بين المدافعين، و${player} لوحده قدام المرمى!`,
    `${player} انطلق ورا الدفاع، والكورة وصلته في العمق.`
  ]),
  counterHold: (player) => pickFresh('ctHold', [
    `${player} رجع بالكورة وهدّى اللعب. المرتدة اتلغت، بس الكورة معاك.`,
    `هدّيت اللعب، والكورة بقت في النص مع ${player}.`
  ]),
  defCornerAsk: (short) => pickFresh('defCornerAsk', [
    `${short} واقفين على الركنية، والمنطقة اتملت. إنت اللي هتقود الدفاع: نقف إزاي؟`,
    `الكورة في الركنية، و${short} كلهم طالعين. ازاي نتعامل معاهم؟`,
    `ركنية خطيرة. ${short} بيدفعوا بلاعيبة كتير. قرارك إيه في الدفاع؟`
  ]),
  defCornerChoices: () => [
    { id: 'dc-man', label: 'اقف رجل لرجل معاهم' },
    { id: 'dc-zone', label: 'اقفوا منطقة وغطوا المساحة' },
    { id: 'dc-keeper', label: 'خلي الحارس يخرج ويمسكها' }
  ],
  defManOk: (defender) => pickFresh('defManOk', [
    `${defender} لازق في مهاجمه ومخليهوش يتنفس، والكورة اتشالت.`,
    `رجل لرجل صح! ${defender} طلع معاه في الهوا وشتت الكورة.`,
    `${defender} ما سابش مهاجمه يعمل حاجة. العرضية اتشالت.`
  ]),
  defManBad: (header) => pickFresh('defManBad', [
    `الراجل بتاعه سبقه! ${header} طلع لوحده في الهوا.`,
    `الدفاع اتلخبط في الرجل لرجل، و${header} لقي مساحة.`
  ]),
  defZoneOk: () => pickFresh('defZoneOk', [
    'المنطقة متغطية كويس، وأول كورة اتشالت برة.',
    'الدفاع واقف في مكانه، والعرضية ماتت في المنطقة.'
  ]),
  defZoneBad: () => pickFresh('defZoneBad', [
    'المنطقة فيها مساحة، والكورة وصلت لراس حد لوحده.',
    'التغطية ما كانتش كاملة، والخصم وصل للكورة.'
  ]),
  defKeeperOk: (keeper) => pickFresh('defKeeperOk', [
    `${keeper} خرج وسط الزحمة وامسك الكورة في إيده.`,
    `الحارس ${keeper} طلع شجاع ومسك العرضية قبل أي حد.`
  ]),
  defKeeperBad: (keeper) => pickFresh('defKeeperBad', [
    `${keeper} خرج ومش لاحق، والمرمى بقى فاضي!`,
    `الحارس ${keeper} اتلخبط في الخروج، والكورة عدّته!`
  ]),
  cornerChoices: () => [
    { id: 'ck-lift', label: 'ارفعها في المنطقة' },
    { id: 'ck-short', label: 'قصة قصيرة' }
  ],
  fkShort: () => pickFresh('fkShort', [
    'مررت قصير وبدأت اللعب تاني من جنب المنطقة.',
    'لعبتها قصيرة، والهجمة بتكمل.'
  ]),
  cornerShort: () => pickFresh('ckShort', [
    'قصة قصيرة، والكورة رجعت للملعب.',
    'لعبها قصيرة بدل العرضية.'
  ]),
  cornerCleared: () => pickFresh('ckCleared', [
    'الدفاع شال العرضية برأسه.',
    'الحارس خرج وامسك العرضية.'
  ]),
  trophy: (club) => `الكأس في إيد ${club}! البطولة خلصت، والأمنية اتحققت.`,
  identity: (line) => line,
  coachAsk: (short, mine, theirs) => pickFresh('coachAsk', [
    `كابتن سامي، المدرب المساعد، دخل غرفة الملابس. النتيجة ${mine} مقابل ${theirs}. بيقولك: يا ${short}، نعمل إيه في الشوط التاني؟`,
    `كابتن سامي واقف وسط اللاعيبة في الاستراحة، والنتيجة ${mine} مقابل ${theirs}. مستني كلمتك: إيه خطة الشوط التاني؟`
  ]),
  lateState: (leading, myShort, oppShort, minute) => pickFresh('late', leading ? [
    `فاضل ${90 - minute} دقيقة وإحنا متقدمين. ${oppShort} هيرمي كل حاجة، والجمهور بقى واقف.`,
    `${minute} دقيقة خلصوا، وإحنا قدام. المدرجات بتحسب الثواني.`,
    `آخر ${90 - minute} دقيقة. لازم نصمد، ${oppShort} مش هيسيبها.`
  ] : [
    `فاضل ${90 - minute} دقيقة وإحنا متأخرين. الوقت بيجري بسرعة.`,
    `${minute} دقيقة عدّت وإحنا ورا. لازم حاجة تحصل دلوقتي.`,
    `الوقت شبه خلص، وإحنا محتاجين هدف. ${myShort} بقت كلها فوق.`
  ]),
  venue: (stadium, city, away, abroad) => {
    const place = stadium ? `${stadium}${city ? ' في ' + city : ''}` : 'الملعب';
    if (!away) return pickFresh('venueHome', [
      `الماتش النهاردة على ${place}، وأرضك وملعبك.`,
      `إحنا على ${place}. ملعبك، وجمهورك.`
    ]);
    return pickFresh('venueAway', abroad ? [
      `الماتش بره مصر، على ${place}. سفر وملعب مش بتاعك.`,
      `إحنا في ${place}. أرض الخصم، والجمهور كله ضدك.`,
      `الماتش في ${place} بره مصر. رحلة طويلة وملعب مش مألوف.`
    ] : [
      `الماتش على ${place}، أرض الخصم.`,
      `إحنا على ${place}. جمهورهم، وملعبهم.`
    ]);
  },
  referee: (name, styleText, note, compName) => pickFresh('ref', [
    `حكم الماتش: ${name}، ${styleText}${note ? '، ' + note : ''}. وهو حكم ${compName} طول البطولة.`,
    `الحكم النهاردة ${name}، ${note || styleText}. نفس الحكم في كل ماتشات ${compName}.`
  ]),
  captainIntro: (name, leading) => pickFresh('capIntro', leading ? [
    `${name}، كابتن الفريق، رفع إيده وقال: فاضل عشر دقايق وإحنا متقدمين. عايز نعمل إيه؟`,
    `${name} الكابتن جه عليك: إحنا متقدمين بهدف والوقت بيجري. إيه الخطة؟`
  ] : [
    `${name}، كابتن الفريق، بيصرخ في اللاعيبة: إحنا متأخرين بهدف وفاضل عشر دقايق. عايز نعمل إيه؟`,
    `${name} الكابتن جه عليك: متأخرين بهدف والوقت بيجري. إيه الخطة؟`
  ]),
  captainChoices: (leading) => leading ? [
    { id: 'cap-lock', label: 'اقفل الباب ودافع' },
    { id: 'cap-press', label: 'اطلع عليهم وكمّل هجوم' },
    { id: 'cap-time', label: 'العبلهم على الوقت (ممكن ياخد كارت)' }
  ] : [
    { id: 'cap-allin', label: 'ارمي كل حاجة في الهجوم' },
    { id: 'cap-build', label: 'ابني بهدوء ووصّل الكورة' },
    { id: 'cap-long', label: 'كرات طويلة على المهاجمين' }
  ],
  captainLine: (id) => {
    const pools = {
      'cap-lock': [
        'الكابتن: نقفل ورا، كل واحد يمسك مكانه، ومحدش يطلع من غير ما حد يغطيه.',
        'الكابتن: خمسة ورا الكورة، وخلوهم يلفوا حوالينا. الوقت في صالحنا.'
      ],
      'cap-press': [
        'الكابتن: مش هنقعد نستنى. نطلع عليهم ونضغط، هدف تاني يقفل الماتش.',
        'الكابتن: نكمل هجوم. الضغط العالي هو اللي بيكسرهم.'
      ],
      'cap-time': [
        'الكابتن: نلعب على الوقت، كورة في الرجلين والكورة بعيدة عن مرمانا.',
        'الكابتن: كل كورة نقعد عليها شوية، ونخليهم يجروا وراها.'
      ],
      'cap-allin': [
        'الكابتن: كل حاجة في الهجوم. المدافعين يطلعوا، ومش مهم اللي هيحصل ورا.',
        'الكابتن: نرمي كل حاجة، عايزين التعادل بأي طريقة.'
      ],
      'cap-build': [
        'الكابتن: بهدوء. تمريرة ورا تمريرة، والفرصة هتيجي لوحدها.',
        'الكابتن: منلعبش بالعافية. نمسك الكورة ونبني صح.'
      ],
      'cap-long': [
        'الكابتن: كورة طويلة ورا الدفاع، خلي المهاجمين يجروا عليها.',
        'الكابتن: من غير كلام كتير، كورة طويلة على راس المهاجمين.'
      ]
    };
    return pickFresh('capLine', pools[id] || pools['cap-build']);
  },
  captainEffect: (id, ok) => {
    const good = ok ? 'الخطة شغالة' : 'الخطة ما جابتش نتيجة لحد دلوقتي';
    const tail = id === 'cap-allin' ? '، بس الدفاع بقى مكشوف.' : id === 'cap-lock' || id === 'cap-time' ? '، والخصم مش لاقي مساحة.' : '، والكورة بقت في نص الملعب.';
    return pickFresh('capEff', [`${good}${tail}`, `${good}${tail}`]);
  },
  talkChoices: () => [
    { id: 'talk-push', label: 'شِدّهم واطلع عليهم في الشوط التاني' },
    { id: 'talk-calm', label: 'هدّي اللعب ومسّك الكورة' },
    { id: 'talk-direct', label: 'العبها طويلة ورا الدفاع' }
  ],
  talkLine: (id) => {
    const pools = {
      'talk-push': [
        'كابتن سامي: اطلعوا عليهم من أول دقيقة، اضغطوا على الدفاع، ومتسيبوهمش يطلعوا بالكورة.',
        'كابتن سامي بيشد في اللاعيبة: الشوط التاني بتاعنا. عايز مجهود زيادة، وأنا مسامح في أي غلطة من الحماس.',
        'كابتن سامي: قدّم الصفوف، وخلي الضغط عالي. مش عايزهم يلعبوا مرتاحين.'
      ],
      'talk-calm': [
        'كابتن سامي: هدّوا اللعب، مسكوا الكورة، وخليهم يجروا وراها.',
        'كابتن سامي بيقول: مفيش استعجال. كل تمريرة صح، والخصم هيتعب لوحده.',
        'كابتن سامي: قفلوا المساحات، والعبوا بذكاء. الصبر هيفتح لنا الفرصة.'
      ],
      'talk-direct': [
        'كابتن سامي: سيبوا اللعب في النص، والعبوها طويلة ورا الدفاع. عندنا سرعة.',
        'كابتن سامي: الكورة الطويلة على المهاجمين، وبعدها اضغطوا على الدفاع فورًا.',
        'كابتن سامي: مش عايز لعب كتير في الوسط. كورة واحدة طويلة وبتبقى قدام المرمى.'
      ]
    };
    return pickFresh('talk-' + id, pools[id] || pools['talk-calm']);
  },
  talkEffect: (id, positive) => {
    const good = {
      'talk-push': ['الشغل بتاع كابتن سامي باين. الفريق بقى بيضغط عالي، والخصم بيلعب تحت ضغط.'],
      'talk-calm': ['الفريق مسك الكورة زي ما كابتن سامي طلب، واللعب بقى في إيده.'],
      'talk-direct': ['الكورة الطويلة بقت بتوصل، والدفاع بقى في مشكلة.']
    };
    const bad = {
      'talk-push': ['كابتن سامي بيصرخ من على الخط، بس الضغط لسه ما جابش حاجة.'],
      'talk-calm': ['اللعب هدي زيادة عن اللزوم، وكابتن سامي مش مبسوط من غير خطورة.'],
      'talk-direct': ['الكور الطويلة بقت سهلة على الدفاع، وكابتن سامي بيغيّر من على الخط.']
    };
    const pool = (positive ? good : bad)[id] || (positive ? good['talk-calm'] : bad['talk-calm']);
    return pickFresh('talkEff' + id + (positive ? 'p' : 'n'), pool);
  },
  etStart: (sh, sa) => pickFresh('etStart', [
    `الوقت الأصلي خلص والنتيجة ${sh} مقابل ${sa}. محتاجين فايز، فبنروح للأشواط الإضافية. الشوط الإضافي الأول، 15 دقيقة.`,
    `تعادل في الوقت الأصلي ${sh} مقابل ${sa}. مفيش وقت زيادة. الشوط الإضافي الأول دلوقتي، واللاعيبة تعبانة.`
  ]),
  etBreak: (sh, sa) => pickFresh('etBreak', [
    `خلص الشوط الإضافي الأول، ولسه ${sh} مقابل ${sa}. 15 دقيقة فاضلة، وبعدها ركلات ترجيح لو فضلنا متعادلين.`,
    `نهاية الشوط الإضافي الأول. النتيجة ${sh} مقابل ${sa}. الشوط التاني على وشك.`
  ]),
  etSecond: () => pickFresh('etSecond', [
    'الشوط الإضافي التاني بدأ. الرجلين بقت تقيلة، وأي غلطة بتحسم الماتش.',
    'يلا، الشوط الإضافي التاني. 15 دقيقة بس، وبعدها الترجيح.'
  ]),
  etEnd: (sh, sa) => pickFresh('etEnd', [
    `خلصت الأشواط الإضافية، ولسه متعادلين ${sh} مقابل ${sa}. يلا للركلات الترجيح.`,
    `صافرة نهاية الشوط الإضافي التاني. ${sh} مقابل ${sa}. كل حاجة هتتحسم بالترجيح.`
  ]),
  etGoal: (scorer) => pickFresh('etGoal', [
    `هدف في الوقت الإضافي! ${scorer} بيسجل والرجلين بقت تقيلة على الكل.`,
    `جووول في الإضافي! ${scorer} استغل التعب وضربها في الشبكة.`
  ]),
  goalOfKind: (kind, scorer, minute, sh, sa) => {
    const pools = {
      header: [
        `براسه! ${scorer} بيطير فوق المدافع ويحطها في الشبكة. الدقيقة ${minute}، والنتيجة ${sh} مقابل ${sa}.`,
        `ضربة راس قاتلة من ${scorer}! الكورة في الزاوية، والحارس بيتفرج. ${sh} مقابل ${sa}.`
      ],
      freekick: [
        `من الفاول مباشرة! ${scorer} بيلفها فوق الحيط ودخلت. ${sh} مقابل ${sa}.`,
        `تسديدة حرة رهيبة من ${scorer}، والكورة في المقص. ${sh} مقابل ${sa}.`
      ],
      break: [
        `في مرتدة قاتلة! ${scorer} بيجري لوحده وبيحطها. ${sh} مقابل ${sa}.`,
        `مرتدة نموذجية، و${scorer} بيكملها في الشبكة. ${sh} مقابل ${sa}.`
      ],
      long: [
        `من بعيد! ${scorer} ضربها صاروخ من برة المنطقة. ${sh} مقابل ${sa}.`,
        `تسديدة من مسافة بعيدة من ${scorer}، والحارس ما شافهاش. ${sh} مقابل ${sa}.`
      ]
    };
    const pool = pools[kind] || pools.break;
    return pickFresh('goalKind' + kind, pool);
  },
  goalAgainstOfKind: (kind, scorer, team, minute, sh, sa) => {
    const what = kind === 'header' ? 'براسه من العرضية' : kind === 'freekick' ? 'من الفاول مباشرة' : kind === 'long' ? 'بتسديدة من بعيد' : 'في مرتدة';
    return pickFresh('goalAgainstKind' + kind, [
      `${scorer} سجل ${what} لـ${team}. الدقيقة ${minute}، والنتيجة ${sh} مقابل ${sa}.`,
      `هدف للخصم ${what}. ${scorer} بيسجل، والنتيجة ${sh} مقابل ${sa}.`
    ]);
  },
  replay: (kind, scorer) => {
    const pools = {
      header: [`الإعادة بتوريك ${scorer} وهو طالع فوق الكل، والكورة بتلاقي راسه.`, `إعادة الهدف: ${scorer} سبق المدافع بخطوة، وده كل الفرق.`],
      freekick: [`الإعادة: ${scorer} بيقيس الحيط بعينه ويلفها في الزاوية.`, `إعادة الهدف: كورة ${scorer} عدت من فوق الحيط ونزلت تحت العارضة.`],
      break: [`الإعادة بتوريك المرتدة من أولها: ${scorer} جري 40 متر لوحده.`, `إعادة الهدف: ${scorer} استغل المساحة ورا الدفاع ومحدش لحقه.`],
      long: [`الإعادة: ${scorer} بياخد خطوتين ويضرب من بعيد.`, `إعادة الهدف: التسديدة عدت من جنب إيد الحارس.`],
      open: [`الإعادة بتوريك الهدف من زاوية تانية: ${scorer} بيستلم ويسدد في الركن البعيد.`, `إعادة الهدف: ${scorer} بيعمل حركة صغيرة ويسيب المدافع وراه قبل التسديدة.`, `الإعادة: الكورة وصلت لـ${scorer} في مساحة، ومحدش لحق يغطيه.`]
    };
    const pool = pools[kind] || [`الإعادة بتوريك الهدف من زاوية تانية.`];
    return pickFresh('replay' + kind, pool);
  },
  shootoutIntro: (home, away) => pickFresh('soIntro', [
    `النتيجة متعادلة، ومفيش وقت زيادة. ركلات الترجيح بين ${home} و${away}.`,
    `تعادل، والكأس محتاج فايز. يلا نروح للركلات الترجيح.`
  ]),
  shootoutScore: (myName, myG, oppName, opG, kickNo, mine) =>
    `الترجيح: ${myName} ${myG} مقابل ${opG} ${oppName}. ${mine ? 'ركلتك' : 'ركلة الخصم'} رقم ${kickNo}.`,
  shootoutMyTurn: (player, hint) => pickFresh('soMy', [
    `${player} بيحط الكورة على النقطة، والحارس واقف على الخط. ${hint} سدد فين؟`,
    `${player} بياخد نفسه. جمهورك واقف. ${hint} اختار اتجاه التسديدة.`,
    `${player} جاهز، والحارس بيحاول يلعب في دماغه. ${hint} سدد فين؟`
  ]),
  shootoutTheirTurn: (player, keeper, hint) => pickFresh('soTheir', [
    `${player} هيسدد. إنت الحارس ${keeper}. ${hint} تروح فين؟`,
    `${player} بيستعد، والحارس ${keeper} لازم يختار اتجاه. ${hint}`,
    `${player} جاي يسدد. ${hint} اختار ناحية الحارس.`
  ]),
  shootoutKickChoices: () => [
    { id: 'so-left', label: 'سدد على الشمال' },
    { id: 'so-center', label: 'سدد في النص' },
    { id: 'so-right', label: 'سدد على اليمين' }
  ],
  shootoutDiveChoices: () => [
    { id: 'so-left', label: 'ارتمي على الشمال' },
    { id: 'so-center', label: 'اقف في النص' },
    { id: 'so-right', label: 'ارتمي على اليمين' }
  ],
  shootoutMyGoal: () => pickFresh('soMyGoal', [
    'دخلت! الكورة في الشبكة، والحارس راح في الناحية التانية.',
    'هدف! تسديدة قوية، والحارس ما لحقش.',
    'جووول! حطها في الركن، والجمهور انفجر.'
  ]),
  shootoutMyMiss: (keeper) => pickFresh('soMyMiss', [
    `الحارس ${keeper} صدها! ركلة ضايعة.`,
    `طلعت برة! يا خسارة، الكورة عدت جانب المرمى.`,
    `${keeper} طار في الاتجاه الصح وامسكها.`
  ]),
  shootoutTheirMiss: (player) => pickFresh('soTheirMiss', [
    `صديتها! ${player} مش مصدق.`,
    `${player} سدد برة! الحارس اختار صح.`,
    `تصدي رهيب! ${player} ضاع منه.`
  ]),
  shootoutTheirGoal: (player) => pickFresh('soTheirGoal', [
    `${player} سجل. الحارس راح في الناحية التانية.`,
    `دخلت. ${player} حطها بعيد عن إيد الحارس.`
  ]),
  shootoutWin: (club, myG, opG) => `خلصت الترجيح ${myG} مقابل ${opG}! ${club} كسبت وطلعت للدور اللي بعده.`,
  shootoutLose: (club, myG, opG) => `خلصت الترجيح ${myG} مقابل ${opG}. ${club} كسبت، وإحنا خرجنا من الكأس.`,
  coachIntro: (coach, short, styleName) => pickFresh('coachIntro', [
    `على الدكة: ${coach}، مدرب ${short}. أسلوبه ${styleName}.`,
    `${coach} واقف على الخط بيدّي تعليمات لـ${short}. أسلوبه ${styleName}.`,
    `${coach}، مدرب ${short}، مش مبسوط من حاجة. متوقع منه ${styleName}.`
  ]),
  coachReaction: (coach, short, plan) => {
    const pools = {
      attacking: [
        `${coach} بيصرخ على لاعيبة ${short}: اطلعوا! بقى بيلعب هجوم صريح ومحدش راجع ورا.`,
        `${coach} زوّد مهاجم وقلّل واحد من الوسط. ${short} بقى هجوم على الآخر.`,
        `${coach} مش راضي بالنتيجة، ورمى كل حاجة قدام. ${short} بقى هجومي.`
      ],
      defensive: [
        `${coach} بيقفل ${short} ورا، وبقى بيدافع بالكل ومش طالع من نصه.`,
        `${coach} بيدخّل مدافع مكان مهاجم. ${short} بقى بيحافظ على النتيجة.`,
        `${coach} طلب من ${short} يهدّوا ويرجعوا ورا. الدفاع بقى متكتل.`
      ],
      pressing: [
        `${coach} بيزعّق: اضغطوا! ${short} بقى يضغط عالي على حامل الكورة.`,
        `${coach} رفع خط الضغط. ${short} بقى بيلاحقك في كل حتة.`,
        `${coach} طلب ضغط عالي من ${short}، ومحدش فيهم واقف مكانه.`
      ]
    };
    return pickFresh('coachRe-' + plan, pools[plan] || pools.attacking);
  },
  objectiveLine: (objText, pos) => `هدف مجلس الإدارة: ${objText}. إنت دلوقتي في المركز ${pos}.`,
  chairVerdict: (short, met, pos, objText) => {
    if (met) return pickFresh('chairOK', [
      `رئيس النادي دخل غرفة الملابس: مجلس الإدارة راضي. الهدف كان ${objText}، وإنت خلصت في المركز ${pos}. شغل كويس، ولسه في طموح أكبر.`,
      `رئيس النادي بيقولك إن الإدارة مبسوطة: المركز ${pos} أحسن من اللي كانوا عايزينه.`,
      `رئيس النادي سلّم عليك: ${objText}، وإنت عملتها. الإدارة معاك الموسم الجاي.`
    ]);
    return pickFresh('chairNo', [
      `رئيس النادي دخل غرفة الملابس وشكله مش مبسوط: الهدف كان ${objText}، وإنت خلصت في المركز ${pos}.`,
      `رئيس النادي بيقولك إن الإدارة مش راضية: المركز ${pos} أقل من المطلوب.`,
      `رئيس النادي: المطلوب كان ${objText}. المركز ${pos} مش كفاية.`
    ]);
  },
  manOfMatch: (name, club) => `أحسن لاعب في الماتش: ${name} من ${club}.`,
  topScorerNote: (name, goals) => `هداف الدوري لحد دلوقتي: ${name} بـ${goals} هدف.`
};

export function statusLine(m){
  const poss = m.possession === 0 ? m.homeName : m.awayName;
  return `الدقيقة ${m.minute}. ${m.homeName} ${m.score[0]}، ${m.awayName} ${m.score[1]}. ` +
    `الكورة مع ${poss}. التسديدات: ${m.homeName} ${m.stats.shots[0]}، ${m.awayName} ${m.stats.shots[1]}.`;
}
