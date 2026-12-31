// ضغط الموسم: جمهور، مجلس، فلوس، وإقالة. كل رقم هنا بيتحرك بعد كل ماتش وبيتقال بالصوت.
export function ensure(S){
  if (!S.pressure) S.pressure = { fans: S.fans != null ? S.fans : 60, board: S.boardRel != null ? S.boardRel : 60, streak: 0, sackRisk: 0, warned: 0, log: [] };
  const p = S.pressure;
  if (p.fans == null) p.fans = S.fans != null ? S.fans : 60;
  if (p.board == null) p.board = S.boardRel != null ? S.boardRel : 60;
  if (p.streak == null) p.streak = 0;
  if (p.sackRisk == null) p.sackRisk = 0;
  if (p.warned == null) p.warned = 0;
  if (!Array.isArray(p.log)) p.log = [];
  return p;
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// بيتنادى بعد كل ماتش: بيحدّث الأرقام ويرجّع السطور اللي تتقال
export function postMatch(S, r){
  const p = ensure(S);
  const won = !!r.won, drew = !!r.drew;
  const diff = (r.gf || 0) - (r.ga || 0);
  const before = { fans: p.fans, board: p.board, money: S.money || 0 };

  let fansDelta = won ? 6 : drew ? 1 : -7;
  if (won && diff >= 3) fansDelta += 4;
  if (!won && diff <= -3) fansDelta -= 5;
  if (r.derby) fansDelta = Math.round(fansDelta * 1.5);
  p.fans = clamp(p.fans + fansDelta, 0, 100);

  let boardDelta = won ? 5 : drew ? 0 : -6;
  if (r.title || r.cupWin) boardDelta += 6;
  p.board = clamp(p.board + boardDelta, 0, 100);
  S.fans = p.fans; S.boardRel = p.board;

  p.streak = won ? Math.max(0, p.streak) + 1 : drew ? 0 : Math.min(0, p.streak) - 1;

  // الفلوس: إيراد + جايزة - مرتبات
  const income = (r.gate || 0) + (r.prize || 0);
  const wages = r.wages || 0;
  S.money = Math.max(0, (S.money || 0) + income - wages);
  const net = income - wages;

  // خطر الإقالة: جمهور زعلان + صبر مجلس فاضي + نتايج وحشة
  const patience = (S.career && S.career.patience != null) ? S.career.patience : 3;
  let risk = (60 - p.fans) * 0.45 + (3 - patience) * 14 + (p.streak < 0 ? Math.min(30, -p.streak * 9) : 0);
  if (r.objectiveBehind) risk += 10;
  p.sackRisk = clamp(Math.round(risk), 0, 100);

  const lines = [];
  lines.push(`الجمهور: ${p.fans} من 100${fansDelta > 0 ? '، وطلع' : fansDelta < 0 ? '، ونزل' : '، زي ما هو'}.`);
  lines.push(`مجلس الإدارة: ${p.board} من 100، وصبره ${patience} من 3.`);
  if (net !== 0) lines.push(`الفلوس: دخل ${moneyText(income)} وخرج ${moneyText(wages)}، يعني ${net >= 0 ? 'زيادة' : 'نقص'} ${moneyText(Math.abs(net))}. الميزانية بقت ${moneyText(S.money)}.`);
  if (p.sackRisk >= 70) lines.push(`الضغط عليك عالي: خطر الإقالة ${p.sackRisk} من 100. محتاج نتايج على طول.`);
  else if (p.sackRisk >= 45) lines.push(`فيه ضغط متوسط: خطر الإقالة ${p.sackRisk} من 100.`);

  // إقالة حقيقية
  if (p.sackRisk >= 92 && S.career && S.career.status === 'manager'){
    const clubName = S.clubId || '';
    S.career.status = 'free';
    S.career.offers = null;
    S.pressureFired = { club: clubName, at: Date.now() };
    S.clubId = null;
    S.match = null;
    lines.push('مجلس الإدارة قرر يقيلك. العقد اتفسخ، وإنت دلوقتي مدرب من غير نادي. العروض اللي جاية هتوصلك في شاشة مجلس الإدارة.');
  }
  p.log.push({ at: Date.now(), fans: p.fans, board: p.board, risk: p.sackRisk });
  if (p.log.length > 20) p.log.shift();
  return { lines, fans: p.fans, board: p.board, risk: p.sackRisk, net, fired: p.sackRisk >= 92 };
}

export function moneyText(v){
  const n = Math.round(Number(v) || 0);
  if (Math.abs(n) >= 1000000) return (Math.round(n / 100000) / 10) + ' مليون جنيه';
  if (Math.abs(n) >= 1000) return Math.round(n / 1000) + ' ألف جنيه';
  return n + ' جنيه';
}

export function statusLines(S){
  const p = ensure(S);
  const out = [];
  out.push(`حالة الموسم. الجمهور ${p.fans} من 100، ومجلس الإدارة ${p.board} من 100، وصبره ${(S.career && S.career.patience != null) ? S.career.patience : 3} من 3.`);
  out.push(`الميزانية ${moneyText(S.money || 0)}. سلسلة النتايج: ${p.streak > 0 ? p.streak + ' فوز ورا بعض' : p.streak < 0 ? Math.abs(p.streak) + ' خسارة ورا بعض' : 'متقطعة'}.`);
  out.push(`خطر الإقالة ${p.sackRisk} من 100. ${p.sackRisk >= 70 ? 'ده خطر حقيقي، ومحتاج نتايج.' : p.sackRisk >= 45 ? 'الوضع مش مستقر.' : 'الوضع مستقر دلوقتي.'}`);
  if (S.pressureFired) out.push('إنت دلوقتي مدرب من غير نادي بعد الإقالة. العروض بتوصلك في شاشة مجلس الإدارة.');
  return out;
}

export function mood(S){
  const p = ensure(S);
  if (p.sackRisk >= 70) return 'critical';
  if (p.sackRisk >= 45) return 'warm';
  return 'calm';
}
