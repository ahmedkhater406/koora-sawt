// طقس الماتش: بنداء الفريق، نفق اللاعبين، قرعة العملة، ورفع الكأس.
// كل الكلام من عندنا، والأرقام بتتوزّع بالدور: 1 للحارس، 2-5 للدفاع، 6-9 للوسط، 10-11 للهجوم.
const ROLE_AR = { GK: 'حراسة المرمى', DEF: 'الدفاع', MID: 'الوسط', ATT: 'الهجوم' };

export function shirtNumbers(xi){
  const order = ['GK', 'DEF', 'MID', 'ATT'];
  const map = {};
  let n = 1;
  for (const role of order){
    for (const p of xi.filter(x => x.role === role)){
      map[p.name] = n++;
    }
  }
  // اللي فضل من غير رقم
  for (const p of xi) if (!map[p.name]) map[p.name] = n++;
  return map;
}

export function captainOf(xi){
  const pool = xi.filter(p => p.role !== 'GK');
  const list = pool.length ? pool : xi;
  return list.slice().sort((a, b) => b.rating - a.rating)[0];
}

// بنداء الفريق كامل: رقم واسم ومركز
export function teamSheetLines(clubName, xi){
  const nums = shirtNumbers(xi);
  const cap = captainOf(xi);
  const lines = [`بنداء الفريق. ${clubName} بيلعب النهاردة بـ${xi.length} لاعب:`];
  for (const role of ['GK', 'DEF', 'MID', 'ATT']){
    const group = xi.filter(p => p.role === role);
    if (!group.length) continue;
    lines.push(`${ROLE_AR[role]}: ${group.map(p => `رقم ${nums[p.name]} ${p.name}`).join('، و')}.`);
  }
  if (cap) lines.push(`والكابتن النهاردة ${cap.name}، وبيحمل شارة القيادة.`);
  return lines;
}

// بنداء مختصر لماتشات الدوري: التشكيل والكابتن والنجم
export function shortSheetLines(clubName, xi){
  const cap = captainOf(xi);
  const nums = shirtNumbers(xi);
  const lines = [`${clubName} بينزل بأربعة في الدفاع وأربعة في الوسط واتنين في الهجوم.`];
  if (cap) lines.push(`الكابتن ${cap.name}، رقم ${nums[cap.name]}.`);
  return lines;
}

export function tunnelLines(stadium){
  return [
    `اللاعبين في نفق ${stadium}، وأول ما يطلعوا الجمهور هيفتح صوته.`,
    'لحظة السكون اللي قبل الصافرة. كل واحد بيفكر في حاجة واحدة.'
  ];
}

export function coinTossLines(refName, homeCap, awayCap, homeWon){
  const picker = homeWon ? homeCap : awayCap;
  const side = homeWon ? 'أرضه' : 'مضيف';
  return [
    `الحكم ${refName} رمى العملة، و${picker} كسب القرعة واختار يبدأ ${homeWon ? 'بمهاجمة مرمى الجمهور' : 'بالضربة الأولى'}.`,
    `الكابتنين ${homeCap} و${awayCap} سلّموا على بعض قبل الصافرة.`
  ];
}

export function anthemLines(compName){
  return [
    `النشيد بيتشغّل، والملعب كله واقف. ده ${compName}.`,
    'الوقت اللي كل لاعب بيحلم بيه من وهو صغير.'
  ];
}

// رفع الكأس بعد الفوز بالنهائي
export function trophyLiftLines(compName, clubName, captain){
  return [
    `صافرة النهاية! ${clubName} أبطال ${compName}!`,
    `${captain || 'الكابتن'} بيرفع الكأس، والمدرجات انفجرت.`,
    'اللاعبين بيجروا على بعض، والجهاز الفني طالع من المنطقة الفنية.',
    'الجمهور بيفضل في المدرجات بعد الصافرة، محدش عايز يمشي.',
    'الكأس في إيد الكابتن، والكلام كله بقى تاريخ.'
  ];
}
