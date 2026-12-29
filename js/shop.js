// متجر اللاعيبة: أسعار، ميزانية، ونتايج كل صفقة بتتقال بالصوت.
import { CLUBS, CLUB_BY_ID, squadFor } from './data.js';

export const money = (n) => (Math.round((n / 1000000) * 10) / 10) + ' مليون جنيه';

export function ensure(S){
  S.shopStock = S.shopStock || null;
  return S;
}

export function priceOf(p){
  return Math.max(2000000, Math.round(((p.rating - 50) * 2200000) / 100000) * 100000);
}

// بنجهّز 6 لاعيبة من أندية تانية بسعر وراتب
export function refreshStock(S, seed){
  ensure(S);
  const myClub = S.clubId;
  const pool = [];
  for (const c of CLUBS){
    if (c.id === myClub) continue;
    const sq = squadFor(c.id) || [];
    for (const p of sq) pool.push({ ...p, club: c.name, clubId: c.id });
  }
  let x = (Number(seed) || Date.now()) >>> 0;
  const rnd = () => { x = (x * 1664525 + 1013904223) >>> 0; return x / 4294967296; };
  for (let i = pool.length - 1; i > 0; i--){ const j = Math.floor(rnd() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  S.shopStock = pool.slice(0, 6).map(p => ({
    id: p.id, name: p.name, role: p.role, rating: p.rating, club: p.club, clubId: p.clubId,
    price: priceOf(p), wage: Math.max(30000, Math.round(((p.rating - 45) * 4200) / 5000) * 5000)
  }));
  return S.shopStock;
}

export function stockLines(S){
  ensure(S);
  if (!S.shopStock || !S.shopStock.length) return ['المتجر فاضي دلوقتي.'];
  return S.shopStock.map((p, i) => `${i + 1}: ${p.name} — ${p.role} — تقييمه ${p.rating} — من ${p.club} — سعره ${money(p.price)} — راتبه ${Math.round(p.wage / 1000)} ألف في الجولة.`);
}

export function buy(S, item, opts = {}){
  ensure(S);
  if (!item) return { ok: false, lines: ['اللاعب ده مش موجود.'] };
  if ((S.budget || 0) < item.price){
    return { ok: false, lines: [`ميزانيتك مش كفاية لـ${item.name}. سعره ${money(item.price)} وميزانيتك ${money(S.budget || 0)}.`] };
  }
  const squad = S.squad || [];
  if (squad.some(p => p.name === item.name)){
    return { ok: false, lines: [`${item.name} في فريقك أصلًا.`] };
  }
  if (squad.length >= 22){
    return { ok: false, lines: ['الفريق كامل 22 لاعب. لازم تبيع حد الأول من قائمة البيع.'] };
  }
  S.budget = (S.budget || 0) - item.price;
  S.squad = squad.concat([{ id: item.id, name: item.name, role: item.role, rating: item.rating, stamina: 100, age: 25 }]);
  S.playerWages = S.playerWages || {};
  S.playerWages[item.name] = item.wage;
  S.shopStock = (S.shopStock || []).filter(x => x.id !== item.id);
  S.transfers = S.transfers || [];
  S.transfers.push({ in: item.name, out: null, price: item.price, when: Date.now() });
  const bill = (S.squad || []).reduce((sum, p) => sum + (S.playerWages[p.name] || Math.max(30000, Math.round(((p.rating - 45) * 4000) / 5000) * 5000)), 0);
  const lines = [
    `اشتريت ${item.name} من ${item.club} بـ${money(item.price)}.`,
    `ميزانيتك بقت ${money(S.budget)}. راتبه ${Math.round(item.wage / 1000)} ألف في الجولة، وفاتورة الرواتب بقت ${money(bill)} كل جولة.`,
    'بيتشال من المتجر، وبيقعد على الدكة لحد ما تحطه في التشكيل.'
  ];
  if ((S.budget || 0) < 5000000) lines.push('تحذير: ميزانيتك بقت تحت 5 مليون، والمجلس ممكن يعلّق على كده.');
  return { ok: true, lines, item };
}
