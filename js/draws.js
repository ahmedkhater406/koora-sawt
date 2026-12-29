// القرعة: بتتسمع بالصوت سطر سطر — مين في أنهي مجموعة، ومين ضد مين.
export function shuffle(arr, seed){
  const a = arr.slice();
  let x = (Number(seed) || 1) >>> 0;
  const rnd = () => { x = (x * 1664525 + 1013904223) >>> 0; return x / 4294967296; };
  for (let i = a.length - 1; i > 0; i--){ const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

export const GROUP_NAMES = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

// قرعة مجموعات: بيرجع المجموعات + سطور القرعة
export function drawGroups(title, teams, groupCount, seed){
  const order = shuffle(teams, seed);
  const per = Math.ceil(order.length / groupCount);
  const groups = [];
  for (let i = 0; i < groupCount; i++){
    groups.push({ name: GROUP_NAMES[i] || String(i + 1), teams: order.slice(i * per, i * per + per) });
  }
  const lines = [`قرعة ${title} بدأت.`];
  let pot = 1;
  for (const g of groups){
    for (const t of g.teams) lines.push(`الكورة رقم ${pot++}: ${t} — المجموعة ${g.name}.`);
  }
  for (const g of groups) lines.push(`المجموعة ${g.name} كاملة: ${g.teams.join('، ')}.`);
  return { groups, lines };
}

// قرعة خروج مغلوب: أزواج
export function drawTies(title, teams, seed){
  const order = shuffle(teams, seed);
  const ties = [];
  for (let i = 0; i + 1 < order.length; i += 2) ties.push({ home: order[i], away: order[i + 1] });
  const lines = [`قرعة ${title} بدأت.`];
  ties.forEach((t, i) => lines.push(`الماتش ${i + 1}: ${t.home} ضد ${t.away}.`));
  return { ties, lines };
}

// سطر "يعني إيه بالنسبالك"
export function meaningLine(title, groupName, opponents, myName){
  if (!opponents || !opponents.length) return '';
  return `يعني إيه بالنسبة لك: أنت في ${groupName ? 'المجموعة ' + groupName : title} مع ${opponents.join('، و')}. لازم تعدّي منهم عشان تكمّل.`;
}
