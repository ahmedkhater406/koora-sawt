// المواسم: التقويم الحقيقي للكارير. نهاية الموسم بتحسم الصعود والهبوط والتأهل،
// واللاعيبة بيكبروا وبيعتزلوا، والأندية بتقوى وتضعف، والتاريخ بيتكتب مش بيتحسب من الأول.
import { CLUBS, DIV2_CLUBS, CLUB_BY_ID } from './data.js';
import * as L from './league.js';

export const DIV1_IDS = CLUBS.map(c => c.id);
export const DIV2_IDS = DIV2_CLUBS.map(c => c.id);
const FIRST_NAMES = ['أحمد', 'محمد', 'مصطفى', 'كريم', 'زياد', 'عمر', 'حسام', 'طارق', 'شادي', 'يوسف', 'سيف', 'نادر', 'إبراهيم', 'رمضان', 'معتز', 'بلال', 'أنس', 'أدهم'];
const LAST_NAMES = ['الشناوي', 'الجندي', 'الفلاح', 'منسي', 'السيد', 'عبد الحميد', 'الراوي', 'حسنين', 'الجزار', 'الخولي', 'العطار', 'الديب', 'شلبي', 'زكي', 'فهمي', 'قنديل'];
const ROLE_LIST = ['GK', 'DEF', 'DEF', 'DEF', 'MID', 'MID', 'MID', 'ATT', 'ATT'];

export function ensure(S){
  if (!S.seasonNo) S.seasonNo = 1;
  if (!S.division) S.division = 1;
  if (!S.divisions || !Array.isArray(S.divisions[1]) || !S.divisions[1].length){
    S.divisions = { 1: DIV1_IDS.slice(), 2: DIV2_IDS.slice() };
  }
  if (!S.history) S.history = { seasons: [], titles: 0, topScorerSeasons: 0, h2h: {}, story: [] };
  if (!S.history.seasons) S.history.seasons = [];
  if (!S.history.h2h) S.history.h2h = {};
  if (!S.worldClubs) S.worldClubs = {};
  if (!S.history.allTimeScorers) S.history.allTimeScorers = {};
  if (!S.history.bestScorer) S.history.bestScorer = null;
  return S;
}

export function clubName(id){ return CLUB_BY_ID[id] ? CLUB_BY_ID[id].name : id; }
export function divLabel(d){ return d === 2 ? 'الدرجة التانية' : 'الدرجة الأولى'; }

function randYouth(){
  const first = FIRST_NAMES[Math.floor(Math.random() * FIRST_NAMES.length)];
  const last = LAST_NAMES[Math.floor(Math.random() * LAST_NAMES.length)];
  const role = ROLE_LIST[Math.floor(Math.random() * ROLE_LIST.length)];
  return { name: `${first} ${last}`, role, rating: 58 + Math.floor(Math.random() * 12), potential: 74 + Math.floor(Math.random() * 14), age: 18 + Math.floor(Math.random() * 3), stamina: 100, form: [] };
}

// كأس العالم للأندية والأندية الكبيرة بتتغيّر قوتها مع الوقت
export function driftWorld(S){
  const all = [...DIV1_IDS, ...DIV2_IDS];
  for (const id of all){
    const c = CLUB_BY_ID[id];
    if (!c) continue;
    const base = S.worldClubs[id] || { att: c.att, mid: c.mid, def: c.def };
    const move = () => Math.round((Math.random() * 4) - 2); // -2..+2
    const next = {
      att: Math.max(52, Math.min(95, base.att + move())),
      mid: Math.max(52, Math.min(95, base.mid + move())),
      def: Math.max(52, Math.min(95, base.def + move()))
    };
    S.worldClubs[id] = next;
  }
  return S.worldClubs;
}

// بنطبّق قوة الأندية على المحرك (بتتنادى عند التحميل وبعد كل موسم)
export function applyWorld(S){
  if (!S || !S.worldClubs) return;
  for (const id of Object.keys(S.worldClubs)){
    const c = CLUB_BY_ID[id];
    const w = S.worldClubs[id];
    if (c && w){ c.att = w.att; c.mid = w.mid; c.def = w.def; }
  }
}

