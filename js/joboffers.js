// عروض الأندية الأجنبية: النادي بيجي له بشروط يسمعها، ويقدر يقبل أو يتفاوض أو يرفض.
// كل رقم وكل نتيجة بتتقرا بالصوت.
import { CLUB_BY_ID, FOREIGN_CLUBS, startingEleven, objectiveFor } from './data.js';

export const COUNTRY = {
  real: 'إسبانيا', barca: 'إسبانيا', city: 'إنجلترا', liverpool: 'إنجلترا', bayern: 'ألمانيا',
  psg: 'فرنسا', inter: 'إيطاليا', ajax: 'هولندا', flamengo: 'البرازيل', boca: 'الأرجنتين',
  river: 'الأرجنتين', hilal: 'السعودية', tragy: 'تونس', mazembe: 'الكونغو', urawa: 'اليابان', galatasaray: 'تركيا'
};

const ratingOf = (id) => { const c = CLUB_BY_ID[id]; return c ? (c.att + c.mid + c.def) / 3 : 70; };
export const money = (n) => (Math.round((n / 1000000) * 10) / 10) + ' مليون جنيه';
export const moneyK = (n) => n >= 1000000
  ? (Math.round((n / 1000000) * 10) / 10) + ' مليون جنيه'
  : (Math.round(n / 1000)) + ' ألف جنيه';

export function makeOffer(clubId, seasons, wage, budget, signOn){
  const c = CLUB_BY_ID[clubId];
  return {
    id: 'job-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
    clubId,
    clubName: c ? c.name : clubId,
    country: COUNTRY[clubId] || 'بره مصر',
    seasons: seasons || 2,
    wage: wage || 800000,
    budget: budget || 50000000,
    signOn: signOn || 5000000,
    expectation: objectiveFor(clubId).text,
    negotiated: 0,
    when: Date.now()
  };
}

// فرصة إن عرض يجيله: بيحسب مركزه في الدوري وانتصاراته
export function maybeOffer(S, leaguePos){
  if (!S || !S.clubId || !S.career || S.career.status !== 'manager') return null;
  if ((S.jobOffers || []).length >= 2) return null;
  const isForeign = !!COUNTRY[S.clubId];
  if (isForeign) return null;                       // لو هو أصلًا في نادي أجنبي، مفيش عرض تاني
  const good = (leaguePos && leaguePos <= 5) || (S.wins || 0) >= 4;
  if (!good) return null;
  if (Math.random() > 0.45) return null;
  const myRating = ratingOf(S.clubId);
  const pool = FOREIGN_CLUBS.filter(c => ratingOf(c.id) <= myRating + 6 && ratingOf(c.id) >= myRating - 10);
  if (!pool.length) return null;
  const c = pool[Math.floor(Math.random() * pool.length)];
  const seasons = 2 + Math.floor(Math.random() * 2);
  const wage = Math.round((600000 + ratingOf(c.id) * 9000) / 50000) * 50000;
  const budget = Math.round((30000000 + ratingOf(c.id) * 900000) / 5000000) * 5000000;
  const signOn = Math.round(wage * (3 + Math.random() * 3) / 500000) * 500000;
  const offer = makeOffer(c.id, seasons, wage, budget, signOn);
  S.jobOffers = S.jobOffers || [];
  S.jobOffers.push(offer);
  return offer;
}

export function offerLines(o){
  const c = CLUB_BY_ID[o.clubId] || {};
  return [
    `عرض من ${o.clubName}، ${o.country}.`,
    `الراتب ${moneyK(o.wage)} في الشهر، والعقد ${o.seasons} مواسم، ومكافأة توقيع ${money(o.signOn)}.`,
    `ميزانية الانتقالات ${money(o.budget)}، والهدف المطلوب منك: ${o.expectation}.`,
    `لو قبلت: هتسيب فريقك الحالي، واللاعيبة هيبقوا لاعيبة ${o.clubName}، والدوري والكأس هيبدأوا من أول وجديد، وكل بطولة كسبتها هتفضل في خزانتك.`,
    'تقدر تقبل، أو تتفاوض على راتب أعلى، أو ترفض.'
  ];
}

// قبول: نقل كامل للنادي الجديد
export function accept(S, o){
  const club = CLUB_BY_ID[o.clubId];
  const oldName = CLUB_BY_ID[S.clubId] ? CLUB_BY_ID[S.clubId].name : '';
  S.clubId = o.clubId;
  S.budget = o.budget + o.signOn;
  S.wage = o.wage;
  S.career = { status: 'manager', clubId: o.clubId, seasonsAtClub: 0, contractSeasons: o.seasons, patience: 3, offer: null, offers: [] };
  const base = startingEleven(o.clubId);
  S.squad = [...base.xi, ...base.bench].map(p => ({ ...p, stamina: 100 }));
  S.injuries = {}; S.discipline = {}; S.bids = []; S.unsettled = {};
  S.jobOffers = [];
  S.continental = null; S.confed = null;   // البطولات الدولية بتبدأ من جديد مع النادي الجديد
  S.jobHistory = S.jobHistory || [];
  S.jobHistory.push({ clubId: o.clubId, from: oldName, when: Date.now(), wage: o.wage });
  return [
    `وقّعت مع ${club ? club.name : o.clubName} في ${o.country}.`,
    `عقدك ${o.seasons} مواسم، راتبك ${moneyK(o.wage)} في الشهر، وميزانيتك بقت ${money(S.budget)}.`,
    `الهدف: ${o.expectation}. الدوري والكأس هيبدأوا من أول وجديد مع الفريق الجديد.`
  ];
}

// تفاوض: بيحاول يرفع الراتب والمكافأة
export function negotiate(S, o){
  if (o.negotiated >= 2){
    return { ok: false, lines: ['النادي مش هيقبل تفاوض تاني. العرض زي ما هو، اقبل أو ارفض.'] };
  }
  o.negotiated = (o.negotiated || 0) + 1;
  const pos = S.league ? 1 : 3;
  const chance = 0.55 - (o.negotiated - 1) * 0.2;
  if (Math.random() < chance){
    const oldWage = o.wage;
    o.wage = Math.round(o.wage * 1.18 / 50000) * 50000;
    o.signOn = Math.round(o.signOn * 1.3 / 500000) * 500000;
    return { ok: true, lines: [
      `النادي وافق على التفاوض. الراتب طلع من ${moneyK(oldWage)} لـ${moneyK(o.wage)} في الشهر، ومكافأة التوقيع بقت ${money(o.signOn)}.`,
      'العرض محدّث. تقدر تقبل، أو تحاول تفاوض تاني، أو ترفض.'
    ] };
  }
  return { ok: false, lines: [
    `النادي قال ده آخر عرض: ${moneyK(o.wage)} في الشهر و${money(o.signOn)} توقيع. مفيش زيادة تانية.`,
    'تقدر تقبل أو ترفض.'
  ] };
}

export function refuse(S, o){
  S.jobOffers = (S.jobOffers || []).filter(x => x.id !== o.id);
  const lines = [`رفضت عرض ${o.clubName}. النادي سحب العرض، ومش هييجي تاني بنفس الشروط.`];
  if (S.career){ S.career.patience = Math.min(3, (S.career.patience || 3) + 1); lines.push('مجلس إدارتك ارتاح إنك فضلت، وصبره عليك زاد.'); }
  return lines;
}
