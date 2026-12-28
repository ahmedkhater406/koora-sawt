// محاكاة ثابتة: نفس البطولة بنفس البذرة بتطلع نفس النتايج دايمًا،
// عشان البطولة تفضل ماشية صح حتى لو اللعبة كانت مقفولة أيام.
import { CLUB_BY_ID } from './data.js';

export function hashStr(s){
  let h = 2166136261;
  const str = String(s);
  for (let i = 0; i < str.length; i++){ h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

export function mulberry32(a){
  let x = a >>> 0;
  return function(){
    x = (x + 0x6D2B79F5) >>> 0;
    let t = Math.imul(x ^ (x >>> 15), 1 | x);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function fixtureSeed(seed, round, idx, homeId, awayId){
  return hashStr(`${seed || 0}|${round || 0}|${idx || 0}|${homeId || ''}|${awayId || ''}`);
}

function pois(rnd, lam){
  const L = Math.exp(-lam);
  let k = 0, p = 1;
  do { k++; p *= rnd(); } while (p > L && k < 12);
  return k - 1;
}

// نفس نتيجة الماتش مهما كان الوقت أو الجهاز
export function detSim(seed, round, idx, homeId, awayId){
  const h = CLUB_BY_ID[homeId], a = CLUB_BY_ID[awayId];
  if (!h || !a) return { home: 0, away: 0 };
  const rnd = mulberry32(fixtureSeed(seed, round, idx, homeId, awayId));
  const hPow = (h.att + h.mid) / 2 + 4;
  const aPow = (a.att + a.mid) / 2;
  const hExp = Math.max(0.2, 1.35 * Math.pow(hPow / Math.max(30, a.def), 1.9));
  const aExp = Math.max(0.2, 1.1 * Math.pow(aPow / Math.max(30, h.def), 1.9));
  return { home: Math.min(6, pois(rnd, hExp)), away: Math.min(6, pois(rnd, aExp)) };
}
