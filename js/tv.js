// القنوات الناقلة والبث.
// أسماء القنوات هنا أسماء حقيقية معروفة، لكن اللعبة دي غير رسمية، والبث فيها محاكاة خيالية:
// مفيش أي بث حقيقي، ومفيش أي صلة بين اللعبة وأي قناة.
export const DISCLAIMER = 'اللعبة دي غير رسمية، والبث فيها محاكاة خيالية. أسماء القنوات حقيقية ومشهورة، بس مفيش أي بث حقيقي هنا، ومفيش أي صلة بين اللعبة وأي قناة.';

export const CHANNELS = [
  { id: 'bein1', name: 'beIN Sports 1', slogan: 'كورة العالم على قناة واحدة', tone: 'رسمي وكبير', comps: ['world', 'cont', 'confed', 'host'] },
  { id: 'bein2', name: 'beIN Sports 2', slogan: 'ماتش ورا ماتش', tone: 'حماسي', comps: ['world', 'cont'] },
  { id: 'ssc1', name: 'SSC 1', slogan: 'الدوري السعودي والكورة العربية', tone: 'تحليلي', comps: ['arab', 'africa', 'intl'] },
  { id: 'sscx', name: 'SSC Extra 1', slogan: 'كل الماتشات في وقت واحد', tone: 'سريع', comps: ['arab', 'africa'] },
  { id: 'on', name: 'ON Sport', slogan: 'الكورة المصرية من قلب الحدث', tone: 'قريب من الجمهور', comps: ['league', 'cup', 'super'] },
  { id: 'dmc', name: 'DMC Sports', slogan: 'الملعب والاستوديو', tone: 'هادي ومحللين كتير', comps: ['league', 'cup'] },
  { id: 'nahar', name: 'النهار رياضة', slogan: 'رياضة على مدار اليوم', tone: 'شعبي وحماسي', comps: ['league', 'cup', 'cities', 'north'] },
  { id: 'ad', name: 'أبوظبي الرياضية 1', slogan: 'الكورة العربية والعالمية', tone: 'رسمي', comps: ['arab', 'north', 'intl'] },
  { id: 'dubai', name: 'دبي الرياضية', slogan: 'من دبي لكل ملعب', tone: 'منظم', comps: ['arab', 'north'] },
  { id: 'kass', name: 'قناة الكأس', slogan: 'الكؤوس والبطولات', tone: 'بيحب المفاجآت', comps: ['cities', 'super', 'host'] }
];

export const COMMENTATORS = [
  { name: 'كابتن مدحت الشريف', note: 'صوته بيهدى في اللحظات الكبيرة' },
  { name: 'أيمن الجندي', note: 'بيحكي الماتش كأنه حكاية' },
  { name: 'شريف عبد الرحمن', note: 'سريع وبيوصل الإحساس قبل الكورة' },
  { name: 'طارق البهنساوي', note: 'بيحب الأرقام ويقولك كل حاجة' },
  { name: 'حسام الطنطاوي', note: 'صوته بيعلى مع كل هجمة' },
  { name: 'وليد سعيد', note: 'هادي وبيسيب المدرجات تتكلم' },
  { name: 'مصطفى الحكيم', note: 'بيشرح الخطط كأنه مدرب' },
  { name: 'عمرو الديب', note: 'بيتحمس وبيزعق مع الأهداف' },
  { name: 'كريم منصور', note: 'شاب وطاقته عالية' },
  { name: 'هاني الشرقاوي', note: 'صوته دافي وبيحب الحكايات' }
];

export const PUNDITS = [
  { name: 'كابتن سمير عبد العال', kind: 'coach', note: 'مدرب قديم وبيقرا الماتش من الأول' },
  { name: 'كابتن هالة منير', kind: 'analyst', note: 'بتشوف التفاصيل الصغيرة' },
  { name: 'كابتن رأفت السقا', kind: 'stats', note: 'لاعب سابق وبيتكلم في الأرقام' },
  { name: 'كابتن نبيل درويش', kind: 'defence', note: 'بيركز على الدفاع والأخطاء' },
  { name: 'كابتن منى الشامي', kind: 'tactics', note: 'بتقرا الخطة والتوقعات' },
  { name: 'كابتن عادل قنديل', kind: 'fans', note: 'بيتكلم بلغة الجمهور' }
];

