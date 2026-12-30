// كأس أبطال القارات: 16 نادي من كل قارات العالم — مجموعات، وبعدها خروج مغلوب.
// كل حاجة بتتقرا بالصوت: هو في أي دور، مين فاضل، ومحتاج إيه عشان يعدّي.
import { CLUB_BY_ID, CLUBS, FOREIGN_CLUBS } from './data.js';
import { detSim, hashStr, mulberry32 } from './deterministic.js';
import { drawGroups } from './draws.js';

export const CONT_NAME = 'كأس أبطال القارات';
export const ROUND_MS = 45 * 60 * 1000;
export const STAGES = { qual: 'التصفيات', groups: 'دور المجموعات', qf: 'ربع النهائي', sf: 'نصف النهائي', final: 'النهائي', done: 'خلصت' };

const now = () => Date.now();
export const nameOf = (id) => (CLUB_BY_ID[id] ? CLUB_BY_ID[id].name : id);
export const shortOf = (id) => (CLUB_BY_ID[id] ? CLUB_BY_ID[id].short : id);
const rating = (id) => { const c = CLUB_BY_ID[id]; return c ? (c.att + c.mid + c.def) / 3 : 70; };

function pickField(clubId, seed){
  const rnd = mulberry32(hashStr('cont|' + seed));
  const egypt = CLUBS.filter(c => c.id !== clubId).sort((a, b) => rating(b.id) - rating(a.id));
  const abroad = FOREIGN_CLUBS.filter(c => c.id !== clubId).sort((a, b) => rating(b.id) - rating(a.id));
  const field = [clubId];
  for (const c of egypt.slice(0, 3)) if (!field.includes(c.id)) field.push(c.id);
  for (const c of abroad) if (field.length < 16 && !field.includes(c.id)) field.push(c.id);
  // ترتيب عشوائي ثابت لنفس البذرة
  for (let i = field.length - 1; i > 0; i--){ const j = Math.floor(rnd() * (i + 1)); [field[i], field[j]] = [field[j], field[i]]; }
  return field;
}

function groupFixtures(clubs){
  const [a, b, c, d] = clubs;
  return [
    { round: 1, home: a, away: b, hs: null, as: null },
    { round: 1, home: c, away: d, hs: null, as: null },
    { round: 2, home: a, away: c, hs: null, as: null },
    { round: 2, home: b, away: d, hs: null, as: null },
    { round: 3, home: a, away: d, hs: null, as: null },
    { round: 3, home: b, away: c, hs: null, as: null }
  ];
}

export function newContinental(clubId, seed){
  const s = Number(seed) || (now() % 1000000);
  const field = pickField(clubId, s);
  const drawn = drawGroups(CONT_NAME, field.map(id => nameOf(id)), 4, s);
  const groups = drawn.groups.map(g => {
    const clubs = g.teams.map(nm => field.find(id => nameOf(id) === nm)).filter(Boolean);
    return { name: g.name, clubs, fixtures: groupFixtures(clubs) };
  });
  // تصفيات: مباراتين خروج مغلوب قبل ما تدخل المجموعات
  const field16 = field.slice();
  const meIdx = field16.indexOf(clubId);
  const opp1 = field16[(meIdx + 5) % 16];
  const opp2 = field16[(meIdx + 9) % 16];
  return {
    name: CONT_NAME, seed: s, stage: 'qual', round: 1, groups,
    qual: { round: 1, ties: [
      { home: clubId, away: opp1, hs: null, as: null, winner: null, pens: false, label: 'الدور التمهيدي' },
      { home: clubId, away: opp2, hs: null, as: null, winner: null, pens: false, label: 'الملحق' }
    ] },
    ko: { qf: [], sf: [], final: null },
    drawLines: drawn.lines,
    startedAt: now(), dueAt: now() + ROUND_MS, done: false, champ: null, out: false, played: 0
  };
}

export function groupOf(cont, clubId){
  return (cont.groups || []).find(g => g.clubs.includes(clubId)) || null;
}