function ageSquad(S, clubId){
  const notes = [];
  const squad = S.squad || [];
  const kept = [];
  const retired = [];
  for (const p of squad){
    const age = p.age || (22 + Math.floor(Math.random() * 9));
    p.age = age + 1;
    p.seasons = (p.seasons || 0) + 1;
    if (p.age >= 35){ retired.push(p); continue; }
    if (p.age <= 23 && p.rating < (p.potential || 85)) p.rating = Math.min(p.potential || 85, p.rating + 2);
    else if (p.age >= 31) p.rating = Math.max(55, p.rating - 2);
    kept.push(p);
  }
  for (const r of retired) notes.push(`${r.name} اعتزل الكورة بعد ${r.seasons || 1} موسم مع الفريق، وعمره ${r.age} سنة.`);
  while (kept.length < 16){
    const y = randYouth();
    kept.push(y);
    notes.push(`الأكاديمية طلّعت ${y.name} (${y.age} سنة، تقييمه ${y.rating}) وطلع للفريق الأول.`);
  }
  S.squad = kept;
  return notes;
}

// نهاية الموسم: الترتيب، البطل، الهداف، الصعود والهبوط، التأهل، والتاريخ
export function endSeason(S, clubId){
  ensure(S);
  const out = [];
  const lg = S.league;
  if (!lg) return out;
  const table = L.tableFor(lg);
  if (!table.length) return out;
  const pos = table.findIndex(r => r.id === clubId) + 1;
  const mine = table.find(r => r.id === clubId);
  const championId = table[0].id;
  const division = S.division;
  const size = table.length;

  // الهداف
  let top = null;
  for (const n of Object.keys(S.scorers || {})){
    const g = (S.scorers[n] || {}).goals || 0;
    if (!top || g > top.goals) top = { name: n, goals: g };
  }
  const myNames = (S.squad || []).map(p => p.name);
  const topIsMine = top ? myNames.includes(top.name) : false;

  // الصعود والهبوط
  const div1 = (S.divisions[1] || []).slice();
  const div2 = (S.divisions[2] || []).slice();
  let promoted = false, relegated = false, promotedNames = [], relegatedNames = [];
  if (division === 1){
    const downCount = 3;
    const goingDown = table.slice(size - downCount).map(r => r.id);
    relegatedNames = goingDown.map(clubName);
    if (goingDown.includes(clubId)) relegated = true;
    // اللي طالعين من التانية
    const comingUp = div2.slice(0, downCount);
    promotedNames = comingUp.map(clubName);
    S.divisions[1] = div1.filter(id => !goingDown.includes(id)).concat(comingUp);
    S.divisions[2] = div2.filter(id => !comingUp.includes(id)).concat(goingDown);
  } else {
    const upCount = 3;
    const goingUp = table.slice(0, upCount).map(r => r.id);
    promotedNames = goingUp.map(clubName);
    if (goingUp.includes(clubId)) promoted = true;
    const goingDown = table.slice(size - 2).map(r => r.id);
    relegatedNames = goingDown.map(clubName);
    if (goingDown.includes(clubId)) relegated = true;
    S.divisions[1] = div1.filter(id => !goingUp.includes(id)).concat(goingUp);
    S.divisions[2] = div2.filter(id => !goingDown.includes(id)).concat(goingDown);
  }
  if (promoted) S.division = 1;
  if (relegated) S.division = 2;

  // التأهل للقارات الموسم الجاي
  const qualified = division === 1 && pos <= 4;
  S.qualifiedContinental = qualified;

  // التاريخ
  const rec = {
    no: S.seasonNo, division, divisionName: divLabel(division), league: lg.name || 'الدوري',
    pos, pts: mine ? mine.pts : 0, size,
    champion: championId, championName: clubName(championId),
    topScorer: top ? top.name : null, topGoals: top ? top.goals : 0, topIsMine,
    promoted, relegated, qualified,
    promotedNames, relegatedNames,
    when: Date.now()
  };
  // جدول الهدافين الكامل للموسم + هداف تاريخ النادي
  const scorerTable = Object.keys(S.scorers || {})
    .map(n => ({ name: n, goals: (S.scorers[n] || {}).goals || 0, club: (S.scorers[n] || {}).club || '' }))
    .sort((a, b) => b.goals - a.goals).slice(0, 12);
  rec.scorersTop = scorerTable;
  for (const row of scorerTable){
    S.history.allTimeScorers[row.name] = (S.history.allTimeScorers[row.name] || 0) + row.goals;
  }
  const bestAll = Object.keys(S.history.allTimeScorers).map(n => ({ name: n, goals: S.history.allTimeScorers[n] })).sort((a, b) => b.goals - a.goals)[0];
  if (bestAll) S.history.bestScorer = bestAll;
  S.history.seasons.push(rec);
  if (pos === 1) S.history.titles = (S.history.titles || 0) + 1;
  if (topIsMine) S.history.topScorerSeasons = (S.history.topScorerSeasons || 0) + 1;

  // اللاعيبة بتكبر، والأندية بتتغيّر
  const ageNotes = ageSquad(S, clubId);
  driftWorld(S);
  applyWorld(S);

  // كلام الموسم
  out.push(`نهاية الموسم ${S.seasonNo} في ${divLabel(division)} — ${lg.name || 'الدوري'}.`);
  if (top) out.push(`هداف الموسم: ${top.name} بـ${top.goals} هدف${topIsMine ? ' — وده لاعب من فريقك' : ''}.`);
  if (promoted) out.push(`مبروك، صعدت للدرجة الأولى!`);
  if (relegated) out.push(`هبطت للدرجة التانية. الموسم الجاي لازم ترجع.`);
  if (!promoted && !relegated) out.push(division === 1 ? 'كملت في الدرجة الأولى.' : 'كملت في الدرجة التانية، والصعود لسه بعيد.');
  out.push(qualified ? 'اتأهلت لكأس أبطال القارات الموسم الجاي.' : 'ما اتأهلتش لكأس أبطال القارات الموسم الجاي.');
  out.push(`اللي طالع من التانية: ${promotedNames.join('، ') || 'مفيش'}. واللي نازل: ${relegatedNames.join('، ') || 'مفيش'}.`);
  ageNotes.forEach(n => out.push(n));
  return out;
}

