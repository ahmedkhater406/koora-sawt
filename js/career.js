// المسيرة: الإصابات، الإيقاف، عروض الأندية التانية، التدريب، وحالة الفريق.
// كل الدوال هنا بتشتغل على S وبترجّع كلام جاهز يتقرا بالصوت.
import { CLUBS, CLUB_BY_ID, objectiveFor } from './data.js';
import * as L from './league.js';

export function ensure(S){
  S.injuries = S.injuries || {};
  S.unsettled = S.unsettled || {};
  S.bids = S.bids || [];
  S.training = S.training || { lastRound: 0, sessions: 0 };
  S.scorers = S.scorers || {};
  S.discipline = S.discipline || {};
  if (S.roundsSeen == null) S.roundsSeen = S.league ? S.league.round : 1;
  return S;
}

export function priceOf(p){
  return Math.max(2000000, Math.round((p.rating - 50) * 2000000 / 100000) * 100000);
}

export function moneyText(n){
  const m = n / 1000000;
  return (Math.round(m * 10) / 10) + ' مليون جنيه';
}

export function injuredNames(S){
  ensure(S);
  return Object.keys(S.injuries).filter(n => (S.injuries[n].roundsLeft || 0) > 0);
}

export function suspendedNames(S){
  ensure(S);
  const club = S.clubId;
  return Object.keys(S.discipline).filter(n => {
    const r = S.discipline[n];
    return r && (r.ban || 0) > 0 && (!r.club || r.club === club);
  });
}

export function unsettledNames(S){
  ensure(S);
  return Object.keys(S.unsettled).filter(n => (S.unsettled[n] || 0) > 0);
}

export function injuryText(S, name){
  const r = S.injuries[name];
  if (!r) return '';
  const n = r.roundsLeft;
  return n === 1 ? 'مصاب ومش هيلعب الماتش الجاي' : `مصاب وهيفضل برا ${n} جولات`;
}

export function addInjury(S, name, clubId, rounds){
  ensure(S);
  const n = Math.max(1, Math.round(rounds || (1 + Math.random() * 2)));
  S.injuries[name] = { roundsLeft: n, club: clubId, fullRounds: n, rushed: false, riskLeft: 0 };
  return n;
}

// اللاعب المصاب عنده اختيار: يستنى العلاج كامل، أو يرجع بسرعة ويخاطر
export function rushBack(S, name){
  ensure(S);
  const r = S.injuries[name];
  if (!r || (r.roundsLeft || 0) <= 0) return { ok: false, text: `${name} مش مصاب دلوقتي، مفيش حاجة ترجّعه منها.` };
  const wasLeft = r.roundsLeft;
  r.rushed = true;
  r.wasLeft = wasLeft;
  r.riskLeft = 2;          // الماتشين الجايين هو تحت الخطر
  r.roundsLeft = 0;        // جاهز يلعب من دلوقتي
  return { ok: true, text: `${name} رجع للتمرين بدري. هيلعب الماتش الجاي، بس جسمه لسه ما استرجعش: لو اتصاب تاني في الماتشين الجايين، الغيبة هتطول أكتر من ${wasLeft} ${wasLeft === 1 ? 'جولة' : 'جولات'}.` };
}

export function rushedNames(S){
  ensure(S);
  return Object.keys(S.injuries).filter(n => {
    const r = S.injuries[n];
    return r && r.rushed && (r.riskLeft || 0) > 0;
  });
}

export function rushRiskText(S, name){
  const r = S.injuries[name];
  if (!r || !r.rushed) return '';
  const k = r.riskLeft || 0;
  return k === 1 ? 'لسه راجع من إصابة، وفي خطر إصابة في الماتش الجاي' : `لسه راجع من إصابة، وفي خطر إصابة في ${k} ماتشات`;
}

// بعد الماتش: اللاعب اللي رجع بسرعة ممكن يتصاب تاني
export function afterMatchRushed(S, xiNames){
  ensure(S);
  const list = (xiNames || []).filter(n => {
    const r = S.injuries[n];
    return r && r.rushed && (r.riskLeft || 0) > 0;
  });
  let out = null;
  for (const n of list){
    const r = S.injuries[n];
    if (!out && Math.random() < 0.35){
      const extra = 3 + Math.floor(Math.random() * 3);
      S.injuries[n] = { roundsLeft: extra, club: r.club, fullRounds: extra, rushed: false, riskLeft: 0, reInjured: true };
      out = { name: n, rounds: extra, text: `${n} اتصاب تاني في نفس المكان. ده اللي بيحصل لما تستعجل شفا لاعب: هيفضل بره ${extra} جولات.` };
      continue;
    }
    // مش بننقص هنا: الخطر بيعدّي مع الجولات في syncRounds
  }
  return out;
}

