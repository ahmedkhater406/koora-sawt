// التواصل مع سيرفر كورة صوت (كلاودفلير): تسجيل البطولات، النتايج، والكارير
const API = 'https://koora-api.khater2010a.workers.dev';

// كود الكارير: 6 حروف/أرقام، بيتقال بالصوت وبيتكتب على أي جهاز تاني
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function makeCode(){
  let out = '';
  for (let i = 0; i < 6; i++) out += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  return out;
}

function deviceId(){
  try {
    let id = localStorage.getItem('koora-device');
    if (!id){
      id = makeCode();
      localStorage.setItem('koora-device', id);
    }
    return id;
  } catch(e){ return 'DEV000'; }
}

export function careerCode(){ return deviceId(); }

export function setCareerCode(code){
  const clean = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  if (clean.length < 4) return null;
  try { localStorage.setItem('koora-device', clean); } catch(e){}
  return clean;
}

async function call(path, opts){
  try {
    const res = await fetch(API + path, Object.assign({ cache: 'no-store' }, opts || {}));
    if (!res.ok) return null;
    return await res.json();
  } catch(e){ return null; }
}

function roundIndexes(list){
  const counters = {};
  return list.map(f => {
    const r = f.round || 1;
    counters[r] = (counters[r] || 0);
    const idx = counters[r]++;
    return { round: r, idx, home: f.home, away: f.away };
  });
}

export function leagueMeta(lg){
  return {
    id: 'league:' + lg.startsAt,
    kind: 'league',
    name: lg.name || 'دوري',
    seed: lg.seed || 0,
    startsAt: lg.startsAt,
    endsAt: lg.endsAt,
    round: lg.round,
    totalRounds: lg.totalRounds,
    roundMs: lg.roundMs,
    fixtures: roundIndexes(lg.fixtures.map(f => ({ round: f.round, home: f.home, away: f.away })))
  };
}

export function cupMeta(cup){
  const stageRound = (cup.stageIndex || 0) + 1;
  const ties = cup.ties.filter(t => t.stage === cup.stage);
  return {
    id: 'cup:' + cup.startsAt,
    kind: 'cup',
    name: cup.name || 'كأس',
    seed: cup.seed || 0,
    startsAt: cup.startsAt,
    endsAt: cup.endsAt,
    round: stageRound,
    totalRounds: cup.stages || 3,
    roundMs: cup.stageMs,
    fixtures: ties.map((t, i) => ({ round: stageRound, idx: i, home: t.home, away: t.away }))
  };
}

export function intlMeta(intl){
  if (intl.format === 'knockout'){
    const stageRound = (intl.stageIndex || 0) + 1;
    const ties = intl.ties.filter(t => t.stage === intl.stage);
    return {
      id: 'intl:' + intl.startsAt, kind: 'intl', name: intl.name || 'بطولة دولية', seed: intl.seed || 0,
      startsAt: intl.startsAt, endsAt: intl.endsAt, round: stageRound, totalRounds: intl.stages || 4, roundMs: intl.stageMs,
      fixtures: ties.map((t, i) => ({ round: stageRound, idx: i, home: t.home, away: t.away }))
    };
  }
  return {
    id: 'intl:' + intl.startsAt, kind: 'intl', name: intl.name || 'بطولة دولية', seed: intl.seed || 0,
    startsAt: intl.startsAt, endsAt: intl.endsAt, round: intl.round, totalRounds: intl.totalRounds, roundMs: intl.roundMs,
    fixtures: roundIndexes((intl.fixtures || []).map(f => ({ round: f.round, home: f.home, away: f.away })))
  };
}

export async function registerComp(meta){
  if (!meta || !meta.id) return false;
  const r = await call('/api/comp', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(meta) });
  return !!(r && r.ok);
}

export async function pushResult(meta, round, idx, home, away, hs, as){
  if (!meta || !meta.id) return false;
  const r = await call('/api/result', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ compId: meta.id, round, idx, home, away, hs, as })
  });
  return !!(r && r.ok);
}

// بنقرا نتايج السيرفر ونملا بس الماتشات اللي ما اتلعبتش عندنا
export async function pullInto(localFixtures, meta){
  if (!meta || !meta.id) return 0;
  const data = await call('/api/comp?id=' + encodeURIComponent(meta.id));
  if (!data || !data.results || !data.results.length) return 0;
  let applied = 0;
  for (const r of data.results){
    if (r.hs === null || r.hs === undefined) continue;
    const target = localFixtures.find(f => {
      const m = meta.fixtures.find(x => x.round === r.round && x.idx === r.idx);
      return m && f.home === m.home && f.away === m.away && (f.round === undefined || f.round === r.round);
    });
    if (target && (target.hs === null || target.hs === undefined)){
      target.hs = r.hs; target.as = r.as;
      applied++;
    }
  }
  return applied;
}

export async function saveCareer(state){
  const r = await call('/api/career', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ device: deviceId(), updatedAt: state.savedAt || Date.now(), state })
  });
  return !!(r && r.ok);
}

export async function loadCareer(){
  return await call('/api/career?device=' + encodeURIComponent(deviceId()));
}

export { deviceId, API };
