// الاتحاد الدولي للعبة: هيئة خيالية بتملك البطولات الدولية وبتعلن عنها وبتتكلم بصوتها.
// وكل منتخب ليه اتحاد محلي، واتحاد مصر بيعقد اجتماعات ويطلب مطالب.
export const FED = {
  name: 'الاتحاد الدولي لكورة الصوت',
  short: 'الاتحاد الدولي',
  motto: 'الكورة للكل، والملعب للجميع',
  president: 'السير أندرو هال',
  founded: 'تأسس سنة 1962 في مدينة فوتبوليا',
  hq: 'مقر الاتحاد في فوتبوليا',
  rules: [
    'كل بطولة دولية بتتعمل بقرعة علنية بتتسمع بالصوت',
    'التصفيات شرط للدخول في البطولات الكبيرة',
    'الحكم قراره نهائي إلا لو الفار شاف حاجة تانية',
    'أي استئناف بيتقدم للجنة الاستئناف في الاتحاد'
  ]
};

export const NATIONAL_FEDS = {
  egypt: { name: 'الاتحاد المصري لكورة الصوت', president: 'المهندس طارق الشناوي', motto: 'الفراعنة فوق دايماً' },
  morocco: { name: 'اتحاد المغرب لكورة الصوت', president: 'السيد رشيد بنعمر', motto: 'أسود الأطلس مش بتخاف' },
  senegal: { name: 'اتحاد السنغال لكورة الصوت', president: 'السيد بابا ندوي', motto: 'القوة والسرعة' },
  nigeria: { name: 'اتحاد نيجيريا لكورة الصوت', president: 'السيد أمادي أوكوي', motto: 'النسور الخضراء' },
  algeria: { name: 'اتحاد الجزائر لكورة الصوت', president: 'السيد كريم بوعلام', motto: 'محاربو الصحراء' },
  tunisia: { name: 'اتحاد تونس لكورة الصوت', president: 'السيد سامي بن صالح', motto: 'نسور قرطاج' },
  cameroon: { name: 'اتحاد الكاميرون لكورة الصوت', president: 'السيد صامويل إيتو ندومبي', motto: 'الأسود اللي مش بتنهزم' },
  ghana: { name: 'اتحاد غانا لكورة الصوت', president: 'السيد كويسي مانسا', motto: 'النجوم السوداء' },
  ivory: { name: 'اتحاد ساحل العاج لكورة الصوت', president: 'السيد يايا كوني', motto: 'الأفيال' },
  saudi: { name: 'اتحاد السعودية لكورة الصوت', president: 'السيد فيصل العتيبي', motto: 'الصقور الخضراء' },
  japan: { name: 'اتحاد اليابان لكورة الصوت', president: 'السيد هيرو تاناكا', motto: 'الانضباط أولاً' },
  brazil: { name: 'اتحاد البرازيل لكورة الصوت', president: 'السيد باولو ريبيرو', motto: 'الكورة فن' },
  argentina: { name: 'اتحاد الأرجنتين لكورة الصوت', president: 'السيد مارتن ألباريس', motto: 'مفيش مستحيل' },
  france: { name: 'اتحاد فرنسا لكورة الصوت', president: 'السيد لوك دوبوا', motto: 'السرعة والتنظيم' },
  spain: { name: 'اتحاد إسبانيا لكورة الصوت', president: 'السيد خافيير مورينو', motto: 'التمرير لحد المرمى' },
  germany: { name: 'اتحاد ألمانيا لكورة الصوت', president: 'السيد كلاوس فيبر', motto: 'النظام بيكسب' }
};

export function fedName(){ return FED.name; }

export function introLines(){
  return [
    `${FED.name} — ${FED.motto}.`,
    `${FED.hq}، ورئيسه ${FED.president}.`,
    'الاتحاد هو اللي بينظّم كأس العالم وكأس القارات، وبيعلن كل بطولة بصوته، وبيعلن القرعة.',
    'وكل منتخب ليه اتحاد محلي، واتحاد مصر بيعقد اجتماعات ويطلب مطالب من مدير المنتخب.'
  ];
}

export function ruleLines(){
  return FED.rules.map((r, i) => `${i + 1}: ${r}.`);
}

// صوت الاتحاد: إعلانات رسمية
export function announceWorldCup(){
  return [`إعلان من ${FED.name}: كأس العالم للمنتخبات هتبدأ بعد التصفيات. اللي يعدّي التصفيات بيدخل البطولة، والقرعة هتتسمع بالصوت.`];
}

