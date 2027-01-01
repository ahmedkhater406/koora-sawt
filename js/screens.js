// شاشات البيانات: كل رقم هنا بيتقرا من الكارير اللي بيلعبه فعلًا، ومفيش سطر تمثيلي.
import { CLUB_BY_ID, squadFor } from './data.js';
import * as L from './league.js';
import * as PLAYERS from './players.js';

const nameOf = (id) => (CLUB_BY_ID[id] ? CLUB_BY_ID[id].name : id);
const shortOf = (id) => (CLUB_BY_ID[id] ? CLUB_BY_ID[id].short : id);

// ---------- 1) جدول الدوري كامل بالترتيب ----------
export function leagueTable(S){
  const lg = S.league;
  if (!lg) return { title: 'الجدول', lines: ['لسه مفيش دوري شغال. ابدأ موسم وهتلاقي الجدول هنا.'] };
  const t = L.tableFor(lg);
  if (!t.length) return { title: 'الجدول', lines: ['الجدول فاضي، لسه مفيش نتايج.'] };
  const myIdx = t.findIndex(r => r.id === S.clubId);
  const lines = [`جدول ${lg.name || 'الدوري'}، الجولة ${Math.min(lg.round, lg.totalRounds)} من ${lg.totalRounds}.`];
  t.forEach((r, i) => {
    const gap = (i === 0 || t[0].pts === r.pts) ? '' : ` (متأخر ${t[0].pts - r.pts} نقطة عن المتصدر)`;
    lines.push(`${i + 1}. ${r.name}، ${r.pts} نقطة من ${r.p} ماتش، له ${r.gf} وعليه ${r.ga}${gap}.`);
  });
  if (myIdx >= 0){
    const me = t[myIdx];
    lines.push(`إنت ${myIdx + 1} من ${t.length}، ومعاك ${me.pts} نقطة.`);
    if (myIdx > 0){
      const up = t[myIdx - 1];
      lines.push(`اللي فوقك ${up.name} بفارق ${up.pts - me.pts} ${up.pts - me.pts === 1 ? 'نقطة' : 'نقاط'}.`);
    } else {
      lines.push('إنت متصدر الجدول دلوقتي.');
    }
    if (myIdx < t.length - 1){
      const dn = t[myIdx + 1];
      lines.push(`اللي تحتك ${dn.name} متأخر عنك ${me.pts - dn.pts} ${me.pts - dn.pts === 1 ? 'نقطة' : 'نقاط'}.`);
    }
  }
  return { title: 'الجدول', lines };
}

// ---------- 2) الهدافين والصناعة ----------
export function scorersBoard(S){
  const lg = S.league;
  const lines = [];
  const board = [];
  if (lg && lg.topScorers){
    for (const n of Object.keys(lg.topScorers)){
      const r = lg.topScorers[n] || {};
      if ((r.goals || 0) > 0) board.push({ name: n, goals: r.goals, club: r.club });
    }
  }
  // أهداف لاعيبة فريقك الحقيقية (من الماتشات اللي لعبتها)
  const mine = [];
  for (const n of Object.keys(S.scorers || {})){
    const g = (S.scorers[n] || {}).goals || 0;
    if (g > 0) mine.push({ name: n, goals: g, club: S.clubId });
  }
  const merged = {};
  for (const r of board.concat(mine)){
    const cur = merged[r.name] || { name: r.name, goals: 0, club: r.club };
    cur.goals = Math.max(cur.goals, r.goals);
    merged[r.name] = cur;
  }
  const list = Object.values(merged).sort((a, b) => b.goals - a.goals);
  if (!list.length){
    lines.push('لسه مفيش أهداف في الدوري. أول جولة فيها أهداف هتلاقي الهدافين هنا.');
  } else {
    lines.push('هدافين الدوري:');
    list.slice(0, 8).forEach((r, i) => lines.push(`${i + 1}. ${r.name} من ${shortOf(r.club)} بـ${r.goals} ${r.goals === 1 ? 'هدف' : 'أهداف'}.`));
    const myTop = list.find(r => r.club === S.clubId);
    lines.push(myTop ? `أحسن هداف عندك ${myTop.name} بـ${myTop.goals}.` : 'لسه مفيش هداف من فريقك في القايمة.');
  }
  // الصناعة: بتتسجل للاعيبة فريقك
  const squad = (S.squad || []).map(p => PLAYERS.ensureP(p)).filter(p => (p.assists || 0) > 0).sort((a, b) => b.assists - a.assists);
  if (squad.length){
    lines.push('صناعة الأهداف عندك:');
    squad.slice(0, 5).forEach((p, i) => lines.push(`${i + 1}. ${p.name} بـ${p.assists} ${p.assists === 1 ? 'أسيست' : 'أسيست'}.`));
  } else {
    lines.push('لسه مفيش أسيستات مسجلة للاعيبتك.');
  }
  return { title: 'الهدافين والصناعة', lines };
}

