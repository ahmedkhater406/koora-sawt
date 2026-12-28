// الشاشات وربط كل حاجة ببعضها.
import { CLUBS, CLUB_BY_ID, STYLE_TEXT, styleOf, objectiveFor, objectiveMet, isDerby } from './data.js';
import { Match, quickSim } from './match.js';
import * as L from './league.js';
import { statusLine, C } from './commentary.js';

const $ = sel => document.querySelector(sel);
const oppIdSafe = (game, fx) => (fx.home === game.S.clubId ? fx.away : fx.home);
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };

export class Game {
  constructor(sound, narrator){
    this.sound = sound;
    this.narr = narrator;
    this.S = L.load();
    this.M = null;
    this.lastLines = [];
    this.paused = false;
    this.overlay = false;
    this.busy = false;
    this.mode = 'friendly';       // friendly | league | cup
    this.context = null;
    this._wire();
  }

  // ---------- أدوات ----------
  announce(text, opts){
    if (opts && opts.focus){ }
    this.narr.say(text);
  }

  show(id, { focus = true, speak = null } = {}){
    document.querySelectorAll('.screen').forEach(s => { s.hidden = s.id !== 'screen-' + id; });
    if (focus){
      const h = document.querySelector('#screen-' + id + ' h2');
      if (h) h.focus();
    }
    if (speak) this.narr.say(speak);
  }

