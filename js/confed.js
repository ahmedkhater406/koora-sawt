// كأس القارات للمنتخبات: 8 منتخبات، مجموعتين، وبعدهم نصف نهائي ونهائي.
// كل حاجة بتتقرا بالصوت: هو فين، مين فاضل، ومحتاج إيه عشان يعدّي.
import { NATIONS } from './nations.js';
import { CLUB_BY_ID } from './data.js';
import { detSim, hashStr, mulberry32 } from './deterministic.js';
import { drawGroups } from './draws.js';

export const CONFED_NAME = 'كأس القارات';
export const ROUND_MS = 40 * 60 * 1000;
export const STAGES = { qual: 'التصفيات', groups: 'دور المجموعات', sf: 'نصف النهائي', final: 'النهائي', done: 'خلصت' };
export const EGYPT = 'egypt';

const now = () => Date.now();
export const nameOf = (id) => (CLUB_BY_ID[id] ? CLUB_BY_ID[id].name : id);
export const shortOf = (id) => (CLUB_BY_ID[id] ? CLUB_BY_ID[id].short : id);
const rating = (id) => { const n = CLUB_BY_ID[id]; return n ? (n.att + n.mid + n.def) / 3 : 70; };

function pickField(seed){
  const rnd = mulberry32(hashStr('confed|' + seed));
  const others = NATIONS.filter(n => n.id !== EGYPT).sort((a, b) => rating(b.id) - rating(a.id)).slice(0, 7).map(n => n.id);
  const field = [EGYPT, ...others];
  for (let i = field.length - 1; i > 0; i--){ const j = Math.floor(rnd() * (i + 1)); [field[i], field[j]] = [field[j], field[i]]; }
  return field;
}

function groupFixtures(nations){
  const [a, b, c, d] = nations;
  return [
    { round: 1, home: a, away: b, hs: null, as: null },
    { round: 1, home: c, away: d, hs: null, as: null },
    { round: 2, home: a, away: c, hs: null, as: null },
    { round: 2, home: b, away: d, hs: null, as: null },
    { round: 3, home: a, away: d, hs: null, as: null },
    { round: 3, home: b, away: c, hs: null, as: null }
  ];
}

export function newConfed(seed){
  const s = Number(seed) || (now() % 1000000);
  const field = pickField(s);
  const drawn = drawGroups(CONFED_NAME, field.map(id => nameOf(id)), 2, s);
  const groups = drawn.groups.map(g => {
    const nations = g.teams.map(nm => field.find(id => nameOf(id) === nm)).filter(Boolean);
    return { name: g.name, nations, fixtures: groupFixtures(nations) };
  });
  // تصفيات: مباراة واحدة قبل البطولة
  const opp = field.find(id => id !== EGYPT) || 'morocco';
  return { name: CONFED_NAME, seed: s, stage: 'qual', round: 1, groups, drawLines: drawn.lines,
    qual: { round: 1, ties: [{ home: EGYPT, away: opp, hs: null, as: null, winner: null, pens: false, label: 'الملحق المؤهل' }] },
    ko: { sf: [], final: null },
    startedAt: now(), dueAt: now() + ROUND_MS, done: false, champ: null, out: false, played: 0 };
}

export function groupOf(c, id){ return (c.groups || []).find(g => g.nations.includes(id)) || null; }

export function groupTable(g){
  const rows = {};
  for (const id of g.nations) rows[id] = { id, name: nameOf(id), p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 };
  for (const f of g.fixtures){
    if (f.hs === null || f.hs === undefined) continue;
    const h = rows[f.home], a = rows[f.away];
    if (!h || !a) continue;
    h.p++; a.p++; h.gf += f.hs; h.ga += f.as; a.gf += f.as; a.ga += f.hs;
    if (f.hs > f.as){ h.w++; a.l++; h.pts += 3; }
    else if (f.hs < f.as){ a.w++; h.l++; a.pts += 3; }
    else { h.d++; a.d++; h.pts++; a.pts++; }
  }
  return Object.values(rows).sort((x, y) => y.pts - x.pts || (y.gf - y.ga) - (x.gf - x.ga) || y.gf - x.gf || x.name.localeCompare(y.name, 'ar'));
}

export function userGroupFixture(c, id){
  if (!c || c.stage !== 'groups') return null;
  const g = groupOf(c, id);
  if (!g) return null;
  return g.fixtures.find(f => f.round === c.round && (f.home === id || f.away === id)) || null;
}

