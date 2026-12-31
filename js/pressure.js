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
  // كلام زي ما بني آدم بيحكي، مش أرقام
  if (won) lines.push(diff >= 3 ? 'كسبت كسب كبير. الجمهور بقى معاك أكتر، والمجلس مبسوط.' : 'كسبت. الجمهور رضي، والمجلس مرتاح.');
  else if (drew) lines.push('تعادلت. مفيش فرحة ولا زعل، والمجلس مستني منك أكتر.');
  else lines.push(diff <= -3 ? 'خسرت خسارة كبيرة. الجمهور زعلان، والمجلس بدأ يزهق.' : 'خسرت. الجمهور زعلان شوية، والمجلس مش مرتاح.');

  if (net !== 0){
    if (net > 0) lines.push(moneyHint(S.money, wages) );
    else lines.push('الفلوس قلت النهاردة، والمرتبات لسه بتتنزل كل جولة.');
  }

  if (p.sackRisk >= 85) lines.push('إنت على حرف: خسارة كمان والمجلس بيدور على مدرب غيرك.');
  else if (p.sackRisk >= 60) lines.push('الكرسي بقى سخن، ومحتاج نتيجة في الماتش الجاي.');
  else if (p.sackRisk >= 35) lines.push('المجلس لسه صابر عليك، بس لو خسرت الجاي هيبدأ يزهق.');
  else lines.push('الوضع مستقر، والمجلس سايبك تشتغل.');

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
  const patience = (S.career && S.career.patience != null) ? S.career.patience : 3;
  const out = [];
  if (S.pressureFired) out.push('إنت مدرب من غير نادي بعد الإقالة. العروض بتوصلك في شاشة مجلس الإدارة.');
  if (p.sackRisk >= 85) out.push('المجلس خلاص قرب يقيلك: محتاج فوز في الماتش الجاي.');
  else if (p.sackRisk >= 60) out.push('المجلس مش مرتاح، والكرسي سخن. نتيجة وحشة كمان وممكن يمشيوك.');
  else if (p.sackRisk >= 35) out.push(`المجلس لسه صابر عليك (${patience} تحذيرات فاضلة)، بس خسارة كمان وهيزهق.`);
  else out.push('المجلس راضي عنك وسايبك تشتغل.');
  out.push(moneyHint(S.money || 0, wageBill(S)));
  if (p.streak > 1) out.push(`${p.streak} فوز ورا بعض، والجمهور مبسوط. كمّل كده.`);
  else if (p.streak < -1) out.push(`${Math.abs(p.streak)} خسارة ورا بعض، والجمهور بدأ يفقد الأمل.`);
  else if (p.fans >= 70) out.push('الجمهور معاك وبيدعمك.');
  else if (p.fans <= 40) out.push('الجمهور زعلان، ومحتاج تكسبه تاني.');
  return out;
}

function wageBill(S){
  try { const w = S && S.playerWages ? Object.keys(S.playerWages).reduce((a, k) => a + (S.playerWages[k] || 0), 0) : 0; return w; } catch(e){ return 0; }
}

// فلوسك معناها إيه عمليًا
export function moneyHint(money, wages){
  const m = Number(money) || 0;
  const w = Number(wages) || 0;
  if (m <= 0) return 'مفيش فلوس في الخزنة دلوقتي.';
  const months = w > 0 ? m / w : null;
  if (months != null && months < 1.5) return 'الفلوس اللي معاك بالعافية تغطي مرتبات الجولة الجاية.';
  if (months != null && months < 4) return `معاك فلوس تكفي مرتبات حوالي ${Math.round(months)} جولات، ومش كفاية لصفقة كبيرة.`;
  return 'معاك فلوس تكفي صفقة واحدة كبيرة، أو مرتبات كام شهر.';
}

export function mood(S){
  const p = ensure(S);
  if (p.sackRisk >= 70) return 'critical';
  if (p.sackRisk >= 45) return 'warm';
  return 'calm';
}
