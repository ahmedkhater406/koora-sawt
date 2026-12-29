// المنتخب والبطولات الدولية: وديات، تصفيات كأس العالم، وكأس العالم نفسه.
// كل حاجة ليها وقت، وبتتقدّم لوحدها زي بطولات الأندية.
import { CLUBS, CLUB_BY_ID, squadFor, startingEleven } from './data.js';
import { NATIONS } from './nations.js';
import { detSim } from './deterministic.js';
import { now } from './clock.js';

const HOUR = 60 * 60 * 1000;

export const NATION_BY_ID = Object.fromEntries(NATIONS.map(n => [n.id, n]));
export const EGYPT = 'egypt';

export function nationOf(id){ return NATION_BY_ID[id] || null; }
export function nationName(id){ const n = NATION_BY_ID[id]; return n ? n.name : id; }
export function nationShort(id){ const n = NATION_BY_ID[id]; return n ? n.short : id; }

// ---------- اختيار اللاعيبة ----------
// المنتخب بياخد أحسن اللاعيبة من كل الأندية، حتى من غريم فريقك
export function callUpPool(){
  const pool = [];
  for (const c of CLUBS){
    for (const p of squadFor(c.id)){
      pool.push({
        id: p.id, name: p.name, role: p.role, roleLabel: p.roleLabel, number: p.number,
        rating: p.rating, stamina: 100, legend: !!p.legend,
        fromClub: c.id, fromClubShort: c.short
      });
    }
  }
  pool.sort((a, b) => b.rating - a.rating);
  return pool;
}

// التشكيلة بتتجمّع من كل الأندية: أقصى 4 لاعبين من نفس النادي
export function buildNationSquad(){
  const pool = callUpPool();
  const want = { GK: 3, DEF: 6, MID: 6, ATT: 3 };
  const perClub = {};
  const cap = 4;
  const out = [];
  for (const role of ['GK', 'DEF', 'MID', 'ATT']){
    let n = 0;
    for (const p of pool){
      if (n >= want[role]) break;
      if (p.role !== role) continue;
      if ((perClub[p.fromClub] || 0) >= cap) continue;
      out.push(p);
      perClub[p.fromClub] = (perClub[p.fromClub] || 0) + 1;
      n++;
    }
  }
  return out.map((p, i) => ({ ...p, number: i + 1 }));
}

export function squadRating(squad){
  if (!squad || !squad.length) return 0;
  const xi = squad.slice(0, 11);
  return Math.round(xi.reduce((a, p) => a + p.rating, 0) / Math.max(1, xi.length));
}

// جيران الأندية اللي بقوا زمايل في المنتخب
export function rivalPairs(squad){
  const pairs = [];
  for (let i = 0; i < squad.length; i++){
    for (let j = i + 1; j < squad.length; j++){
      const a = CLUB_BY_ID[squad[i].fromClub], b = CLUB_BY_ID[squad[j].fromClub];
      if (!a || !b || a.id === b.id) continue;
      if (a.rival === b.id && b.rival === a.id){
        pairs.push({ a: squad[i], b: squad[j], clubA: a.short, clubB: b.short });
      }
    }
  }
  return pairs;
}

export function clubMixLine(squad){
  const clubs = {};
  for (const p of squad) clubs[p.fromClubShort] = (clubs[p.fromClubShort] || 0) + 1;
  const top = Object.keys(clubs).sort((x, y) => clubs[y] - clubs[x]).slice(0, 3);
  return top.map(c => `${c} ${clubs[c]}`).join('، ');
}

// ---------- البطولات الدولية ----------
export const INTL_KINDS = {
  friendly:   { id: 'friendly',   name: 'ماتش ودي دولي',        hours: 1.5 },
  qualifiers: { id: 'qualifiers', name: 'تصفيات كأس العالم',    hours: 4 },
  worldcup:   { id: 'worldcup',   name: 'كأس العالم',            hours: 6 }
};

