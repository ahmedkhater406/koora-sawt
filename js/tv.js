// القنوات الناقلة والبث — أسماء كلها من نسج خيال اللعبة، مش قنوات حقيقية.
// الهدف: اللاعب يسمع إن البث بدأ، مين المعلق، ومين في الاستوديو، ويقدر يسأل
// في أي وقت: مين ناقل ماتشي الجاي.
export const DISCLAIMER = 'قنوات اللعبة دي كلها خيالية، أسماء من عندنا مش قنوات حقيقية.';

export const CHANNELS = [
  { id: 'malab', name: 'الملعب الأول', slogan: 'أول قناة كورة بتتكلم', tone: 'هادئ ومنظم',
    comps: ['league', 'cup'] },
  { id: 'hadaf', name: 'الهدف الرياضية', slogan: 'الكورة من أول صافرة لآخر صافرة', tone: 'حماسي وصوته عالي',
    comps: ['league', 'cup', 'friendly'] },
  { id: 'safra', name: 'شبكة الصافرة', slogan: 'الحكم والحكامة والكورة', tone: 'تحليلي وبيركز على التحكيم',
    comps: ['cup', 'world', 'cont'] },
  { id: 'madrag', name: 'قناة المدرج', slogan: 'صوت الجمهور قبل صوت المعلق', tone: 'بيسمعك أجواء المدرجات',
    comps: ['world', 'cont', 'confed'] },
  { id: 'aboq', name: 'أبواق الرياضة', slogan: 'الكورة بصوت عالي', tone: 'بيزعق في الأهداف',
    comps: ['world', 'cont'] },
  { id: 'kora24', name: 'كورة ٢٤', slogan: 'كورة على مدار الساعة', tone: 'سريع وبيدخل في الموضوع',
    comps: ['league', 'cup', 'intl'] },
  { id: 'nagm', name: 'قناة النجم', slogan: 'نجم في كل ماتش', tone: 'بيركز على النجوم والأرقام',
    comps: ['intl', 'confed', 'host'] },
  { id: 'alam', name: 'العالم الرياضي', slogan: 'من القاهرة لكل ملعب في العالم', tone: 'رسمي وبيحكي حكايات',
    comps: ['intl', 'host', 'world'] }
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

export const ANALYSTS = [
  { name: 'كابتن سمير عبد العال', note: 'مدرب قديم وبيقرا الماتش من الأول' },
  { name: 'كابتن هالة منير', note: 'محللة بتشوف التفاصيل الصغيرة' },
  { name: 'كابتن رأفت السقا', note: 'لاعب سابق وبيتكلم في الأرقام' },
  { name: 'كابتن نبيل درويش', note: 'بيركز على الدفاع والأخطاء' },
  { name: 'كابتن منى الشامي', note: 'بتقرا الخطة وتوقعاتها' }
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

// كل بطولة ليها قناة، والقناة بتتغير كل نسخة عشان الدنيا تتحرك
export function pickFor(compKey, edition){
  const key = String(compKey || 'friendly');
  const ed = Math.max(0, Number(edition) || 0);
  const pool = CHANNELS.filter(c => c.comps.indexOf(key) >= 0);
  const list = pool.length ? pool : CHANNELS;
  const channel = pick(list, hash(key + ':ch') + ed);
  const commentator = pick(COMMENTATORS, hash(key + ':cm') + ed * 3);
  const analyst = pick(ANALYSTS, hash(key + ':an') + ed * 5);
  return { channel, commentator, analyst };
}

function channelLine(ch){ return `${ch.name} — ${ch.slogan}.`; }

// أول ما البث يبدأ
export function broadcastLines(ctx){
  const { channel, commentator, analyst } = ctx;
  const out = [];
  out.push(`البث المباشر بدأ على ${channel.name}، ومعاك ${commentator.name} من ${ctx.place ? ctx.place : 'الملعب'}.`);
  out.push(channelLine(channel));
  out.push(`المعلق ${commentator.name}، ${commentator.note}.`);
  out.push(`وفي الاستوديو معانا ${analyst.name}، ${analyst.note}.`);
  return out;
}

export function disclaimerLine(){ return DISCLAIMER; }

// توقع الاستوديو قبل الماتش، بالأرقام مش بالكلام الكبير
export function predictionLine(ctx){
  const { analyst, commentator } = ctx;
  const my = Number(ctx.myRating) || 0, op = Number(ctx.oppRating) || 0;
  if (!my || !op) return `${analyst.name} في الاستوديو بيقول إن الماتش مفتوح على أي نتيجة.`;
  const diff = my - op;
  if (diff >= 8) return `${analyst.name} في الاستوديو: إنت الأقرب للفوز، والفرق في الأرقام واضح لصالحك. ${commentator.name} متفق معاه.`;
  if (diff >= 3) return `${analyst.name} في الاستوديو: إنت أفضل شوية، بس الماتش مش محسوم.`;
  if (diff > -3) return `${analyst.name} في الاستوديو: الماتش متكافئ، والتفاصيل الصغيرة هي اللي هتحسمه.`;
  if (diff > -8) return `${analyst.name} في الاستوديو: الخصم أفضل منك شوية على الورق، ومحتاج ماتش ذكي.`;
  return `${analyst.name} في الاستوديو: الخصم أقوى منك على الورق، بس الكورة مش بتتلعب على الورق.`;
}

export function halftimeLine(ctx){
  const { channel, analyst } = ctx;
  return `الاستوديو على ${channel.name}: ${analyst.name} بيقول إن الشوط التاني بيتحسم في أول عشر دقايق.`;
}

export function fulltimeLine(ctx){
  const { channel, commentator } = ctx;
  return `البث خلص على ${channel.name}. ${commentator.name} بيشكركم على المتابعة.`;
}

// شاشة القناة: مين ناقل إيه، ومين المعلقين
export function screenLines(S, worldInfo, clubId){
  ensure(S);
  const out = [];
  out.push('القنوات الناقلة في لعبتنا. كل الأسماء دي من نسج الخيال، مش قنوات حقيقية.');
  const comps = (worldInfo && worldInfo.comps) || [];
  for (const c of comps){
    const tv = pickFor(c.id, c.edition);
    out.push(`${c.name}: ${tv.channel.name}، والمعلق ${tv.commentator.name}، والاستوديو ${tv.analyst.name}.`);
  }
  if (!comps.length) out.push('مفيش بطولات شغالة دلوقتي، لكن القنوات موجودة ومستنياك.');
  return out;
}

export function channelListLines(){
  return CHANNELS.map(c => `${c.name} — ${c.slogan}، وبيغطي: ${c.comps.length ? 'بطولات اللعبة' : 'كل حاجة'}.`);
}
