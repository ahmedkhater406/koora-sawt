// بيانات الأندية واللاعبين — كل حاجة هنا خيالية وما فيهاش أي شعارات أو أسماء حقيقية.
// عشان تزوّد فريق: زوّد عنصر في CLUBS بنفس الشكل.

export const CLUBS = [
  { id:'nile', identity:'ملعبهم على النيل، وجمهورهم بيحب اللعب الجميل.', chant:'drums', style:'balanced', nick:'التماسيح',    name:'نادي النيل',      short:'النيل',    city:'القاهرة',   stadium:'ملعب النيل الكبير', rival:'sokoor', coach:'كابتن رفعت الديب', att:82, mid:80, def:78 },
  { id:'sokoor', identity:'جمهورهم متعصب، وأي كورة قدام المرمى بتولع المدرجات.', chant:'horns', style:'attacking', nick:'الصقور',  name:'نادي الصقور',     short:'الصقور',   city:'الجيزة',    stadium:'استاد الصقور',      rival:'nile', coach:'كابتن عادل الششتاوي', att:85, mid:78, def:74 },
  { id:'faraena', identity:'ملعبهم اسمه الكرنك، وأرضيتهم سريعة وبتحب الكورة على الأرض.', chant:'clap', style:'balanced', nick:'الفراعنة', name:'نادي الفراعنة',   short:'الفراعنة', city:'الأقصر',    stadium:'ملعب الكرنك',       rival:'osood', coach:'كابتن مصطفى الحكيم', att:76, mid:84, def:80 },
  { id:'osood', identity:'دفاعهم صخرة، وبيقتلوا الماتشات من غير ما يستعجلوا.', chant:'drums', style:'defensive', nick:'الأسود',   name:'نادي الأسود',     short:'الأسود',   city:'الإسماعيلية', stadium:'استاد الأسود',    rival:'faraena', coach:'كابتن سمير الجمل', att:79, mid:81, def:82 },
  { id:'nosoor', identity:'بيحبوا الهجمات المرتدة، وبيستنوا غلطة واحدة.', chant:'whistle', style:'pressing', nick:'النسور',  name:'نادي النسور',     short:'النسور',   city:'بورسعيد',   stadium:'ملعب النسور',       rival:'mawg', coach:'كابتن لطفي الشرقاوي', att:80, mid:77, def:76 },
  { id:'mawg', identity:'ملعبهم جنب البحر، والهوا بيأثر على الكرات الطويلة.', chant:'clap', style:'defensive', nick:'الموج',    name:'نادي الموج',      short:'الموج',    city:'الإسكندرية', stadium:'استاد الموج',      rival:'nosoor', coach:'كابتن حسام البحري', att:74, mid:79, def:83 },
  { id:'sahra', identity:'ملعبهم في الصحرا، وأرضيته بطيئة وبتتعب أي فريق.', chant:'drums', style:'defensive', nick:'الصحراء',   name:'نادي الصحراء',    short:'الصحراء',  city:'أسيوط',     stadium:'ملعب الصحراء',      rival:'bahar', coach:'كابتن جابر الصعيدي', att:72, mid:75, def:80 },
  { id:'bahar', identity:'جمهورهم صيادين، وبيشجعوا لحد آخر دقيقة.', chant:'horns', style:'balanced', nick:'البحارة',   name:'نادي البحر',      short:'البحر',    city:'دمياط',     stadium:'استاد البحر',       rival:'sahra', coach:'كابتن نبيل الملاح', att:78, mid:76, def:79 },
  { id:'gabal', identity:'ملعبهم في الجبل، والجمهور بيهدد أي حد بينزل عندهم.', chant:'drums', style:'defensive', nick:'الجبال',   name:'نادي الجبل',      short:'الجبل',    city:'المنيا',    stadium:'ملعب الجبل',        rival:'nakhl', coach:'كابتن سيد الجبلاوي', att:70, mid:73, def:81 },
  { id:'nakhl', identity:'فريق صاعد، وبيحاربوا على كل كورة كأنها الأخيرة.', chant:'clap', style:'pressing', nick:'النخيل',   name:'نادي النخيل',     short:'النخيل',   city:'الوادي الجديد', stadium:'استاد النخيل',   rival:'gabal', coach:'كابتن ربيع الواحاتي', att:75, mid:74, def:75 },
  { id:'shallal', identity:'ملعبهم جنب الشلال، وبيحبوا اللعب السريع على الأطراف.', chant:'whistle', style:'attacking', nick:'الشلال', name:'نادي الشلال',     short:'الشلال',   city:'أسوان',     stadium:'ملعب الشلال',       rival:'nogon', coach:'كابتن أنور النوبي', att:73, mid:78, def:77 },
  { id:'nogon', identity:'فريق شباب، وبيجروا طول الماتش من غير ما يقفوا.', chant:'horns', style:'attacking', nick:'النجوم',   name:'نادي النجوم',     short:'النجوم',   city:'طنطا',      stadium:'استاد النجوم',      rival:'shallal', coach:'كابتن فتحي طنطاوي', att:81, mid:75, def:73 }
];

export const STYLE_TEXT = {
  attacking: { name: 'هجومي', note: 'بيلعب هجوم على طول ويسيب مساحات ورا' },
  defensive: { name: 'دفاعي متكتل', note: 'بيقفل ورا وبيصعب عليك التسديد' },
  pressing:   { name: 'ضغط عالي', note: 'بيضغط عليك من أول ما تلمس الكورة' },
  balanced:   { name: 'متوازن', note: 'بيلعب على حسب الماتش' }
};

export function styleOf(id){ return CLUB_BY_ID[id] ? (CLUB_BY_ID[id].style || 'balanced') : 'balanced'; }

export function nickOf(id){ return CLUB_BY_ID[id] ? CLUB_BY_ID[id].nick : ''; }

export const CLUB_BY_ID = Object.fromEntries(CLUBS.map(c => [c.id, c]));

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
  const r = rng(1000 + CLUBS.findIndex(c => c.id === club.id) * 977);
  const players = [];
  let num = 1;
  for (const pos of POSITIONS){
    for (let i = 0; i < pos.count; i++){
      let name = '';
      for (let tries = 0; tries < 40; tries++){
        const cand = FIRST[Math.floor(r() * FIRST.length)] + ' ' + LAST[Math.floor(r() * LAST.length)];
        if (!usedNames.has(cand)){ name = cand; usedNames.add(cand); break; }
      }
      if (!name) name = 'لاعب ' + club.short + ' ' + num;
      const base = pos.role === 'GK' ? club.def : pos.role === 'DEF' ? club.def : pos.role === 'MID' ? club.mid : club.att;
      const rating = Math.max(55, Math.min(92, Math.round(base + (r() * 12 - 6))));
      players.push({ id: club.id + '-p' + num, name, role: pos.role, roleLabel: pos.label, number: num, rating, stamina: 100 });
      num++;
    }
  }
  return players;
}

export function squadFor(clubId){
  if (!squadCache.size){
    usedNames.clear();
    for (const c of CLUBS) squadCache.set(c.id, buildSquad(c));
  }
  return squadCache.get(clubId) || [];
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
