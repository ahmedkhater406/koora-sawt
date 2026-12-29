// بعد كل ماتش: مجلس الإدارة بيجتمع، وبياخد قرارات وبيحط قرارات قدامك.
// كل قرار ليه سبب ونتيجة بتتقال، والخطوة الجاية بتطلع من الاجتماع.
export const money = (n) => (Math.round((n / 1000000) * 10) / 10) + ' مليون جنيه';

export function ensure(S){
  S.boardLog = S.boardLog || [];
  S.restFlag = S.restFlag || false;
  return S;
}

function leaguePos(S){
  if (!S.league) return 0;
  const rows = (S.league.fixtures || []);
  return 0; // بيتحسب برّه لو محتاجينه
}

// قرارات المجلس من غير سؤال: سبب + نتيجة
export function autoDecision(S, ctx){
  ensure(S);
  const out = [];
  const career = S.career || {};
  const injuries = Object.keys(S.injuries || {}).length;
  const lowBudget = (S.budget || 0) < 5000000;

  if (career.status === 'manager' && (career.contractSeasons || 0) <= 1 && ctx.won){
    career.contractSeasons = (career.contractSeasons || 0) + 1;
    S.boardRel = Math.min(100, (S.boardRel || 50) + 5);
    out.push({
      kind: 'renew',
      text: `المجلس قرر يجدّد عقدك موسم زيادة بعد النتيجة دي. السبب: النتايج عاجباهم وعقدك كان قرب يخلص. النتيجة: عقدك بقى ${career.contractSeasons} مواسم، وعلاقتك بالمجلس زادت.`
    });
  }
  if (injuries >= 3){
    S.restFlag = true;
    out.push({
      kind: 'rest',
      text: `المجلس قرر إن الفريق يرتاح الأسبوع ده. السبب: ${injuries} مصابين في الفريق. النتيجة: اللاعيبة هترتاح، والإصابات هتخف أسرع، بس مش هيكون فيه تدريب إضافي.`
    });
  } else if (lowBudget){
    out.push({
      kind: 'money',
      text: 'المجلس حذّر من الميزانية. السبب: الميزانية بقت أقل من 5 مليون. النتيجة: لازم تبيع لاعب أو تقلل الرواتب، وإلا المجلس هيخصم من ميزانية الانتقالات.'
    });
  }
  S.boardLog.push({ when: Date.now(), items: out.map(o => o.kind) });
  if (S.boardLog.length > 20) S.boardLog = S.boardLog.slice(-20);
  return out;
}

// قرارات بيسأله فيها: بيرجع خيارات، وكل خيار له نتيجة
export function question(S, ctx){
  ensure(S);
  if (ctx.lost && (S.boardRel || 50) < 45){
    return {
      id: 'pressure',
      q: 'المجلس مش مرتاح للخسارة ومحتاج رد منك. إيه قرارك؟',
      opts: [
        { id: 'train', label: 'تدريب إضافي بكرة', note: 'الفريق هيتدرب زيادة، والتقييم هيعلى في الماتش الجاي، بس اللياقة هتنزل شوية' },
        { id: 'rest', label: 'راحة يومين', note: 'اللياقة هترجع والإصابات هتخف، بس مش هيبقى فيه تحسن فني' },
        { id: 'promise', label: 'أوعد المجلس بنتيجة في الماتش الجاي', note: 'لو كسبت، علاقتك بيه هتتحسن جدًا؛ لو خسرت، هيخصم من ميزانيتك' }
      ]
    };
  }
  if (ctx.won && (S.fans || 60) > 70){
    return {
      id: 'momentum',
      q: 'الجمهور مبسوط والمجلس عايز يستغل الزخم. إيه قرارك؟',
      opts: [
        { id: 'train', label: 'تدريب إضافي على الهجوم', note: 'هجوم أقوى في الماتش الجاي' },
        { id: 'rest', label: 'راحة للاعيبة الأساسية', note: 'لياقة أحسن وإصابات أقل' },
        { id: 'market', label: 'اطلب فلوس للسوق', note: 'المجلس ممكن يوافق ويزوّد ميزانيتك 10 مليون' }
      ]
    };
  }
  return {
    id: 'routine',
    q: 'المجلس بيسأل: إيه أولويتك قبل الماتش الجاي؟',
    opts: [
      { id: 'train', label: 'تدريب', note: 'تحسن فني بسيط في الماتش الجاي' },
      { id: 'rest', label: 'راحة', note: 'لياقة وإصابات أحسن' },
      { id: 'market', label: 'سوق الانتقالات', note: 'ممكن تاخد ميزانية إضافية' }
    ]
  };
}