  _wire(){
    const S = this.S;
    $('#btn-mode-sr').addEventListener('click', () => this._setMode('sr'));
    $('#btn-mode-tts').addEventListener('click', () => this._setMode('tts'));
    $('#btn-quick').addEventListener('click', () => this.startFriendly());
    $('#btn-resume').addEventListener('click', () => this.resumeMatch());
    $('#btn-next-league').addEventListener('click', () => { this.kind = 'league'; this.playCompetitionMatch(false); });
    $('#btn-next-cup').addEventListener('click', () => { this.kind = 'cup'; this.playCompetitionMatch(false); });
    $('#btn-league').addEventListener('click', () => this.openLeague('league'));
    $('#btn-cup').addEventListener('click', () => this.openLeague('cup'));
    $('#btn-change-club').addEventListener('click', () => this.renderClubs());
    $('#btn-settings').addEventListener('click', () => this.renderSettings());
    $('#btn-help').addEventListener('click', () => this.renderHelp());
    $('#btn-club-back').addEventListener('click', () => this.show('home'));
    $('#btn-league-back').addEventListener('click', () => this.show('home'));
    $('#btn-settings-back').addEventListener('click', () => this.show('home'));
    $('#btn-help-back').addEventListener('click', () => this.show('home'));
    $('#btn-play-fixture').addEventListener('click', () => this.playCompetitionMatch(false));
    $('#btn-sim-fixture').addEventListener('click', () => this.playCompetitionMatch(true));
    $('#btn-standings').addEventListener('click', () => this.showStandings());
    $('#btn-fixtures').addEventListener('click', () => this.showFixtures());
    $('#btn-scorers').addEventListener('click', () => this.showScorers());
    $('#btn-events').addEventListener('click', () => this.showEvents());
    // اختصارات الكيبورد على الكمبيوتر
    document.addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target && e.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (!this.M || document.querySelector('#screen-match').hidden) return;
      if (/^[1-9]$/.test(e.key)){
        const btns = document.querySelectorAll('#match-actions button');
        const idx = parseInt(e.key, 10) - 1;
        if (btns[idx]){ e.preventDefault(); btns[idx].click(); }
        return;
      }
      const k = e.key.toLowerCase();
      if (k === 'r'){ e.preventDefault(); if (this.lastLines.length) this.narr.say(this.lastLines); }
      else if (k === 's'){ e.preventDefault(); this.sayStatus(); }
      else if (k === 'p'){ e.preventDefault(); this.togglePause(); }
      else if (k === 'l'){ e.preventDefault(); this.showLineup(); }
    });
    $('#btn-repeat').addEventListener('click', () => { if (this.lastLines.length) this.narr.say(this.lastLines); });
    $('#btn-status').addEventListener('click', () => this.sayStatus());
    $('#btn-lineup').addEventListener('click', () => this.showLineup());
    $('#btn-quit').addEventListener('click', () => this.quitMatch());
    $('#btn-pause').addEventListener('click', () => this.togglePause());
  }

  async _setMode(mode){
    this.S.mode = mode;
    this.S.seenWelcome = true;
    this.narr.setMode(mode);
    L.save(this.S);
    await this.sound.unlock();
    if (mode === 'tts'){
      this.narr.say('تمام، صوت اللعبة هو اللي هيقرأ لك. يلا نبدأ.');
    }
    if (!this.S.clubId) this.renderClubs();
    else this.show('home');
  }

  boot(){
    // لو الجهاز مفيهوش صوت عربي، نرجع لقارئ الشاشة أحسن من تعليق مقطوع
    if (this.S.mode === 'tts' && this.narr.supported){
      const voices = window.speechSynthesis.getVoices() || [];
      if (voices.length && !this.narr.voice){
        this.S.mode = 'sr';
        this.S.noArabicVoice = true;
        L.save(this.S);
      }
    }
    this.narr.setMode(this.S.mode);
    this.narr.setRate(this.S.rate);
    this.sound.setVolume(this.S.volume);
    if (!this.S.clubId){
      if (this.S.mode && this.S.seenWelcome) this.renderClubs();
      else this.show('welcome', { focus: true });
      return;
    }
    this.renderHome();
  }

  // ---------- اختيار الفريق ----------
  renderClubs(){
    const list = $('#club-list');
    list.innerHTML = '';
    for (const c of CLUBS){
      const b = el('button', 'big');
      b.type = 'button';
      b.textContent = `${c.name} (${c.nick}) — هجوم ${c.att}، وسط ${c.mid}، دفاع ${c.def}`;
      b.addEventListener('click', () => this.chooseClub(c.id));
      list.appendChild(b);
    }
    this.show('club', { speak: 'اختار فريقك من القائمة.' });
  }

  async chooseClub(id){
    const isNew = this.S.clubId !== id;
    this.S.clubId = id;
    if (!this.S.league || isNew){ this.S.league = L.newLeague(); this.S.cup = L.newCup(id); }
    L.save(this.S);
    await this.sound.unlock();
    this.show('home');
    this.renderHome();
    const nx = $('#btn-next-league');
    const extra = nx && !nx.hidden ? ` ماتشك الجاي ${nx.textContent.replace(/^العب /, '')}.` : '';
    this.narr.say(`اخترت ${CLUB_BY_ID[id].name}. ملعبك ${CLUB_BY_ID[id].stadium}. الدوري جاهز، اختار من القائمة.${extra}`);
  }

  renderHome(){
    const c = CLUB_BY_ID[this.S.clubId];
    const line = c ? `فريقك: ${c.name} (${c.nick}). ملعبك: ${c.stadium}.` : 'لسه مختارتش فريق.';
    $('#home-club-line').textContent = line;
    const rb = $('#btn-resume');
    if (rb){
      const has = !!(this.S.match && this.S.match.state);
      rb.hidden = !has;
      if (has){
        const st = this.S.match.state;
        const hn = st.sides[0].clubId, an = st.sides[1].clubId;
        rb.textContent = `كمّل الماتش اللي وقفته (${(CLUB_BY_ID[hn]||{}).short || ''} ${st.score[0]} - ${st.score[1]} ${(CLUB_BY_ID[an]||{}).short || ''}، الدقيقة ${st.minute})`;
      }
    }
    // اختصارات: ماتش الجولة وماتش الكأس من الرئيسية على طول
    let extra = '';
    const lgBtn = $('#btn-next-league');
    if (lgBtn){
      const lg = this.S.league;
      const fx = lg && lg.round <= lg.totalRounds ? L.userFixture(lg, this.S.clubId) : null;
      if (fx){
        const opp = CLUB_BY_ID[fx.home === this.S.clubId ? fx.away : fx.home];
        const derby = isDerby(fx.home, fx.away);
        lgBtn.hidden = false;
        lgBtn.textContent = `العب ماتش الجولة ${lg.round} ضد ${opp.short}${derby ? ' (ديربي)' : ''}`;
        extra += ` عندك ماتش الجولة ${lg.round} ضد ${opp.name}${derby ? '، وديربي' : ''}.`;
      } else {
        lgBtn.hidden = true;
      }
    }
    const cpBtn = $('#btn-next-cup');
    if (cpBtn){
      const cup = this.S.cup;
      const tie = cup && !cup.done ? L.cupOpponent(cup, this.S.clubId) : null;
      if (tie){
        const opp = CLUB_BY_ID[tie.home === this.S.clubId ? tie.away : tie.home];
        cpBtn.hidden = false;
        cpBtn.textContent = `العب ماتش الكأس (${cup.stage}) ضد ${opp.short}`;
        extra += ` وفي الكأس ماتش ${cup.stage} ضد ${opp.name}.`;
      } else {
        cpBtn.hidden = true;
      }
    }
    this.show('home', { speak: null });
    this.announce(line + extra);
  }

  // ---------- الدوري والكأس ----------
  openLeague(kind){
    this.kind = kind;
    if (kind === 'cup' && !this.S.cup) this.S.cup = L.newCup(this.S.clubId);
    if (kind === 'league' && !this.S.league) this.S.league = L.newLeague();
    this.renderLeague();
  }

  renderLeague(){
    const body = $('#league-body');
    body.innerHTML = '';
    const club = CLUB_BY_ID[this.S.clubId];
    const isCup = this.kind === 'cup';
    const h = el('h3', null, isCup ? 'كأس النيل' : `الدوري — الجولة ${Math.min(this.S.league.round, this.S.league.totalRounds)} من ${this.S.league.totalRounds}`);
    body.appendChild(h);

    if (isCup){
      const cup = this.S.cup;
      if (cup.done){
        const champ = CLUB_BY_ID[cup.champion];
        const iWonCup = cup.champion === this.S.clubId;
        body.appendChild(el('p', 'card', iWonCup
          ? `كسبت كأس النيل! البطل: ${champ ? champ.name : ''}. مبروك.`
          : `الكأس خلص. البطل: ${champ ? champ.name : ''}. تقدر تبدأ كأس جديد.`));
        if (iWonCup){
          try { this.sound.goal(); this.sound.chant(champ.chant); } catch(e){}
          this.narr.say(C.trophy(champ.name));
        }
        $('#btn-play-fixture').hidden = true; $('#btn-sim-fixture').hidden = true;
        const nb = el('button', 'big', 'ابدأ كأس جديد');
        nb.type = 'button';
        nb.addEventListener('click', () => { this.S.cup = L.newCup(this.S.clubId); L.save(this.S); this.renderLeague(); });
        body.appendChild(nb);
      } else {
        const tie = L.cupOpponent(cup, this.S.clubId);
        $('#btn-play-fixture').hidden = !tie; $('#btn-sim-fixture').hidden = !tie;
        if (tie){
          const opp = tie.home === this.S.clubId ? tie.away : tie.home;
          body.appendChild(el('p', 'card', `دور ${cup.stage}. ماتشك مع ${CLUB_BY_ID[opp].name}.`));
          const stc = STYLE_TEXT[styleOf(opp)] || STYLE_TEXT.balanced;
          body.appendChild(el('p', null, `بيلعب ${stc.name}: ${stc.note}.`));
        } else {
          body.appendChild(el('p', 'card', 'فريقك خرج من الكأس. تقدر تتفرج على باقي الأدوار.'));
        }
      }
    } else {
      const league = this.S.league;
      const fx = L.userFixture(league, this.S.clubId);
      if (league.round > league.totalRounds){
        const t = L.tableFor(league);
        body.appendChild(el('p', 'card', `الدوري خلص. البطل: ${t[0].name}. فريقك خلص في المركز ${t.findIndex(r => r.id === this.S.clubId) + 1}.`));
        $('#btn-play-fixture').hidden = true; $('#btn-sim-fixture').hidden = true;
        const mine = t.find(r => r.id === this.S.clubId);
        const pos = t.findIndex(r => r.id === this.S.clubId) + 1;
        if (mine){
          body.appendChild(el('p', null, `موسمك: ${mine.w} فوز، ${mine.d} تعادل، ${mine.l} خسارة. سجلت ${mine.gf} وجالك ${mine.ga}.`));
          const top = Object.keys(this.S.scorers || {}).map(n => ({ n, ...this.S.scorers[n] })).sort((a, b) => b.goals - a.goals)[0];
          if (top) body.appendChild(el('p', null, `هداف الموسم: ${top.n} بـ${top.goals} هدف.`));
        }
        const objDone = objectiveFor(this.S.clubId);
        const metDone = objectiveMet(objDone.id, pos);
        body.appendChild(el('p', 'card', `هدف مجلس الإدارة كان: ${objDone.text}. النتيجة: المركز ${pos} — ${metDone ? 'الهدف اتحقق' : 'الهدف ما اتحققش'}.`));
        if (!this.S.seasons) this.S.seasons = [];
        if (!league.settled){
          league.settled = true;
          this.S.seasons.push({ season: this.S.seasons.length + 1, pos, pts: mine ? mine.pts : 0, champion: t[0].name, met: metDone });
          L.save(this.S);
        }
        if (this.S.seasons.length){
          body.appendChild(el('h3', null, 'سجل المواسم'));
          const hist = el('ul', 'plain');
          this.S.seasons.slice(-4).reverse().forEach(x => hist.appendChild(el('li', null,
            `الموسم ${x.season}: المركز ${x.pos} بـ${x.pts} نقطة، البطل ${x.champion}، ${x.met ? 'الهدف اتحقق' : 'الهدف ما اتحققش'}`)));
          body.appendChild(hist);
        }
        const nb = el('button', 'big', 'ابدأ موسم جديد');
        nb.type = 'button';
        nb.addEventListener('click', () => {
          this.S.league = L.newLeague();
          L.save(this.S);
          this.renderLeague();
          this.narr.say(`موسم جديد. هدف مجلس الإدارة: ${objectiveFor(this.S.clubId).text}.`);
        });
        body.appendChild(nb);
      } else if (fx){
        $('#btn-play-fixture').disabled = false; $('#btn-sim-fixture').disabled = false;
        const home = CLUB_BY_ID[fx.home], away = CLUB_BY_ID[fx.away];
        body.appendChild(el('p', 'card', `الجولة ${league.round}: ${home.name} ضد ${away.name}.`));
        const oppId = fx.home === this.S.clubId ? fx.away : fx.home;
        const st = STYLE_TEXT[styleOf(oppId)] || STYLE_TEXT.balanced;
        body.appendChild(el('p', null, `الخصم ${CLUB_BY_ID[oppId].name} بيلعب ${st.name}: ${st.note}.`));
        const played = league.fixtures.some(f => f.hs !== null);
        const pos = L.tableFor(league).findIndex(r => r.id === this.S.clubId) + 1;
        const objText = objectiveFor(this.S.clubId).text;
        const susp = Object.keys(this.S.discipline || {}).filter(n => (this.S.discipline[n].ban || 0) > 0);
        if (susp.length) body.appendChild(el('p', null, `موقوف للماتش الجاي: ${susp.join('، ')}.`));
        if (isDerby(fx.home, fx.away)){
          const rivalId = fx.home === this.S.clubId ? fx.away : fx.home;
          body.appendChild(el('p', 'card', `ديربي! ماتشك الجاي ضد غريمك ${CLUB_BY_ID[rivalId].name}. ماتش مش زي أي ماتش.`));
        }
        if (played){
          body.appendChild(el('p', null, `فريقك في المركز ${pos} في الدوري.`));
          body.appendChild(el('p', null, C.objectiveLine(objText, pos)));
        } else {
          body.appendChild(el('p', null, `الدوري لسه ما بدأش. هدف مجلس الإدارة: ${objText}.`));
        }
        const form = L.formFor(league, this.S.clubId, 5);
        if (form.length) body.appendChild(el('p', null, `آخر ${form.length} ماتشات: ${L.formText(form)}.`));
        const stk = L.streakFor(league, this.S.clubId);
        if (stk && stk.count >= 2){
          const word = stk.result === 'W' ? 'فوز' : stk.result === 'L' ? 'خسارة' : 'تعادل';
          body.appendChild(el('p', null, `${stk.count} ${word} على التوالي.`));
        }
        const oppForm = L.formFor(league, oppIdSafe(this, fx), 5);
        if (oppForm.length) body.appendChild(el('p', null, `آخر ماتشات الخصم: ${L.formText(oppForm)}.`));
      }
    }
    if (this.S.history && this.S.history.length){
      const hh = el('h3', null, 'آخر الأحداث');
      body.appendChild(hh);
      const ul = el('ul', 'plain');
      this.S.history.slice(-5).reverse().forEach(t => ul.appendChild(el('li', null, t)));
      body.appendChild(ul);
    }
    const done = !isCup && this.S.league.round > this.S.league.totalRounds;
    if (done){
      const t2 = L.tableFor(this.S.league);
      const mine2 = t2.find(r => r.id === this.S.clubId);
      const pos2 = t2.findIndex(r => r.id === this.S.clubId) + 1;
      this.show('league', { focus: true });
      if (mine2){
        this.narr.say(C.seasonSummary(t2[0].name, pos2, mine2.w, mine2.d, mine2.l, mine2.gf, mine2.ga));
        const obj2 = objectiveFor(this.S.clubId);
        const met2 = objectiveMet(obj2.id, pos2);
        try { this.sound.knock(); } catch(e){}
        this.narr.say(C.chairVerdict(CLUB_BY_ID[this.S.clubId].short, met2, pos2, obj2.text), { pitch: 0.62, rate: 0.92 });
      }
    } else {
      this.show('league', { speak: 'البطولة. اختار من الأزرار اللي تحت.' });
    }
  }

  showStandings(){
    const t = L.tableFor(this.S.league);
    const body = $('#league-body');
    body.innerHTML = '';
    const table = el('table');
    const cap = el('caption', null, 'ترتيب الدوري — ف: فوز، ت: تعادل، خ: خسارة');
    table.appendChild(cap);
    const head = el('tr');
    ['#', 'الفريق', 'لعب', 'ف', 'ت', 'خ', 'أهداف', 'آخر 5', 'نقاط'].forEach((h, i) => {
      const th = el('th', null, h); th.scope = 'col'; head.appendChild(th);
    });
    const thead = el('thead'); thead.appendChild(head); table.appendChild(thead);
    const tb = el('tbody');
    t.forEach((r, i) => {
      const tr = el('tr');
      if (r.id === this.S.clubId) tr.className = 'me';
      const form = L.formShort(L.formFor(this.S.league, r.id, 5)) || '—';
      [String(i + 1), r.name, String(r.p), String(r.w), String(r.d), String(r.l), `${r.gf}-${r.ga}`, form, String(r.pts)]
        .forEach(v => tr.appendChild(el('td', null, v)));
      tb.appendChild(tr);
    });
    table.appendChild(tb);
    const wrap = el('div', 'table-wrap');
    wrap.tabIndex = 0; wrap.setAttribute('role', 'region'); wrap.setAttribute('aria-label', 'جدول ترتيب الدوري');
    wrap.appendChild(table); body.appendChild(wrap);
    const top = t.slice(0, 5).map((r, i) => `${i + 1}. ${r.name}، ${r.pts} نقطة`).join('. ');
    this.show('league', { focus: false });
    this.narr.say('ترتيب الدوري. ' + top);
  }

  showScorers(){
    const body = $('#league-body');
    body.innerHTML = '';
    const sc = this.S.scorers || {};
    const rows = Object.keys(sc).map(n => ({ name: n, ...sc[n] })).sort((a, b) => b.goals - a.goals).slice(0, 12);
    body.appendChild(el('h3', null, 'هدّافو الدوري'));
    if (!rows.length){
      body.appendChild(el('p', 'card', 'لسه محدش سجل. العب ماتشات والهدافين هيتسجلوا هنا.'));
    } else {
      const table = el('table');
      const cap = el('caption', null, 'أكتر اللاعيبة تسجيلًا');
      table.appendChild(cap);
      const head = el('tr');
      ['#', 'اللاعب', 'الفريق', 'أهداف'].forEach(h => { const th = el('th', null, h); th.scope = 'col'; head.appendChild(th); });
      const thead = el('thead'); thead.appendChild(head); table.appendChild(thead);
      const tb = el('tbody');
      rows.forEach((r, i) => {
        const tr = el('tr');
        [String(i + 1), r.name, r.club || '', String(r.goals)].forEach(v => tr.appendChild(el('td', null, v)));
        tb.appendChild(tr);
      });
      table.appendChild(tb);
      const wrap = el('div', 'table-wrap');
      wrap.tabIndex = 0; wrap.setAttribute('role', 'region'); wrap.setAttribute('aria-label', 'جدول هدافي الدوري');
      wrap.appendChild(table); body.appendChild(wrap);
    }
    this.show('league', { focus: false });
    this.narr.say(rows.length ? 'هدّافو الدوري. ' + rows.slice(0, 5).map((r, i) => `${i + 1}. ${r.name} بـ${r.goals}`).join('. ') : 'لسه مفيش أهداف.');
  }

  showFixtures(){
    const body = $('#league-body');
    body.innerHTML = '';
    if (this.kind === 'cup'){
      const ul = el('ul', 'plain');
      for (const t of this.S.cup.ties){
        const txt = `${t.stage}: ${L.nameOf(t.home)} ${t.hs == null ? '-' : t.hs} / ${t.as == null ? '-' : t.as} ${L.nameOf(t.away)}` +
          (t.winner ? ` — الصاعد: ${L.nameOf(t.winner)}` : '');
        ul.appendChild(el('li', null, txt));
      }
      body.appendChild(ul);
      this.show('league', { focus: false });
      this.narr.say('ماتشات الكأس على الشاشة.');
      return;
    }
    const round = Math.min(this.S.league.round, this.S.league.totalRounds);
    const ul = el('ul', 'plain');
    for (const f of L.roundFixtures(this.S.league, round)){
      const txt = `${L.nameOf(f.home)} ${f.hs == null ? '-' : f.hs} / ${f.as == null ? '-' : f.as} ${L.nameOf(f.away)}`;
      ul.appendChild(el('li', null, txt));
    }
    body.appendChild(el('h3', null, `ماتشات الجولة ${round}`));
    body.appendChild(ul);
    this.show('league', { focus: false });
    this.narr.say(`ماتشات الجولة ${round} على الشاشة.`);
  }

  playCompetitionMatch(simulate){
    const isCup = this.kind === 'cup';
    if (isCup){
      const tie = L.cupOpponent(this.S.cup, this.S.clubId);
      if (!tie) return;
      const userIsHome = tie.home === this.S.clubId;
      if (simulate){
        const r = quickSim(tie.home, tie.away);
        tie.hs = r.home; tie.as = r.away;
        tie.winner = tie.hs >= tie.as ? tie.home : tie.away;
        L.advanceCup(this.S.cup, this.S.clubId);
        L.save(this.S);
        this.renderLeague();
        this.narr.say(`خلصت. ${L.nameOf(tie.home)} ${tie.hs} مقابل ${tie.as} ${L.nameOf(tie.away)}.`);
        return;
      }
      this.startMatch(tie.home, tie.away, userIsHome ? 0 : 1, 'cup', tie);
    } else {
      const fx = L.userFixture(this.S.league, this.S.clubId);
      if (!fx) return;
      const userIsHome = fx.home === this.S.clubId;
      if (simulate){
        const r = quickSim(fx.home, fx.away);
        fx.hs = r.home; fx.as = r.away;
        L.finishRound(this.S.league, this.S.clubId);
        L.save(this.S);
        this.renderLeague();
        this.narr.say(`خلصت. ${L.nameOf(fx.home)} ${fx.hs} مقابل ${fx.as} ${L.nameOf(fx.away)}.`);
        return;
      }
      this.startMatch(fx.home, fx.away, userIsHome ? 0 : 1, 'league', fx);
    }
  }

  startFriendly(){
    const others = CLUBS.filter(c => c.id !== this.S.clubId);
    const opp = others[Math.floor(Math.random() * others.length)].id;
    const userIsHome = Math.random() < 0.5;
    if (userIsHome) this.startMatch(this.S.clubId, opp, 0, 'friendly', null);
    else this.startMatch(opp, this.S.clubId, 1, 'friendly', null);
  }
}
