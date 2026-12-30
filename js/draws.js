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

// ---------- مراسم القرعة: كورة كورة، وبعدها يعني إيه بالنسبة لك ----------
export function koDrawLines(title, ties, nameOf, myId){
  const lines = [`قرعة ${title} بدأت، والكور بتتسحب واحدة واحدة.`];
  let n = 1;
  const names = [];
  for (const t of ties){
    for (const id of [t.home, t.away]){ names.push(id); }
  }
  const seen = new Set();
  for (const id of names){
    if (seen.has(id)) continue;
    seen.add(id);
    lines.push(`الكورة رقم ${n++}: ${nameOf(id)}.`);
  }
  ties.forEach((t, i) => lines.push(`الماتش ${i + 1}: ${nameOf(t.home)} ضد ${nameOf(t.away)}.`));
  if (myId){
    const mine = ties.find(t => t.home === myId || t.away === myId);
    if (mine){
      const opp = mine.home === myId ? mine.away : mine.home;
      lines.push(`يعني إيه بالنسبة لك: فريقك بيلعب ضد ${nameOf(opp)}${mine.home === myId ? '، والماتش على أرضك' : '، والماتش بره أرضك'}.`);
    } else {
      lines.push('يعني إيه بالنسبة لك: فريقك مش في القرعة دي، والبطولة بتكمل لوحدها.');
    }
  }
  return lines;
}

export function groupDrawLines(title, groups, nameOf, myId){
  const lines = [`قرعة ${title} بدأت، والكور بتتسحب واحدة واحدة.`];
  let n = 1;
  for (const g of groups){
    for (const t of g.teams) lines.push(`الكورة رقم ${n++}: ${typeof t === 'string' ? t : nameOf(t)} — المجموعة ${g.name}.`);
  }
  for (const g of groups) lines.push(`المجموعة ${g.name} كاملة: ${g.teams.map(t => typeof t === 'string' ? t : nameOf(t)).join('، ')}.`);
  if (myId){
    const myName = nameOf(myId);
    const mine = groups.find(g => g.teams.some(t => (typeof t === 'string' ? t : nameOf(t)) === myName));
    if (mine){
      const others = mine.teams.map(t => typeof t === 'string' ? t : nameOf(t)).filter(nm => nm !== myName);
      lines.push(`يعني إيه بالنسبة لك: أنت في المجموعة ${mine.name} مع ${others.join('، و')}. لازم تعدّي منهم عشان تكمّل.`);
    }
  }
  return lines;
}
