// التواصل مع سيرفر كورة صوت (كلاودفلير): تسجيل البطولات، النتايج، والكارير
const API = 'https://koora-api.khater2010a.workers.dev';

// الكارير: مفتاح طويل (كلمة السر) بيتخزن على الجهاز، وكود قصير للتنقّل بين الأجهزة بس
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const HDRS = { 'content-type': 'application/json', 'x-koora-client': 'koora-1' };

function randHex(n){
  try {
    const buf = new Uint8Array(n);
    crypto.getRandomValues(buf);
    let out = '';
    for (const b of buf) out += b.toString(16).padStart(2, '0');
    return out;
  } catch(e){
    let out = '';
    while (out.length < n * 2) out += Math.floor(Math.random() * 16).toString(16);
    return out;
  }
}

// المفتاح الطويل: مش بيتقال ولا بيتكتب، هو اللي بيفتح الكارير
export function deviceKey(){
  try {
    let k = localStorage.getItem('koora-key');
    if (!k || k.length < 32){
      k = randHex(24);
      localStorage.setItem('koora-key', k);
    }
    return k;
  } catch(e){ return 'nokey-nokey-nokey-nokey'; }
}

function rememberCode(code){
  if (!code) return;
  try { localStorage.setItem('koora-code', String(code).toUpperCase()); } catch(e){}
}

// الكود اللي بيتقال بالصوت وبيتنقل بيه من جهاز لجهاز
export function careerCode(){
  try {
    return localStorage.getItem('koora-code') || localStorage.getItem('koora-device') || '';
  } catch(e){ return ''; }
}

async function call(path, opts){
  try {
    const res = await fetch(API + path, Object.assign({ cache: 'no-store', headers: HDRS }, opts || {}));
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
  const r = await call('/api/comp', { method: 'POST', headers: HDRS, body: JSON.stringify(meta) });
  return !!(r && r.ok);
}

export async function pushResult(meta, round, idx, home, away, hs, as){
  if (!meta || !meta.id) return false;
  const r = await call('/api/result', {
    method: 'POST', headers: HDRS,
    body: JSON.stringify({ compId: meta.id, round, idx, home, away, hs, as })
  });
  return !!(r && r.ok);
}

// الماتشات اللي السيرفر سجلها بالفعل (عشان ما نبعتش حاجة مرفوضة أصلاً)
export async function recordedKeys(meta){
  if (!meta || !meta.id) return {};
  const data = await call('/api/comp?id=' + encodeURIComponent(meta.id));
  const out = {};
  if (data && data.results){
    for (const r of data.results) out[r.round + '|' + r.idx] = 1;
  }
  if (data && data.comp && data.comp.round) out._round = data.comp.round;
  return out;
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

// ---------- تحدي بين صاحبين ----------
export async function createChallenge(meta){
  const r = await call('/api/challenge', {
    method: 'POST', headers: HDRS,
    body: JSON.stringify({ home: meta.home, away: meta.away, homeName: meta.homeName, awayName: meta.awayName, seed: meta.seed || 0 })
  });
  return r && r.code ? r : null;
}

export async function getChallenge(code){
  const clean = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  if (clean.length < 6) return null;
  const r = await call('/api/challenge?code=' + encodeURIComponent(clean));
  return r && r.challenge ? r.challenge : null;
}

export async function postChallengeResult(code, slot, hs, as){
  const r = await call('/api/challenge/result', {
    method: 'POST', headers: HDRS,
    body: JSON.stringify({ code, slot, hs, as })
  });
  return r && r.challenge ? r.challenge : null;
}

export async function saveCareer(state){
  const r = await call('/api/career', {
    method: 'POST', headers: HDRS,
    body: JSON.stringify({ key: deviceKey(), code: careerCode(), updatedAt: state.savedAt || Date.now(), state })
  });
  if (r && r.code) rememberCode(r.code);
  return !!(r && r.ok);
}

export async function loadCareer(){
  const r = await call('/api/career?key=' + encodeURIComponent(deviceKey()) + '&code=' + encodeURIComponent(careerCode()));
  if (r && r.code) rememberCode(r.code);
  return r;
}

// الكود بيتستخدم مرة واحدة: بناخد نسخة من الكارير وبنستلم كود جديد
export async function claimCareer(code){
  const clean = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  if (clean.length < 6) return null;
  const r = await call('/api/career/claim', {
    method: 'POST', headers: HDRS,
    body: JSON.stringify({ key: deviceKey(), code: clean })
  });
  if (r && r.ok){
    rememberCode(r.code);
    return r;
  }
  return null;
}

export { deviceKey as deviceId, API };
