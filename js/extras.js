// حاجات برة الماتش: أكاديمية الشباب، المؤتمر الصحفي، الجمهور والتذاكر، خزانة البطولات، وتحدي اليوم.
import { CLUB_BY_ID } from './data.js';

export function ensure(S){
  S.academy = S.academy || [];
  S.trophies = S.trophies || [];
  if (S.fans == null) S.fans = 60;
  if (S.boardRel == null) S.boardRel = 60;
  S.daily = S.daily || null;
  S.attendance = S.attendance || 0;
  S.ticketIncome = S.ticketIncome || 0;
  return S;
}

export function moneyText(n){
  const m = n / 1000000;
  return (Math.round(m * 10) / 10) + ' مليون جنيه';
}

// ---------- أكاديمية الشباب ----------
const YF = ['زياد','يوسف','مروان','أدهم','سيف','حاتم','مالك','أنس','نور','رامي','بدر','تميم','حمزة','إياد','كريم','طه'];
const YL = ['الشامي','الديب','منصور','الجندي','الطحاوي','الشرقاوي','الهواري','سالم','بدوي','النجار','الزيادي','عبد الرحمن','الشاذلي','قنديل'];

export function youthTick(S){
  ensure(S);
  const grown = [];
  for (const p of S.academy){
    if (p.rating < p.potential){
      p.rating = Math.min(p.potential, p.rating + 1);
      grown.push(p.name);
    }
  }
  let added = null;
  if (S.academy.length < 4 && Math.random() < 0.6){
    const roles = [['GK','حارس'],['DEF','مدافع'],['MID','وسط'],['ATT','مهاجم']];
    const [role, roleLabel] = roles[Math.floor(Math.random() * roles.length)];
    const age = 16 + Math.floor(Math.random() * 4);
    const rating = 57 + Math.floor(Math.random() * 9);
    const potential = Math.min(94, rating + 8 + Math.floor(Math.random() * 14));
    added = {
      id: 'youth-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
      name: YF[Math.floor(Math.random() * YF.length)] + ' ' + YL[Math.floor(Math.random() * YL.length)],
      role, roleLabel, age, rating, potential, number: 0
    };
    S.academy.push(added);
  }
  return { added, grown };
}

export function promoteYouth(S, id){
  ensure(S);
  const i = S.academy.findIndex(p => p.id === id);
  if (i < 0) return { ok: false, msg: 'اللاعب مش في الأكاديمية.' };
  const p = S.academy[i];
  S.squad = S.squad || [];
  S.academy.splice(i, 1);
  S.squad.push({ id: p.id, name: p.name, role: p.role, roleLabel: p.roleLabel, number: S.squad.length + 1, rating: p.rating, stamina: 100, youth: true });
  return { ok: true, msg: `${p.name} طلع من الأكاديمية للفريق الأول بتقييم ${p.rating}.` };
}

export function releaseYouth(S, id){
  ensure(S);
  const i = S.academy.findIndex(p => p.id === id);
  if (i < 0) return { ok: false, msg: 'اللاعب مش في الأكاديمية.' };
  const p = S.academy.splice(i, 1)[0];
  return { ok: true, msg: `سيبت ${p.name} يمشي من الأكاديمية.` };
}

// ---------- المؤتمر الصحفي ----------
export const PRESS = [
  { q: 'إيه رأيك في أداء الفريق النهاردة؟', opts: [
    { t: 'الفريق لعب بشجاعة وأنا فخور بيهم', fans: 6, board: 2, say: 'الجمهور حب الكلام ده، والمدرجات بقت أسخن.' },
    { t: 'في أخطاء ولازم نصلحها بسرعة', fans: -2, board: 5, say: 'المجلس حب إنك صريح، لكن الجمهور مش مبسوط من التشاؤم.' },
    { t: 'الحكم هو اللي ظلمنا', fans: 2, board: -6, say: 'الجمهور ضحك ووافق، لكن المجلس مش بيحب الكلام عن الحكام.' }
  ]},
  { q: 'إيه خطتك للماتش الجاي؟', opts: [
    { t: 'هنلعب على الفوز من أول دقيقة', fans: 5, board: 3, say: 'التصريح الهجومي رفع سقف التوقعات، والجمهور مستني.' },
    { t: 'نقطة نقطة وبنبني على المدى الطويل', fans: -1, board: 4, say: 'المجلس مرتاح للعقلانية، لكن الجمهور عايز وعود أكبر.' },
    { t: 'مش هقول حاجة للخصم', fans: 1, board: 1, say: 'رد هادي، والصحافة كتبت إنك بتخبي أوراقك.' }
  ]},
  { q: 'فيه كلام إن نادي كبير عايز ياخدك، إيه ردك؟', opts: [
    { t: 'أنا مرتاح هنا ومكمل مع الفريق', fans: 8, board: 6, say: 'الجمهور والمجلس ارتاحوا جدًا للوفاء ده.' },
    { t: 'كل مدرب بيحلم بمشروع أكبر', fans: -6, board: -5, say: 'الجمهور زعل، والمجلس بدأ يشك في ولاءك.' },
    { t: 'مش وقته الكلام ده', fans: 2, board: 2, say: 'رد دبلوماسي عدّى على خير.' }
  ]},
  { q: 'الجمهور بيشتم في المدرجات، إيه موقفك؟', opts: [
    { t: 'الجمهور عايز الفوز وده حقه', fans: 6, board: 1, say: 'الجمهور حس إنك فاهمه.' },
    { t: 'مش مقبول وأنا محتاج دعمهم', fans: -4, board: 3, say: 'كلامك اتقرا كإنك بتخاصم المدرجات.' },
    { t: 'أنا مسؤول عن النتيجة بس', fans: 0, board: 2, say: 'رد بارد، والصحافة عدّتها بسرعة.' }
  ]},
  { q: 'فيه لاعيبة كبار على الدكة، ليه؟', opts: [
    { t: 'اللي بيلعب هو اللي يستاهل في التدريب', fans: 3, board: 5, say: 'المجلس حب مبدأ الاستحقاق.' },
    { t: 'محتاج وقت لحد ما يرجعوا لمستواهم', fans: 2, board: 2, say: 'رد متوازن وعدّى.' },
    { t: 'فيه حاجات جوه الفريق مش هقولها', fans: -5, board: -3, say: 'الغموض ده فتح باب الشكوك.' }
  ]},
  { q: 'لو خسرت الماتش الجاي، إيه اللي هيحصل؟', opts: [
    { t: 'مش بفكر في الخسارة قبل الماتش', fans: 4, board: 2, say: 'رد واثق، والجمهور حبه.' },
    { t: 'أنا مسؤول والنتائج هي اللي بتحكم', fans: 1, board: 4, say: 'المجلس قدّر تحملك للمسؤولية.' },
    { t: 'المجلس هو اللي يقرر مستقبلي', fans: -3, board: -4, say: 'الرد ده اتقرا كضعف، والمجلس مش مبسوط.' }
  ]}
];