// ---------- 3) الجولات والنتايج ----------
export function fixturesBoard(S){
  const lg = S.league;
  if (!lg) return { title: 'الجولات والنتايج', lines: ['لسه مفيش دوري شغال.'] };
  const lines = [];
  const done = lg.fixtures.filter(f => f.hs !== null);
  const roundNow = Math.min(lg.round, lg.totalRounds);
  const lastRound = done.length ? Math.max(...done.map(f => f.round)) : 0;
  if (lastRound){
    lines.push(`نتايج الجولة ${lastRound}:`);
    L.roundFixtures(lg, lastRound).forEach(f => {
      const mine = f.home === S.clubId || f.away === S.clubId;
      lines.push(`${nameOf(f.home)} ${f.hs} مقابل ${f.as} ${nameOf(f.away)}${mine ? ' — دي كانت ماتشك' : ''}.`);
    });
  } else {
    lines.push('لسه مفيش جولة خلصت. أول جولة هتلاقي نتايجها هنا.');
  }
  const nextRound = roundNow;
  const upcoming = L.roundFixtures(lg, nextRound).filter(f => f.hs === null);
  if (upcoming.length){
    lines.push(`الجولة الجاية، رقم ${nextRound}:`);
    upcoming.forEach(f => {
      const mine = f.home === S.clubId || f.away === S.clubId;
      lines.push(`${nameOf(f.home)} ضد ${nameOf(f.away)}${mine ? ' — ودي ماتشك إنت' : ''}.`);
    });
  } else {
    lines.push('مفيش ماتشات جاية في الدوري دلوقتي.');
  }
  const myNext = L.userFixture(lg, S.clubId);
  if (myNext){
    const opp = myNext.home === S.clubId ? myNext.away : myNext.home;
    const home = myNext.home === S.clubId;
    lines.push(`ماتشك الجاي ضد ${nameOf(opp)}، و${home ? 'إنت على أرضك' : 'إنت بره أرضك'}.`);
    const t = L.tableFor(lg);
    const oppRow = t.find(r => r.id === opp);
    if (oppRow) lines.push(`${nameOf(opp)} في المركز ${t.indexOf(oppRow) + 1} بـ${oppRow.pts} نقطة.`);
  } else {
    lines.push('مفيش ماتش جاي ليك في الدوري دلوقتي.');
  }
  return { title: 'الجولات والنتايج', lines };
}

// ---------- 4) بطاقة لاعب ----------
export function squadList(S){
  return (S.squad || []).map(p => {
    const q = PLAYERS.ensureP(p);
    const role = q.role === 'GK' ? 'حارس' : q.role === 'DEF' ? 'مدافع' : q.role === 'MID' ? 'وسط' : 'مهاجم';
    return { name: q.name, label: `${q.name} — ${role} — تقييم ${q.rating}` };
  });
}

