// بيانات الأندية واللاعبين — كل حاجة هنا خيالية وما فيهاش أي شعارات أو أسماء حقيقية.
// عشان تزوّد فريق: زوّد عنصر في CLUBS بنفس الشكل.

// الأندية بقت في ملف لوحده عشان تتغيّر بسهولة
import { CLUBS } from './clubs-real.js';
import { NATIONS, NAME_POOLS } from './nations.js';
import { FOREIGN_CLUBS } from './clubs-foreign.js';
import { DIV2_CLUBS } from './clubs-div2.js';
export { CLUBS, NATIONS, FOREIGN_CLUBS, DIV2_CLUBS };

// المنتخبات والأندية الأجنبية بتتسجل مع الأندية عشان محرك الماتش يشتغل بنفس الكود
export const TEAMS = [...CLUBS, ...DIV2_CLUBS, ...FOREIGN_CLUBS, ...NATIONS];
// كل الأندية (مصرية وأجنبية) — للمعارض والسوق والوديات
export const CLUB_TEAMS = [...CLUBS, ...DIV2_CLUBS, ...FOREIGN_CLUBS];

export const STYLE_TEXT = {
  attacking: { name: 'هجومي', note: 'بيلعب هجوم على طول ويسيب مساحات ورا' },
  defensive: { name: 'دفاعي متكتل', note: 'بيقفل ورا وبيصعب عليك التسديد' },
  pressing:   { name: 'ضغط عالي', note: 'بيضغط عليك من أول ما تلمس الكورة' },
  balanced:   { name: 'متوازن', note: 'بيلعب على حسب الماتش' }
};

export function styleOf(id){ return CLUB_BY_ID[id] ? (CLUB_BY_ID[id].style || 'balanced') : 'balanced'; }

export function nickOf(id){ return CLUB_BY_ID[id] ? CLUB_BY_ID[id].nick : ''; }

export const CLUB_BY_ID = Object.fromEntries(TEAMS.map(c => [c.id, c]));

const FIRST = ['كريم','محمود','أحمد','مصطفى','عمرو','حسام','طارق','شادي','يوسف','زياد','رمضان','سيد','علي','هاني','إسلام','محمد','خالد','وليد','نادر','باسم','صابر','عادل','فتحي','منصور','علاء','سامح','أيمن','جابر','نصر','عبده','سعد','رأفت','تامر','شريف','ياسر','مجدي','حسن','إبراهيم','أنس','بلال','معتز','حاتم','عصام','فادي','جمال','سالم','نبيل','رامي','هشام','كريم'];
const LAST = ['عبد الرحمن','السيد','الشريف','حسنين','مصطفى','الجندي','فؤاد','العشري','سليمان','النجار','السقا','عبد الله','الشناوي','مرسي','الحديدي','الشرقاوي','الطيب','غانم','البنا','الزيادي','عبد الحميد','الديب','قنديل','الشامي','الوكيل','صقر','العطار','بدوي','الراوي','الجزار','عرفه','سالم','منسي','الفلاح','أبو زيد','الهواري','الشاذلي','الخولي','درويش','الطحاوي'];