export function pressQuestions(n = 2){
  const pool = PRESS.slice();
  for (let i = pool.length - 1; i > 0; i--){ const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  return pool.slice(0, n);
}

export function applyPressAnswer(S, opt){
  ensure(S);
  S.fans = Math.max(0, Math.min(100, S.fans + (opt.fans || 0)));
  S.boardRel = Math.max(0, Math.min(100, S.boardRel + (opt.board || 0)));
  return opt.say || 'الرد اتسجل.';
}

// ---------- الجمهور والتذاكر ----------
export function capacityOf(clubId){
  const c = CLUB_BY_ID[clubId];
  if (!c) return 20000;
  const pow = c.att + c.mid + c.def;
  return Math.round((8000 + Math.max(0, pow - 215) * 800) / 500) * 500;
}

export function homeGate(S, clubId, pos, size){
  ensure(S);
  const cap = capacityOf(clubId);
  const mood = (S.fans || 60) / 100;
  let fill = 0.32 + mood * 0.5;
  if (pos && size && pos <= Math.max(2, Math.round(size / 3))) fill += 0.12;
  if (pos && size && pos > size - 3) fill -= 0.12;
  fill = Math.max(0.15, Math.min(0.98, fill * (0.9 + Math.random() * 0.2)));
  const att = Math.round(cap * fill / 100) * 100;
  const income = Math.round(att * 70 / 100000) * 100000;
  S.attendance = att;
  S.ticketIncome = (S.ticketIncome || 0) + income;
  S.budget = (S.budget || 0) + income;
  return { att, cap, income };
}

// ---------- خزانة البطولات ----------
export function addTrophy(S, name, kind, note){
  ensure(S);
  const t = { name, kind: kind || 'بطولة', note: note || '', when: Date.now() };
  S.trophies.push(t);
  return t;
}

export function trophyLine(t){
  return `${t.name}${t.note ? ' — ' + t.note : ''}`;
}

// ---------- تحدي اليوم ----------
export function todayKey(){
  try {
    return new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' });
  } catch(e){ return new Date().toISOString().slice(0, 10); }
}

const DAILY = [
  { id: 'win', text: 'اكسب أي ماتش', reward: 3000000, check: r => r.won },
  { id: 'win2', text: 'اكسب ماتش بفارق هدفين أو أكتر', reward: 4500000, check: r => r.won && r.diff >= 2 },
  { id: 'clean', text: 'اكسب ماتش من غير ما ياخدوا منك هدف', reward: 4500000, check: r => r.won && r.conceded === 0 },
  { id: 'score3', text: 'سجل 3 أهداف في ماتش واحد', reward: 4000000, check: r => r.gf >= 3 },
  { id: 'draw', text: 'اخرج بتعادل أو أحسن في ماتش صعب', reward: 2000000, check: r => r.won || r.drawn }
];

export function ensureDaily(S){
  ensure(S);
  const key = todayKey();
  if (!S.daily || S.daily.key !== key){
    const pick = DAILY[Math.floor(Math.random() * DAILY.length)];
    S.daily = { key, id: pick.id, text: pick.text, reward: pick.reward, done: false };
  }
  return S.daily;
}

export function dailyCheck(S, res){
  const d = ensureDaily(S);
  if (d.done) return null;
  const def = DAILY.find(x => x.id === d.id);
  if (def && def.check(res)){
    d.done = true;
    S.budget = (S.budget || 0) + d.reward;
    return d;
  }
  return null;
}

export function dailyText(S){
  const d = ensureDaily(S);
  return d.done ? `تحدي النهاردة خلص: ${d.text}، وخدت ${moneyText(d.reward)}.` : `تحدي النهاردة: ${d.text}، وجايزته ${moneyText(d.reward)}.`;
}
