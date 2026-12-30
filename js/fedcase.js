// الشكاوى والطلبات: اللاعب بيشتكي للاتحاد، والاتحاد بيفحص ويقرر — والقرار ممكن يطلع معاه أو ضده.
// والعلاقة بينهم في الاتجاهين: الاتحاد بيطلب، واللاعب بيطلب.
import { refBias } from './refs.js';

const now = () => Date.now();
export const money = (n) => (Math.round((n / 1000000) * 10) / 10) + ' مليون جنيه';

export function ensure(S){
  S.fedCases = S.fedCases || [];
  S.fedRequests = S.fedRequests || [];
  if (S.fedRelation === undefined) S.fedRelation = 50;
  return S;
}

// بعد كل ماتش بنحفظ الحكم والكروت عشان تكون دليل حقيقي
export function noteMatch(S, data){
  ensure(S);
  S.lastMatch = Object.assign({ when: now() }, data);
  return S.lastMatch;
}

export function fileComplaint(S, opts){
  ensure(S);
  const lm = S.lastMatch;
  if (!lm) return { ok: false, lines: ['مفيش ماتش اتلعب لسه عشان تشتكي عليه.'] };
  const refName = opts && opts.refName ? opts.refName : lm.refName;
  const bias = refBias(refName);
  const mine = lm.mineCards || 0;
  const theirs = lm.theirCards || 0;
  const c = {
    id: 'case-' + now(), kind: 'ref', refName, when: now(), status: 'review',
    decideAt: now() + 4 * 60 * 1000,
    evidence: { mine, theirs, bias, matchId: lm.id || null }
  };
  S.fedCases.push(c);
  return { ok: true, lines: [
    `قدّمت شكوى رسمية ضد الحكم ${refName}: بتقول إنه متحيّز للخصم.`,
    `اللجنة هتفحص الكروت والقرارات: إنت خدت ${mine} كارت، والخصم ${theirs}. القرار بييجي بعد المراجعة، وممكن يطلع معاك أو ضدك.`
  ] };
}

function decideCase(S, c){
  ensure(S);
  const e = c.evidence || {};
  const cardsGap = (e.mine || 0) - (e.theirs || 0);
  const score = cardsGap + (e.bias || 0) * 8;
  const lines = [];
  if (score >= 3){
    c.status = 'upheld';
    S.fedRelation = Math.min(100, S.fedRelation + 4);
    S.refSuspended = { name: c.refName, until: now() + 6 * 60 * 60 * 1000, why: 'شكوى مقبولة' };
    S.budget = (S.budget || 0) + 2000000;
    lines.push(`قرار الاتحاد: الشكوى مقبولة.`);
    lines.push(`اللجنة شافت إن ${c.refName} خد قرارات ضد فريقك أكتر من الخصم (${e.mine} كارت مقابل ${e.theirs})، وميله الحقيقي في الماتش كان ${e.bias > 0 ? 'ضدك' : 'معاك'}.`);
    lines.push(`العقوبة: الحكم اتوقف عن إدارة ماتشاتك الماتش الجاي، وتعويض لك 2 مليون جنيه.`);
  } else if (score <= -2){
    c.status = 'rejected';
    S.fedRelation = Math.max(0, S.fedRelation - 8);
    S.budget = Math.max(0, (S.budget || 0) - 1000000);
    lines.push(`قرار الاتحاد: الشكوى مرفوضة.`);
    lines.push(`اللجنة شافت إن القرارات كانت متوازنة (${e.mine} كارت مقابل ${e.theirs})، ومفيش دليل على تحيّز.`);
    lines.push(`النتيجة: غرامة مليون جنيه على الشكوى اللي مش عليها دليل، وتحذير رسمي.`);
  } else {
    c.status = 'inconclusive';
    S.fedRelation = Math.max(0, S.fedRelation - 2);
    lines.push(`قرار الاتحاد: الدليل مش كفاية.`);
    lines.push(`الكروت (${e.mine} مقابل ${e.theirs}) مش بتثبت تحيّز، والحكم هيتابع في الماتشات الجاية، ولو تكرر نفس الأسلوب الشكوى الجاية هتتقبل.`);
  }
  c.decidedAt = now();
  return lines;
}

export function tick(S){
  ensure(S);
  const out = [];
  for (const c of S.fedCases){
    if (c.status === 'review' && now() >= c.decideAt){
      decideCase(S, c).forEach(l => out.push(l));
    }
  }
  return out;
}

