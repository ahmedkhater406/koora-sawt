// البطولات: الدوري والكأس، الجدول، والحفظ في المتصفح.
import { CLUBS, CLUB_BY_ID, FOREIGN_CLUBS, squadFor } from './data.js';
import { quickSim } from './match.js';
import { detSim } from './deterministic.js';
import { now } from './clock.js';

const KEY = 'koora-sawt-v1';

export function defaultState(){
  return {
    version: 1,
    clubId: null,
    mode: 'tts',
    difficulty: 'normal',
    rate: 1.0,
    volume: 1.0,
    voiceVolume: 0.8,
    league: null,
    cup: null,
    history: [],
    discipline: {},
    budget: 60000000,
    squad: null,
    transfers: [],
    career: { status: 'free', clubId: null, seasonsAtClub: 0, contractSeasons: 0, patience: 3, offer: null },
    badges: {},
    wins: 0,
    rewards: 0,
    scorers: {},
    injuries: {},
    unsettled: {},
    bids: [],
    training: { lastRound: 0, sessions: 0 },
    roundsSeen: 1,
    savedAt: null,
    fans: 60,
    boardRel: 60,
    academy: [],
    trophies: [],
    daily: null,
    attendance: 0,
    ticketIncome: 0,
    nationSquad: null,
    intl: null,
    intlHistory: [],
    pressSeen: []
  };
}

export function load(){
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaultState();
    const s = Object.assign(defaultState(), JSON.parse(raw));
    // لو الأندية اتغيّرت (زي ما بقينا أندية حقيقية)، بنبدأ من جديد بدل ما نكسر الحفظ القديم
    if (s.clubId && !CLUB_BY_ID[s.clubId]){
      s.clubId = null; s.league = null; s.cup = null; s.match = null;
      s.discipline = {}; s.seasons = []; s.scorers = {}; s.history = [];
    } else if (s.league && s.league.clubs && s.league.clubs.some(id => !CLUB_BY_ID[id])){
      s.league = null; s.cup = null; s.match = null;
    }
    return s;
  } catch(e){ return defaultState(); }
}

