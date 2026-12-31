// العالم ما بيقفش: بطولات إقليمية وعربية ومحلية بتلف لوحدها وبتتقاطع مع بعضها.
// كل بطولة بتفتح نسخة جديدة أول ما اللي قبلها تخلص، والجولات بتتقفل في معادها
// حتى لو اللاعب ما لعبش، فمفيش حاجة بتستنى حد ومفيش حاجة بتعلّق اللعبة.
import { CLUBS } from './clubs-real.js';
import { FOREIGN_CLUBS } from './clubs-foreign.js';
import { DIV2_CLUBS } from './clubs-div2.js';
import { koDrawLines } from './draws.js';

const ALL = new Map([...CLUBS, ...DIV2_CLUBS, ...FOREIGN_CLUBS].map(c => [c.id, c]));

export const COMPS = [
  { id: 'cities', name: 'كأس المدن المصرية', level: 'محلي', teams: 16, roundMs: 20 * 60 * 1000, gapMs: 90 * 1000, offsetMs: 12 * 60 * 1000,
    pool: ['ahly', 'zamalek', 'pyramids', 'masry', 'ismaily', 'enppi', 'smouha', 'ceramica', 'future', 'elgouna', 'nbank', 'moqawloon', 'horriya', 'nosour', 'sharq', 'gharbia'] },
  { id: 'north', name: 'كأس شمال أفريقيا', level: 'إقليمي', teams: 8, roundMs: 25 * 60 * 1000, gapMs: 100 * 1000, offsetMs: 20 * 60 * 1000,
    pool: ['ahly', 'zamalek', 'pyramids', 'masry', 'ismaily', 'tragy', 'raja', 'wydad'] },
  { id: 'arab', name: 'كأس العرب للأندية', level: 'عربي', teams: 16, roundMs: 35 * 60 * 1000, gapMs: 110 * 1000, offsetMs: 30 * 60 * 1000,
    pool: ['ahly', 'zamalek', 'pyramids', 'masry', 'ismaily', 'enppi', 'hilal', 'alnassr', 'alittihad', 'tragy', 'wydad', 'raja', 'setif', 'sahel', 'sadd', 'kuwait'] },
  { id: 'worldclub', name: 'كأس العالم للأندية', level: 'عالمي', teams: 32, roundMs: 45 * 60 * 1000, gapMs: 3 * 60 * 1000, offsetMs: 8 * 60 * 1000,
    pool: ['real', 'barca', 'city', 'liverpool', 'bayern', 'psg', 'inter', 'ajax', 'flamengo', 'boca', 'river', 'hilal', 'tragy', 'mazembe', 'urawa', 'galatasaray',
           'dortmund', 'atletico', 'juventus', 'napoli', 'benfica', 'porto', 'sporting', 'fenerbahce', 'shakhtar', 'celtic', 'alnassr', 'alittihad', 'sadd', 'sundowns', 'wydad', 'raja', 'leverkusen', 'marseille', 'lyon', 'lazio', 'sevilla', 'feyenoord', 'fenerbahce2', 'kairat'] },
  { id: 'super', name: 'كأس السوبر المصري', level: 'محلي', teams: 4, roundMs: 15 * 60 * 1000, gapMs: 4 * 60 * 1000, offsetMs: 6 * 60 * 1000,
    pool: ['ahly', 'zamalek', 'pyramids', 'masry', 'ismaily', 'enppi'] },
  { id: 'africa', name: 'كأس الأندية الأفريقية', level: 'قاري', teams: 16, roundMs: 30 * 60 * 1000, gapMs: 6 * 60 * 1000, offsetMs: 14 * 60 * 1000,
    pool: ['ahly', 'zamalek', 'pyramids', 'masry', 'ismaily', 'enppi', 'tragy', 'mazembe', 'sundowns', 'wydad', 'raja', 'setif', 'simba', 'asec', 'vita', 'gor'] }
];

const STAGE_NAMES = {
  32: ['دور الـ32', 'دور الـ16', 'ربع النهائي', 'نصف النهائي', 'النهائي'],
  16: ['دور الـ16', 'ربع النهائي', 'نصف النهائي', 'النهائي'],
  8: ['ربع النهائي', 'نصف النهائي', 'النهائي'],
  4: ['نصف النهائي', 'النهائي'],
  2: ['النهائي']
};

export const nameOf = (id) => (ALL.get(id) ? ALL.get(id).name : id);
export const shortOf = (id) => (ALL.get(id) ? ALL.get(id).short : id);
export const compById = (id) => COMPS.find(c => c.id === id) || null;