// كل جولة بتعدّي: الإصابة بتخف، القلق بيخف، والعروض بتنتهي
export function syncRounds(S){
  ensure(S);
  const round = S.league ? S.league.round : S.roundsSeen;
  if (round < S.roundsSeen){ S.roundsSeen = round; return { delta: 0, healed: [], expired: [] }; }
  const delta = round - S.roundsSeen;
  if (!delta) return { delta: 0, healed: [], expired: [] };
  S.roundsSeen = round;
  const healed = [];
  for (const n of Object.keys(S.injuries)){
    const rec = S.injuries[n];
    if (rec && rec.rushed && (rec.riskLeft || 0) > 0){
      // رجع بسرعة: الخطر بيخلص بعد جولتين، وبعدها اللاعب بيبقى طبيعي
      rec.riskLeft = (rec.riskLeft || 0) - delta;
      if (rec.riskLeft <= 0) delete S.injuries[n];
      continue;
    }
    rec.roundsLeft = (rec.roundsLeft || 0) - delta;
    if (rec.roundsLeft <= 0){ delete S.injuries[n]; healed.push(n); }
  }
  for (const n of Object.keys(S.unsettled)){
    S.unsettled[n] = (S.unsettled[n] || 0) - delta;
    if (S.unsettled[n] <= 0) delete S.unsettled[n];
  }
  const expired = [];
  S.bids = S.bids.filter(b => {
    if ((b.expiresRound || 0) <= round){ expired.push(b); return false; }
    return true;
  });
  return { delta, healed, expired };
}

// نادي من الأندية التانية بيطلب لاعب من عندك
export function maybeBid(S, squad, clubId){
  ensure(S);
  if (!squad || squad.length <= 11) return null;
  if (S.bids.length >= 2) return null;
  if (Math.random() > 0.5) return null;
  const pool = squad.filter(p => !S.bids.some(b => b.playerName === p.name));
  if (!pool.length) return null;
  pool.sort((a, b) => b.rating - a.rating);
  const p = pool[Math.floor(Math.random() * Math.min(4, pool.length))];
  const others = CLUBS.filter(c => c.id !== clubId);
  const from = others[Math.floor(Math.random() * others.length)];
  const price = Math.round(priceOf(p) * (0.8 + Math.random() * 0.7) / 100000) * 100000;
  const bid = {
    id: 'bid-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
    playerName: p.name, playerId: p.id, fromClub: from.id, price,
    expiresRound: (S.league ? S.league.round : 1) + 2
  };
  S.bids.push(bid);
  return bid;
}

export function bidLine(S, bid){
  const c = CLUB_BY_ID[bid.fromClub];
  return `عرض من ${c ? c.name : bid.fromClub} على ${bid.playerName} بـ${moneyText(bid.price)}`;
}

// ---------- التفاوض على العرض ----------
// كل نادي بيشتري عنده سقف مخفي. طلبك إما يقربه، أو يخليه يدفع أكتر، أو يمشي.
export function bidCeiling(bid){
  if (!bid.ceiling){
    bid.ceiling = Math.max(bid.price + 200000, Math.round(bid.price * (1.12 + Math.random() * 0.33) / 100000) * 100000);
  }
  return bid.ceiling;
}