function shuffle(arr){
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--){ const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

export function otherNations(){
  return NATIONS.map(n => n.id).filter(id => id !== EGYPT);
}

export function newIntlFriendly(){
  const others = otherNations();
  const opp = others[Math.floor(Math.random() * others.length)];
  const userIsHome = Math.random() < 0.5;
  const t0 = now();
  return {
    seed: Math.floor(Math.random() * 1000000000),
    kind: 'friendly', format: 'single', name: 'ماتش ودي دولي',
    fixtures: [{ round: 1, home: userIsHome ? EGYPT : opp, away: userIsHome ? opp : EGYPT, hs: null, as: null }],
    totalRounds: 1, round: 1, startsAt: t0, endsAt: t0 + INTL_KINDS.friendly.hours * HOUR,
    roundMs: INTL_KINDS.friendly.hours * HOUR, done: false
  };
}

function roundRobin(ids){
  const list = ids.slice();
  if (list.length % 2) list.push(null);
  const n = list.length, rounds = n - 1, half = n / 2;
  const out = [];
  let arr = list.slice();
  for (let r = 0; r < rounds; r++){
    const pairs = [];
    for (let i = 0; i < half; i++){
      const a = arr[i], b = arr[n - 1 - i];
      if (a && b) pairs.push(r % 2 ? { home: b, away: a } : { home: a, away: b });
    }
    out.push(pairs);
    arr = [arr[0], arr[n - 1], ...arr.slice(1, n - 1)];
  }
  return out;
}

export function newIntlQualifiers(){
  const others = shuffle(otherNations()).slice(0, 3);
  const field = [EGYPT, ...others];
  const rounds = roundRobin(field);
  const fixtures = [];
  rounds.forEach((rd, i) => rd.forEach(m => fixtures.push({ round: i + 1, home: m.home, away: m.away, hs: null, as: null })));
  const t0 = now();
  const ms = INTL_KINDS.qualifiers.hours * HOUR;
  return {
    seed: Math.floor(Math.random() * 1000000000),
    kind: 'qualifiers', format: 'league', name: 'تصفيات كأس العالم',
    fixtures, totalRounds: rounds.length, round: 1, clubs: field,
    startsAt: t0, endsAt: t0 + ms, roundMs: Math.floor(ms / rounds.length), done: false
  };
}

export function newIntlWorldCup(){
  const pool = shuffle(otherNations()).slice(0, 15);
  const field = shuffle([EGYPT, ...pool]);
  const ties = [];
  for (let i = 0; i < field.length; i += 2){
    ties.push({ stage: 'دور الـ16', home: field[i], away: field[i + 1], hs: null, as: null, winner: null });
  }
  const t0 = now();
  const ms = INTL_KINDS.worldcup.hours * HOUR;
  return {
    seed: Math.floor(Math.random() * 1000000000),
    kind: 'worldcup', format: 'knockout', name: 'كأس العالم',
    ties, stage: 'دور الـ16', stageIndex: 0, stages: 4,
    startsAt: t0, endsAt: t0 + ms, stageMs: Math.floor(ms / 4), done: false
  };
}

export function intlDueAt(intl){
  if (!intl) return null;
  if (intl.format === 'knockout') return intl.startsAt + ((intl.stageIndex || 0) + 1) * (intl.stageMs || 0);
  return intl.startsAt + intl.round * (intl.roundMs || 0);
}

export function intlStartAt(intl){
  if (!intl) return null;
  if (intl.format === 'knockout') return intl.startsAt + (intl.stageIndex || 0) * (intl.stageMs || 0);
  return intl.startsAt + (intl.round - 1) * (intl.roundMs || 0);
}

export function intlUserFixture(intl){
  if (!intl || intl.done) return null;
  if (intl.format === 'knockout'){
    return intl.ties.find(t => !t.winner && (t.home === EGYPT || t.away === EGYPT)) || null;
  }
  const fx = intl.fixtures.filter(f => f.round === intl.round && (f.home === EGYPT || f.away === EGYPT));
  return fx[0] || null;
}

export function intlTable(intl){
  const rows = {};
  const field = intl.clubs || [];
  for (const id of field){
    rows[id] = { id, name: nationName(id), short: nationShort(id), p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 };
  }
  for (const f of intl.fixtures || []){
    if (f.hs === null) continue;
    const h = rows[f.home], a = rows[f.away];
    if (!h || !a) continue;
    h.p++; a.p++; h.gf += f.hs; h.ga += f.as; a.gf += f.as; a.ga += f.hs;
    if (f.hs > f.as){ h.w++; a.l++; h.pts += 3; }
    else if (f.hs < f.as){ a.w++; h.l++; a.pts += 3; }
    else { h.d++; a.d++; h.pts++; a.pts++; }
  }
  return Object.values(rows).sort((x, y) => y.pts - x.pts || (y.gf - y.ga) - (x.gf - x.ga) || y.gf - x.gf);
}

export function intlQualified(intl){
  const t = intlTable(intl);
  const pos = t.findIndex(r => r.id === EGYPT) + 1;
  return pos > 0 && pos <= 2;
}

// البطولة بتتقدّم لوحدها: أي ماتش وقته عدّى بيتحسب
export function autoAdvanceIntl(intl){
  const news = [];
  if (!intl || intl.done) return news;
  let guard = 0;
  while (!intl.done && guard++ < 20){
    const due = intlDueAt(intl);
    if (!due || now() < due) break;
    if (intl.format === 'league'){
      const round = intl.round;
      let mine = null;
      const roundFx = intl.fixtures.filter(x => x.round === round);
      let pending = false;
      roundFx.forEach((f, i) => {
        const isMine = f.home === EGYPT || f.away === EGYPT;
        if (isMine) mine = { home: f.home, away: f.away, hs: f.hs, as: f.as };
        if (f.hs === null){
          if (isMine){ pending = true; return; } // ماتش مصر مستني اللاعب
          const r = detSim(intl.seed, round, i, f.home, f.away); f.hs = r.home; f.as = r.away;
        }
      });
      if (pending){ intl.waiting = true; news.push({ kind: 'waiting', round, mine }); break; }
      intl.waiting = false;
      intl.round++;
      if (intl.round > intl.totalRounds){
        intl.done = true;
        const t = intlTable(intl);
        intl.finalPos = t.findIndex(r => r.id === EGYPT) + 1;
        intl.qualified = intl.finalPos <= 2;
        news.push({ kind: 'qualifiersEnd', mine, pos: intl.finalPos, qualified: intl.qualified, table: t });
      } else {
        news.push({ kind: 'round', round, mine });
      }
    } else if (intl.format === 'knockout'){
      const stage = intl.stage;
      let mine = null;
      const stageTies = intl.ties.filter(x => x.stage === stage);
      let kPending = false;
      stageTies.forEach((t, i) => {
        const isMine = t.home === EGYPT || t.away === EGYPT;
        if (isMine) mine = { home: t.home, away: t.away, hs: t.hs, as: t.as, winner: null };
        if (t.hs === null){
          if (isMine){ kPending = true; return; } // ماتش مصر مستني اللاعب
          const r = detSim(intl.seed, (intl.stageIndex || 0) + 1, i, t.home, t.away); t.hs = r.home; t.as = r.away;
        }
        if (!t.winner) t.winner = t.hs >= t.as ? t.home : t.away;
      });
      if (kPending){ intl.waiting = true; news.push({ kind: 'waiting', stage, mine }); break; }
      intl.waiting = false;
      if (mine){
        const t = intl.ties.find(x => x.stage === stage && x.home === mine.home && x.away === mine.away);
        mine.winner = t ? t.winner : null;
      }
      const winners = intl.ties.filter(x => x.stage === stage).map(t => t.winner);
      if (winners.length === 1){
        intl.done = true;
        intl.champion = winners[0];
        news.push({ kind: 'cupEnd', stage, mine, champion: intl.champion });
      } else {
        const nextStage = winners.length >= 8 ? 'ربع النهائي' : winners.length >= 4 ? 'نصف النهائي' : 'النهائي';
        const nextTies = [];
        for (let i = 0; i < winners.length; i += 2) nextTies.push({ stage: nextStage, home: winners[i], away: winners[i + 1], hs: null, as: null, winner: null });
        intl.ties = intl.ties.concat(nextTies);
        intl.stage = nextStage;
        intl.stageIndex = (intl.stageIndex || 0) + 1;
        news.push({ kind: 'stage', stage, mine, nextStage });
      }
    } else {
      const f = intl.fixtures[0];
      if (f && f.hs === null){ const r = detSim(intl.seed, 1, 0, f.home, f.away); f.hs = r.home; f.as = r.away; }
      intl.done = true;
      news.push({ kind: 'friendlyEnd', fixture: f });
    }
  }
  return news;
}

export function newIntl(kind){
  if (kind === 'worldcup') return newIntlWorldCup();
  if (kind === 'qualifiers') return newIntlQualifiers();
  return newIntlFriendly();
}

// كلام المنتخب: الغريم بقى زميل
export function squadIntroLines(squad){
  const lines = [];
  const pairs = rivalPairs(squad);
  if (pairs.length){
    const p = pairs[0];
    lines.push(`${p.a.name} من ${p.clubA} و${p.b.name} من ${p.clubB}: غريم في الدوري، وزميل في المنتخب النهاردة.`);
    if (pairs.length > 1){
      const q = pairs[1];
      lines.push(`وكمان ${q.a.name} من ${q.clubA} مع ${q.b.name} من ${q.clubB}، جمهورهم كان بيتخانق وأهو بقوا في فريق واحد.`);
    }
  }
  lines.push(`المنتخب بيتكوّن من ${clubMixLine(squad)}.`);
  return lines;
}
