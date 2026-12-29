// مساءلة اللاعبين: غرامة، إنذار، استبعاد، أو بيع — والمعنويات بتتحرك وبتتسمع.
export function ensure(S){
  S.incidents = S.incidents || [];
  S.morale = S.morale || {};
  S.benched = S.benched || [];
  S.transferList = S.transferList || [];
  S.fines = S.fines || [];
  return S;
}

export function moraleOf(S, name){
  ensure(S);
  const v = S.morale[name] || 0;
  return Math.max(-3, Math.min(3, v));
}

export function moraleWord(S, name){
  const v = moraleOf(S, name);
  if (v >= 2) return 'مبسوط جدًا';
  if (v === 1) return 'مبسوط';
  if (v === 0) return 'عادي';
  if (v === -1) return 'متضايق';
  if (v === -2) return 'زعلان';
  return 'غاضب ومش قادر يكمل';
}

// بعد الماتش: بنسجّل اللي حصل وكل لاعب ممكن يتساءل
export function recordMatch(S, info){
  ensure(S);
  S.incidents = [];
  const push = (name, kind, note) => { if (name) S.incidents.push({ name, kind, note, when: Date.now(), handled: false }); };
  for (const r of (info.reds || [])) push(r.player, 'red', 'طرد في الماتش');
  for (const y of (info.secondYellow || [])) push(y, 'yellow', 'أخد أصفر تاني واتطرد');
  if (info.worst && (info.lost || info.drew || (info.conceded || 0) >= 3 || (info.worstRating || 99) <= 55)) push(info.worst, 'bad', `أسوأ تقييم في الماتش${info.worstRating ? ` (${info.worstRating})` : ''}`);
  if (info.missedPen) push(info.missedPen, 'bad', 'ضيّع ضربة جزاء');
  return S.incidents;
}

export function incidentsLines(S){
  ensure(S);
  if (!S.incidents.length) return ['مفيش حد محتاج مساءلة من الماتش اللي فات.'];
  return S.incidents.map(i => `${i.name}: ${i.note}. تقدر تغرّمه، أو تنذّره، أو تستبعده، أو تحطه في قائمة البيع.`);
}

function addMorale(S, name, delta){
  ensure(S);
  S.morale[name] = Math.max(-3, Math.min(3, (S.morale[name] || 0) + delta));
  return S.morale[name];
}

export function fine(S, inc){
  ensure(S);
  const amount = 200000;
  S.budget = (S.budget || 0) + amount;
  const m = addMorale(S, inc.name, -2);
  inc.handled = true;
  S.fines.push({ name: inc.name, amount, when: Date.now() });
  const lines = [`غرّمت ${inc.name} 200 ألف جنيه. المبلغ دخل ميزانية النادي، ومعنوياته بقت ${moraleWord(S, inc.name)}.`];
  if (m <= -2){
    if (Math.random() < 0.5){ S.transferList.push({ name: inc.name, why: 'زعل من الغرامة', when: Date.now() }); lines.push(`${inc.name} زعل جدًا وحط نفسه في قائمة البيع. لو ما اتكلمتش معاه، ممكن يطلب الرحيل.`); }
    else lines.push(`${inc.name} متضايق، وممكن يأثر على مستواه في الماتش الجاي.`);
  }
  return lines;
}

export function warn(S, inc){
  ensure(S);
  inc.handled = true;
  if (Math.random() < 0.35){
    addMorale(S, inc.name, 1);
    return [`اتكلمت مع ${inc.name} بهدوء. تفهّم الكلام، ومعنوياته بقت ${moraleWord(S, inc.name)}، ووعد إنه يعوّض.`];
  }
  addMorale(S, inc.name, -1);
  return [`نذّرت ${inc.name}. معنوياته بقت ${moraleWord(S, inc.name)}، ومحتاج ماتش حلو عشان يرجع.`];
}

export function bench(S, inc){
  ensure(S);
  inc.handled = true;
  if (!S.benched.includes(inc.name)) S.benched.push(inc.name);
  addMorale(S, inc.name, -1);
  return [`${inc.name} اتحط على الدكة ومش هيلعب الماتش الجاي. معنوياته ${moraleWord(S, inc.name)}.`];
}

export function sell(S, inc){
  ensure(S);
  inc.handled = true;
  if (!S.transferList.some(x => x.name === inc.name)) S.transferList.push({ name: inc.name, why: 'قرار المدرب', when: Date.now() });
  addMorale(S, inc.name, -2);
  return [`${inc.name} اتحط في قائمة البيع. معنوياته ${moraleWord(S, inc.name)}، والأندية هتبدأ تسأل عليه من الجولة الجاية.`];
}

// الفريق كله بيحس: لو كتير اتغرّموا، المعنويات بتنزل
export function squadMood(S){
  ensure(S);
  const vals = Object.values(S.morale || {});
  if (!vals.length) return { avg: 0, text: 'الفريق معنوياته عادية.' };
  const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
  if (avg >= 1) return { avg, text: 'الفريق كله مبسوط ومتحمس.' };
  if (avg >= 0) return { avg, text: 'معنويات الفريق عادية.' };
  if (avg >= -1) return { avg, text: 'الفريق متضايق شوية من قراراتك الأخيرة.' };
  return { avg, text: 'الفريق زعلان جدًا، وممكن تلاقي طلبات رحيل.' };
}

export function clearBench(S, name){
  ensure(S);
  S.benched = (S.benched || []).filter(n => n !== name);
}

export function ratingBonus(S, name){
  const v = moraleOf(S, name);
  return v * 1.2;   // المعنويات بتفرق في التقييم
}
