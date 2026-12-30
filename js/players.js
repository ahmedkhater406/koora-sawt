// ملف اللاعب: عمره، فورم آخر 5 ماتشات، عدّاد الماتشات والأهداف والكروت، ولياقته.
// الفورم بيدخل في حساب قوة اللاعب في الماتش، والعدّادات بتتراكم عبر المواسم.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function ensureP(p){
  if (!p) return p;
  if (!p.age) p.age = 22 + Math.floor(Math.random() * 9);
  if (!Array.isArray(p.form)) p.form = [];
  p.apps = p.apps || 0;
  p.goals = p.goals || 0;
  p.assists = p.assists || 0;
  p.cards = p.cards || 0;
  p.seasons = p.seasons || 0;
  if (p.fitness === undefined) p.fitness = 100;
  return p;
}

export function ensureSquad(S){
  (S.squad || []).forEach(ensureP);
  return S.squad || [];
}

export function formAvg(p){
  if (!p || !p.form || !p.form.length) return null;
  const sum = p.form.reduce((a, b) => a + b, 0);
  return Math.round((sum / p.form.length) * 10) / 10;
}

// فرق الفورم عن التقييم الأساسي، بيتحوّل لتعديل من -3 لـ+3
export function formModifier(p){
  const avg = formAvg(p);
  if (avg === null) return 0;
  const base = p.rating || 70;
  return clamp(Math.round((avg - base) * 0.35), -3, 3);
}

export function fitnessModifier(p){
  const f = p && p.fitness !== undefined ? p.fitness : 100;
  if (f >= 85) return 0;
  if (f >= 70) return -1;
  if (f >= 50) return -2;
  return -4;
}

// بعد كل ماتش: سجّل تقييم كل لاعب من التشكيل، والهدافين، والكروت
export function recordMatch(S, side){
  if (!side || !side.xi) return;
  const byName = {};
  (S.squad || []).forEach(p => { byName[p.name] = ensureP(p); });
  const goals = {};
  for (const g of (side.goals || [])) goals[g.scorer] = (goals[g.scorer] || 0) + 1;
  const yellows = {};
  for (const y of (side.yellows || [])) yellows[y.player] = (yellows[y.player] || 0) + 1;
  const reds = {};
  for (const r of (side.reds || [])) reds[r.player] = (reds[r.player] || 0) + 1;
  for (const p of side.xi){
    const rec = byName[p.name];
    if (!rec) continue;
    const rating = Math.round(p.rating || rec.rating || 70);
    rec.form.push(rating);
    if (rec.form.length > 5) rec.form = rec.form.slice(-5);
    rec.apps = (rec.apps || 0) + 1;
    rec.goals = (rec.goals || 0) + (goals[p.name] || 0);
    rec.cards = (rec.cards || 0) + (yellows[p.name] || 0) + (reds[p.name] || 0) * 2;
    // اللياقة بتنزل بالمشاركة وترجع بالراحة
    rec.fitness = clamp(Math.round((rec.fitness !== undefined ? rec.fitness : 100) - 8), 30, 100);
  }
  // اللي مش لعبوا بيرتاحوا
  for (const p of (S.squad || [])){
    if (side.xi.some(x => x.name === p.name)) continue;
    p.fitness = clamp(Math.round((p.fitness !== undefined ? p.fitness : 100) + 6), 30, 100);
  }
}

export function profileLines(S, name){
  const p = (S.squad || []).find(x => x.name === name);
  if (!p) return [`مفيش لاعب بالاسم ده في فريقك.`];
  ensureP(p);
  const avg = formAvg(p);
  const roleAr = p.role === 'GK' ? 'حارس' : p.role === 'DEF' ? 'مدافع' : p.role === 'MID' ? 'لاعب وسط' : 'مهاجم';
  const out = [`${p.name}: ${roleAr}، ${p.age} سنة، تقييمه ${p.rating}.`];
  out.push(avg === null ? 'لسه ما لعبش ماتشات معاك، فمفيش فورم.' : `فورم آخر ${p.form.length} ماتشات: ${avg} (${formModifier(p) > 0 ? 'فوق مستواه' : formModifier(p) < 0 ? 'تحت مستواه' : 'على مستواه'}).`);
  out.push(`لعب ${p.apps} ماتش وسجل ${p.goals} هدف، و${p.cards} كارت، ولياقته ${p.fitness}%.`);
  return out;
}

export function squadFormLines(S, n){
  const squad = (S.squad || []).map(p => ({ p: ensureP(p), f: formAvg(p) })).filter(x => x.f !== null).sort((a, b) => b.f - a.f);
  if (!squad.length) return ['لسه مفيش فورم لأي لاعب. أول ماتش يلعبوه هيتسجل.'];
  const top = squad.slice(0, n || 3).map(x => `${x.p.name} ${x.f}`);
  const low = squad.slice(-1)[0];
  return [`أحسن فورم في الفريق: ${top.join('، ')}.`, `أقل فورم: ${low.p.name} ${low.f}.`];
}
