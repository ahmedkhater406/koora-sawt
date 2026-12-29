// مجلس الإدارة: بيطلب مطالب للموسم، وبيتابع، وبيقول عواقبها بوضوح.
import { CLUB_BY_ID, objectiveFor } from './data.js';
import { tableFor } from './league.js';

export function ensure(S){
  if (!S.board){
    S.board = {
      season: (S.seasons ? S.seasons.length : 0) + 1,
      demands: build(S),
      status: 'active',
      warnings: 0,
      log: [],
      lastTickRound: 0
    };
  }
  S.board.signings = S.board.signings || 0;
  S.board.youth = S.board.youth || 0;
  return S.board;
}

function build(S){
  const obj = objectiveFor(S.clubId);
  const strong = ['title', 'top4'].includes(obj.id);
  return {
    league: { id: obj.id, text: obj.text },
    cup: { text: strong ? 'الوصول لنصف نهائي الكأس على الأقل' : 'الوصول لربع نهائي الكأس على الأقل', need: strong ? 2 : 1 },
    signing: { text: 'التعاقد مع لاعب جديد للسوق', need: 1 },
    youth: { text: 'تصعيد موهبة واحدة من الأكاديمية', need: 1 }
  };
}

export function demandsLines(S){
  const b = ensure(S);
  return [
    `مطالب مجلس الإدارة للموسم: الدوري — ${b.demands.league.text}.`,
    `الكأس — ${b.demands.cup.text}.`,
    `${b.demands.signing.text}، و${b.demands.youth.text}.`,
    'لو نفّذت المطالب: مكافأة على الميزانية وتجديد ثقة. لو قصّرت: خصم من الميزانية، وصبر المجلس بيقل، ولو كررتها ممكن يقيلك.'
  ];
}

function cupStageReached(S){
  const cup = S.cup;
  if (!cup) return 0;
  const order = ['دور الـ16', 'ربع النهائي', 'نصف النهائي', 'النهائي', 'البطل'];
  const stage = cup.stage || '';
  const idx = order.findIndex(x => String(stage).includes(x));
  if (cup.done && cup.champion === S.clubId) return 4;
  return idx < 0 ? 0 : idx;
}

export function progress(S){
  const b = ensure(S);
  const t = S.league ? tableFor(S.league) : [];
  const pos = t.findIndex(r => r.id === S.clubId) + 1;
  const size = t.length || 12;
  const met = {
    league: pos ? metObjective(b.demands.league.id, pos, size) : false,
    cup: cupStageReached(S) >= (b.demands.cup.need || 1),
    signing: (b.signings || 0) >= 1,
    youth: (b.youth || 0) >= 1
  };
  return { pos, size, met, done: met.league && met.cup && met.signing && met.youth };
}

function metObjective(id, pos, size){
  if (id === 'title') return pos === 1;
  if (id === 'top4') return pos <= 4;
  if (id === 'top8') return pos <= 8;
  return pos <= Math.max(1, size - 3);
}

export function statusLines(S){
  const b = ensure(S);
  const p = progress(S);
  const mark = (ok) => ok ? 'تم' : 'لسه';
  return [
    `مطالب المجلس: الدوري ${mark(p.met.league)}${p.pos ? ` (أنت ${p.pos} من ${p.size})` : ''}، الكأس ${mark(p.met.cup)}، التعاقد ${mark(p.met.signing)}، الأكاديمية ${mark(p.met.youth)}.`,
    `تحذيرات المجلس: ${b.warnings} من 3.`
  ];
}

// بيتنادى مع كل جولة: تحذير لو النتايج وحشة، ومكافأة/عقاب في آخر الموسم
export function tick(S){
  const b = ensure(S);
  const out = [];
  const p = progress(S);
  const round = S.league ? S.league.round : 0;
  const total = S.league ? S.league.totalRounds : 0;
  if (round === b.lastTickRound) return out;
  b.lastTickRound = round;

  if (p.done && b.status === 'active'){
    b.status = 'met';
    S.budget = (S.budget || 0) + 15000000;
    if (S.career){ S.career.patience = 3; S.career.contractSeasons = (S.career.contractSeasons || 1) + 1; }
    b.log.push({ when: Date.now(), what: 'met' });
    out.push('مجلس الإدارة راضي: نفّذت كل مطالب الموسم. مكافأة 15 مليون جنيه على الميزانية، وصبر المجلس رجع كامل، وعقدك اتجدد موسم زيادة.');
    return out;
  }

  const left = total ? total - round + 1 : 99;
  const behind = !p.met.league && p.pos > 0 && left <= 3;
  if (behind){
    b.warnings++;
    b.log.push({ when: Date.now(), what: 'warn', round });
    if (b.warnings >= 3){
      b.status = 'missed';
      S.budget = Math.max(0, (S.budget || 0) - 10000000);
      if (S.career) S.career.patience = Math.max(0, (S.career.patience || 3) - 2);
      out.push('مجلس الإدارة بلغ آخره: 3 تحذيرات. خصم 10 مليون من الميزانية، وصبر المجلس نزل لـ' + ((S.career && S.career.patience) || 0) + ' من 3. لو كررتها الموسم الجاي ممكن يقيلك.');
    } else {
      out.push(`تحذير من مجلس الإدارة (${b.warnings} من 3): أنت ${p.pos} والدوري فاضل ${left} جولة، والهدف ${b.demands.league.text}. لو ما اتعدلتش، خصم 10 مليون وصبر المجلس هيقل.`);
    }
  }
  return out;
}

export function onSigning(S){ ensure(S).signings = (ensure(S).signings || 0) + 1; }
export function onYouth(S){ ensure(S).youth = (ensure(S).youth || 0) + 1; }

export function resetForNewSeason(S){
  S.board = { season: (S.seasons ? S.seasons.length : 0) + 1, demands: build(S), status: 'active', warnings: 0, log: [], lastTickRound: 0, signings: 0, youth: 0 };
  return S.board;
}

export function demandText(S){
  const b = ensure(S);
  return `الدوري: ${b.demands.league.text}. الكأس: ${b.demands.cup.text}.`;
}
