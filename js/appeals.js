// استئنافات: لو كسبت ديربي بفارق كبير، جمهور الخصم بيهيج وممكن يقدّم استئناف لإعادة الماتش.
// ولو اتغلبت بفارق كبير، ناديك هو اللي بيستأنف. الاستئناف سلسلة بتتسمع: الشكوى، الجلسة، والقرار.
import { CLUB_BY_ID } from './data.js';

const now = () => Date.now();
export const nameOf = (id) => (CLUB_BY_ID[id] ? CLUB_BY_ID[id].name : id);

export function ensure(S){
  S.appeals = S.appeals || [];
  return S;
}

// بعد الماتش: نشوف لو فيه سبب لاستئناف
export function maybeFile(S, info){
  ensure(S);
  const margin = Math.abs((info.gf || 0) - (info.conceded || 0));
  if (!info.derby || margin < 3) return null;
  const byMine = (info.conceded || 0) > (info.gf || 0);        // اتغلب بفارق كبير
  const appeal = {
    id: 'ap-' + now(),
    by: byMine ? 'mine' : 'them',
    clubId: byMine ? S.clubId : info.oppId,
    reason: byMine
      ? 'خسارة بفارق كبير في الديربي، ومجلس الإدارة شايف إن فيه أخطاء تحكيم'
      : 'خسارة ثقيلة في الديربي، وجمهور الخصم بيهيج وبيطالب بإعادة الماتش',
    margin, when: now(),
    status: 'filed',
    fixture: info.fixture ? { round: info.fixture.round, home: info.fixture.home, away: info.fixture.away } : null,
    mode: info.mode || null,
    gf: info.gf, conceded: info.conceded
  };
  S.appeals.push(appeal);
  return appeal;
}

export function filingLines(S, a){
  if (!a) return [];
  const club = nameOf(a.clubId);
  if (a.by === 'them'){
    return [
      `بعد الفوز الكبير في الديربي، جمهور ${club} بيهيج و${club} قدّم استئناف لإعادة الماتش.`,
      `السبب اللي قالوه: ${a.reason}.`,
      'الاستئناف دلوقتي في الجلسة، والقرار هيطلع بعد الجولة الجاية. لو اتقبل، الماتش هيتعاد.'
    ];
  }
  return [
    `الخسارة الثقيلة في الديربي ولّعت الدنيا. مجلس إدارة ${club} قدّم استئناف لإعادة الماتش.`,
    `السبب: ${a.reason}.`,
    'القرار هيطلع بعد الجولة الجاية. لو اتقبل، الماتش هيتعاد وتقدر تعوّض.'
  ];
}

// بيتنادى مع كل جولة: بيحسم الاستئنافات المفتوحة
export function tick(S){
  ensure(S);
  const out = [];
  for (const a of S.appeals){
    if (a.status !== 'filed') continue;
    const r = Math.random();
    if (r < 0.3){
      a.status = 'upheld';
      a.decision = 'اتقبل الاستئناف';
      out.push(`قرار لجنة الاستئناف في شكوى ${nameOf(a.clubId)}: اتقبل. الماتش هيتعاد في الجولة الجاية، والنتيجة القديمة اتلغت.`);
      if (a.by === 'them'){
        S.fans = Math.max(0, (S.fans || 60) - 8);
        out.push('جمهورك زعلان من القرار، ومزاجه نزل.');
      } else {
        S.fans = Math.min(100, (S.fans || 60) + 5);
        S.boardRel = Math.min(100, (S.boardRel || 50) + 4);
        out.push('جمهورك فرحان إن النادي دافع عن الفريق، والمجلس مرتاح.');
      }
    } else {
      a.status = 'rejected';
      a.decision = 'الاستئناف اترفض';
      out.push(`قرار لجنة الاستئناف في شكوى ${nameOf(a.clubId)}: اترفض. النتيجة ثابتة زي ما هي.`);
      if (a.by === 'them') S.fans = Math.min(100, (S.fans || 60) + 4);
      else S.boardRel = Math.max(0, (S.boardRel || 50) - 3);
    }
    a.decidedAt = now();
  }
  return out;
}

export function lines(S){
  ensure(S);
  if (!S.appeals.length) return ['مفيش استئنافات مفتوحة.'];
  return S.appeals.slice(-3).map(a => `${nameOf(a.clubId)}: ${a.reason} — ${a.decision || 'في انتظار القرار'}.`);
}

export function openCount(S){
  ensure(S);
  return S.appeals.filter(a => a.status === 'filed').length;
}