function simTie(seed, round, idx, home, away){
  const r = detSim(seed, round, idx, home, away);
  const tie = { home, away, hs: r.home, as: r.away, winner: null, pens: false };
  if (tie.hs > tie.as) tie.winner = home;
  else if (tie.hs < tie.as) tie.winner = away;
  else {
    const rnd = mulberry32(hashStr(`cpen|${seed}|${round}|${idx}|${home}|${away}`));
    tie.winner = rnd() < 0.5 ? home : away;
    tie.pens = true;
  }
  return tie;
}

function simGroupRound(c, id, round){
  for (const g of c.groups){
    g.fixtures.forEach((f, i) => {
      if (f.round !== round || (f.hs !== null && f.hs !== undefined)) return;
      if (f.home === id || f.away === id) return;
      const r = detSim(c.seed, round, i, f.home, f.away);
      f.hs = r.home; f.as = r.away;
    });
  }
}

const groupDone = (g) => g.fixtures.every(f => f.hs !== null && f.hs !== undefined);
const allDone = (c) => c.groups.every(groupDone);

function buildKo(c){
  const firsts = [], seconds = [];
  for (const g of c.groups){ const t = groupTable(g); firsts.push(t[0].id); seconds.push(t[1].id); }
  c.ko.sf = [
    { home: firsts[0], away: seconds[1], hs: null, as: null, winner: null, pens: false },
    { home: firsts[1], away: seconds[0], hs: null, as: null, winner: null, pens: false }
  ];
  c.stage = 'sf';
  c.dueAt = now() + ROUND_MS;
}

export function userTie(c, id){
  if (!c) return null;
  if (c.stage === 'qual'){
    const q = c.qual && c.qual.ties ? c.qual.ties[0] : null;
    return q && !q.winner ? q : null;
  }
  if (c.stage === 'sf') return (c.ko.sf || []).find(t => !t.winner && (t.home === id || t.away === id)) || null;
  if (c.stage === 'final'){ const f = c.ko.final; return f && !f.winner && (f.home === id || f.away === id) ? f : null; }
  return null;
}

function simOther(c, id){
  if (c.stage === 'sf'){
    c.ko.sf.forEach((t, i) => { if (!t.winner && t.home !== id && t.away !== id) Object.assign(t, simTie(c.seed, 21, i, t.home, t.away)); });
  } else if (c.stage === 'final'){
    const t = c.ko.final;
    if (t && !t.winner && t.home !== id && t.away !== id) Object.assign(t, simTie(c.seed, 22, 0, t.home, t.away));
  }
}

function advance(c){
  if (c.stage === 'groups'){ if (allDone(c)) buildKo(c); return; }
  if (c.stage === 'sf'){
    if (!c.ko.sf.every(t => t.winner)) return;
    c.ko.final = { home: c.ko.sf[0].winner, away: c.ko.sf[1].winner, hs: null, as: null, winner: null, pens: false };
    c.stage = 'final';
    c.dueAt = now() + ROUND_MS;
    return;
  }
  if (c.stage === 'final'){
    const f = c.ko.final;
    if (f && f.winner){ c.champ = f.winner; c.done = true; c.stage = 'done'; }
  }
}

// لو مصر ما اتأهلتش: القرعة بتتعمل من غيرها، والبطولة بتكمل
export function drawWithoutEgypt(c){
  const others = NATIONS.filter(n => n.id !== EGYPT).sort((a, b) => rating(b.id) - rating(a.id)).slice(0, 8).map(n => n.id);
  const drawn = drawGroups(CONFED_NAME, others.map(id => nameOf(id)), 2, (c.seed || 1) + 77);
  c.groups = drawn.groups.map(g => {
    const nations = g.teams.map(nm => others.find(id => nameOf(id) === nm)).filter(Boolean);
    return { name: g.name, nations, fixtures: groupFixtures(nations) };
  });
  c.drawLines = drawn.lines;
  c.drawHeard = false;
  c.stage = 'groups';
  c.round = 1;
  c.out = true;
  c.dueAt = now() + ROUND_MS;
  return c;
}