function rating(id){ const c = ALL.get(id); return c ? (c.att * 0.4 + c.mid * 0.35 + c.def * 0.25) : 72; }

function shuffle(a){
  const r = a.slice();
  for (let i = r.length - 1; i > 0; i--){ const j = Math.floor(Math.random() * (i + 1)); const x = r[i]; r[i] = r[j]; r[j] = x; }
  return r;
}

function simTie(home, away){
  const rh = rating(home) + 3, ra = rating(away);
  const diff = (rh - ra) / 9;
  const gh = Math.max(0, Math.round(1.35 + diff + (Math.random() * 2.2 - 1.0)));
  const ga = Math.max(0, Math.round(1.35 - diff + (Math.random() * 2.2 - 1.0)));
  let pens = false, winner = gh > ga ? home : gh < ga ? away : null;
  if (!winner){ pens = true; winner = Math.random() < (rh / (rh + ra)) ? home : away; }
  return { hs: gh, as: ga, pens, winner };
}

export function ensure(S, tMs){
  if (!S.world || S.world.v !== 1 || !S.world.comps) S.world = { v: 1, comps: {}, rank: {} };
  if (!S.world.rank) S.world.rank = {};
  const t = tMs || Date.now();
  for (const cfg of COMPS){
    const c = S.world.comps[cfg.id];
    if (!c || !c.ties || !c.ties.length) startEdition(S, cfg, t + cfg.offsetMs, c && c.edition ? c.edition : 1);
  }
  return S.world;
}

function startEdition(S, cfg, atMs, edition){
  const pool = shuffle(cfg.pool.filter(id => ALL.has(id)));
  let teams = pool.slice(0, Math.min(cfg.teams, pool.length));
  if (teams.length % 2) teams = teams.slice(0, teams.length - 1);
  const ties = [];
  for (let i = 0; i < teams.length; i += 2) ties.push({ home: teams[i], away: teams[i + 1], hs: null, as: null, winner: null, pens: false });
  const prev = S.world.comps[cfg.id];
  const history = (prev && prev.history) ? prev.history : [];
  let drawLines = [];
  try { drawLines = koDrawLines(`${cfg.name} — النسخة ${edition || 1}`, ties, nameOf, null); } catch(e){ drawLines = []; }
  S.world.comps[cfg.id] = {
    id: cfg.id, name: cfg.name, level: cfg.level, edition: edition || 1,
    stage: 0, stageNames: STAGE_NAMES[teams.length] || STAGE_NAMES[8],
    ties, dueAt: atMs, startedAt: atMs, champ: null, done: false, nextAt: null, history,
    drawLines: drawLines, drawLogged: false
  };
  return S.world.comps[cfg.id];
}

export function stageLabel(c){
  if (!c || !c.stageNames || !c.stageNames.length) return '';
  return c.stageNames[Math.min(c.stage, c.stageNames.length - 1)];
}

export function userTie(c, clubId){
  if (!c || c.done || !c.ties) return null;
  return c.ties.find(t => !t.winner && (t.home === clubId || t.away === clubId)) || null;
}

function advance(cfg, c){
  const winners = c.ties.map(t => t.winner).filter(Boolean);
  if (c.stage >= c.stageNames.length - 1 || winners.length < 2){
    c.champ = winners[0] || null;
    c.done = true;
    c.nextAt = c.dueAt + cfg.gapMs;
    if (c.champ) c.history = (c.history || []).concat([{ edition: c.edition, champ: c.champ, when: c.dueAt }]).slice(-8);
    return;
  }
  c.stage++;
  const ties = [];
  for (let i = 0; i < winners.length; i += 2){
    if (winners[i + 1]) ties.push({ home: winners[i], away: winners[i + 1], hs: null, as: null, winner: null, pens: false });
  }
  c.ties = ties.length ? ties : [{ home: winners[0], away: winners[0], hs: null, as: null, winner: winners[0], pens: false }];
  c.dueAt = c.dueAt + cfg.roundMs;
}

