// بث الماتشات: صفحة سماع مستقلة تمامًا عن ماتشات الكارير.
// مفيش أي أزرار إدارة، مفيش قرارات، مفيش وقف. بتختار ماتش وبتسمعه لحد الصافرة.
import { Match } from './match.js';
import { CLUB_BY_ID } from './data.js';
import * as L from './league.js';
import * as TV from './tv.js';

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
// جدول بث حقيقي: بعض الماتشات بدأت خلاص وبعضها لسه، عشان يقدر يدخل في نص أي واحدة
const KICKOFF_OFFSETS = [-24, -15, -7, -2, 4, 12, 19, 26, 33, 40, 47, 54];
function kickoffFor(lg, fx, index){
  const start = L.roundStartAt(lg, fx.round) || Date.now();
  const off = KICKOFF_OFFSETS[index % KICKOFF_OFFSETS.length];
  return start + off * 60 * 1000;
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
  // كل حاجة بتبدأ جوه اللمسة نفسها: فتح الصوت والكلام قبل أي await (شرط iOS)
  start(game, fx, index){
    if (!fx) return;
    try { game.sound.unlock(); } catch (e) {}
    try { game.narr.warmup(); } catch (e) {}
    this.active = true;
    this._spoken = 0;
    const S = game.S;
    const narr = game.narr;
    const body = $('#listen-body');
    if (!body) return;
    body.innerHTML = '';
    const card = el('div', 'card');
    card.appendChild(el('p', null, `${nameOf(fx.home)} ضد ${nameOf(fx.away)}`));
    card.appendChild(el('p', null, 'بث مباشر. مفيش أي حاجة مطلوبة منك — سيب الموبايل واسمع.'));
    body.appendChild(card);
    const out = el('button', 'big secondary', 'اخرج من البث');
    out.type = 'button';
    out.addEventListener('click', () => this.leave(game, 'خرجت من البث. كاريرك زي ما هو.'));
    body.appendChild(out);
    const retry = el('button', 'big secondary', 'شغّل البث من الأول');
    retry.type = 'button';
    retry.addEventListener('click', () => { this.start(game, fx, index); });
    body.appendChild(retry);
    game.show('listen', { focus: false });

    let M;
    try {
      M = new Match({ homeId: fx.home, awayId: fx.away, userSide: 0, needsWinner: false });
      M.difficulty = 'normal';
    } catch (e) {
      try { narr.say('مش قادر أبدأ الماتش ده. جرّب ماتش تاني.'); } catch (e2) {}
      this.active = false;
      return;
    }
    this.M = M;
    this._fixture = fx;
    // هوية البث: القناة والمعلق (زي أي بث بيتسمع)
    try {
      const tvKey = (game.S.league && game.S.league.round) ? 'league' : 'league';
      this.tv = TV.pickFor(tvKey, (game.S.league && game.S.league.round) || 0);
      this.tv.place = CLUB_BY_ID[fx.home] ? CLUB_BY_ID[fx.home].stadium : '';
      const hc = CLUB_BY_ID[fx.home], ac = CLUB_BY_ID[fx.away];
      if (hc && ac){
        const rate = (c) => (c.att * 0.4 + c.mid * 0.35 + c.def * 0.25);
        this.tv.myRating = rate(hc); this.tv.oppRating = rate(ac); this.tv.isHome = true;
      }
      this._say(game, TV.openingLines(this.tv)[0]);
    } catch(e){}
    // دخول في نص الماتش: بنقدّم المحرك بصمت (كله متزامن، مفيش await)
    try {
      const lg0 = game.S.league;
      const wantMinute = minuteNow(lg0, fx, index);
      let g2 = 0;
      while (!M.done && M.minute < wantMinute && g2 < 400){
        g2++;
        try { M.pending = null; } catch(e){}
        let rr = null;
        try { rr = M.next(); } catch(e){ break; }
        let pp = 0;
        while (rr && rr.pending && pp < 6){
          pp++;
          const id = (rr.pending.choices && rr.pending.choices[0] && rr.pending.choices[0].id) || 'continue';
          try { rr = M.choose(id); } catch(e){ rr = null; }
        }
      }
      if (M.minute > 0){
        this._say(game, `دخلت على الماتش وهو شغال: ${M.homeName} ${M.score[0]} مقابل ${M.score[1]} ${M.awayName}، الدقيقة ${M.minute}. من هنا هتسمع الباقي لحد الصافرة.`);
      } else {
        this._say(game, `بث مباشر: ${M.homeName} ضد ${M.awayName}. إنت مستمع بس، مفيش أي حاجة مطلوبة منك.`);
      }
    } catch(e){
      this._say(game, `بث مباشر: ${M.homeName} ضد ${M.awayName}.`);
    }
    this._life = setTimeout(() => this.heartbeat(game, M), 4000);
    // الماتش بيتحرك بمؤقت عادي (setInterval)، مش بوعد كلام ولا requestAnimationFrame
    this._halfSaid = false;
    this._lastMinute = -1;
    this._sameTicks = 0;
    this._ticker = setInterval(() => this._tick(game, M), 900);
    // لو الصفحة رجعت من الخلفية، المؤقت ممكن يكون اتبطّأ: بنعمل نبضة على طول
    try {
      if (!this._visBound){
        this._visBound = true;
        document.addEventListener('visibilitychange', () => {
          if (!document.hidden && this.active && this.M) this._tick(this._g, this.M);
        });
      }
      this._g = game;
    } catch(e){}
    this._tick(game, M);
  },

  // نبضة واحدة: بتقدّم الماتش خطوة، بتتكلم من غير ما تستنى، وبتحمي نفسها
  _tick(game, M){
    if (!this.active || this.M !== M) { try { clearInterval(this._ticker); } catch(e){} return; }
    if (M.done){ this._finish(game, M); return; }
    try { M.pending = null; } catch(e){}
    let r = null;
    try { r = M.next(); } catch(e){ r = null; }
    // قرارات الفريقين: النظام بياخدها بنفسه
    let p = 0;
    while (r && r.pending && p < 6){
      p++;
      const id = (r.pending.choices && r.pending.choices[0] && r.pending.choices[0].id) || 'continue';
      try { r = M.choose(id); } catch(e){ r = null; }
    }
    // الكلام من غير انتظار: بنحط السطر في الطابور وبنسيب المؤقت يمشي
    const beats = (r && r.beats) || [];
    for (const b of beats){
      if (b && typeof b.line === 'string' && /^خلص الماتش/.test(b.line)) continue;
      if (b && b.sound && typeof game.sound[b.sound] === 'function'){ try { game.sound[b.sound](b.soundArg); } catch(e){} }
      if (b && b.line){
        try {
          if (!game.narr.busy || (game.narr.queue || []).length < 2) game.narr.say(b.line, { remember: false });
        } catch(e){}
        this._spoken = Date.now();
        break;   // سطر واحد كل نبضة، عشان ما يتكدّسش كلام
      }
    }
    // استوديو ما بين الشوطين: بيتقال مرة واحدة عند الدقيقة 45
    if (!this._halfSaid && M.minute >= 45){
      this._halfSaid = true;
      try {
        game.narr.say(`وقفة بين الشوطين. ${M.homeName} ${M.score[0]} مقابل ${M.score[1]} ${M.awayName}.`, { remember: false });
        if (this.tv) game.narr.say(TV.halftimeLine(this.tv), { remember: false });
      } catch(e){}
    }
    // حارس: لو الدقيقة واقفة، بنزق الماتش للأمام
    if (M.minute === this._lastMinute){ this._sameTicks++; } else { this._sameTicks = 0; this._lastMinute = M.minute; }
    if (this._sameTicks >= 3){
      this._sameTicks = 0;
      try { M._clock && M._clock(); } catch(e){}
      try { if (!M.done && game.narr.queue && game.narr.queue.length === 0) game.narr.say('البث شغال، ولسه مفيش حاجة خطيرة.', { remember: false }); } catch(e){}
    }
  },

  _finish(game, M){
    if (!this.active || this.M !== M) return;
    try { clearInterval(this._ticker); } catch(e){}
    try { clearTimeout(this._life); } catch(e){}
    this.active = false;
    this.M = null;
    try { game.sound.stopCrowd && game.sound.stopCrowd(); } catch(e){}
    try {
      game.narr.say(`خلص الماتش. ${M.homeName} ${M.score[0]} مقابل ${M.score[1]} ${M.awayName}.`);
      const mom = M.manOfTheMatch();
      if (mom) game.narr.say(`أحسن لاعب في الماتش: ${mom.name} من ${M.sides[M.userSide].club.short}.`);
      if (this.tv) game.narr.say(TV.fulltimeLine(this.tv));
    } catch(e){}
    try {
      const lg = game.S.league;
      const fx = this._fixture;
      if (lg && fx && fx.hs === null){
        L.recordResult(lg, fx, M.score[0], M.score[1]);
        try { L.attributeGoals(lg, fx); } catch(e){}
        if (!lg.topScorers) lg.topScorers = {};
        for (const side of M.sides){
          for (const g of (side.goals || [])){
            const cur = lg.topScorers[g.scorer] || { goals: 0, club: side.club.id };
            cur.goals = (cur.goals || 0) + 1; cur.club = side.club.id;
            lg.topScorers[g.scorer] = cur;
          }
        }
        L.save(game.S);
        try { game.narr.say('النتيجة اتسجّلت في جدول الدوري زي أي ماتش عادية.'); } catch(e){}
        // إيه اللي النتيجة دي عملته في الجدول
        try {
          const t = L.tableFor(lg);
          const posOf = (id) => { const i = t.findIndex(r => r.id === id); return i < 0 ? null : { pos: i + 1, pts: t[i].pts, name: t[i].name }; };
          const h = posOf(fx.home), a = posOf(fx.away);
          const bits = [];
          if (h) bits.push(`${h.name} بقى في المركز ${h.pos} بـ${h.pts} نقطة`);
          if (a) bits.push(`${a.name} في المركز ${a.pos} بـ${a.pts} نقطة`);
          if (bits.length) game.narr.say(`بالنتيجة دي، ${bits.join('، و')}.`, { remember: false });
        } catch(e){}
      }
    } catch(e){}
    setTimeout(() => { try { this.open(game); } catch(e){} }, 1500);
  },

  // كلام البث: كل سطر ليه وقت أقصى، فلو الصوت ما اشتغلش البث بيكمل
  _say(game, line){
    try { game.narr.say(line, { remember: false }); } catch (e) {}
    this._spoken = Date.now();
  },

  async _awaitSay(game, line){
    const narr = game.narr;
    const cap = Math.min(14000, 3000 + String(line || '').length * 130);
    try {
      await Promise.race([
        narr.say(line, { remember: false }),
        new Promise((r) => setTimeout(r, cap))
      ]);
    } catch (e) {}
    this._spoken = Date.now();
  },

  // نبض الحياة: لو مفيش كلام بعد شوية، بيقول إنه بدأ، ولو واقف بيقول إنه واقف
  heartbeat(game, M){
    if (!this.active || this.M !== M) return;
    try {
      const silentFor = Date.now() - (this._spoken || 0);
      if (M.minute === 0 && silentFor > 3500){
        this._say(game, 'البث لسه بيبدأ. لو ما سمعتش تعليق بعد شوية، دوس على «شغّل البث من الأول».');
      }
      if (M.minute === 0 && silentFor > 9000){
        this._say(game, 'البث واقف. دوس على زرار «شغّل البث من الأول» عشان يبدأ من جديد.');
        return;
      }
    } catch (e) {}
    this._life = setTimeout(() => this.heartbeat(game, M), 4000);
  },

  async _run(game, fx, index, M){
    const S = game.S;
    const narr = game.narr;
    const lg = S.league;
    const startMinute = minuteNow(lg, fx, index);
    try { game.sound.startCrowd(); } catch (e) {}

    if (startMinute > 0){
      let guard = 0;
      while (this.active && this.M === M && !M.done && M.minute < startMinute && guard < 300){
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
      if (this.active && this.M === M){
        await this._awaitSay(game, `دخلت على الماتش وهو شغال: ${M.homeName} ${M.score[0]} مقابل ${M.score[1]} ${M.awayName}، الدقيقة ${M.minute}. من هنا هتسمع الباقي لحد الصافرة.`);
      }
    } else {
      await this._awaitSay(game, `الصافرة. ${M.homeName} ضد ${M.awayName}.`);
    }

    let stalls = 0;
    let lastMinute = -1;
    let guard = 0;
    while (this.active && this.M === M && !M.done && guard < 600){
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
    try { clearTimeout(this._life); } catch (e) {}

    await this._awaitSay(game, `خلص الماتش. ${M.homeName} ${M.score[0]} مقابل ${M.score[1]} ${M.awayName}.`);
    try {
      const mom = M.manOfTheMatch();
      if (mom) await this._awaitSay(game, `أحسن لاعب في الماتش: ${mom.name} من ${M.sides[M.userSide].club.short}.`);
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
        await this._awaitSay(game, 'النتيجة اتسجلت في جدول الدوري زي أي ماتش عادية.');
      }
    } catch (e) {}

    this.active = false;
    this.M = null;
    try { game.sound.stopCrowd && game.sound.stopCrowd(); } catch (e) {}
    await this._awaitSay(game, 'تقدر تسمع ماتش تاني من نفس الشاشة، أو ترجع لفريقك.');
    this.open(game);
  },

  // ---------- كلام البث: من غير أي أسئلة ----------
  async playBeats(game, beats){
    for (const b of (beats || [])){
      if (b && typeof b.line === 'string' && /^خلص الماتش/.test(b.line)) continue;
      if (b.pause) await wait(b.pause);
      if (b.sound && typeof game.sound[b.sound] === 'function'){ try { game.sound[b.sound](b.soundArg); } catch (e) {} }
      if (b.line){
        await this._awaitSay(game, b.line);
        if (b.ring) await wait(b.ring);
      }
      if (!this.active) return;
    }
  },

  leave(game, msg){
    this.active = false;
    this.M = null;
    try { clearTimeout(this._life); } catch (e) {}
    try { clearInterval(this._ticker); } catch (e) {}
    try { game.narr.stop(); } catch (e) {}
    try { game.sound.stopCrowd && game.sound.stopCrowd(); } catch (e) {}
    game.show('home', { focus: true });
    try { game.renderHome(); } catch (e) {}
    try { game.narr.say(msg || 'خرجت من البث.'); } catch (e) {}
  }
};
