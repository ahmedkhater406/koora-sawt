// بث الماتشات: صفحة سماع مستقلة تمامًا عن ماتشات الكارير.
// مفيش أي أزرار إدارة، مفيش قرارات، مفيش وقف. بتختار ماتش وبتسمعه لحد الصافرة.
import { Match } from './match.js';
import { CLUB_BY_ID } from './data.js';
import * as L from './league.js';

const $ = (s) => document.querySelector(s);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const nameOf = (id) => (CLUB_BY_ID[id] ? CLUB_BY_ID[id].name : id);

function el(tag, cls, text){
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}

// كل ماتش في الجولة ليه وقت بداية، فالمستمع يقدر يدخل في نص الماتش
function kickoffFor(lg, fx, index){
  const start = L.roundStartAt(lg, fx.round);
  if (!start) return Date.now();
  return start + index * 3 * 60 * 1000;
}

function minuteNow(lg, fx, index){
  const ko = kickoffFor(lg, fx, index);
  const elapsedMin = (Date.now() - ko) / 60000;
  // 90 دقيقة ماتش بتتاخد أسرع شوية في البث
  const m = Math.floor(elapsedMin * 2.2);
  return Math.max(0, Math.min(95, m));
}

export const Listen = {
  active: false,
  M: null,

  // ---------- قايمة الماتشات ----------
  open(game){
    const S = game.S;
    const body = $('#listen-body');
    if (!body) return;
    body.innerHTML = '';
    this.active = false;
    this.M = null;
    const lg = S.league;
    const list = [];
    const mine = S.clubId;
    if (lg && lg.fixtures){
      // ماتش فريقك مش هنا: ده بيتلعب في الكارير، مش في البث
      const pending = lg.fixtures.filter(f => f.hs === null && f.home !== mine && f.away !== mine);
      const thisRound = pending.filter(f => f.round === Math.min(lg.round, lg.totalRounds));
      (thisRound.length ? thisRound : pending).slice(0, 12).forEach((fx, i) => list.push({ fx, i, comp: lg.name || 'الدوري' }));
    }
    body.appendChild(el('p', 'card', 'بث الماتشات: بتختار ماتش وتسمعه من غير ما تلعب أو تدير أي حاجة. مفيش أزرار تحكم جوه البث، والخروج بس هو اللي في إيدك. لو الماتش بدأ خلاص، هتدخل معاه من الدقيقة اللي هو فيها.'));
    if (!list.length){
      body.appendChild(el('p', null, 'مفيش ماتشات مستنية دلوقتي. كل ماتشات الجولة اتلعبت — ارجع بعد الجولة الجاية.'));
      game.show('listen', { focus: true });
      game.narr.say('بث الماتشات. مفيش ماتشات مستنية دلوقتي، كل ماتشات الجولة اتلعبت.');
      return;
    }
    list.forEach((item) => {
      const fx = item.fx;
      const min = minuteNow(lg, fx, item.i);
      const status = min <= 0 ? 'لسه بيبدأ' : min >= 94 ? 'قرب يخلص' : `شغال دلوقتي، الدقيقة ${min}`;
      const b = el('button', 'big', `${nameOf(fx.home)} ضد ${nameOf(fx.away)} — ${status}`);
      b.type = 'button';
      b.addEventListener('click', () => this.start(game, fx, item.i));
      body.appendChild(b);
    });
    game.show('listen', { focus: true });
    game.narr.say(`بث الماتشات. عندك ${list.length} ماتش تسمعه. ${list.slice(0, 3).map((x) => `${nameOf(x.fx.home)} ضد ${nameOf(x.fx.away)}`).join('، و')}. اختار واحد وهتلاقي البث شغال لوحده.`);
  },

  // ---------- البث نفسه ----------
  async start(game, fx, index){
    if (!fx) return;
    this.active = true;
    const S = game.S;
    const lg = S.league;
    const narr = game.narr;
    const sound = game.sound;
    const body = $('#listen-body');
    body.innerHTML = '';
    // شاشة البث: عنوان + زرار خروج واحد بس
    const card = el('div', 'card');
    card.appendChild(el('p', null, `${nameOf(fx.home)} ضد ${nameOf(fx.away)}`));
    card.appendChild(el('p', null, 'بث مباشر. مفيش أي حاجة مطلوبة منك — سيب الموبايل واسمع.'));
    body.appendChild(card);
    const out = el('button', 'big secondary', 'اخرج من البث');
    out.type = 'button';
    out.addEventListener('click', () => this.leave(game, 'خرجت من البث. كاريرك زي ما هو.'));
    body.appendChild(out);

    const M = new Match({ homeId: fx.home, awayId: fx.away, userSide: 0, needsWinner: false });
    M.difficulty = 'normal';
    this.M = M;
    game.show('listen', { focus: false });

    const startMinute = minuteNow(lg, fx, index);
    try { sound.unlock(); sound.startCrowd(); } catch (e) {}

    if (startMinute <= 0){
      await narr.say(`بث مباشر: ${M.homeName} ضد ${M.awayName}. الماتش لسه بيبدأ، والصافرة بعد لحظة.`);
    } else {
      // دخول في نص الماتش: بنسخّن المحرك بصمت لحد الدقيقة الحالية
      let guard = 0;
      while (!M.done && M.minute < startMinute && guard < 300){
        guard++;
        try { M.pending = null; } catch (e) {}
        let r = null;
        try { r = M.next(); } catch (e) { break; }
        let p = 0;
        while (r && r.pending && p < 6){
          p++;
          const id = (r.pending.choices && r.pending.choices[0] && r.pending.choices[0].id) || 'continue';
          try { r = M.choose(id); } catch (e) { r = null; }
        }
      }
      await narr.say(`دخلت على الماتش وهو شغال: ${M.homeName} ${M.score[0]} مقابل ${M.score[1]} ${M.awayName}، الدقيقة ${M.minute}. من هنا هتسمع الباقي لحد الصافرة.`);
    }

    let stalls = 0;
    let lastMinute = -1;
    let guard = 0;
    while (this.active && this.M === M && !M.done && guard < 500){
      guard++;
      try { M.pending = null; } catch (e) {}
      let r = null;
      try { r = M.next(); } catch (e) { break; }
      try { if (r && r.beats && r.beats.length) await this.playBeats(game, r.beats); } catch (e) {}
      let p = 0;
      while (r && r.pending && p < 6){
        p++;
        const id = (r.pending.choices && r.pending.choices[0] && r.pending.choices[0].id) || 'continue';
        let rr = null;
        try { rr = M.choose(id); } catch (e) { rr = null; }
        try { if (rr && rr.beats && rr.beats.length) await this.playBeats(game, rr.beats); } catch (e) {}
        r = (rr && rr.pending) ? rr : null;
      }
      if (this.M !== M) return;
      if (M.minute === lastMinute) stalls++; else { stalls = 0; lastMinute = M.minute; }
      if (stalls >= 8){ stalls = 0; try { M._clock && M._clock(); } catch (e) {} }
      await wait(120);
    }
    if (!this.active || this.M !== M) return;

    try {
      await narr.say(`خلص الماتش. ${M.homeName} ${M.score[0]} مقابل ${M.score[1]} ${M.awayName}.`);
      const mom = M.manOfTheMatch();
      if (mom) await narr.say(`أحسن لاعب في الماتش: ${mom.name} من ${M.sides[M.userSide].club.short}.`);
    } catch (e) {}

    try {
      if (lg && fx.hs === null){
        L.recordResult(lg, fx, M.score[0], M.score[1]);
        try { L.attributeGoals(lg, fx); } catch (e) {}
        if (!lg.topScorers) lg.topScorers = {};
        for (const side of M.sides){
          for (const g of (side.goals || [])){
            const cur = lg.topScorers[g.scorer] || { goals: 0, club: side.club.id };
            cur.goals = (cur.goals || 0) + 1; cur.club = side.club.id;
            lg.topScorers[g.scorer] = cur;
          }
        }
        L.save(S);
        try { await narr.say('النتيجة اتسجلت في جدول الدوري زي أي ماتش عادية.'); } catch (e) {}
      }
    } catch (e) {}

    this.active = false;
    this.M = null;
    try { sound.stopCrowd && sound.stopCrowd(); } catch (e) {}
    try { await narr.say('تقدر تسمع ماتش تاني من نفس الشاشة، أو ترجع لفريقك.'); } catch (e) {}
    this.open(game);
  },

  // ---------- كلام البث: من غير أي أسئلة ----------
  async playBeats(game, beats){
    const narr = game.narr;
    for (const b of (beats || [])){
      if (b && typeof b.line === 'string' && /^خلص الماتش/.test(b.line)) continue;
      if (b.pause) await wait(b.pause);
      if (b.sound && typeof game.sound[b.sound] === 'function'){ try { game.sound[b.sound](b.soundArg); } catch (e) {} }
      if (b.line){
        try { await narr.say(b.line, { remember: false }); } catch (e) {}
        if (b.ring) await wait(b.ring);
      }
      if (!this.active) return;
    }
  },

  leave(game, msg){
    this.active = false;
    this.M = null;
    try { game.narr.stop(); } catch (e) {}
    try { game.sound.stopCrowd && game.sound.stopCrowd(); } catch (e) {}
    game.show('home', { focus: true });
    try { game.renderHome(); } catch (e) {}
    try { game.narr.say(msg || 'خرجت من البث.'); } catch (e) {}
  }
};