export function counterBid(S, bid, ask){
  ensure(S);
  const c = CLUB_BY_ID[bid.fromClub];
  const name = c ? c.name : bid.fromClub;
  const ceiling = bidCeiling(bid);
  const a = Math.round(Number(ask) / 100000) * 100000;
  if (!(a > bid.price)) return { ok: false, msg: `لازم تطلب أكتر من ${moneyText(bid.price)} عشان فيه تفاوض.` };
  bid.attempts = (bid.attempts || 0) + 1;
  if (bid.attempts > 2){
    S.bids = S.bids.filter(x => x.id !== bid.id);
    return { ok: true, walked: true, msg: `${name} قال خلاص مفيش كلام تاني وسحب العرض. ${bid.playerName} هيفضل معاك.` };
  }
  if (a > ceiling * 1.25){
    S.bids = S.bids.filter(x => x.id !== bid.id);
    return { ok: true, walked: true, msg: `${name} سمع طلبك ${moneyText(a)} وقال إن ده بعيد جدًا عنه، وسحب العرض. ${bid.playerName} هيفضل معاك.` };
  }
  if (a <= ceiling){
    bid.price = a;
    bid.negotiated = true;
    return { ok: true, agreed: true, price: a, msg: `${name} وافق على ${moneyText(a)}. العرض بقى قدامك: اقبل أو ارفض.` };
  }
  // طلبك فوق سقفه: بيقول رقمه الأخير وبيحطه على الطاولة
  bid.price = ceiling;
  bid.negotiated = true;
  return { ok: true, agreed: false, price: ceiling, msg: `${name} قال إن أقصى حاجة عنده ${moneyText(ceiling)}، وده اللي يقدر يدفعه. العرض بقى ${moneyText(ceiling)}، وتقدر تقبل أو تطلب تاني مرة واحدة بس.` };
}

export function acceptBid(S, bid){
  ensure(S);
  const idx = S.squad.findIndex(p => p.name === bid.playerName);
  if (idx < 0) return { ok: false, msg: 'اللاعب مش في فريقك.' };
  if (S.squad.length <= 11) return { ok: false, msg: 'مينفعش تبيع وانت أقل من 11 لاعب.' };
  S.squad.splice(idx, 1);
  S.budget = (S.budget || 0) + bid.price;
  S.transfers = S.transfers || [];
  S.transfers.push({ in: null, out: bid.playerName, price: bid.price, when: Date.now() });
  S.bids = S.bids.filter(b => b.id !== bid.id);
  const c = CLUB_BY_ID[bid.fromClub];
  return { ok: true, msg: `بعت ${bid.playerName} إلى ${c ? c.name : bid.fromClub} بـ${moneyText(bid.price)}. الميزانية بقت ${moneyText(S.budget)}.` };
}

export function rejectBid(S, bid){
  ensure(S);
  S.bids = S.bids.filter(b => b.id !== bid.id);
  const c = CLUB_BY_ID[bid.fromClub];
  const angry = Math.random() < 0.5;
  if (angry){
    S.unsettled[bid.playerName] = 2;
    return { ok: true, unsettled: true, msg: `رفضت عرض ${c ? c.name : bid.fromClub}. ${bid.playerName} زعلان إنه ما راحش، ومستواه هينزل شوية في الماتشين الجايين.` };
  }
  return { ok: true, unsettled: false, msg: `رفضت عرض ${c ? c.name : bid.fromClub}، و${bid.playerName} مرتاح إنه فضل معاك.` };
}

// ---------- التدريب ----------
export const TRAINING = [
  { id: 'att', label: 'تدريب الهجوم', roles: ['ATT'], note: 'بيسنّد المهاجمين على التسديد والحركة' },
  { id: 'mid', label: 'تدريب الوسط', roles: ['MID'], note: 'بيمسّك الكورة وبيوصّل أحسن' },
  { id: 'def', label: 'تدريب الدفاع', roles: ['DEF', 'GK'], note: 'بيقفل ورا وبيقلل الأهداف' }
];

export function trainingReady(S){
  ensure(S);
  const round = S.league ? S.league.round : 1;
  return S.training.lastRound !== round;
}

export function applyTraining(S, id){
  ensure(S);
  const opt = TRAINING.find(t => t.id === id);
  if (!opt) return { ok: false, msg: 'مفيش تدريب بالاسم ده.' };
  if (!trainingReady(S)) return { ok: false, msg: 'دربت الفريق في الجولة دي خلاص. التدريب الجاي بعد الجولة اللي بعدها.' };
  const pool = (S.squad || []).filter(p => opt.roles.includes(p.role) && p.rating < 95);
  pool.sort((a, b) => b.rating - a.rating);
  const picked = pool.slice(0, 3);
  if (!picked.length) return { ok: false, msg: 'كل لاعيبة المركز ده وصلوا لأعلى مستوى.' };
  picked.forEach(p => { p.rating = Math.min(95, p.rating + 1); });
  S.training.lastRound = S.league ? S.league.round : 1;
  S.training.sessions = (S.training.sessions || 0) + 1;
  const unit = id === 'att' ? 'att' : id === 'mid' ? 'mid' : 'def';
  S.trainingFocus = { unit, label: opt.label, round: S.league ? S.league.round : 1 };
  const names = picked.map(p => `${p.name} بقى ${p.rating}`).join('، و');
  const effect = unit === 'att' ? 'مهاجمينك هيدخلوا الماتش الجاي أخطر من العادة'
    : unit === 'mid' ? 'وسطك هيمسك الكورة ويوصّل أحسن في الماتش الجاي'
    : 'خط دفاعك هيكون مقفول أكتر في الماتش الجاي';
  return { ok: true, improved: picked.map(p => p.name), msg: `دربت ${opt.label}. ${names}. وكمان ${effect} بسبب تدريب الأسبوع.` };
}