// بداية موسم جديد من النقطة اللي وقفنا عندها
export function startSeason(S, clubId){
  ensure(S);
  S.seasonNo = (S.seasonNo || 1) + 1;
  S.scorers = {};
  S.discipline = {};
  S.injuries = {};
  S.appeals = [];
  S.cup = L.newCup(clubId, L.nextCupFormat(S.cup));
  S.league = L.newLeague(clubId, L.nextLeagueEdition(S.league), S.divisions[S.division]);
  S.continental = null;
  S.confed = null;
  S.hostCup = null;
  S.seasonStartedAt = Date.now();
  return S;
}

// قصة النادي: تاريخ المواسم اللي عدّت
export function storyLines(S){
  ensure(S);
  const h = S.history;
  const out = [];
  if (!h.seasons.length){
    out.push('لسه مفيش تاريخ. أول موسم لما يخلص، قصتك هتتكتب هنا.');
    return out;
  }
  out.push(`قصة النادي: ${h.seasons.length} موسم، و${h.titles || 0} لقب دوري، و${h.topScorerSeasons || 0} مرة هداف الدوري من لاعيبتك.`);
  h.seasons.slice(-5).forEach(r => {
    out.push(`الموسم ${r.no}: ${r.divisionName}، ${r.league}، المركز ${r.pos} من ${r.size} بـ${r.pts} نقطة، والبطل ${r.championName}.${r.promoted ? ' وصعدت.' : ''}${r.relegated ? ' وهبطت.' : ''}${r.topIsMine ? ' وهداف الدوري كان من فريقك.' : ''}`);
  });
  // هدافين المواسم
  const lastRec = h.seasons.slice(-1)[0];
  if (lastRec && lastRec.scorersTop && lastRec.scorersTop.length){
    out.push(`هدافين الموسم ${lastRec.no}: ${lastRec.scorersTop.slice(0, 5).map(r => `${r.name} ${r.goals}`).join('، ')}.`);
  }
  if (h.bestScorer) out.push(`هداف تاريخ النادي: ${h.bestScorer.name} بـ${h.bestScorer.goals} هدف في كل المواسم.`);
  const best = h.seasons.reduce((a, b) => (b.pos < a.pos ? b : a), h.seasons[0]);
  out.push(`أحسن موسم ليك: الموسم ${best.no} — المركز ${best.pos}.`);
  return out;
}