export function save(state){
  try {
    state.savedAt = Date.now();
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch(e){}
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

// كل بطولة ليها مدة: الموسم 7 أيام، ونسخة الكأس يومين
// البطولات قصيرة عشان اليوم يبقى فيه أكتر من بطولة
export const SEASON_MS = 5 * 60 * 60 * 1000;
export const CUP_MS = 2 * 60 * 60 * 1000;

export function timeLeftText(ms){
  if (!(ms > 0)) return 'خلص وقتها';
  const mins = Math.floor(ms / 60000);
  const days = Math.floor(mins / 1440);
  const hours = Math.floor((mins % 1440) / 60);
  const m = mins % 60;
  if (days >= 1) return `${days} يوم و${hours} ساعة`;
  if (hours >= 1) return `${hours} ساعة و${m} دقيقة`;
  return `${m} دقيقة`;
}

export function endsText(endsAt){
  if (!endsAt) return '';
  try {
    return new Date(endsAt).toLocaleString('ar-EG', {
      weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit',
      timeZone: 'Africa/Cairo'
    });
  } catch(e){ return ''; }
}

// مواعيد الجولات: كل جولة ليها معاد، ولو عدّى بتتحسب لوحدها
export function roundDueAt(league, round){
  if (!league || !league.startsAt || !league.endsAt) return null;
  const ms = league.roundMs || Math.floor((league.endsAt - league.startsAt) / Math.max(1, league.totalRounds));
  return league.startsAt + round * ms;
}

export function autoAdvanceLeague(league, clubId){
  const out = [];
  let guard = 0;
  while (league && league.round <= league.totalRounds && guard++ < 80){
    const due = roundDueAt(league, league.round);
    if (!due || now() < due) break;
    const fixtures = roundFixtures(league, league.round);
    let mine = null;
    for (let i = 0; i < fixtures.length; i++){
      const f = fixtures[i];
      if (clubId && (f.home === clubId || f.away === clubId)) mine = { home: f.home, away: f.away, hs: f.hs, as: f.as };
      if (f.hs === null){
        const r = detSim(league.seed, league.round, i, f.home, f.away);
        f.hs = r.home; f.as = r.away;
        if (mine && mine.hs === null){ mine.hs = f.hs; mine.as = f.as; }
      }
    }
    const t = tableFor(league);
    const pos = t.findIndex(r => r.id === clubId) + 1;
    out.push({ round: league.round, mine, pos });
    league.round++;
  }
  return out;
}

// بداية نافذة الجولة: من اللحظة دي الماتش متاح وبيبدأ لوحده
export function roundStartAt(league, round){
  if (!league || !league.startsAt) return null;
  const ms = league.roundMs || Math.floor((league.endsAt - league.startsAt) / Math.max(1, league.totalRounds));
  return league.startsAt + (Math.max(1, round) - 1) * ms;
}

export function cupStageStartAt(cup){
  if (!cup || !cup.startsAt) return null;
  const stages = cup.stages || (cup.format === 'four' || cup.format === 'fourB' ? 2 : (cup.format === 'two' || cup.format === 'twoB') ? 1 : 3);
  const ms = cup.stageMs || Math.floor((cup.endsAt - cup.startsAt) / stages);
  return cup.startsAt + (cup.stageIndex || 0) * ms;
}

export function cupStageDue(cup){
  if (!cup || !cup.startsAt || !cup.endsAt) return null;
  const stages = cup.stages || (cup.format === 'four' || cup.format === 'fourB' ? 2 : (cup.format === 'two' || cup.format === 'twoB') ? 1 : 3);
  const ms = cup.stageMs || Math.floor((cup.endsAt - cup.startsAt) / stages);
  return cup.startsAt + ((cup.stageIndex || 0) + 1) * ms;
}

export function autoAdvanceCup(cup, clubId){
  const out = [];
  let guard = 0;
  while (cup && !cup.done && guard++ < 8){
    const due = cupStageDue(cup);
    if (!due || now() < due) break;
    const stage = cup.stage;
    const myTie = cup.ties.find(t => !t.winner && (t.home === clubId || t.away === clubId));
    const stageBefore = cup.stage, doneBefore = cup.done;
    advanceCup(cup, clubId);
    if (cup.stage === stageBefore && !cup.done && doneBefore === cup.done){ break; }
    out.push({ stage, mine: myTie ? { home: myTie.home, away: myTie.away, hs: myTie.hs, as: myTie.as, winner: myTie.winner } : null });
  }
  return out;
}

export function leagueOver(league){
  if (!league) return true;
  return league.round > league.totalRounds || (league.endsAt && now() > league.endsAt);
}

// خلص وقت الموسم: كمّل باقي الماتشات بالحساب
export function finalizeLeague(league, clubId){
  league.fixtures.forEach((f, i) => {
    if (f.hs === null){ const r = detSim(league.seed, f.round, i, f.home, f.away); f.hs = r.home; f.as = r.away; }
  });
  league.round = league.totalRounds + 1;
  return league;
}

export function finalizeCup(cup){
  let guard = 0;
  while (!cup.done && guard++ < 10) advanceCup(cup, null);
  return cup;
}

// الدوري نفسه بيتغيّر: كل موسم دوري باسم وشكل مختلف
export const LEAGUE_EDITIONS = [
  { id: 'premier', name: 'دوري المكفوفين الممتاز', note: 'أقوى 8 أندية، وكل ماتش صعب', size: 8, hours: 5, pick: 'top' },
  { id: 'friendly', name: 'الدوري الودي الممتاز', note: 'كل الأندية الـ12، وموسم طويل', size: 12, hours: 6, pick: 'all' },
  { id: 'rising', name: 'دوري الصاعدين', note: '8 أندية من النص لتحت، فرصة للصعود', size: 8, hours: 5, pick: 'bottom' },
  { id: 'elite', name: 'دوري النخبة', note: '6 أندية بس، وكل نقطة بتحسب', size: 6, hours: 4, pick: 'top' },
  { id: 'pros', name: 'دوري المحترفين', note: '8 أندية من نص الجدول، كلهم على نفس المستوى', size: 8, hours: 5, pick: 'mid' },
  { id: 'stars', name: 'دوري النجوم', note: 'أقوى 4 مع أضعف 4، ماتشات مش متوقعة', size: 8, hours: 5, pick: 'mixed' },
  { id: 'cairo', name: 'دوري القاهرة الكبرى', note: 'أندية القاهرة والجيزة بس، ديربيات على طول', size: 8, hours: 4, pick: 'cairo' },
  { id: 'second', name: 'دوري الدرجة التانية', note: '6 أندية من تحت، معركة صعود', size: 6, hours: 4, pick: 'bottom' }
];

export function nextLeagueEdition(prev){
  const eds = LEAGUE_EDITIONS;
  const i = prev && prev.editionId ? eds.findIndex(e => e.id === prev.editionId) : -1;
  return eds[(i + 1) % eds.length].id;
}

function editionField(ed, clubId){
  const byPower = CLUBS.slice().sort((a, b) => (b.att + b.mid + b.def) - (a.att + a.mid + a.def)).map(c => c.id);
  let ids;
  if (ed.pick === 'all') ids = byPower.slice();
  else if (ed.pick === 'bottom') ids = byPower.slice(-ed.size);
  else if (ed.pick === 'mid'){ const start = Math.max(0, Math.floor((byPower.length - ed.size) / 2)); ids = byPower.slice(start, start + ed.size); }
  else if (ed.pick === 'mixed') ids = [...byPower.slice(0, Math.ceil(ed.size / 2)), ...byPower.slice(-Math.floor(ed.size / 2))];
  else if (ed.pick === 'cairo') ids = CLUBS.filter(c => c.city === 'القاهرة' || c.city === 'الجيزة').map(c => c.id).slice(0, ed.size);
  else ids = byPower.slice(0, ed.size);
  if (clubId && !ids.includes(clubId)) ids = [clubId, ...ids.slice(0, Math.max(0, ids.length - 1))];
  return ids;
}

export function newLeague(clubId, editionId, clubIds){
  const eds = LEAGUE_EDITIONS;
  const ed = eds.find(e => e.id === editionId) || eds[0];
  let ids;
  if (Array.isArray(clubIds) && clubIds.length >= 4 && clubIds.includes(clubId)) ids = clubIds.slice();
  else ids = editionField(ed, clubId);
  const first = roundRobin(ids);
  const second = first.map(rd => rd.map(m => ({ home: m.away, away: m.home })));
  const fixtures = [];
  [...first, ...second].forEach((rd, idx) => {
    rd.forEach(m => fixtures.push({ round: idx + 1, home: m.home, away: m.away, hs: null, as: null }));
  });
  const t0 = now();
  return {
    seed: Math.floor(Math.random() * 1000000000),
    season: 1, round: 1, fixtures, totalRounds: first.length * 2,
    clubs: ids, editionId: ed.id, name: ed.name, note: ed.note,
    startsAt: t0, endsAt: t0 + (ed.hours || 5) * 60 * 60 * 1000,
    roundMs: Math.floor(((ed.hours || 5) * 60 * 60 * 1000) / (first.length * 2))
  };
}

// بطولات الكأس بتتبدّل: نسخة بتلات أدوار ونسخة بدورين، عشان ما يبقاش نفس الشكل كل مرة
export const CUP_FORMATS = {
  eight: { id: 'eight', name: 'كأس النيل', size: 8, firstStage: 'ربع النهائي', note: '8 أندية وتلات أدوار' },
  four:  { id: 'four',  name: 'كأس الأبطال', size: 4, firstStage: 'نصف النهائي', note: 'أقوى 4 أندية' },
  two:   { id: 'two',   name: 'كأس السوبر المصري', size: 2, firstStage: 'النهائي', note: 'ماتش واحد ضد أقوى نادي' },
  eightB:{ id: 'eightB',name: 'كأس الرابطة', size: 8, firstStage: 'دور الثمانية', note: '8 أندية، خروج مغلوب' },
  fourB: { id: 'fourB', name: 'كأس الصداقة', size: 4, firstStage: 'دور الأربعة', note: '4 أندية، ماتشين ونهاية' },
  twoB:  { id: 'twoB',  name: 'كأس التحدي', size: 2, firstStage: 'النهائي', note: 'ماتش واحد، الكل أو لا شيء' },
  world: { id: 'world', name: 'كأس أبطال العالم', size: 8, firstStage: 'ربع النهائي', note: 'أقوى أندية أوروبا مع أبطال مصر', world: true }
};

const CUP_CYCLE = ['eight', 'four', 'two', 'eightB', 'fourB', 'twoB', 'world'];

export function nextCupFormat(cup){
  const i = cup && cup.format ? CUP_CYCLE.indexOf(cup.format) : -1;
  return CUP_CYCLE[(i + 1) % CUP_CYCLE.length];
}

function shuffleIn(arr){
  for (let i = arr.length - 1; i > 0; i--){ const j = Math.floor(Math.random() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
  return arr;
}

export function newCup(clubId, formatId = 'eight'){
  const fmt = CUP_FORMATS[formatId] || CUP_FORMATS.eight;
  let others = CLUBS.map(c => c.id).filter(id => id !== clubId);
  if (fmt.world){
    const foreign = shuffleIn(FOREIGN_CLUBS.map(c => c.id)).slice(0, 4);
    const egypt = CLUBS.map(c => c.id).filter(id => id !== clubId)
      .sort((a, b) => {
        const A = CLUB_BY_ID[a], B = CLUB_BY_ID[b];
        return (B.att + B.mid + B.def) - (A.att + A.mid + A.def);
      }).slice(0, 3);
    others = [...foreign, ...egypt];
  } else if (fmt.size === 2){
    others = others.slice().sort((a, b) => {
      const A = CLUB_BY_ID[a], B = CLUB_BY_ID[b];
      return (B.att + B.mid + B.def) - (A.att + A.mid + A.def);
    }).slice(0, 1);
  } else if (fmt.id === 'four'){
    // كأس الأبطال: أقوى تلات أندية مع فريقك
    others = others.slice().sort((a, b) => {
      const A = CLUB_BY_ID[a], B = CLUB_BY_ID[b];
      return (B.att + B.mid + B.def) - (A.att + A.mid + A.def);
    }).slice(0, fmt.size - 1);
  } else {
    others = shuffleIn(others.slice()).slice(0, fmt.size - 1);
  }
  const field = shuffleIn([clubId, ...others]);
  const ties = [];
  for (let i = 0; i < field.length; i += 2){
    ties.push({ stage: fmt.firstStage, home: field[i], away: field[i + 1], hs: null, as: null, winner: null });
  }
  const t0 = now();
  const stages = fmt.size === 8 ? 3 : fmt.size === 4 ? 2 : 1;
  return { seed: Math.floor(Math.random() * 1000000000), format: fmt.id, name: fmt.name, note: fmt.note || '', stage: fmt.firstStage, ties, done: false,
    stages, semiName: fmt.size === 8 ? 'نصف النهائي' : 'النهائي',
    startsAt: t0, endsAt: t0 + CUP_MS, stageIndex: 0, stageMs: Math.floor(CUP_MS / stages) };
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
// كل هدف في الدوري بيتكتب على اسم لاعب حقيقي من قايمة النادي (مش أرقام سايبة)
export function attributeGoals(league, fixture){
  if (!fixture || fixture.hs === null || fixture._attributed) return;
  fixture._attributed = true;
  league.topScorers = league.topScorers || {};
  const add = (clubId, n) => {
    if (!n) return;
    let sq = [];
    try { sq = squadFor(clubId).filter(p => p.role === 'ATT' || p.role === 'MID').slice(0, 8); } catch(e){ sq = []; }
    if (!sq.length) return;
    let seed = ((league.seed || 7) + fixture.round * 131 + String(clubId).length * 17) >>> 0;
    const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
    for (let i = 0; i < n; i++){
      const p = sq[Math.floor(rnd() * sq.length)];
      const cur = league.topScorers[p.name] || { goals: 0, club: clubId };
      cur.goals = (cur.goals || 0) + 1; cur.club = clubId;
      league.topScorers[p.name] = cur;
    }
  };
  add(fixture.home, fixture.hs);
  add(fixture.away, fixture.as);
}

export function finishRound(league, clubId){
  const fixtures = roundFixtures(league, league.round);
  fixtures.forEach((f, i) => {
    if (f.hs === null){
      const r = detSim(league.seed, league.round, i, f.home, f.away);
      f.hs = r.home; f.as = r.away;
    }
    try { attributeGoals(league, f); } catch(e){}
  });
  league.round = Math.min(league.totalRounds, league.round + 1);
  return league;
}

export function tableFor(league){
  const rows = {};
  const field = (league && league.clubs && league.clubs.length) ? league.clubs : CLUBS.map(c => c.id);
  for (const id of field){
    const c = CLUB_BY_ID[id];
    if (c) rows[c.id] = { id: c.id, name: c.name, short: c.short, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 };
  }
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
  const stageTies = cup.ties.filter(x => x.stage === stage);
  for (let i = 0; i < stageTies.length; i++){
    const t = stageTies[i];
    if (t.winner) continue;
    if (t.hs === null){
      const r = detSim(cup.seed, (cup.stageIndex || 0) + 1, i, t.home, t.away);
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
  const nextStage = winners.length >= 4 ? (cup.semiName || 'نصف النهائي') : 'النهائي';
  const nextTies = [];
  for (let i = 0; i < winners.length; i += 2){
    nextTies.push({ stage: nextStage, home: winners[i], away: winners[i + 1], hs: null, as: null, winner: null });
  }
  cup.ties = cup.ties.concat(nextTies);
  cup.stage = nextStage;
  cup.stageIndex = (cup.stageIndex || 0) + 1;
  return cup;
}

export function nameOf(id){ return CLUB_BY_ID[id] ? CLUB_BY_ID[id].name : id; }