// يقفل كل الجولات اللي وقتها عدّى. بيرجع أحداث عشان الواجهة تتكلم عنها.
export function tick(S, tMs, clubId){
  const t = tMs || Date.now();
  ensure(S, t);
  const events = [];
  for (const cfg of COMPS){
    let c = S.world.comps[cfg.id];
    let guard = 0;
    while (guard++ < 40){
      if (!c || !c.ties || !c.ties.length){
        startEdition(S, cfg, t + 60 * 1000, (c && c.edition ? c.edition : 0) + 1);
        c = S.world.comps[cfg.id];
        break;
      }
      if (c.done){
        if (c.nextAt && t >= c.nextAt){
          // نسخة جديدة بتبدأ دلوقتي: العالم ما بيستناش
          events.push({ type: 'newEdition', compId: cfg.id, name: cfg.name, edition: c.edition + 1 });
          startEdition(S, cfg, t + 60 * 1000, c.edition + 1);
          c = S.world.comps[cfg.id];
        }
        break;
      }
      if (t < c.dueAt) break;
      // الجولة وقتها عدّى: باقي الماتشات بتتحسب لوحدها، وماتش اللاعب مستنيه هو
      for (const tie of c.ties){
        if (tie.winner) continue;
        const mine = !!clubId && (tie.home === clubId || tie.away === clubId);
        if (tie.hs === null || tie.hs === undefined){
          const r = simTie(tie.home, tie.away);
          tie.hs = r.hs; tie.as = r.as; tie.pens = r.pens; tie.winner = r.winner;
          award(S, tie.winner, tie.winner === tie.home ? tie.away : tie.home, tie.hs === tie.as);
          if (mine){
            const gf = tie.home === clubId ? tie.hs : tie.as;
            const ga = tie.home === clubId ? tie.as : tie.hs;
            events.push({ type: 'userAuto', compId: cfg.id, name: cfg.name, stage: stageLabel(c), opp: tie.home === clubId ? tie.away : tie.home, gf: gf, ga: ga, pens: tie.pens, won: tie.winner === clubId, edition: c.edition });
          }
        } else {
          tie.pens = tie.hs === tie.as;
          tie.winner = tie.hs > tie.as ? tie.home : tie.as > tie.hs ? tie.away : (Math.random() < 0.5 ? tie.home : tie.away);
          award(S, tie.winner, tie.winner === tie.home ? tie.away : tie.home, tie.hs === tie.as);
        }
      }
      const beforeStage = c.stage;
      advance(cfg, c);
      if (c.done && c.champ){
        if (S.world.rank) S.world.rank[c.champ] = (S.world.rank[c.champ] || 0) + 10;
        events.push({ type: 'champ', compId: cfg.id, name: cfg.name, champ: c.champ, edition: c.edition, mine: !!clubId && c.champ === clubId, stage: c.stageNames[beforeStage] });
      }
    }
  }
  // لو كلهم خلصوا في نفس اللحظة: واحدة بتبدأ على طول عشان العالم ما يقفش
  let anyLive = false;
  for (const cfg of COMPS){ const c = S.world.comps[cfg.id]; if (c && !c.done) anyLive = true; }
  if (!anyLive){
    const first = COMPS[0];
    const c0 = S.world.comps[first.id];
    startEdition(S, first, t + 60 * 1000, (c0 && c0.edition ? c0.edition : 0) + 1);
    events.push({ type: 'newEdition', compId: first.id, name: first.name, edition: (c0 && c0.edition ? c0.edition : 0) + 1 });
  }
  return events;
}

export function recordUserResult(S, compId, clubId, hs, as, pensId){
  const cfg = compById(compId);
  const c = S.world && S.world.comps ? S.world.comps[compId] : null;
  if (!cfg || !c || c.done) return null;
  const tie = userTie(c, clubId);
  if (!tie) return null;
  tie.hs = hs; tie.as = as; tie.pens = !!pensId;
  tie.winner = pensId ? pensId : (hs > as ? tie.home : as > hs ? tie.away : tie.home);
  award(S, tie.winner, tie.winner === tie.home ? tie.away : tie.home, hs === as);
  if (c.ties.every(t => t.winner)) advance(cfg, c);
  if (c.done && c.champ && S.world.rank) S.world.rank[c.champ] = (S.world.rank[c.champ] || 0) + 10;
  return tie;
}

export function autoCloseOwn(S, compId, clubId){
  const cfg = compById(compId);
  const c = S.world && S.world.comps ? S.world.comps[compId] : null;
  if (!cfg || !c || c.done) return null;
  const tie = userTie(c, clubId);
  if (!tie) return null;
  const r = simTie(tie.home, tie.away);
  tie.hs = r.hs; tie.as = r.as; tie.pens = r.pens; tie.winner = r.winner;
  return tie;
}