// ---------- لياقة وتدريب فردي ----------
export function ensurePlayers(S){
  S.squad = S.squad || [];
  for (const p of S.squad){
    if (p.fitness == null) p.fitness = 100;
    if (p.potential == null) p.potential = Math.min(95, (p.rating || 60) + (p.youth ? 12 : 4));
    if (p.trainRound == null) p.trainRound = 0;
    if (p.matches == null) p.matches = 0;
  }
  return S.squad;
}

// اللياقة بتأثر على التقييم الفعلي في الماتش
export function effectiveRating(p){
  const fit = p.fitness == null ? 100 : p.fitness;
  return Math.max(35, Math.round((p.rating || 60) * (0.72 + 0.28 * (fit / 100))));
}

export function fitnessWord(f){
  if (f >= 85) return 'جاهز';
  if (f >= 65) return 'كويس';
  if (f >= 45) return 'تعبان شوية';
  return 'مرهق';
}

// بعد الماتش: الأساسيين بيتعبوا، والدكة بترتاح
export function afterMatchFitness(S, xiNames){
  ensurePlayers(S);
  for (const p of S.squad){
    if (xiNames.includes(p.name)){
      p.fitness = Math.max(20, Math.round((p.fitness == null ? 100 : p.fitness) - (13 + Math.random() * 9)));
      p.matches = (p.matches || 0) + 1;
    } else {
      p.fitness = Math.min(100, Math.round((p.fitness == null ? 100 : p.fitness) + 7));
    }
  }
}

// كل جولة بتعدّي: الكل بيرتاح شوية
export function recoverRound(S, delta){
  ensurePlayers(S);
  const d = Math.max(0, delta || 0);
  if (!d) return;
  for (const p of S.squad) p.fitness = Math.min(100, Math.round((p.fitness == null ? 100 : p.fitness) + 7 * d));
}

// تدريب فردي: لاعب واحد كل جولة، بيرفع تقييمه لحد سقفه وبيرجّع جزء من لياقته
export function trainPlayer(S, id){
  ensurePlayers(S);
  const round = S.league ? S.league.round : 1;
  const p = S.squad.find(x => x.id === id);
  if (!p) return { ok: false, msg: 'اللاعب مش في الفريق.' };
  if (p.trainRound === round) return { ok: false, msg: `${p.name} اتدرب في الجولة دي خلاص.` };
  if (p.rating >= p.potential) return { ok: false, msg: `${p.name} وصل لأقصى مستواه (${p.rating}).` };
  p.rating = Math.min(p.potential, p.rating + 1);
  p.fitness = Math.min(100, (p.fitness || 100) + 15);
  p.trainRound = round;
  return { ok: true, msg: `${p.name} اتدرب، تقييمه بقى ${p.rating} (سقفه ${p.potential})، ولياقته بقت ${Math.round(p.fitness)}.` };
}

