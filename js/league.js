// البطولات: الدوري والكأس، الجدول، والحفظ في المتصفح.
import { CLUBS, CLUB_BY_ID } from './data.js';
import { quickSim } from './match.js';

const KEY = 'koora-sawt-v1';

export function defaultState(){
  return {
    version: 1,
    clubId: null,
    mode: 'tts',
    difficulty: 'normal',
    rate: 1.0,
    volume: 0.9,
    league: null,
    cup: null,
    history: [],
    discipline: {}
  };
}

export function load(){
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaultState();
    const s = JSON.parse(raw);
    return Object.assign(defaultState(), s);
  } catch(e){ return defaultState(); }
}

export function save(state){
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch(e){}
}

export function reset(){
  try { localStorage.removeItem(KEY); } catch(e){}
}

// جدول الدوري بنظام الدورة الكاملة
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

export function newLeague(){
  const ids = CLUBS.map(c => c.id);
  const first = roundRobin(ids);
  const second = first.map(rd => rd.map(m => ({ home: m.away, away: m.home })));
  const fixtures = [];
  [...first, ...second].forEach((rd, idx) => {
    rd.forEach(m => fixtures.push({ round: idx + 1, home: m.home, away: m.away, hs: null, as: null }));
  });
  return { season: 1, round: 1, fixtures, totalRounds: first.length * 2 };
}

export function newCup(clubId){
  const others = CLUBS.map(c => c.id).filter(id => id !== clubId);
  for (let i = others.length - 1; i > 0; i--){ const j = Math.floor(Math.random() * (i + 1)); [others[i], others[j]] = [others[j], others[i]]; }
  const eight = [clubId, ...others.slice(0, 7)];
  const ties = [];
  for (let i = 0; i < 8; i += 2){
    ties.push({ stage: 'ربع النهائي', home: eight[i], away: eight[i + 1], hs: null, as: null, winner: null });
  }
  return { stage: 'ربع النهائي', ties, done: false };
}

export function roundFixtures(league, round){
  return league.fixtures.filter(f => f.round === round);
}

export function userFixture(league, clubId){
  const list = roundFixtures(league, league.round).filter(f => f.home === clubId || f.away === clubId);
  return list[0] || null;
}

export function recordResult(league, fixture, hs, as){
  fixture.hs = hs; fixture.as = as;
  return league;
}

// خلص الجولة: حاكي باقي الماتشات وكمّل
export function finishRound(league, clubId){
  const fixtures = roundFixtures(league, league.round);
  for (const f of fixtures){
    if (f.hs === null){
      const r = quickSim(f.home, f.away);
      f.hs = r.home; f.as = r.away;
    }
  }
  league.round = Math.min(league.totalRounds, league.round + 1);
  return league;
}

export function tableFor(league){
  const rows = {};
  for (const c of CLUBS) rows[c.id] = { id: c.id, name: c.name, short: c.short, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 };
  for (const f of league.fixtures){
    if (f.hs === null) continue;
    const h = rows[f.home], a = rows[f.away];
    if (!h || !a) continue;
    h.p++; a.p++; h.gf += f.hs; h.ga += f.as; a.gf += f.as; a.ga += f.hs;
    if (f.hs > f.as){ h.w++; a.l++; h.pts += 3; }
    else if (f.hs < f.as){ a.w++; h.l++; a.pts += 3; }
    else { h.d++; a.d++; h.pts++; a.pts++; }
  }
  return Object.values(rows).sort((x, y) =>
    y.pts - x.pts || (y.gf - y.ga) - (x.gf - x.ga) || y.gf - x.gf || x.name.localeCompare(y.name, 'ar'));
}

// آخر نتايج فريق: W فوز، D تعادل، L خسارة (الأحدث في الآخر)
export function formFor(league, clubId, n = 5){
  const played = league.fixtures
    .filter(f => f.hs !== null && (f.home === clubId || f.away === clubId))
    .sort((a, b) => a.round - b.round);
  return played.slice(-n).map(f => {
    const isHome = f.home === clubId;
    const gf = isHome ? f.hs : f.as, ga = isHome ? f.as : f.hs;
    return gf > ga ? 'W' : gf < ga ? 'L' : 'D';
  });
}

export function streakFor(league, clubId){
  const all = formFor(league, clubId, 99);
  if (!all.length) return null;
  const last = all[all.length - 1];
  let n = 1;
  for (let i = all.length - 2; i >= 0; i--){ if (all[i] === last) n++; else break; }
  return { result: last, count: n };
}

export function formText(form){
  const map = { W: 'فوز', D: 'تعادل', L: 'خسارة' };
  return form.map(r => map[r]).join('، ');
}

export function formShort(form){
  const map = { W: 'ف', D: 'ت', L: 'خ' };
  return form.map(r => map[r]).join(' ');
}

export function cupOpponent(cup, clubId){
  return cup.ties.find(t => t.winner === null && (t.home === clubId || t.away === clubId)) || null;
}

export function advanceCup(cup, clubId){
  const stage = cup.stage;
  // خلص باقي ماتشات نفس الدور
  for (const t of cup.ties.filter(x => x.stage === stage)){
    if (t.winner) continue;
    if (t.hs === null){
      const r = quickSim(t.home, t.away);
      t.hs = r.home; t.as = r.away;
    }
    t.winner = t.hs >= t.as ? t.home : t.away;
  }
  const winners = cup.ties.filter(x => x.stage === stage).map(t => t.winner);
  if (winners.length === 1){
    cup.done = true;
    cup.champion = winners[0];
    return cup;
  }
  const nextStage = stage === 'ربع النهائي' ? 'نصف النهائي' : 'النهائي';
  const nextTies = [];
  for (let i = 0; i < winners.length; i += 2){
    nextTies.push({ stage: nextStage, home: winners[i], away: winners[i + 1], hs: null, as: null, winner: null });
  }
  cup.ties = cup.ties.concat(nextTies);
  cup.stage = nextStage;
  return cup;
}

export function nameOf(id){ return CLUB_BY_ID[id] ? CLUB_BY_ID[id].name : id; }