function rng(seed){
  let a = seed >>> 0;
  return function(){
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const POSITIONS = [
  { role:'GK',  count:2, label:'حارس' },
  { role:'DEF', count:5, label:'مدافع' },
  { role:'MID', count:5, label:'وسط' },
  { role:'ATT', count:4, label:'مهاجم' }
];

const usedNames = new Set();
const squadCache = new Map();

// لاعيبة كل نادي بتتولّد بنفس الأسماء كل مرة، وبترتيب ثابت لكل الأندية،
// عشان نفس اللاعب يفضل بنفس الاسم في كل ماتش مهما كان ترتيب الفريقين.
function buildSquad(club){
  const r = rng(1000 + TEAMS.findIndex(c => c.id === club.id) * 977);
  usedNames.clear();
  const pool = club.region ? NAME_POOLS[club.region] || NAME_POOLS.arab : null;
  const players = [];
  let num = 1;
  for (const pos of POSITIONS){
    for (let i = 0; i < pos.count; i++){
      let name = '';
      for (let tries = 0; tries < 40; tries++){
        const F = pool ? pool.first : FIRST, L = pool ? pool.last : LAST;
        const cand = F[Math.floor(r() * F.length)] + ' ' + L[Math.floor(r() * L.length)];
        if (!usedNames.has(cand)){ name = cand; usedNames.add(cand); break; }
      }
      if (!name) name = 'لاعب ' + club.short + ' ' + num;
      const base = pos.role === 'GK' ? club.def : pos.role === 'DEF' ? club.def : pos.role === 'MID' ? club.mid : club.att;
      const rating = Math.max(55, Math.min(92, Math.round(base + (r() * 12 - 6))));
      players.push({ id: club.id + '-p' + num, name, role: pos.role, roleLabel: pos.label, number: num, rating, stamina: 100 });
      num++;
    }
  }
  // أساطير النادي بيدخلوا مع الفريق (أسماء حقيقية، من غير أي ادعاء إنهم لاعيبة حاليين)
  const leg = (club.legends || []).map((l, i) => ({
    id: club.id + '-leg' + i,
    name: l.name,
    role: l.pos,
    roleLabel: (POSITIONS.find(x => x.role === l.pos) || {}).label || 'لاعب',
    number: 90 + i,
    rating: l.rating,
    stamina: 100,
    legend: true
  }));
  // التشكيلة بتتكوّن متوازنة: 2 حارس، 5 دفاع، 5 وسط، 4 هجوم، والأعلى تقييم الأول
  const merged = [...leg, ...players];
  const want = { GK: 2, DEF: 5, MID: 5, ATT: 4 };
  const out = [];
  for (const role of ['GK', 'DEF', 'MID', 'ATT']){
    const pool = merged.filter(p => p.role === role).sort((a, b) => b.rating - a.rating);
    out.push(...pool.slice(0, want[role]));
  }
  return out;
}

// كل فريق بيتبني أول ما يحتاجه بس (أسرع بكتير على الموبايل)
export function squadFor(clubId){
  if (squadCache.has(clubId)) return squadCache.get(clubId) || [];
  const team = TEAMS.find(c => c.id === clubId);
  if (!team) return [];
  const built = buildSquad(team);
  squadCache.set(clubId, built);
  return built;
}

// التشكيل الأساسي: حارس + 4 دفاع + 4 وسط + 2 هجوم
export function startingEleven(clubId){
  const all = squadFor(clubId);
  const pick = (role, n) => all.filter(p => p.role === role).sort((a,b) => b.rating - a.rating).slice(0, n);
  const xi = [...pick('GK',1), ...pick('DEF',4), ...pick('MID',4), ...pick('ATT',2)];
  const bench = all.filter(p => !xi.some(x => x.id === p.id)).sort((a,b) => b.rating - a.rating).slice(0, 5);
  return { xi: xi.map(p => ({...p, stamina: 100})), bench: bench.map(p => ({...p, stamina: 100})) };
}

// نجم الفريق: أعلى لاعب تقييمًا في الهجوم أو الوسط
export function starOf(clubId){
  const all = squadFor(clubId).filter(p => p.role === 'ATT' || p.role === 'MID');
  if (!all.length) return null;
  return all.sort((a, b) => b.rating - a.rating)[0];
}

export function strengthOf(club, part){
  const base = part === 'att' ? club.att : part === 'mid' ? club.mid : club.def;
  return base;
}

// هدف مجلس الإدارة بيتحدد من قوة الفريق
export function isDerby(a, b){
  const ca = CLUB_BY_ID[a], cb = CLUB_BY_ID[b];
  return !!(ca && cb && ca.rival === b && cb.rival === a);
}

export function rivalOf(clubId){
  const c = CLUB_BY_ID[clubId];
  return c ? c.rival : null;
}

export function objectiveFor(clubId){
  const c = CLUB_BY_ID[clubId];
  if (!c) return { id: 'top8', text: 'المركز الثامن أو أحسن' };
  const pow = (c.att + c.mid + c.def) / 3;
  if (pow >= 80) return { id: 'title', text: 'الفوز بلقب الدوري' };
  if (pow >= 77) return { id: 'top4', text: 'المركز الرابع أو أحسن' };
  if (pow >= 74) return { id: 'top8', text: 'المركز الثامن أو أحسن' };
  return { id: 'survive', text: 'الهروب من المراكز التلاتة الأخيرة' };
}

export function objectiveMet(id, pos, size = 12){
  const n = size || 12;
  if (id === 'title') return pos === 1;
  if (id === 'top4') return pos <= Math.max(2, Math.round(n / 3));
  if (id === 'top8') return pos <= Math.max(3, Math.round(n * 0.66));
  return pos <= Math.max(1, n - 3);
}

export const COMPETITIONS = {
  league: { id:'league', name:'الدوري المصري الخيالي', teamCount:12 },
  cup:    { id:'cup',    name:'كأس النيل',             teamCount:8  }
};
