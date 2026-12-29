// ووركر كورة صوت: بيقدّم البطولات على السيرفر بالـcron وبيحفظ كل نتيجة
import TEAMS from './teams.json';

function hashStr(s){
  let h = 2166136261;
  const str = String(s);
  for (let i = 0; i < str.length; i++){ h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function mulberry32(a){
  let x = a >>> 0;
  return function(){
    x = (x + 0x6D2B79F5) >>> 0;
    let t = Math.imul(x ^ (x >>> 15), 1 | x);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function pois(rnd, lam){
  const L = Math.exp(-lam);
  let k = 0, p = 1;
  do { k++; p *= rnd(); } while (p > L && k < 12);
  return k - 1;
}
export function detSim(seed, round, idx, home, away){
  const h = TEAMS[home] || [75, 75, 75];
  const a = TEAMS[away] || [75, 75, 75];
  const rnd = mulberry32(hashStr(`${seed}|${round}|${idx}|${home}|${away}`));
  const hPow = (h[0] + h[1]) / 2 + 4;
  const aPow = (a[0] + a[1]) / 2;
  const hExp = Math.max(0.2, 1.35 * Math.pow(hPow / Math.max(30, a[2]), 1.9));
  const aExp = Math.max(0.2, 1.1 * Math.pow(aPow / Math.max(30, h[2]), 1.9));
  return { home: Math.min(6, pois(rnd, hExp)), away: Math.min(6, pois(rnd, aExp)) };
}

async function advance(env, compId){
  const db = env.DB;
  const comp = await db.prepare('SELECT * FROM comps WHERE id = ?').bind(compId).first();
  if (!comp) return 0;
  let advanced = 0;
  let round = comp.round;
  let guard = 0;
  while (round <= comp.total_rounds && guard++ < 50){
    const due = comp.starts_at + round * comp.round_ms;
    if (Date.now() < due) break;
    const rows = await db.prepare('SELECT idx, home, away FROM fixtures WHERE comp_id = ? AND round = ?').bind(compId, round).all();
    const list = (rows.results || []);
    for (const f of list){
      const r = detSim(comp.seed, round, f.idx, f.home, f.away);
      // مش بنكتب فوق نتيجة اتسجلت قبل كده (مفيش احتساب مرتين)
      await db.prepare('INSERT INTO fixtures (comp_id, round, idx, home, away, hs, "as", by_player) VALUES (?,?,?,?,?,?,?,0) ON CONFLICT(comp_id, round, idx) DO UPDATE SET hs = excluded.hs, "as" = excluded."as" WHERE fixtures.by_player = 0')
        .bind(compId, round, f.idx, f.home, f.away, r.home, r.away).run();
    }
    round++;
    advanced++;
  }
  if (advanced) await db.prepare('UPDATE comps SET round = ?, updated_at = ? WHERE id = ?').bind(round, Date.now(), compId).run();
  return advanced;
}

async function advanceAll(env){
  const all = await env.DB.prepare('SELECT id FROM comps').all();
  let total = 0;
  for (const row of (all.results || [])) total += await advance(env, row.id);
  return total;
}

function json(obj, status = 200){
  return new Response(JSON.stringify(obj), { status, headers: Object.assign({ 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }, CORS) });
}

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET,POST,OPTIONS',
  'access-control-allow-headers': 'content-type',
  'access-control-max-age': '86400'
};

export default {
  async fetch(req, env){
    const url = new URL(req.url);
    const path = url.pathname;
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    try {
      if (path === '/api/time') return json({ now: Date.now() });
      if (path === '/api/comp' && req.method === 'POST'){
        const b = await req.json();
        if (!b || !b.id) return json({ error: 'no id' }, 400);
        // بنقرا الأسماء بأي شكل (camelCase أو snake_case) ونتأكد من المواعيد
        const startsAt = Number(b.startsAt != null ? b.startsAt : b.starts_at) || 0;
        const endsAt = Number(b.endsAt != null ? b.endsAt : b.ends_at) || 0;
        const roundMs = Number(b.roundMs != null ? b.roundMs : b.round_ms) || 0;
        const totalRounds = Number(b.totalRounds != null ? b.totalRounds : (b.total_rounds != null ? b.total_rounds : b.rounds)) || 0;
        const round = Number(b.round) || 1;
        if (roundMs <= 0 || totalRounds <= 0){
          return json({ error: 'bad timing', need: 'round_ms > 0 و total_rounds > 0', got: { roundMs, totalRounds } }, 400);
        }
        if (startsAt <= 0) return json({ error: 'bad timing', need: 'starts_at' }, 400);
        await env.DB.prepare(`INSERT INTO comps (id, kind, name, seed, starts_at, ends_at, round, total_rounds, round_ms, updated_at)
          VALUES (?,?,?,?,?,?,?,?,?,?)
          ON CONFLICT(id) DO UPDATE SET starts_at = excluded.starts_at, ends_at = excluded.ends_at,
            total_rounds = excluded.total_rounds, round_ms = excluded.round_ms,
            round = MIN(comps.round, excluded.round), updated_at = excluded.updated_at`)
          .bind(b.id, b.kind || '', b.name || '', Number(b.seed) || 0, startsAt, endsAt, round, totalRounds, roundMs, Date.now()).run();
        for (const f of (b.fixtures || [])){
          if (!f || !f.home || !f.away) continue;
          await env.DB.prepare('INSERT OR IGNORE INTO fixtures (comp_id, round, idx, home, away) VALUES (?,?,?,?,?)')
            .bind(b.id, Number(f.round) || 1, Number(f.idx) || 0, f.home, f.away).run();
        }
        return json({ ok: true, stored: { startsAt, endsAt, roundMs, totalRounds, round } });
      }
      if (path === '/api/result' && req.method === 'POST'){
        const b = await req.json();
        if (!b || !b.compId) return json({ error: 'no compId' }, 400);
        await env.DB.prepare(`INSERT INTO fixtures (comp_id, round, idx, home, away, hs, "as", by_player) VALUES (?,?,?,?,?,?,?,1)
          ON CONFLICT(comp_id, round, idx) DO UPDATE SET hs = excluded.hs, "as" = excluded."as", by_player = 1`)
          .bind(b.compId, b.round, b.idx, b.home, b.away, b.hs, b.as).run();
        return json({ ok: true });
      }
      if (path === '/api/comp' && req.method === 'GET'){
        const id = url.searchParams.get('id');
        const comp = await env.DB.prepare('SELECT * FROM comps WHERE id = ?').bind(id).first();
        if (!comp) return json({ error: 'not found' }, 404);
        const rows = await env.DB.prepare('SELECT round, idx, hs, "as", by_player FROM fixtures WHERE comp_id = ? AND hs IS NOT NULL').bind(id).all();
        return json({ comp, results: rows.results || [], now: Date.now() });
      }
      if (path === '/api/cleanup' && req.method === 'POST'){
        // تنضيف صفوف الاختبار بس (نوعها probe)
        const cond = "kind = 'probe' OR id LIKE 'dbg-%' OR id LIKE 'snake-%' OR id LIKE 'camel-%' OR id LIKE 'cron-%' OR id LIKE 'smoke-%'";
        const a = await env.DB.prepare(`DELETE FROM fixtures WHERE comp_id IN (SELECT id FROM comps WHERE ${cond})`).run();
        const b2 = await env.DB.prepare(`DELETE FROM comps WHERE ${cond}`).run();
        return json({ ok: true, fixtures: a.meta && a.meta.changes, comps: b2.meta && b2.meta.changes });
      }
      if (path === '/api/career' && req.method === 'POST'){
        const b = await req.json();
        if (!b || !b.device) return json({ error: 'no device' }, 400);
        await env.DB.prepare('INSERT INTO careers (device, updated_at, state) VALUES (?,?,?) ON CONFLICT(device) DO UPDATE SET updated_at = excluded.updated_at, state = excluded.state')
          .bind(b.device, b.updatedAt || Date.now(), JSON.stringify(b.state || {})).run();
        return json({ ok: true });
      }
      if (path === '/api/career' && req.method === 'GET'){
        const device = url.searchParams.get('device');
        const row = await env.DB.prepare('SELECT updated_at, state FROM careers WHERE device = ?').bind(device).first();
        if (!row) return json({ updatedAt: 0, state: null });
        return json({ updatedAt: row.updated_at, state: JSON.parse(row.state) });
      }
      return json({ error: 'not found' }, 404);
    } catch (e){
      return json({ error: String(e && e.message || e) }, 500);
    }
  },
  async scheduled(event, env, ctx){
    ctx.waitUntil(advanceAll(env));
  }
};
