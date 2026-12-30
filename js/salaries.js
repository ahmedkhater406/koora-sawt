// رواتب اللاعيبة: بيتحاسب عليها كل جولة، واللاعب ممكن يجي يطلب زيادة.
export const money = (n) => (Math.round((n / 1000000) * 10) / 10) + ' مليون جنيه';
export const moneyK = (n) => n >= 1000000 ? money(n) : Math.round(n / 1000) + ' ألف جنيه';

export function ensure(S){
  S.playerWages = S.playerWages || {};
  S.wageDemands = S.wageDemands || [];
  S.wageLog = S.wageLog || [];
  return S;
}

// راتب الجولة بيتحسب من تقييم اللاعب
export function wageOf(S, p){
  ensure(S);
  const base = Math.max(30000, Math.round((p.rating - 45) * 4000 / 5000) * 5000);
  const custom = S.playerWages[p.name];
  return custom ? Math.max(custom, base) : base;
}

export function billOf(S){
  ensure(S);
  const squad = S.squad || [];
  let total = 0;
  const rows = [];
  for (const p of squad){
    const w = wageOf(S, p);
    total += w;
    rows.push({ name: p.name, wage: w, role: p.role });
  }
  rows.sort((a, b) => b.wage - a.wage);
  return { total, rows };
}

export function billLines(S){
  ensure(S);
  const b = billOf(S);
  const top = b.rows.slice(0, 3).map(r => `${r.name} ${moneyK(r.wage)}`).join('، ');
  return [
    `فاتورة الرواتب كل جولة: ${moneyK(b.total)}. أغلى 3 لاعيبة: ${top}.`,
    `ده بيتخصم من ميزانيتك مع كل جولة تتحسب.`
  ];
}

// كل جولة: خصم الرواتب + فرصة إن لاعب يطلب زيادة
export function tick(S, rounds){
  ensure(S);
  const out = [];
  const n = Math.max(0, rounds || 0);
  if (!n) return out;
  const bill = billOf(S).total * n;
  S.budget = Math.max(0, (S.budget || 0) - bill);
  S.wageLog.push({ when: Date.now(), bill, rounds: n });
  if (S.wageLog.length > 30) S.wageLog = S.wageLog.slice(-30);
  out.push(`رواتب اللاعيبة عن ${n} جولة: ${moneyK(bill)}. ميزانيتك بقت ${money(S.budget)}.`);
  if (S.budget <= 0) out.push('الميزانية خلصت من الرواتب. المجلس مش هيسيبها كده كتير — لازم تبيع أو تدبّر دخل.');
  const since = S.lastDemandRound === undefined ? 99 : (S.lastDemandRound || 0);
  const forceDemand = (S.roundsSeen || 0) - since >= 3;
  if (!(S.wageDemands || []).length && (forceDemand || Math.random() < 0.55)){
    const d = makeDemand(S);
    if (d){ S.wageDemands.push(d); S.lastDemandRound = S.roundsSeen || 0; out.push(`${d.name} طلب زيادة راتبه: بياخد ${moneyK(d.current)} وعايز ${moneyK(d.ask)} في الجولة. افتح «رواتب اللاعيبة» وتقرر.`); }
  }
  return out;
}

export function makeDemand(S){
  ensure(S);
  const squad = (S.squad || []).slice().sort((a, b) => b.rating - a.rating);
  const pool = squad.slice(0, 6).filter(p => !S.wageDemands.some(d => d.name === p.name));
  if (!pool.length) return null;
  const p = pool[Math.floor(Math.random() * pool.length)];
  const cur = wageOf(S, p);
  const ask = Math.round(cur * 1.35 / 5000) * 5000;
  return { id: 'wd-' + Date.now(), name: p.name, current: cur, ask, when: Date.now() };
}

export function acceptDemand(S, d){
  ensure(S);
  S.playerWages[d.name] = d.ask;
  S.wageDemands = S.wageDemands.filter(x => x.id !== d.id);
  S.morale = S.morale || {};
  S.morale[d.name] = Math.min(3, (S.morale[d.name] || 0) + 2);
  return [`وافقت على زيادة ${d.name} لـ${moneyK(d.ask)} في الجولة. معنوياته بقت أحسن، وفاتورة الرواتب زادت.`];
}

export function refuseDemand(S, d){
  ensure(S);
  S.wageDemands = S.wageDemands.filter(x => x.id !== d.id);
  S.morale = S.morale || {};
  S.morale[d.name] = Math.max(-3, (S.morale[d.name] || 0) - 2);
  const lines = [`رفضت زيادة ${d.name}. معنوياته نزلت.`];
  if (Math.random() < 0.45){
    S.transferList = S.transferList || [];
    if (!S.transferList.some(x => x.name === d.name)) S.transferList.push({ name: d.name, why: 'رفض زيادة الراتب', when: Date.now() });
    lines.push(`${d.name} زعل وحط نفسه في قائمة البيع.`);
  }
  return lines;
}

// كام جولة تقدر تدفعها من الميزانية الحالية
export function coverage(S){
  ensure(S);
  const bill = billOf(S).total || 1;
  return { bill, rounds: Math.floor((S.budget || 0) / bill) };
}

export function negotiateDemand(S, d){
  ensure(S);
  if (Math.random() < 0.55){
    const mid = Math.round(((d.current + d.ask) / 2) / 5000) * 5000;
    S.playerWages[d.name] = mid;
    S.wageDemands = S.wageDemands.filter(x => x.id !== d.id);
    S.morale = S.morale || {};
    S.morale[d.name] = Math.min(3, (S.morale[d.name] || 0) + 1);
    return [`اتفقت مع ${d.name} على ${moneyK(mid)} في الجولة، نص الطريق. راضي ومعنوياته أحسن.`];
  }
  return [`${d.name} رفض النص وقال لازم الزيادة كاملة. العرض لسه على الطاولة: تقبل أو ترفض.`];
}