function hash(str){
  let h = 2166136261;
  for (let i = 0; i < str.length; i++){ h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

function pick(arr, seed){ return arr[seed % arr.length]; }

export function ensure(S){
  if (!S.tv) S.tv = { noted: false };
  if (typeof S.tv.noted !== 'boolean') S.tv.noted = false;
  return S.tv;
}

export function pickFor(compKey, edition){
  const key = String(compKey || 'league');
  const ed = Math.max(0, Number(edition) || 0);
  const pool = CHANNELS.filter(c => c.comps.indexOf(key) >= 0);
  const list = pool.length ? pool : CHANNELS;
  const channel = pick(list, hash(key + ':ch') + ed);
  const commentator = pick(COMMENTATORS, hash(key + ':cm') + ed * 3);
  const seed = hash(key + ':an') + ed * 5;
  const pundits = [0, 1, 2].map(i => PUNDITS[(seed + i * 2) % PUNDITS.length]);
  return { channel, commentator, pundits, analyst: pundits[0] };
}

// أول سطرين بس في بداية البث، عشان يتسمعوا مهما كان
export function openingLines(ctx){
  return [
    `البث بدأ على ${ctx.channel.name}، ومعاك ${ctx.commentator.name}.`,
    `${ctx.channel.name}، ${ctx.channel.slogan}.`
  ];
}

export function detailLines(ctx){
  const out = [];
  out.push(`المعلق ${ctx.commentator.name}، ${ctx.commentator.note}.`);
  out.push(`الاستوديو معانا فيه ${ctx.pundits.map(p => p.name).join('، و')}.`);
  return out;
}

export function disclaimerLine(){ return DISCLAIMER; }

// لوحة التوقعات: كل محلل بيتوقع نتيجة وسبب
export function predictionLines(ctx){
  const my = Number(ctx.myRating) || 78, op = Number(ctx.oppRating) || 78;
  const home = !!ctx.isHome;
  const w = ctx.weather || { id: 'clear' };
  const diff = (my - op) + (home ? 2.5 : -1.5);
  const out = ['الاستوديو بيتوقع النتيجة قبل الصافرة.'];
  ctx.pundits.forEach((p, i) => {
    let mine = 1, theirs = 1;
    if (diff >= 9){ mine = i === 0 ? 3 : 2; theirs = i === 2 ? 1 : 0; }
    else if (diff >= 4){ mine = 2; theirs = i === 1 ? 1 : 0; }
    else if (diff >= -3){ mine = 1; theirs = 1; }
    else if (diff >= -8){ mine = 0; theirs = i === 0 ? 1 : 2; }
    else { mine = i === 2 ? 1 : 0; theirs = 2; }
    let reason;
    if (p.kind === 'stats') reason = `الأرقام بتحب اللي بيسدد أكتر، والفرق بينكم في التقييم ${Math.abs(my - op).toFixed(0)} نقطة.`;
    else if (p.kind === 'defence') reason = diff >= 0 ? 'دفاعك أقوى، وماتشاتك بتتحسم بالتفاصيل الصغيرة.' : 'الخصم بيسجل أكتر، ومحتاج تقفل ورا كويس.';
    else if (p.kind === 'tactics') reason = w.id !== 'clear' ? `الجو ${w.name} بيغيّر الخطة، واللي بيتأقلم الأول بيكسب.` : 'الخطة اللي هتصمد في نص الملعب هي اللي هتكسب.';
    else if (p.kind === 'fans') reason = home ? 'إنت في ملعبك، والجمهور لاعب رقم 12.' : 'إنت بره أرضك، والجمهور عليك مش معاك.';
    else if (p.kind === 'coach') reason = diff >= 0 ? 'فريقك منظم، والخصم بيسيب مساحات.' : 'الخصم أنضج تكتيكيًا، والفرصة في الكرات الثابتة.';
    else reason = diff >= 0 ? 'فريقك أخطر في الهجمة المرتدة.' : 'الخصم أخطر في الهجمة المرتدة.';
    out.push(`${p.name} بيتوقع ${mine} مقابل ${theirs} ${diff >= 0 ? 'لك' : 'عليك'}، والسبب: ${reason}`);
  });
  return out;
}

// سطر قصير يتقال قبل الصافرة عشان يفضل في ودنه
export function kickoffLine(ctx){
  return `البث على ${ctx.channel.name}، ومعاك ${ctx.commentator.name}. صافرة البداية.`;
}

export function halftimeLine(ctx){
  return `الاستوديو على ${ctx.channel.name}: ${ctx.pundits[0].name} بيقول إن الشوط التاني بيتحسم في أول عشر دقايق.`;
}

export function fulltimeLine(ctx){
  return `البث خلص على ${ctx.channel.name}. ${ctx.commentator.name} بيشكركم على المتابعة.`;
}

export function screenLines(S, worldInfo){
  ensure(S);
  const out = [];
  out.push(DISCLAIMER);
  const comps = (worldInfo && worldInfo.comps) || [];
  for (const c of comps){
    const tv = pickFor(c.id, c.edition);
    out.push(`${c.name}: ${tv.channel.name}، والمعلق ${tv.commentator.name}، والاستوديو ${tv.pundits.map(p => p.name).join(' و')}.`);
  }
  if (!comps.length) out.push('مفيش بطولات شغالة دلوقتي، لكن القنوات موجودة ومستنياك.');
  return out;
}

export function channelListLines(){
  return CHANNELS.map(c => `${c.name} — ${c.slogan}.`);
}
