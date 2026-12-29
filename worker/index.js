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
  'access-control-allow-headers': 'content-type, x-koora-client',
  'access-control-max-age': '86400'
};

// بوابة خفيفة: أي كتابة لازم تيجي من اللعبة نفسها (هيدر ثابت) + حد لعدد الطلبات
const CLIENT_HEADER = 'x-koora-client';
const CLIENT_TOKEN = 'koora-1';
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function fromClient(req){
  return String(req.headers.get(CLIENT_HEADER) || '') === CLIENT_TOKEN;
}

async function underLimit(env, key, limit, windowMs){
  const now = Date.now();
  const row = await env.DB.prepare('SELECT window_start, count FROM rate WHERE k = ?').bind(key).first();
  if (!row || now - (row.window_start || 0) > windowMs){
    await env.DB.prepare('INSERT INTO rate (k, window_start, count) VALUES (?,?,1) ON CONFLICT(k) DO UPDATE SET window_start = excluded.window_start, count = 1')
      .bind(key, now).run();
    return true;
  }
  if ((row.count || 0) >= limit) return false;
  await env.DB.prepare('UPDATE rate SET count = count + 1 WHERE k = ?').bind(key).run();
  return true;
}

function randCode(){
  const buf = new Uint8Array(6);
  crypto.getRandomValues(buf);
  let out = '';
  for (let i = 0; i < 6; i++) out += CODE_CHARS[buf[i] % CODE_CHARS.length];
  return out;
}

async function freshCode(env){
  for (let i = 0; i < 8; i++){
    const c = randCode();
    const clash = await env.DB.prepare('SELECT device FROM careers_v2 WHERE code = ?').bind(c).first();
    if (!clash) return c;
  }
  return randCode();
}