export function announceConfed(){
  return [`إعلان من ${FED.name}: كأس القارات للمنتخبات. المنتخبات بتتصفّى الأول في الملحق المؤهل، وبعدها المجموعات.`];
}

export function announceDraw(name, groups){
  const out = [`إعلان قرعة ${name} من ${FED.name}.`];
  for (const g of groups){
    out.push(`المجموعة ${g.name}: ${g.teams.join('، ')}.`);
  }
  return out;
}

// بيان الاتحاد بعد ما بطل يتوّج
export function announceChampion(compName, champName, edition){
  const ed = edition ? ` النسخة ${edition}` : '';
  return [
    `بيان من ${FED.name}: ${compName}${ed} خلصت، والبطل ${champName}.`,
    `${FED.name} بيهنّي ${champName} وبيأكد إن البطولة اتعملت بقرعة علنية وقواعد واضحة، ومفيش أي اعتراض مسجّل.`
  ];
}

// بيان الاتحاد لما فريق كبير يخرج بدري
export function announceUpset(compName, bigName, smallName){
  return [`بيان من ${FED.name}: ${bigName} خرج من ${compName} على إيد ${smallName}. الاتحاد بيعتبر المفاجآت دي جزء من كورة، ومش هيراجع نتيجة اتلعبت على الملعب.`];
}

// بيان اتحاد عن نتيجة ناديك في بطولة (كؤوس وأندية)
export function clubResultStatement(S, ctx){
  const out = [];
  const clubName = ctx.clubName || 'فريقك';
  const compName = ctx.compName || 'البطولة';
  if (ctx.wonFinal) out.push(`بيان من ${FED.name}: ${clubName} بطل ${compName}. الاتحاد بيهنّي النادي وجمهوره، والكأس هتتسلّم في حفل رسمي.`);
  else if (ctx.lostFinal) out.push(`بيان من ${FED.name}: ${clubName} خسر نهائي ${compName}. الاتحاد بيشكر النادي على البطولة، والقواعد واضحة: النتيجة اللي على الملعب هي النتيجة.`);
  else if (ctx.out) out.push(`بيان من ${FED.name}: ${clubName} خرج من ${compName}. الاتحاد مش هيراجع نتيجة اتلعبت، والبطولة ماشية لحد آخرها.`);
  else if (ctx.won) out.push(`${FED.name} سجّل نتيجة ${clubName} في ${compName}، والملف ماشي زي ما هو.`);
  return out;
}

// كلمة اتحاد الخصم قبل ماتش دولي
export function opponentFedLine(nationId, nationName){
  const f = fedOf(nationId);
  const nm = f && f.name ? f.name : `اتحاد ${nationName || nationId} لكورة الصوت`;
  const pr = f && f.president ? f.president : 'مجلس الاتحاد';
  const mot = f && f.motto ? ` وشعارهم «${f.motto}»` : '';
  return `${nm} (${pr}) أكد إن المنتخب جاهز${mot}، وإنهم مش خايفين من حد على أرضهم ولا بره.`;
}

// ---------- اتحاد مصر ----------
export function ensure(S){
  S.egyptFed = S.egyptFed || { meetings: 0, demands: null, patience: 3, log: [] };
  return S.egyptFed;
}

export function fedOf(nationId){
  if (NATIONAL_FEDS[nationId]) return NATIONAL_FEDS[nationId];
  return { name: `اتحاد ${nationId}`, president: 'مجلس الاتحاد', motto: '' };
}

export function egyptDemands(S){
  ensure(S);
  if (S.egyptFed.demands) return S.egyptFed.demands;
  S.egyptFed.demands = {
    qualifiers: { text: 'التأهل لكأس العالم من التصفيات', done: false },
    confed: { text: 'الوصول لنصف نهائي كأس القارات على الأقل', done: false },
    youth: { text: 'استدعاء لاعب جديد للمنتخب من الأندية', done: false }
  };
  return S.egyptFed.demands;
}

export function demandLines(S){
  const d = egyptDemands(S);
  return [
    `${NATIONAL_FEDS.egypt.name} (${NATIONAL_FEDS.egypt.president}) عنده مطالب للموسم:`,
    `1: ${d.qualifiers.text}.`,
    `2: ${d.confed.text}.`,
    `3: ${d.youth.text}.`,
    'لو نفّذتها: مكافأة من الاتحاد وثقة أعلى. لو قصّرت: الاتحاد هيقلل دعمه، وممكن يستبدلك بمدرب تاني.'
  ];
}