export function groupTable(group){
  const rows = {};
  for (const id of group.clubs) rows[id] = { id, name: nameOf(id), p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 };
  for (const f of group.fixtures){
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

export function userGroupFixture(cont, clubId){
  if (!cont || cont.stage !== 'groups') return null;
  const g = groupOf(cont, clubId);
  if (!g) return null;
  return g.fixtures.find(f => f.round === cont.round && (f.home === clubId || f.away === clubId)) || null;
}

function simTie(seed, round, idx, home, away, needsWinner){
  const r = detSim(seed, round, idx, home, away);
  const tie = { home, away, hs: r.home, as: r.away, winner: null, pens: false };
  if (tie.hs > tie.as) tie.winner = home;
  else if (tie.hs < tie.as) tie.winner = away;
  else if (needsWinner){
    const rnd = mulberry32(hashStr(`pen|${seed}|${round}|${idx}|${home}|${away}`));
    tie.winner = rnd() < 0.5 ? home : away;
    tie.pens = true;
  }
  return tie;
}

// كمّل باقي ماتشات الجولة في المجموعات (غير ماتشه)
function simGroupRound(cont, clubId, round){
  for (const g of cont.groups){
    g.fixtures.forEach((f, i) => {
      if (f.round !== round) return;
      if (f.hs !== null && f.hs !== undefined) return;
      if (f.home === clubId || f.away === clubId) return;
      const r = detSim(cont.seed, round, i, f.home, f.away);
      f.hs = r.home; f.as = r.away;
    });
  }
}

function groupDone(cont, g){ return g.fixtures.every(f => f.hs !== null && f.hs !== undefined); }
function allGroupsDone(cont){ return cont.groups.every(g => groupDone(cont, g)); }

function buildKnockout(cont){
  const firsts = [], seconds = [];
  for (const g of cont.groups){
    const t = groupTable(g);
    firsts.push(t[0].id); seconds.push(t[1].id);
  }
  const [A, B, C, D] = [0, 1, 2, 3];
  cont.ko.qf = [
    { home: firsts[A], away: seconds[B], hs: null, as: null, winner: null, pens: false },
    { home: firsts[C], away: seconds[D], hs: null, as: null, winner: null, pens: false },
    { home: firsts[B], away: seconds[A], hs: null, as: null, winner: null, pens: false },
    { home: firsts[D], away: seconds[C], hs: null, as: null, winner: null, pens: false }
  ];
  cont.stage = 'qf';
  cont.round = 1;
  cont.dueAt = now() + ROUND_MS;
}

export function userTie(cont, clubId){
  if (!cont) return null;
  if (cont.stage === 'qual'){
    const q = cont.qual && cont.qual.ties ? cont.qual.ties[cont.qual.round - 1] : null;
    return q && !q.winner ? q : null;
  }
  if (cont.stage === 'qf' || cont.stage === 'sf') return (cont.ko[cont.stage] || []).find(t => !t.winner && (t.home === clubId || t.away === clubId)) || null;
  if (cont.stage === 'final'){ const f = cont.ko.final; return f && !f.winner && (f.home === clubId || f.away === clubId) ? f : null; }
  return null;
}

function simOtherTies(cont, clubId){
  if (cont.stage === 'qf' || cont.stage === 'sf'){
    cont.ko[cont.stage].forEach((t, i) => {
      if (t.winner) return;
      if (t.home === clubId || t.away === clubId) return;
      const r = simTie(cont.seed, cont.stage === 'qf' ? 11 : 12, i, t.home, t.away, true);
      Object.assign(t, r);
    });
  } else if (cont.stage === 'final'){
    const t = cont.ko.final;
    if (t && !t.winner && t.home !== clubId && t.away !== clubId) Object.assign(t, simTie(cont.seed, 13, 0, t.home, t.away, true));
  }
}

function advanceStage(cont, clubId){
  if (cont.stage === 'groups'){
    if (!allGroupsDone(cont)) return;
    buildKnockout(cont);
    return;
  }
  if (cont.stage === 'qf'){
    const done = cont.ko.qf.every(t => t.winner);
    if (!done) return;
    const w = cont.ko.qf.map(t => t.winner);
    cont.ko.sf = [
      { home: w[0], away: w[1], hs: null, as: null, winner: null, pens: false },
      { home: w[2], away: w[3], hs: null, as: null, winner: null, pens: false }
    ];
    cont.stage = 'sf';
    cont.dueAt = now() + ROUND_MS;
    return;
  }
  if (cont.stage === 'sf'){
    if (!cont.ko.sf.every(t => t.winner)) return;
    cont.ko.final = { home: cont.ko.sf[0].winner, away: cont.ko.sf[1].winner, hs: null, as: null, winner: null, pens: false };
    cont.stage = 'final';
    cont.dueAt = now() + ROUND_MS;
    return;
  }
  if (cont.stage === 'final'){
    const f = cont.ko.final;
    if (f && f.winner){
      cont.champ = f.winner;
      cont.done = true;
      cont.stage = 'done';
    }
  }
}

// سجّل نتيجته، وكمّل باقي البطولة
export function recordUserResult(cont, clubId, hs, as, pensWinnerId){
  if (!cont) return null;
  if (cont.stage === 'qual'){
    const q = cont.qual.ties[cont.qual.round - 1];
    if (!q) return null;
    q.hs = hs; q.as = as;
    if (hs > as) q.winner = q.home;
    else if (hs < as) q.winner = q.away;
    else if (pensWinnerId) { q.winner = pensWinnerId; q.pens = true; }
    cont.played = (cont.played || 0) + 1;
    if (q.winner !== clubId){
      // خرج من التصفيات: البطولة بتكمل من غيره، واللي كسب مكانه في المجموعة
      cont.out = true;
      const repl = q.winner;
      for (const g of cont.groups){
        const i = (g.clubs || []).indexOf(clubId);
        if (i >= 0){
          g.clubs[i] = repl;
          for (const f of g.fixtures){
            if (f.home === clubId) f.home = repl;
            if (f.away === clubId) f.away = repl;
          }
        }
      }
      cont.stage = 'groups'; cont.round = 1; cont.dueAt = now() + ROUND_MS;
      return q;
    }
    if (cont.qual.round < 2){
      cont.qual.round++;
      cont.dueAt = now() + ROUND_MS;
    } else {
      cont.stage = 'groups';
      cont.round = 1;
      cont.dueAt = now() + ROUND_MS;
    }
    return q;
  }
  if (cont.stage === 'groups'){
    const f = userGroupFixture(cont, clubId);
    if (!f) return null;
    f.hs = hs; f.as = as;
    cont.played = (cont.played || 0) + 1;
    simGroupRound(cont, clubId, cont.round);
    if (cont.round < 3){ cont.round++; cont.dueAt = now() + ROUND_MS; }
    else { advanceStage(cont, clubId); if (cont.stage !== 'groups'){ simOtherTies(cont, clubId); advanceStage(cont, clubId); } }
    return f;
  }
  const t = userTie(cont, clubId);
  if (!t) return null;
  t.hs = hs; t.as = as;
  if (hs > as) t.winner = t.home;
  else if (hs < as) t.winner = t.away;
  else if (pensWinnerId){ t.winner = pensWinnerId; t.pens = true; }
  if (t.winner && t.winner !== clubId) cont.out = true;
  cont.played = (cont.played || 0) + 1;
  simOtherTies(cont, clubId);
  advanceStage(cont, clubId);
  simOtherTies(cont, clubId);
  advanceStage(cont, clubId);
  if (cont.champ && cont.champ !== clubId){ cont.out = true; }
  return t;
}

// الوقت بيعدّي من غير ما يستنى حد: ماتشه بيتحسب بالحساب ويمشي
export function autoAdvance(cont, clubId){
  const out = [];
  let guard = 0;
  while (cont && !cont.done && guard++ < 10){
    if (now() < (cont.dueAt || 0)) break;
    if (cont.stage === 'qual'){
      const q = userTie(cont, clubId);
      if (q){
        const r = simTie(cont.seed, 9 + cont.qual.round, 0, q.home, q.away, true);
        out.push({ stage: 'qual', round: cont.qual.round, home: q.home, away: q.away, hs: r.hs, as: r.as, pens: r.pens, winner: r.winner, mine: true });
        recordUserResult(cont, clubId, r.hs, r.as, r.winner);
      } else break;
      continue;
    }
    if (cont.stage === 'groups'){
      const f = userGroupFixture(cont, clubId);
      if (f && (f.hs === null || f.hs === undefined)){
        const r = detSim(cont.seed, cont.round, 0, f.home, f.away);
        out.push({ stage: 'groups', round: cont.round, home: f.home, away: f.away, hs: r.home, as: r.away, mine: true });
        recordUserResult(cont, clubId, r.home, r.as === undefined ? r.away : r.away, null);
      } else {
        simGroupRound(cont, clubId, cont.round);
        if (cont.round < 3){ cont.round++; cont.dueAt = now() + ROUND_MS; }
        else advanceStage(cont, clubId);
      }
    } else if (cont.stage === 'qf' || cont.stage === 'sf' || cont.stage === 'final'){
      const t = userTie(cont, clubId);
      if (t){
        const r = simTie(cont.seed, cont.stage === 'qf' ? 11 : cont.stage === 'sf' ? 12 : 13, 0, t.home, t.away, true);
        out.push({ stage: cont.stage, home: t.home, away: t.away, hs: r.hs, as: r.as, pens: r.pens, winner: r.winner, mine: true });
        Object.assign(t, r);
        cont.played = (cont.played || 0) + 1;
      }
      simOtherTies(cont, clubId);
      advanceStage(cont, clubId);
      if (cont.champ && cont.champ !== clubId) cont.out = true;
    } else break;
  }
  return out;
}

export function stageLabel(cont){
  if (!cont) return '';
  if (cont.stage === 'qual'){
    const q = cont.qual && cont.qual.ties ? cont.qual.ties[cont.qual.round - 1] : null;
    return `${q ? q.label : 'التصفيات'} — تصفيات كأس أبطال القارات، مباراة ${cont.qual.round} من 2`;
  }
  if (cont.stage === 'groups') return `دور المجموعات، الجولة ${cont.round} من 3`;
  return STAGES[cont.stage] || '';
}

// محتاج إيه عشان يعدّي؟
export function needsText(cont, clubId){
  if (!cont) return '';
  if (cont.stage === 'qual'){
    const q = userTie(cont, clubId);
    if (!q) return 'خلصت التصفيات.';
    const opp = q.home === clubId ? q.away : q.home;
    return `${q.label} في التصفيات ضد ${nameOf(opp)}. مباراة واحدة، والفوز بس هو اللي يدخّلك البطولة. التعادل بيروح لركلات الترجيح. لو خسرت، البطولة دي تخلص بالنسبة لك.`;
  }
  if (cont.stage === 'groups'){
    const g = groupOf(cont, clubId);
    if (!g) return '';
    const t = groupTable(g);
    const mine = t.findIndex(r => r.id === clubId);
    const me = t[mine];
    const left = 3 - (me ? me.p : 0);
    if (left <= 0) return 'خلصت مجموعتك.';
    const rivals = t.filter(r => r.id !== clubId).sort((a, b) => b.pts - a.pts);
    const gap = rivals[0] ? rivals[0].pts - me.pts : 0;
    const line = `أنت ${mine + 1} في المجموعة ${g.name} بـ${me.pts} نقطة، وفاضل ${left} ماتش.`;
    if (left === 1){
      if (mine <= 1) return line + ' تعادل في آخر ماتش يضمن التأهل.';
      return line + ' لازم تكسب في آخر ماتش وتستنى نتيجة الماتش التاني.';
    }
    if (mine <= 1) return line + ' الفوز في الماتش الجاي بيقرّبك جدًا من التأهل.';
    return line + ` محتاج تكسب، وفاضل ${gap} نقطة عن المركز التاني.`;
  }
  if (cont.stage === 'qf' || cont.stage === 'sf' || cont.stage === 'final'){
    const t = userTie(cont, clubId);
    if (!t) return '';
    const opp = t.home === clubId ? t.away : t.home;
    return `${STAGES[cont.stage]} ضد ${nameOf(opp)}. ماتش واحد، والتعادل بيروح لركلات الترجيح.`;
  }
  return '';
}

export function tableLines(cont, clubId){
  const g = groupOf(cont, clubId);
  if (!g) return [];
  const t = groupTable(g);
  const lines = [`مجموعة ${g.name}:`];
  t.forEach((r, i) => lines.push(`${i + 1}: ${r.name}، ${r.pts} نقطة من ${r.p} ماتش.`));
  return lines;
}

export function othersLine(cont, clubId){
  if (!cont) return '';
  if (cont.stage === 'groups'){
    const alive = cont.groups.flatMap(g => groupTable(g).slice(0, 2).map(r => r.name));
    return `فاضل ${cont.groups.length * 4} أندية في المجموعات، وأول اتنين من كل مجموعة بيعدّوا.`;
  }
  if (cont.stage === 'qf') return `فاضل 8 أندية في ربع النهائي، والفايز بيكمّل.`;
  if (cont.stage === 'sf') return 'فاضل 4 أندية في نصف النهائي.';
  if (cont.stage === 'final') return 'فاضل ماتش واحد بس: النهائي.';
  return '';
}