// ---------- تقرير الفريق في دقيقة ----------
export function teamReport(S){
  ensure(S);
  const out = [];
  const club = CLUB_BY_ID[S.clubId];
  const lg = S.league;
  if (!club) return ['لسه ما اخترتش فريق.'];
  const table = lg ? L.tableFor(lg) : [];
  const pos = table.findIndex(r => r.id === S.clubId) + 1;
  const mine = table.find(r => r.id === S.clubId);
  out.push(`حالة فريقك: ${club.name}، ${club.nick}.`);
  if (mine && pos) out.push(`في الدوري إنت في المركز ${pos} من ${table.length}، عندك ${mine.pts} نقطة من ${mine.p} ماتش. سجلت ${mine.gf} وجالك ${mine.ga}.`);
  const form = lg ? L.formFor(lg, S.clubId, 5) : [];
  if (form.length) out.push(`آخر ماتشاتك: ${L.formText(form)}.`);
  ensurePlayers(S);
  const tired = (S.squad || []).slice().sort((a, b) => (a.fitness || 100) - (b.fitness || 100)).slice(0, 3);
  if (tired.length) out.push(`اللياقة: أقل لاعيبة جاهزية ${tired.map(p => `${p.name} ${Math.round(p.fitness || 100)}`).join('، و')}.`);
  const inj = injuredNames(S);
  out.push(inj.length ? `الإصابات: ${inj.map(n => `${n} ${injuryText(S, n)}`).join('، و')}.` : 'مفيش إصابات، كل اللاعيبة جاهزين.');
  const sus = suspendedNames(S);
  out.push(sus.length ? `الإيقاف: ${sus.join('، و')} موقوف ومش هيلعب الماتش الجاي.` : 'مفيش موقوفين.');
  const un = unsettledNames(S);
  if (un.length) out.push(`مش مرتاحين وممكن يلعبوا أقل من مستواهم: ${un.join('، و')}.`);
  const sq = (S.squad || []).slice().sort((a, b) => b.rating - a.rating);
  if (sq.length) out.push(`أقوى لاعيبتك: ${sq.slice(0, 3).map(p => `${p.name} ${p.rating}`).join('، و')}. وأضعف واحد ${sq[sq.length - 1].name} بـ${sq[sq.length - 1].rating}.`);
  const sc = S.scorers || {};
  const mineScorers = Object.keys(sc).filter(n => (sq || []).some(p => p.name === n)).sort((a, b) => sc[b].goals - sc[a].goals);
  if (mineScorers.length){
    const top = mineScorers.slice(0, 3).map(n => `${n} ${sc[n].goals}`).join('، و');
    out.push(`هدافينك: ${top}.`);
  } else out.push('لسه مفيش هدافين من فريقك.');
  out.push(`الميزانية: ${moneyText(S.budget || 0)}. كسبت من الجوايز ${moneyText(S.rewards || 0)}.`);
  const car = S.career || {};
  if (car.status === 'manager'){
    out.push(`عقدك: ${car.contractSeasons || 0} مواسم فاضلة، وصبر مجلس الإدارة ${car.patience || 0} من 3. هدف النادي: ${objectiveFor(S.clubId).text}.`);
    if ((car.contractSeasons || 0) <= 1) out.push('عقدك قرب يخلص، فخد بالك من موقفك مع المجلس.');
  }
  if (lg){
    const fx = lg.round <= lg.totalRounds ? L.userFixture(lg, S.clubId) : null;
    if (fx){
      const oppId = fx.home === S.clubId ? fx.away : fx.home;
      const due = L.roundDueAt(lg, lg.round);
      out.push(`ماتشك الجاي في الجولة ${lg.round} ضد ${CLUB_BY_ID[oppId].name}${due ? `، معاده ${L.endsText(due)} وفاضل ${L.timeLeftText(due - Date.now())}` : ''}.`);
    }
  }
  const cup = S.cup;
  if (cup && !cup.done){
    const tie = L.cupOpponent(cup, S.clubId);
    if (tie){
      const oppId = tie.home === S.clubId ? tie.away : tie.home;
      const due = L.cupStageDue(cup);
      out.push(`وفي ${cup.name} ماتش ${cup.stage} ضد ${CLUB_BY_ID[oppId].name}${due ? `، وفاضل ${L.timeLeftText(due - Date.now())}` : ''}.`);
    }
  }
  out.push(trainingReady(S) ? 'التدريب متاح دلوقتي، تقدر تحسّن مجموعة من اللاعيبة.' : 'دربت الفريق في الجولة دي، والتدريب الجاي بعد الجولة اللي بعدها.');
  if (S.bids && S.bids.length) out.push(`عندك ${S.bids.length} عروض من أندية تانية على لاعيبتك، مستنية ردك.`);
  out.push(S.savedAt ? `الكارير محفوظ على جهازك، آخر حفظ ${L.endsText(S.savedAt)}.` : 'الكارير بيتحفظ لوحده بعد كل خطوة.');
  return out;
}
