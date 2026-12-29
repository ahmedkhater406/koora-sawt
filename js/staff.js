// الجهاز الفني: مساعد ومدرب لياقة ومحلل، تركيز التدريب، وكلام قبل الماتش — وكله بيفرق في الماتش.
export const ROLES = {
  assistant: { label: 'المساعد', effect: 'بيزوّد انسجام الفريق في الماتش' },
  fitness: { label: 'مدرب اللياقة', effect: 'بيقلل الإصابات ويرجّع اللياقة أسرع' },
  analyst: { label: 'المحلل', effect: 'بيوريك نقاط قوة الخصم قبل الماتش' }
};

export const CANDIDATES = {
  assistant: [
    { id: 'a1', name: 'كابتن سامي', quality: 1, cost: 300000 },
    { id: 'a2', name: 'كابتن هاني', quality: 2, cost: 700000 },
    { id: 'a3', name: 'كابتن مجدي', quality: 3, cost: 1400000 }
  ],
  fitness: [
    { id: 'f1', name: 'دكتور عمرو', quality: 1, cost: 250000 },
    { id: 'f2', name: 'كابتن طارق', quality: 2, cost: 600000 },
    { id: 'f3', name: 'دكتور شريف', quality: 3, cost: 1200000 }
  ],
  analyst: [
    { id: 'n1', name: 'مصطفى المحلل', quality: 1, cost: 200000 },
    { id: 'n2', name: 'سارة المحللة', quality: 2, cost: 550000 },
    { id: 'n3', name: 'كريم المحلل', quality: 3, cost: 1100000 }
  ]
};

export const FOCUS = {
  att: { label: 'تركيز على الهجوم', note: 'الفريق بيهاجم أكتر وبيبقى أخطر قدام المرمى' },
  mid: { label: 'تركيز على الوسط', note: 'سيطرة أكتر على الكورة وتمريرات أدق' },
  def: { label: 'تركيز على الدفاع', note: 'دفاع أصلب وأقل أهداف بتتجاب' },
  fit: { label: 'تركيز على اللياقة', note: 'الفريق بيجري أكتر وإصابات أقل' }
};

export const TALKS = {
  fire: { label: 'كلمة تحفيز: العبوا على الفوز', note: 'معنويات أعلى وهجوم أقوى' },
  calm: { label: 'كلمة تهدئة: العبوا بهدوء', note: 'أخطاء أقل ودفاع أهدى' },
  warn: { label: 'كلمة تحذير: أي غلطة وهتشيل', note: 'انضباط أعلى وخوف من الغلط' }
};

export function ensure(S){
  S.staff = S.staff || { assistant: null, fitness: null, analyst: null };
  S.focus = S.focus || 'mid';
  S.talks = S.talks || { fire: 0, calm: 0, warn: 0 };
  return S;
}

export function staffCost(S){
  ensure(S);
  return Object.keys(ROLES).reduce((sum, k) => sum + ((S.staff[k] && S.staff[k].cost) || 0), 0);
}

export function staffLines(S){
  ensure(S);
  const out = [];
  for (const k of Object.keys(ROLES)){
    const m = S.staff[k];
    out.push(m ? `${ROLES[k].label}: ${m.name}، مستواه ${m.quality} من 3، وبيكلف ${Math.round(m.cost / 1000)} ألف في الشهر.` : `${ROLES[k].label}: فاضي.`);
  }
  out.push(`تكلفة الجهاز كل شهر: ${Math.round(staffCost(S) / 1000)} ألف جنيه.`);
  out.push(`تركيز التدريب الحالي: ${FOCUS[S.focus].label} — ${FOCUS[S.focus].note}.`);
  return out;
}

export function hire(S, role, cand){
  ensure(S);
  const cost = cand.cost;
  if ((S.budget || 0) < cost) return [`ميزانيتك مش كفاية لـ${cand.name}. محتاج ${Math.round(cost / 1000)} ألف.`];
  S.budget -= cost;
  S.staff[role] = { ...cand };
  return [`اتعاقدت مع ${cand.name} كـ${ROLES[role].label} بمستوى ${cand.quality} من 3. التكلفة ${Math.round(cost / 1000)} ألف من الميزانية، وبيتقبض له كل شهر.`];
}

export function fire(S, role){
  ensure(S);
  const m = S.staff[role];
  if (!m) return ['مفيش حد في الوظيفة دي أصلًا.'];
  S.staff[role] = null;
  return [`${m.name} مشي من الجهاز. وفرت ${Math.round(m.cost / 1000)} ألف في الشهر.`];
}

export function setFocus(S, key){
  ensure(S);
  if (!FOCUS[key]) return ['التركيز ده مش موجود.'];
  S.focus = key;
  return [`تركيز التدريب بقى ${FOCUS[key].label}. ${FOCUS[key].note}.`];
}

export function talk(S, key){
  ensure(S);
  if (!TALKS[key]) return ['مفيش كلمة بالاسم ده.'];
  S.talks[key] = (S.talks[key] || 0) + 1;
  S.lastTalk = { key, when: Date.now() };
  return [`قلت للاعيبة: ${TALKS[key].label}. ${TALKS[key].note}.`];
}

// الأثر الحقيقي في الماتش: تعديل على تقييم اللاعيبة
export function matchBonus(S){
  ensure(S);
  const a = S.staff.assistant ? S.staff.assistant.quality : 0;
  const f = S.staff.fitness ? S.staff.fitness.quality : 0;
  const focus = S.focus || 'mid';
  const talkKey = S.lastTalk && (Date.now() - S.lastTalk.when < 3 * 60 * 60 * 1000) ? S.lastTalk.key : null;
  const out = { att: 0, mid: 0, def: 0, injury: 0, note: [] };
  out.mid += a * 1.2;
  if (focus === 'att'){ out.att += 2.5; out.def -= 1; out.note.push('الفريق مركّز على الهجوم'); }
  if (focus === 'mid'){ out.mid += 2.5; out.note.push('الفريق مركّز على الوسط'); }
  if (focus === 'def'){ out.def += 2.5; out.att -= 1; out.note.push('الفريق مركّز على الدفاع'); }
  if (focus === 'fit'){ out.injury -= 0.5; out.mid += 1; out.note.push('الفريق مركّز على اللياقة'); }
  out.injury -= f * 0.15;
  if (talkKey === 'fire'){ out.att += 2; out.mid += 1; out.note.push('كلمة تحفيز قبل الماتش'); }
  if (talkKey === 'calm'){ out.mid += 2; out.def += 1; out.note.push('كلمة تهدئة قبل الماتش'); }
  if (talkKey === 'warn'){ out.def += 2; out.att -= 1; out.note.push('كلمة تحذير قبل الماتش'); }
  return out;
}

export function injuryChanceMod(S){
  ensure(S);
  const b = matchBonus(S);
  return b.injury;
}

export function payrollTick(S, rounds){
  ensure(S);
  const cost = staffCost(S) * (rounds || 1);
  if (cost) S.budget = Math.max(0, (S.budget || 0) - cost);
  return cost;
}