function cleanCode(s){
  return String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

// نافذة الجولة: بتقفل بعد ما وقتها يخلص، وبنسيب مهلة قد دورة الـcron عشان اللي بيلعب في آخر لحظة
const GRACE_MS = 10 * 60 * 1000;

export default {
  async fetch(req, env){
    const url = new URL(req.url);
    const path = url.pathname;
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    try {
      if (path === '/api/time') return json({ now: Date.now() });

      const writing = req.method === 'POST';
      const careerRead = path === '/api/career' && req.method === 'GET';
      if ((writing || careerRead) && !fromClient(req)) return json({ error: 'client required' }, 403);
      if (writing || careerRead){
        const ip = String(req.headers.get('cf-connecting-ip') || 'unknown');
        if (!(await underLimit(env, 'ip:' + ip, 240, 60000))) return json({ error: 'too many requests' }, 429);
      }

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
        const round = Number(b.round) || 0;
        const idx = Number(b.idx) || 0;
        if (round < 1 || idx < 0) return json({ error: 'bad fixture' }, 400);
        const comp = await env.DB.prepare('SELECT * FROM comps WHERE id = ?').bind(b.compId).first();
        if (!comp) return json({ error: 'unknown comp' }, 404);
        if (round > comp.total_rounds) return json({ error: 'round out of range' }, 400);
        const due = comp.starts_at + round * comp.round_ms;
        // النتيجة اللي فاتت مش خطأ: بنرد 200 من غير ما نكتب حاجة
        if (round < comp.round) return json({ ok: true, skipped: 'closed', closedAt: due });
        if (Date.now() >= due + GRACE_MS) return json({ ok: true, skipped: 'closed', closedAt: due });
        const existing = await env.DB.prepare('SELECT home, away, hs, "as", by_player FROM fixtures WHERE comp_id = ? AND round = ? AND idx = ?')
          .bind(b.compId, round, idx).first();
        if (existing){
          if (existing.by_player === 1 || (existing.hs !== null && existing.hs !== undefined)){
            return json({ ok: true, skipped: 'recorded' });
          }
          if (existing.home !== b.home || existing.away !== b.away) return json({ ok: true, skipped: 'mismatch' });
        }
        const hs = Math.max(0, Math.min(9, Math.round(Number(b.hs) || 0)));
        const as = Math.max(0, Math.min(9, Math.round(Number(b.as) || 0)));
        await env.DB.prepare(`INSERT INTO fixtures (comp_id, round, idx, home, away, hs, "as", by_player) VALUES (?,?,?,?,?,?,?,1)
          ON CONFLICT(comp_id, round, idx) DO UPDATE SET hs = excluded.hs, "as" = excluded."as", by_player = 1
          WHERE fixtures.by_player = 0 AND fixtures.hs IS NULL`)
          .bind(b.compId, round, idx, b.home, b.away, hs, as).run();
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

      // ---------- الكارير ----------
      // المفتاح الطويل (key) هو كلمة السر الحقيقية، والكود القصير للتنقّل بس (بيتحرق بعد أول استخدام)
      if (path === '/api/career' && req.method === 'POST'){
        const b = await req.json();
        const key = String(b.key || '');
        if (key.length < 16) return json({ error: 'bad key' }, 400);
        if (!(await underLimit(env, 'c:' + key, 200, 3600000))) return json({ error: 'too many saves' }, 429);
        let code = cleanCode(b.code);
        if (code){
          const owner = await env.DB.prepare('SELECT device FROM careers_v2 WHERE code = ?').bind(code).first();
          if (owner && owner.device !== key) code = '';
        }
        if (!code) code = await freshCode(env);
        const prev = await env.DB.prepare('SELECT updated_at, state FROM careers_v2 WHERE device = ?').bind(key).first();
        if (prev){
          await env.DB.prepare('INSERT INTO career_backups (device, updated_at, state) VALUES (?,?,?)')
            .bind(key, prev.updated_at || 0, prev.state || '{}').run();
          await env.DB.prepare('DELETE FROM career_backups WHERE device = ? AND rowid NOT IN (SELECT rowid FROM career_backups WHERE device = ? ORDER BY rowid DESC LIMIT 5)')
            .bind(key, key).run();
        }
        await env.DB.prepare(`INSERT INTO careers_v2 (device, code, updated_at, state) VALUES (?,?,?,?)
          ON CONFLICT(device) DO UPDATE SET updated_at = excluded.updated_at, state = excluded.state, code = COALESCE(careers_v2.code, excluded.code)`)
          .bind(key, code, b.updatedAt || Date.now(), JSON.stringify(b.state || {})).run();
        const saved = await env.DB.prepare('SELECT code FROM careers_v2 WHERE device = ?').bind(key).first();
        return json({ ok: true, code: (saved && saved.code) || code });
      }

      if (path === '/api/career' && req.method === 'GET'){
        const key = String(url.searchParams.get('key') || '');
        const code = cleanCode(url.searchParams.get('code'));
        if (key.length < 16) return json({ error: 'bad key' }, 400);
        let row = await env.DB.prepare('SELECT updated_at, state, code FROM careers_v2 WHERE device = ?').bind(key).first();
        if (!row && code){
          // ترقية الكارير القديم: كان محفوظ بالكود نفسه
          const legacy = await env.DB.prepare('SELECT updated_at, state FROM careers WHERE device = ?').bind(code).first();
          if (legacy){
            let use = code;
            const owner = await env.DB.prepare('SELECT device FROM careers_v2 WHERE code = ?').bind(use).first();
            if (owner) use = await freshCode(env);
            await env.DB.prepare('INSERT INTO careers_v2 (device, code, updated_at, state) VALUES (?,?,?,?) ON CONFLICT(device) DO UPDATE SET code = excluded.code, updated_at = excluded.updated_at, state = excluded.state')
              .bind(key, use, legacy.updated_at || 0, legacy.state || '{}').run();
            row = { updated_at: legacy.updated_at, state: legacy.state, code: use };
          }
        }
        if (!row) return json({ updatedAt: 0, state: null });
        return json({ updatedAt: row.updated_at, state: JSON.parse(row.state), code: row.code || null });
      }

      // الكود بيتستخدم مرة واحدة بس: بننقل نسخة للجهاز الجديد وبنلغي الكود القديم
      if (path === '/api/career/claim' && req.method === 'POST'){
        const b = await req.json();
        const key = String(b.key || '');
        const code = cleanCode(b.code);
        if (key.length < 16) return json({ error: 'bad key' }, 400);
        if (code.length < 6) return json({ error: 'bad code' }, 400);
        if (!(await underLimit(env, 'claim:' + code, 10, 3600000))) return json({ error: 'too many tries' }, 429);
        const row = await env.DB.prepare('SELECT device, updated_at, state FROM careers_v2 WHERE code = ?').bind(code).first();
        if (!row) return json({ error: 'not found' }, 404);
        const newCode = await freshCode(env);
        await env.DB.prepare(`INSERT INTO careers_v2 (device, code, updated_at, state) VALUES (?,?,?,?)
          ON CONFLICT(device) DO UPDATE SET code = excluded.code, updated_at = excluded.updated_at, state = excluded.state`)
          .bind(key, newCode, row.updated_at || 0, row.state || '{}').run();
        await env.DB.prepare('UPDATE careers_v2 SET code = NULL WHERE device = ?').bind(row.device).run();
        return json({ ok: true, code: newCode, updatedAt: row.updated_at || 0, state: JSON.parse(row.state || '{}') });
      }

      // ---------- تحدي بين صاحبين ----------
      if (path === '/api/challenge' && req.method === 'POST'){
        const b = await req.json();
        const ip = String(req.headers.get('cf-connecting-ip') || 'unknown');
        if (!(await underLimit(env, 'ch:' + ip, 20, 3600000))) return json({ error: 'too many challenges' }, 429);
        const home = String(b.home || '').slice(0, 24);
        const away = String(b.away || '').slice(0, 24);
        if (!home || !away) return json({ error: 'need teams' }, 400);
        let code = randCode();
        for (let i = 0; i < 6; i++){
          const clash = await env.DB.prepare('SELECT code FROM challenges WHERE code = ?').bind(code).first();
          if (!clash) break;
          code = randCode();
        }
        const now2 = Date.now();
        await env.DB.prepare(`INSERT INTO challenges (code, seed, home, away, home_name, away_name, created_at, expires_at)
          VALUES (?,?,?,?,?,?,?,?)`)
          .bind(code, Number(b.seed) || 0, home, away, String(b.homeName || home).slice(0, 40), String(b.awayName || away).slice(0, 40), now2, now2 + 7 * 86400000).run();
        return json({ ok: true, code, expiresAt: now2 + 7 * 86400000 });
      }

      if (path === '/api/challenge' && req.method === 'GET'){
        const code = cleanCode(url.searchParams.get('code'));
        if (code.length < 6) return json({ error: 'bad code' }, 400);
        const row = await env.DB.prepare('SELECT * FROM challenges WHERE code = ?').bind(code).first();
        if (!row) return json({ error: 'not found' }, 404);
        if (row.expires_at && Date.now() > row.expires_at) return json({ error: 'expired' }, 410);
        return json({ challenge: {
          code: row.code, seed: row.seed, home: row.home, away: row.away,
          homeName: row.home_name, awayName: row.away_name,
          a: row.a_hs === null ? null : { hs: row.a_hs, as: row.a_as, at: row.a_at },
          b: row.b_hs === null ? null : { hs: row.b_hs, as: row.b_as, at: row.b_at }
        }, now: Date.now() });
      }

      if (path === '/api/challenge/result' && req.method === 'POST'){
        const b = await req.json();
        const code = cleanCode(b.code);
        const slot = b.slot === 'b' ? 'b' : 'a';
        if (code.length < 6) return json({ error: 'bad code' }, 400);
        const hs = Math.max(0, Math.min(9, Math.round(Number(b.hs) || 0)));
        const as = Math.max(0, Math.min(9, Math.round(Number(b.as) || 0)));
        const row = await env.DB.prepare('SELECT * FROM challenges WHERE code = ?').bind(code).first();
        if (!row) return json({ error: 'not found' }, 404);
        if (row.expires_at && Date.now() > row.expires_at) return json({ error: 'expired' }, 410);
        const col = slot === 'a' ? 'a' : 'b';
        const already = row[col + '_hs'];
        if (already !== null && already !== undefined) return json({ ok: true, skipped: 'recorded' });
        await env.DB.prepare(`UPDATE challenges SET ${col}_hs = ?, ${col}_as = ?, ${col}_at = ? WHERE code = ? AND ${col}_hs IS NULL`)
          .bind(hs, as, Date.now(), code).run();
        const after = await env.DB.prepare('SELECT * FROM challenges WHERE code = ?').bind(code).first();
        return json({ ok: true, challenge: {
          code: after.code, home: after.home, away: after.away, homeName: after.home_name, awayName: after.away_name,
          a: after.a_hs === null ? null : { hs: after.a_hs, as: after.a_as, at: after.a_at },
          b: after.b_hs === null ? null : { hs: after.b_hs, as: after.b_as, at: after.b_at }
        } });
      }

      return json({ error: 'not found' }, 404);
    } catch (e){
      return json({ error: String(e && e.message || e) }, 500);
    }
  },
  async scheduled(event, env, ctx){
    ctx.waitUntil((async () => {
      await advanceAll(env);
      // تنضيف عدّاد الطلبات القديم
      try { await env.DB.prepare('DELETE FROM rate WHERE window_start < ?').bind(Date.now() - 86400000).run(); } catch (e){}
    })());
  }
};