export function meetingLines(S){
  ensure(S);
  const fed = ensure(S);
  return [
    `${NATIONAL_FEDS.egypt.name} عقد اجتماع.`,
    `الحاضرون: ${NATIONAL_FEDS.egypt.president} وأعضاء الاتحاد.`,
    `الجدول: مطالب الموسم، ودعم المنتخب، والاستعداد للبطولات.`,
    `صبر الاتحاد عليك: ${fed.patience} من 3.`
  ];
}

export function markDemand(S, key){
  const d = egyptDemands(S);
  if (d[key]) d[key].done = true;
}

export function demandStatusLines(S){
  const d = egyptDemands(S);
  const m = (x) => x.done ? 'تم' : 'لسه';
  return [
    `مطالب الاتحاد المصري: التأهل ${m(d.qualifiers)}، كأس القارات ${m(d.confed)}، استدعاء جديد ${m(d.youth)}.`,
    `صبر الاتحاد: ${ensure(S).patience} من 3.`
  ];
}

// الاتحاد بيحاسب: تحذير، غرامة، أو إيقاف — للاتحاد المحلي أو لرئيس النادي
export function judge(S, ctx = {}){
  ensure(S);
  const f = S.egyptFed;
  f.log = f.log || [];
  const out = [];
  const patience = f.patience == null ? 3 : f.patience;
  if (patience <= 0){
    const fine = 5000000;
    S.budget = Math.max(0, (S.budget || 0) - fine);
    f.log.push({ when: Date.now(), kind: 'sanction', fine });
    out.push(`قرار من ${NATIONAL_FEDS.egypt.name}: غرامة 5 مليون جنيه على النادي بسبب تكرار النتايج السيئة للمنتخب، وصبر الاتحاد اتصفّر.`);
    f.patience = 1;
  } else if (patience === 1){
    f.log.push({ when: Date.now(), kind: 'warn' });
    out.push(`تحذير رسمي من ${NATIONAL_FEDS.egypt.name}: لو النتيجة الجاية ما جابتش نتيجة، الاتحاد هيفرض غرامة.`);
  }
  if (ctx.fanTrouble){
    const fine = 2000000;
    S.budget = Math.max(0, (S.budget || 0) - fine);
    f.log.push({ when: Date.now(), kind: 'fanFine', fine });
    out.push(`الاتحاد فرض غرامة 2 مليون على النادي بعد شغب الجمهور في الديربي. رئيس النادي أحمد خاطر مسؤول عن الانضباط.`);
  }
  return out;
}

// قرار انضباطي بعد كارت أحمر أو إيقاف لاعب
export function disciplineDecision(playerName, matches, reason){
  const why = reason || 'كارت أحمر';
  return `قرار من لجنة الانضباط في الاتحاد: إيقاف ${playerName} ${matches} ماتش بسبب ${why}. القرار نهائي، ويحق للنادي الاستئناف في المواعيد الرسمية.`;
}

export function sanctionLines(S){
  ensure(S);
  const log = (S.egyptFed && S.egyptFed.log) || [];
  if (!log.length) return ['مفيش قرارات أو عقوبات من الاتحاد.'];
  return log.slice(-5).map(x => x.kind === 'sanction'
    ? `عقوبة: غرامة ${Math.round((x.fine || 0) / 1000000)} مليون جنيه.`
    : x.kind === 'fanFine' ? `غرامة شغب جمهور ${Math.round((x.fine || 0) / 1000000)} مليون.` : 'تحذير رسمي من الاتحاد.');
}

export function reactToResult(S, won, isIntl){
  ensure(S);
  if (!isIntl) return [];
  const out = [];
  const f = S.egyptFed;
  if (won){ out.push('الاتحاد المصري بعت تهنئة بعد الماتش، وصبره عليك زاد.'); f.patience = Math.min(3, f.patience + 1); }
  else { out.push('الاتحاد المصري مش مرتاح للنتيجة، وصبره عليك قل.'); f.patience = Math.max(0, f.patience - 1); }
  if (f.patience === 0) out.push('الاتحاد وصل لآخر صبره: لو النتيجة الجاية وحشة، ممكن يشيلك من تدريب المنتخب.');
  return out;
}