export function playerCard(S, name){
  const p = (S.squad || []).find(x => x.name === name);
  if (!p) return { title: 'بطاقة لاعب', lines: [`مفيش لاعب بالاسم ده في فريقك.`] };
  const q = PLAYERS.ensureP(p);
  const role = q.role === 'GK' ? 'حارس مرمى' : q.role === 'DEF' ? 'مدافع' : q.role === 'MID' ? 'لاعب وسط' : 'مهاجم';
  const lines = [];
  lines.push(`بطاقة ${q.name}. ${role}، رقم ${q.number}، عنده ${q.age} سنة.`);
  lines.push(`تقييمه ${q.rating} من 100، ولياقته ${Math.round(q.fitness)}%.`);
  const avg = PLAYERS.formAvg(q);
  lines.push(avg === null ? 'لسه ما لعبش معاك، فمفيش فورم.' : `فورم آخر ${q.form.length} ماتشات: ${avg}، يعني ${avg >= q.rating ? 'فوق مستواه' : 'تحت مستواه'} شوية.`);
  lines.push(`لعب معاك ${q.apps} ماتش، وسجل ${q.goals} هدف، وصنع ${q.assists}، وخد ${q.cards} كارت.`);
  const inj = (S.injuries || {})[q.name];
  if (inj && (inj.roundsLeft || 0) > 0) lines.push(`مصاب دلوقتي: ${inj.roundsLeft === 1 ? 'مش هيلعب الماتش الجاي' : `هيفضل برا ${inj.roundsLeft} جولات`}.`);
  else if (inj && inj.rushed) lines.push('راجع بسرعة من إصابة، ولسه تحت خطر الإصابة تاني.');
  else lines.push('سليم وجاهز يلعب.');
  const sus = (S.discipline || {})[q.name];
  if (sus && (sus.ban || 0) > 0) lines.push(`موقوف ${sus.ban} ${sus.ban === 1 ? 'ماتش' : 'ماتشات'}.`);
  if (q.legend) lines.push('ده من أساطير النادي التاريخيين، ومش بيتحسب إنه لاعب حالي في الفريق.');
  const seasonGoals = ((S.scorers || {})[q.name] || {}).goals || 0;
  lines.push(`في مسيرتك معاه: ${seasonGoals} هدف في الدوري.`);
  return { title: 'بطاقة لاعب', lines };
}

// ---------- 5) تاريخ النادي والألقاب ----------
export function honours(S){
  const lines = [];
  const club = CLUB_BY_ID[S.clubId];
  lines.push(`تاريخ ${club ? club.name : 'فريقك'} معاك.`);
  const tr = S.trophies || [];
  if (tr.length){
    lines.push(`عندك ${tr.length} ${tr.length === 1 ? 'بطولة' : 'بطولات'}:`);
    tr.slice(-8).reverse().forEach(t => lines.push(`${t.name} — ${t.kind || 'بطولة'}.`));
  } else {
    lines.push('لسه مفيش بطولات. أول لقب هيتكتب هنا.');
  }
  const seasons = S.seasons || [];
  if (seasons.length){
    const best = seasons.reduce((a, b) => (b.pos < a.pos ? b : a), seasons[0]);
    lines.push(`خلصت ${seasons.length} ${seasons.length === 1 ? 'موسم' : 'مواسم'}. أحسن مركز وصلك ${best.pos} في موسم ${best.season}.`);
    const last = seasons[seasons.length - 1];
    lines.push(`آخر موسم: مركز ${last.pos} بـ${last.pts} نقطة، والبطل كان ${last.champion}.`);
  } else {
    lines.push('لسه ما خلصتش موسم كامل. أول موسم لما يخلص هتلاقي تاريخك هنا.');
  }
  if (club){
    lines.push(`${club.name}، ${club.nick}، ملعبه ${club.stadium} في ${club.city}.`);
    if (club.identity) lines.push(club.identity);
  }
  const rec = S.records || {};
  if (rec.biggestWin) lines.push(`أكبر فوز في مسيرتك: ${rec.biggestWin.gf} مقابل ${rec.biggestWin.conceded} على ${rec.biggestWin.opp}.`);
  if (rec.longestStreak) lines.push(`أطول سلسلة انتصارات: ${rec.longestStreak} ماتش ورا بعض.`);
  return { title: 'تاريخ النادي', lines };
}

