// استوديو التحليل: بين الشوطين وبعد الماتش، بأسئلة بتتغيّر كل مرة.
export function ensure(S){
  S.studioSeen = S.studioSeen || [];
  return S;
}

export function statsLines(m, me){
  if (!m) return [];
  const s = m.stats || { shots: [0, 0], corners: [0, 0], fouls: [0, 0] };
  const my = me === 0 ? 0 : 1, op = 1 - my;
  const out = [];
  out.push(`أرقام الماتش: التسديدات ${s.shots[my]} مقابل ${s.shots[op]}، والركنيات ${s.corners[my]} مقابل ${s.corners[op]}، والأخطاء ${s.fouls[my]} مقابل ${s.fouls[op]}.`);
  if (s.shots[my] > s.shots[op] + 3) out.push('إنت اللي بتضرب أكتر، والفاعلية هي الفرق.');
  else if (s.shots[my] + 3 < s.shots[op]) out.push('الخصم بيوصل أكتر منك، ومحتاج تقفل المساحات.');
  if (s.fouls[my] > s.fouls[op] + 3) out.push('الأخطاء كتير من ناحيتك، وده ممكن يكلفك كارت.');
  return out;
}

const HALF_QS = [
  { id: 'h1', q: 'الاستوديو بيسأل: إيه أهم حاجة تغيّرها في الشوط التاني؟', opts: [
    { t: 'نضغط أعلى ونكسب الكورة بدري', fans: 3, board: 2, att: 1 },
    { t: 'نهدى ونلعب على المرتدة', fans: 1, board: 3, def: 1 },
    { t: 'نحافظ على الشكل ونجرب حظنا', fans: -1, board: 0 } ] },
  { id: 'h2', q: 'الاستوديو بيسأل: مين محتاج كلام في الاستراحة؟', opts: [
    { t: 'الدفاع، لازم يتركز', fans: 2, board: 3, def: 1 },
    { t: 'الهجوم، لازم يبقى أجرأ', fans: 3, board: 1, att: 1 },
    { t: 'الفريق كله، الروح أهم من الخطة', fans: 4, board: 2 } ] },
  { id: 'h3', q: 'الاستوديو بيسأل: الخصم بيلعب على إيه؟', opts: [
    { t: 'على الأطراف، محتاج نظبط الظهير', fans: 2, board: 3, def: 1 },
    { t: 'على الكرات الطويلة، محتاج دفاع أعمق', fans: 2, board: 3, def: 1 },
    { t: 'مش مهم، إحنا نلعب لعبتنا', fans: 3, board: -1, att: 1 } ] },
  { id: 'h4', q: 'الاستوديو بيسأل: لو النتيجة زي ما هي، تقبلها؟', opts: [
    { t: 'لأ، لازم نكسب', fans: 4, board: 1, att: 1 },
    { t: 'نقطة مش وحشة لو الخصم قوي', fans: -1, board: 3 },
    { t: 'هنشوف آخر 20 دقيقة', fans: 1, board: 2 } ] }
];

const FULL_QS = [
  { id: 'f1', q: 'استوديو بعد الماتش: إيه أهم رقم في الماتش؟', opts: [
    { t: 'التسديدات، كنا أخطر', fans: 3, board: 2 },
    { t: 'الأخطاء، كنا منضبطين', fans: 2, board: 3 },
    { t: 'النتيجة، وهي اللي بتفضل', fans: 2, board: 2 } ] },
  { id: 'f2', q: 'استوديو بعد الماتش: مين نجم الماتش من وجهة نظرك؟', opts: [
    { t: 'الحارس، أنقذنا أكتر من مرة', fans: 3, board: 2 },
    { t: 'خط الوسط، سيطروا على الكورة', fans: 3, board: 2 },
    { t: 'الجمهور، كان اللاعب رقم 12', fans: 5, board: 1 } ] },
  { id: 'f3', q: 'استوديو بعد الماتش: إيه اللي هيختلف في الماتش الجاي؟', opts: [
    { t: 'هنجرب تشكيل مختلف', fans: 1, board: 3 },
    { t: 'هنشتغل على نفس الخطة أكتر', fans: 2, board: 3 },
    { t: 'هنرتاح ونرجع أقوى', fans: 2, board: 2 } ] },
  { id: 'f4', q: 'استوديو بعد الماتش: رسالتك للجمهور؟', opts: [
    { t: 'شكراً على الوقفة، وكملوا معانا', fans: 5, board: 2 },
    { t: 'استحملونا، واللي جاي أحسن', fans: 3, board: 2 },
    { t: 'إحنا محتاجين دعمكم أكتر من أي وقت', fans: 4, board: 1 } ] },
  { id: 'f5', q: 'استوديو بعد الماتش: المجلس سمع كلام كتير النهاردة، تقول له إيه؟', opts: [
    { t: 'الفريق ماشي صح، والصبر مطلوب', fans: 2, board: 4 },
    { t: 'محتاج دعم في السوق', fans: 1, board: 1 },
    { t: 'النتايج هي اللي هتحكم', fans: 2, board: 3 } ] }
];

export function pickQuestion(S, pool){
  ensure(S);
  let fresh = pool.filter(q => !S.studioSeen.includes(q.id));
  if (!fresh.length){ S.studioSeen = []; fresh = pool.slice(); }
  const q = fresh[Math.floor(Math.random() * fresh.length)];
  S.studioSeen.push(q.id);
  if (S.studioSeen.length > 20) S.studioSeen = S.studioSeen.slice(-20);
  return q;
}

export function halfQuestion(S){ return pickQuestion(S, HALF_QS); }
export function fullQuestion(S){ return pickQuestion(S, FULL_QS); }

export function apply(S, opt){
  if (!opt) return [];
  S.fans = Math.max(0, Math.min(100, (S.fans || 60) + (opt.fans || 0)));
  S.boardRel = Math.max(0, Math.min(100, (S.boardRel || 50) + (opt.board || 0)));
  const out = [`الرد اتسجل: الجمهور ${S.fans} من 100، والمجلس ${S.boardRel} من 100.`];
  if (opt.att || opt.def){
    S.studioBoost = { att: opt.att || 0, def: opt.def || 0, when: Date.now() };
    out.push(opt.att ? 'الفريق هيدخل الشوط التاني بهجوم أعلى.' : 'الفريق هيدخل الشوط التاني بدفاع أصلب.');
  }
  return out;
}

export function introLine(kind){
  return kind === 'half'
    ? 'استوديو التحليل بين الشوطين، مع محللين في الملعب.'
    : 'استوديو التحليل بعد الماتش، مع محللين ولاعب سابق.';
}

// حضور رؤساء الاتحادات في المناسبات الكبيرة
export function occasionLines(kind){
  if (kind === 'final') return [
    'النهائي. الاتحاد الدولي حاضر: الرئيس السير أندرو هال في المنصة، ورئيس اتحاد مصر المهندس طارق الشناوي معاه.',
    'المنصة مليانة ضيوف، والكأس على الطاولة.'
  ];
  if (kind === 'draw') return ['الاتحاد الدولي بيفتح القرعة: الرئيس السير أندرو هال هو اللي بيسحب الكور.'];
  return [];
}