// تصنيف الأندية: 3 نقاط للفوز، نقطة للتعادل، و10 للبطل
function award(S, winner, loser, drawn){
  if (!S.world.rank) S.world.rank = {};
  if (winner && !drawn) S.world.rank[winner] = (S.world.rank[winner] || 0) + 3;
  if (drawn){ if (winner) S.world.rank[winner] = (S.world.rank[winner] || 0) + 1; if (loser) S.world.rank[loser] = (S.world.rank[loser] || 0) + 1; }
  if (loser && !drawn) S.world.rank[loser] = (S.world.rank[loser] || 0);
}

export function rankLines(S, clubId, n){
  const rank = (S.world && S.world.rank) || {};
  const rows = Object.keys(rank).map(id => ({ id, pts: rank[id] })).sort((a, b) => b.pts - a.pts);
  if (!rows.length) return ['تصنيف الأندية لسه فاضي، وأول ما تخلص ماتشات في بطولات العالم هيبدأ يتكتب.'];
  const top = rows.slice(0, n || 5).map((r, i) => `${i + 1}. ${nameOf(r.id)} بـ${r.pts} نقطة`);
  const out = [`تصنيف الأندية العالمي: ${top.join('، و')}.`];
  if (clubId){
    const pos = rows.findIndex(r => r.id === clubId) + 1;
    if (pos > 0) out.push(`فريقك في المركز ${pos} في التصنيف بـ${rows[pos - 1].pts} نقطة.`);
    else out.push('فريقك لسه ما جمعش نقاط في التصنيف.');
  }
  return out;
}

export function calendarLines(S, clubId, tMs){
  const t = tMs || Date.now();
  ensure(S, t);
  const lines = [];
  const live = [];
  for (const cfg of COMPS){
    const c = S.world.comps[cfg.id];
    if (!c) continue;
    if (!c.done) live.push({ cfg, c });
  }
  lines.push(`العالم ماشي: ${live.length} بطولات شغالة دلوقتي في نفس الوقت.`);
  for (const cfg of COMPS){
    const c = S.world.comps[cfg.id];
    if (!c) continue;
    if (c.done){
      const nxt = c.nextAt && c.nextAt > t ? ` ونسختها الجديدة بتبدأ بعد ${Math.max(1, Math.round((c.nextAt - t) / 60000))} دقيقة` : ' ونسختها الجديدة بتبدأ حالاً';
      lines.push(`${cfg.name} (${cfg.level}) — النسخة ${c.edition} خلصت، البطل ${c.champ ? nameOf(c.champ) : 'ما اتحددش'}${nxt}.`);
      continue;
    }
    const tie = clubId ? userTie(c, clubId) : null;
    const mins = Math.max(1, Math.round((c.dueAt - t) / 60000));
    let line = `${cfg.name} (${cfg.level}) — النسخة ${c.edition}، ${stageLabel(c)}، وبتتقفل بعد ${mins} دقيقة`;
    if (tie) line += `، وفريقك بيلعب مع ${nameOf(tie.home === clubId ? tie.away : tie.home)}، ولو ما لعبتهوش بيتحسب لوحده وأنا بقولك النتيجة`;
    else line += '، وفريقك مش في الدور ده';
    lines.push(line + '.');
  }
  const past = [];
  for (const cfg of COMPS){
    const c = S.world.comps[cfg.id];
    if (c && c.history && c.history.length) past.push(`${cfg.name}: ${c.history.slice(-3).reverse().map(h => `${nameOf(h.champ)} (النسخة ${h.edition})`).join('، و')}`);
  }
  if (past.length) lines.push(`آخر الأبطال: ${past.join('. و')}.`);
  lines.push(...rankLines(S, clubId, 3));
  return lines;
}

export function eventLine(ev){
  if (ev.type === 'userAuto'){
    const res = ev.gf > ev.ga ? 'كسبت' : ev.gf < ev.ga ? 'خسرت' : 'واتحسمت بالترجيح';
    const pens = ev.pens && ev.gf === ev.ga ? '، وبعدها ركلات الترجيح' : '';
    return `${ev.name}: ماتشك في ${ev.stage} مع ${nameOf(ev.opp)} اتقفل لوحده ${ev.gf} مقابل ${ev.ga}${pens}، ${res}.`;
  }
  if (ev.type === 'champ'){
    return `${ev.name}: النسخة ${ev.edition} خلصت، والبطل ${nameOf(ev.champ)}${ev.mine ? ' — وهو فريقك' : ''}.`;
  }
  if (ev.type === 'newEdition') return `${ev.name}: النسخة ${ev.edition} بدأت حالاً، والبطولات بتلف واحدة ورا التانية.`;
  return '';
}