export function applyChoice(S, choiceId){
  ensure(S);
  const out = [];
  if (choiceId === 'train'){
    S.trainingBoost = 1.5;
    S.restFlag = false;
    out.push('قرارك: تدريب إضافي. الفريق هيدخل الماتش الجاي بتقييم أعلى، واللياقة هتنزل شوية.');
  } else if (choiceId === 'rest'){
    S.restFlag = true;
    out.push('قرارك: راحة. اللياقة هترجع والإصابات هتخف، ومفيش تحسن فني في الماتش الجاي.');
  } else if (choiceId === 'market'){
    if (Math.random() < 0.6){
      S.budget = (S.budget || 0) + 10000000;
      out.push(`المجلس وافق وزوّد ميزانية الانتقالات 10 مليون. ميزانيتك بقت ${money(S.budget)}.`);
    } else {
      out.push('المجلس رفض زيادة الميزانية. قال إن الرواتب والالتزامات كفاية.');
    }
  } else if (choiceId === 'promise'){
    S.boardPromise = { when: Date.now(), keep: false };
    out.push('وعدت المجلس بنتيجة في الماتش الجاي. لو كسبت، علاقتك بيه هتتحسن؛ لو خسرت، هيخصم من ميزانيتك.');
  }
  return out;
}

export function settlePromise(S, won){
  ensure(S);
  if (!S.boardPromise || S.boardPromise.keep) return [];
  const out = [];
  if (won){
    S.boardRel = Math.min(100, (S.boardRel || 50) + 10);
    S.boardPromise.keep = true;
    out.push('وفيت بوعدك للمجلس، وعلاقتك بيه اتحسنت.');
  } else {
    S.budget = Math.max(0, (S.budget || 0) - 5000000);
    S.boardRel = Math.max(0, (S.boardRel || 50) - 8);
    S.boardPromise.keep = true;
    out.push('ما وفيتش بوعدك، والمجلس خصم 5 مليون من الميزانية.');
  }
  return out;
}

// ملخص تقييمات اللاعيبة بعد الماتش: الأحسن والأسوأ بالأرقام
export function ratingsLines(side){
  if (!side || !side.xi) return [];
  const rows = side.xi.map(p => ({ name: p.name, rating: Math.round(p.rating || 0) })).sort((a, b) => b.rating - a.rating);
  if (!rows.length) return [];
  const best = rows.slice(0, 3).map(r => `${r.name} ${r.rating}`);
  const worst = rows.slice(-1)[0];
  return [
    `أحسن 3 في الماتش: ${best.join('، ')}.`,
    `أقل تقييم: ${worst.name} بـ${worst.rating}.`
  ];
}

// الخطوة الجاية من الاجتماع
export function nextStepLines(S, ctx){
  const out = [];
  if (S.restFlag) out.push('الخطوة الجاية: راحة. مفيش تدريب، والفريق بيرجع لياقته.');
  else if (S.trainingBoost) out.push('الخطوة الجاية: تدريب. الفريق هيدخل الماتش الجاي جاهز.');
  else out.push('الخطوة الجاية: الماتش الجاي زي ما هو.');
  if (ctx && ctx.nextName) out.push(`الماتش الجاي: ${ctx.nextName}.`);
  return out;
}