export function caseLines(S){
  ensure(S);
  if (!S.fedCases.length) return ['مفيش شكاوى مفتوحة.'];
  return S.fedCases.slice(-3).reverse().map(c => {
    const st = c.status === 'review' ? 'تحت المراجعة' : c.status === 'upheld' ? 'مقبولة' : c.status === 'rejected' ? 'مرفوضة' : 'الدليل مش كفاية';
    return `شكوى ضد ${c.refName}: ${st}.`;
  });
}

// طلبات من الاتحاد — كل طلب ليه رد بسبب ونتيجة
export function request(S, kind){
  ensure(S);
  const rel = S.fedRelation || 50;
  const roll = Math.random() * 100;
  const upheld = S.fedCases.some(c => c.status === 'upheld');
  if (kind === 'money'){
    if (roll < 25 + rel * 0.5){
      const amt = 3000000 + Math.round(Math.random() * 5000000);
      S.budget = (S.budget || 0) + amt;
      S.fedRelation = Math.max(0, rel - 5);
      return [`الاتحاد وافق يدعمك بـ${money(amt)}.`, `السبب: علاقتك بالاتحاد كويسة (${rel} من 100)، والدعم بيروح للأندية اللي بتشارك في بطولاته.`];
    }
    S.fedRelation = Math.max(0, rel - 3);
    return ['الاتحاد رفض طلب الدعم المالي.', `السبب: ميزانية الاتحاد للدعم اتوزعت خلاص، وعلاقتك بيه ${rel} من 100. الطلب الجاي بعد موسم ممكن ينجح.`];
  }
  if (kind === 'replay'){
    if (upheld){
      S.fedRelation = Math.max(0, rel - 6);
      return ['الاتحاد وافق على إعادة الماتش اللي شكوتك فيه اتقبلت.', 'السبب: قرار الحكم كان فيه تحيّز مثبت. الماتش هيتلعب تاني من أول وجديد، والنتيجة القديمة بتتشال.'];
    }
    S.fedRelation = Math.max(0, rel - 4);
    return ['الاتحاد رفض إعادة الماتش.', 'السبب: مفيش شكوى مقبولة بتحيّز مثبت. النتيجة اللي على الملعب هي النتيجة، والقواعد واضحة.'];
  }
  if (kind === 'banReview'){
    const banned = Object.keys(S.discipline || {}).filter(n => (S.discipline[n] || {}).ban > 0);
    if (!banned.length) return ['مفيش إيقافات عشان تراجعها.'];
    const name = banned[0];
    if (roll < 30 + rel * 0.4){
      S.discipline[name].ban = Math.max(0, (S.discipline[name].ban || 1) - 1);
      S.fedRelation = Math.max(0, rel - 3);
      return [`الاتحاد خفّض إيقاف ${name} ماتش واحد.`, 'السبب: سجله نضيف، واللجنة شافت إن العقوبة كانت تقيلة.'];
    }
    return [`الاتحاد رفض تخفيف إيقاف ${name}.`, 'السبب: العقوبة مطابقة للائحة، ومفيش سبب قانوني للتخفيف.'];
  }
  if (kind === 'refSanction'){
    if (upheld){
      const nm = (S.fedCases.filter(c => c.status === 'upheld').slice(-1)[0] || {}).refName;
      S.refSuspended = { name: nm, until: now() + 12 * 60 * 60 * 1000, why: 'قرار تأديبي' };
      S.fedRelation = Math.max(0, rel - 5);
      return [`الاتحاد عاقب الحكم ${nm}: إيقاف 12 ساعة عن إدارة ماتشاتك.`, 'السبب: تكرار القرارات المتحيّزة، واللجنة سجلت إنذار رسمي في ملفه.'];
    }
    return ['الاتحاد رفض معاقبة الحكم.', 'السبب: مفيش دليل موثق على تحيّز. الاتحاد بيحمي الحكام من الاتهامات من غير دليل.'];
  }
  return ['طلب غير معروف.'];
}

export function relationLines(S){
  ensure(S);
  const r = S.fedRelation || 50;
  const word = r >= 70 ? 'قوية' : r >= 40 ? 'متوسطة' : 'متوترة';
  return [`علاقتك بالاتحاد: ${word} (${r} من 100).`];
}