// ---------- 6) أخبار الدوري ----------
export function bulletin(S){
  const lines = [];
  const lg = S.league;
  if (lg){
    const t = L.tableFor(lg);
    const done = lg.fixtures.filter(f => f.hs !== null);
    const lastRound = done.length ? Math.max(...done.map(f => f.round)) : 0;
    if (lastRound){
      const big = done.filter(f => f.round === lastRound).sort((a, b) => Math.abs(b.hs - b.as) - Math.abs(a.hs - a.as))[0];
      if (big && Math.abs(big.hs - big.as) >= 2){
        const winner = big.hs > big.as ? nameOf(big.home) : nameOf(big.away);
        const loser = big.hs > big.as ? nameOf(big.away) : nameOf(big.home);
        lines.push(`أكبر نتيجة في الجولة ${lastRound}: ${winner} كسب ${loser} ${Math.max(big.hs, big.as)} مقابل ${Math.min(big.hs, big.as)}.`);
      }
      const myF = L.roundFixtures(lg, lastRound).find(f => f.home === S.clubId || f.away === S.clubId);
      if (myF){
        const gf = myF.home === S.clubId ? myF.hs : myF.as;
        const ga = myF.home === S.clubId ? myF.as : myF.hs;
        lines.push(gf > ga ? `إنت كسبت ${gf} مقابل ${ga} في الجولة ${lastRound}.` : gf < ga ? `إنت خسرت ${ga} مقابل ${gf} في الجولة ${lastRound}.` : `إنت تعادلت ${gf} مقابل ${ga} في الجولة ${lastRound}.`);
      }
    }
    if (t.length) lines.push(`المتصدر ${t[0].name} بـ${t[0].pts} نقطة.`);
  } else {
    lines.push('مفيش دوري شغال دلوقتي، فمفيش أخبار.');
  }
  const inj = Object.keys(S.injuries || {}).filter(n => (S.injuries[n].roundsLeft || 0) > 0);
  if (inj.length) lines.push(`الإصابات في فريقك: ${inj.map(n => `${n} برا ${S.injuries[n].roundsLeft} جولات`).join('، و')}.`);
  const tr = (S.transfers || []).slice(-3);
  if (tr.length){
    lines.push('آخر الانتقالات:');
    tr.reverse().forEach(x => lines.push(x.in ? `${x.in} وصل بـ${Math.round((x.price || 0) / 1000000 * 10) / 10} مليون.` : `${x.out} خرج بـ${Math.round((x.price || 0) / 1000000 * 10) / 10} مليون.`));
  }
  const bids = S.bids || [];
  if (bids.length) lines.push(`فيه ${bids.length} ${bids.length === 1 ? 'عرض' : 'عروض'} على لاعيبتك مستنية ردك.`);
  const st = L.streakFor(S.league, S.clubId);
  if (st && st.count >= 3) lines.push(st.result === 'W' ? `إنت في سلسلة ${st.count} انتصارات ورا بعض.` : st.result === 'L' ? `إنت في سلسلة ${st.count} خساير، والجمهور قلقان.` : `إنت في ${st.count} تعادلات ورا بعض.`);
  if (lines.length === 1) lines.push('مفيش أخبار جديدة النهاردة. العب جولة وهتلاقي أخبار هنا.');
  return { title: 'أخبار الدوري', lines };
}

// ---------- 7) السجلات ----------
export function recordsBoard(S){
  const lines = [];
  const rec = S.records || {};
  if (rec.matches) lines.push(`لعبت ${rec.matches} ماتش في مسيرتك، وسجلت ${rec.totalGoals || 0} هدف، و${rec.cleanSheets || 0} ماتش بشبكة نظيفة.`);
  if (rec.biggestWin) lines.push(`أكبر فوز: ${rec.biggestWin.gf} مقابل ${rec.biggestWin.conceded} على ${rec.biggestWin.opp}.`);
  else lines.push('لسه مفيش فوز كبير يتسجل.');
  if (rec.longestStreak) lines.push(`أطول سلسلة انتصارات: ${rec.longestStreak}.`);
  else lines.push('لسه مفيش سلسلة انتصارات.');
  const all = Object.keys(S.scorers || {}).map(n => ({ name: n, goals: (S.scorers[n] || {}).goals || 0 })).sort((a, b) => b.goals - a.goals);
  lines.push(all.length ? `أكثر هداف في مسيرتك: ${all[0].name} بـ${all[0].goals} هدف.` : 'لسه مفيش هداف في مسيرتك.');
  const lg = S.league;
  if (lg && lg.topScorers){
    const top = Object.keys(lg.topScorers).map(n => ({ name: n, goals: lg.topScorers[n].goals || 0, club: lg.topScorers[n].club })).sort((a, b) => b.goals - a.goals)[0];
    if (top) lines.push(`هداف الدوري الحالي: ${top.name} من ${shortOf(top.club)} بـ${top.goals}.`);
  }
  return { title: 'السجلات', lines };
}