export function recordUserResult(c, id, hs, as, pensWinnerId){
  if (!c) return null;
  if (c.stage === 'qual'){
    const q = c.qual.ties[0];
    if (!q) return null;
    q.hs = hs; q.as = as;
    if (hs > as) q.winner = q.home;
    else if (hs < as) q.winner = q.away;
    else if (pensWinnerId) { q.winner = pensWinnerId; q.pens = true; }
    c.played = (c.played || 0) + 1;
    if (q.winner !== id){ drawWithoutEgypt(c); }
    else { c.stage = 'groups'; c.round = 1; c.dueAt = now() + ROUND_MS; }
    return q;
  }
  if (c.stage === 'groups'){
    const f = userGroupFixture(c, id);
    if (!f) return null;
    f.hs = hs; f.as = as;
    c.played = (c.played || 0) + 1;
    simGroupRound(c, id, c.round);
    if (c.round < 3){ c.round++; c.dueAt = now() + ROUND_MS; }
    else { advance(c); if (c.stage !== 'groups'){ simOther(c, id); advance(c); } }
    return f;
  }
  const t = userTie(c, id);
  if (!t) return null;
  t.hs = hs; t.as = as;
  if (hs > as) t.winner = t.home;
  else if (hs < as) t.winner = t.away;
  else if (pensWinnerId){ t.winner = pensWinnerId; t.pens = true; }
  if (t.winner && t.winner !== id) c.out = true;
  c.played = (c.played || 0) + 1;
  simOther(c, id); advance(c); simOther(c, id); advance(c);
  return t;
}

export function autoAdvance(c, id){
  const out = [];
  let guard = 0;
  while (c && !c.done && guard++ < 10){
    if (now() < (c.dueAt || 0)) break;
    if (c.stage === 'qual'){
      const q = userTie(c, id);
      if (!q) break;
      const r = simTie(c.seed, 31, 0, q.home, q.away);
      out.push({ stage: 'qual', round: 1, home: q.home, away: q.away, hs: r.hs, as: r.as, pens: r.pens, winner: r.winner, mine: true });
      recordUserResult(c, id, r.hs, r.as, r.winner);
      continue;
    }
    if (c.stage === 'groups'){
      const f = userGroupFixture(c, id);
      if (f && (f.hs === null || f.hs === undefined)){
        const r = detSim(c.seed, c.round, 0, f.home, f.away);
        out.push({ stage: 'groups', round: c.round, home: f.home, away: f.away, hs: r.home, as: r.away, mine: true });
        recordUserResult(c, id, r.home, r.away, null);
      } else {
        simGroupRound(c, id, c.round);
        if (c.round < 3){ c.round++; c.dueAt = now() + ROUND_MS; }
        else advance(c);
      }
    } else if (c.stage === 'sf' || c.stage === 'final'){
      const t = userTie(c, id);
      if (t){
        const r = simTie(c.seed, c.stage === 'sf' ? 21 : 22, 0, t.home, t.away);
        out.push({ stage: c.stage, home: t.home, away: t.away, hs: r.hs, as: r.as, pens: r.pens, winner: r.winner, mine: true });
        Object.assign(t, r);
        if (r.winner && r.winner !== id) c.out = true;
        c.played = (c.played || 0) + 1;
      }
      simOther(c, id); advance(c);
    } else break;
  }
  return out;
}

export function stageLabel(c){
  if (!c) return '';
  if (c.stage === 'qual') return 'الملحق المؤهل — تصفيات كأس القارات، مباراة واحدة';
  if (c.stage === 'groups') return `دور المجموعات، الجولة ${c.round} من 3`;
  return STAGES[c.stage] || '';
}

export function needsText(c, id){
  if (!c) return '';
  if (c.stage === 'qual'){
    const q = userTie(c, id);
    if (!q) return 'خلصت التصفيات.';
    const opp = q.home === id ? q.away : q.home;
    return `تصفيات كأس القارات: مباراة واحدة ضد ${nameOf(opp)}. الفوز يدخّلك البطولة، والخسارة تخرجك منها، والتعادل بيروح لركلات الترجيح.`;
  }
  if (c.stage === 'groups'){
    const g = groupOf(c, id);
    if (!g) return '';
    const t = groupTable(g);
    const mine = t.findIndex(r => r.id === id);
    const me = t[mine];
    const left = 3 - (me ? me.p : 0);
    if (left <= 0) return 'خلصت مجموعتك.';
    const line = `أنت ${mine + 1} في المجموعة ${g.name} بـ${me.pts} نقطة، وفاضل ${left} ماتش.`;
    if (left === 1) return mine <= 1 ? line + ' تعادل في آخر ماتش يضمن التأهل.' : line + ' لازم تكسب في آخر ماتش وتستنى نتيجة الماتش التاني.';
    if (mine <= 1) return line + ' الفوز في الماتش الجاي بيقرّبك جدًا من نصف النهائي.';
    return line + ' محتاج تكسب عشان تدخل أول اتنين.';
  }
  if (c.stage === 'sf' || c.stage === 'final'){
    const t = userTie(c, id);
    if (!t) return '';
    const opp = t.home === id ? t.away : t.home;
    return `${STAGES[c.stage]} ضد ${nameOf(opp)}. ماتش واحد، والتعادل بيروح لركلات الترجيح.`;
  }
  return '';
}
