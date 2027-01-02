// الشاشات وربط كل حاجة ببعضها.
import { CLUBS, CLUB_BY_ID, CLUB_TEAMS, STYLE_TEXT, styleOf, objectiveFor, objectiveMet, isDerby, squadFor, startingEleven, starOf } from './data.js';
import { Match, quickSim } from './match.js';
import * as L from './league.js';
import { statusLine, C } from './commentary.js';
import * as CAREER from './career.js';
import * as EXTRAS from './extras.js';
import * as INTL from './intl.js';
import { now } from './clock.js';
import { refFor, REF_STYLE_TEXT } from './refs.js';
import * as SERVER from './server.js';
import * as CONT from './continental.js';
import * as CONFED from './confed.js';
import * as JOBS from './joboffers.js';
import * as BOARD from './board.js';
import * as DISC from './discipline.js';
import * as STAFF from './staff.js';
import * as SALARIES from './salaries.js';
import * as SCREENS from './screens.js';
import { Listen } from './listen.js';
import * as APPEALS from './appeals.js';
import * as BOARDMEETING from './boardmeeting.js';
import { detSim } from './deterministic.js';
import * as FED from './federation.js';
import * as HOST from './hostcup.js';
import * as SHOP from './shop.js';
import * as STUDIO from './studio.js';
import * as WORLD from './world.js';
import * as DRAWS from './draws.js';
import { VERSION, VERSION_LINE, VERSION_SPOKEN } from './version.js';
import * as STORIES from './stories.js';
import * as SEASON from './season.js';
import * as PLAYERS from './players.js';
import * as FEDCASE from './fedcase.js';
import * as TV from './tv.js';
import * as WX from './weather.js';
import * as PRESSURE from './pressure.js';

const $ = sel => document.querySelector(sel);
const oppIdSafe = (game, fx) => (fx.home === game.S.clubId ? fx.away : fx.home);
// كلام طبيعي للأرقام: الترتيب وعدد الماتشات
const ORD_AR = { 1: 'الأول', 2: 'الثاني', 3: 'الثالث', 4: 'الرابع', 5: 'الخامس', 6: 'السادس', 7: 'السابع', 8: 'الثامن', 9: 'التاسع', 10: 'العاشر', 11: 'الحادي عشر', 12: 'الثاني عشر' };
const ordAr = (n) => ORD_AR[n] || String(n);
const matchCountAr = (n) => n === 1 ? 'ماتش واحد' : n === 2 ? 'ماتشين' : `${n} ماتشات`;
const pointsAr = (n) => n === 1 ? 'نقطة واحدة' : n === 2 ? 'نقطتين' : (n <= 10 ? `${n} نقط` : `${n} نقطة`);
const pointsBe = (n) => n === 1 ? 'بنقطة واحدة' : n === 2 ? 'بنقطتين' : `بـ${pointsAr(n)}`;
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
    const h = document.querySelector('#screen-' + id + ' h2');
    if (focus && h) h.focus();
    // في وضع قارئ الشاشة: عنوان الشاشة الجديدة بيتقال دايًا،
    // عشان مفيش شاشة تفتح في صمت لو السطور التفصيلية اتأخرت أو اتلغت.
    try {
      if (this.narr && this.narr.mode === 'sr' && h && id !== this._lastAnnouncedScreen){
        this._lastAnnouncedScreen = id;
        const title = (h.textContent || '').trim();
        if (title) this.narr.say(title);
      }
    } catch(e){}
    if (speak) this.narr.say(speak);
  }

  _wire(){
    const S = this.S;
    const bstart = $('#btn-start'); if (bstart) bstart.addEventListener('click', () => this.startGame());
    const bmsound = $('#btn-mode-sound'); if (bmsound) bmsound.addEventListener('click', () => this.renderSound());
    const bsn = $('#btn-sound'); if (bsn) bsn.addEventListener('click', () => this.renderSound());
    $('#btn-quick').addEventListener('click', () => this.startFriendly());
    $('#btn-resume').addEventListener('click', () => this.resumeMatch());
    $('#btn-next-league').addEventListener('click', () => { this.kind = 'league'; this.playCompetitionMatch(false); });
    $('#btn-next-cup').addEventListener('click', () => { this.kind = 'cup'; this.playCompetitionMatch(false); });
    const bc = $('#btn-cont'); if (bc) bc.addEventListener('click', () => this.openContinental());
    $('#btn-all-comps').addEventListener('click', () => this.renderComps());
    const bwld = $('#btn-world'); if (bwld) bwld.addEventListener('click', () => this.sayWorld());
    const bms = $('#btn-missed'); if (bms) bms.addEventListener('click', () => this.sayMissedResults());
    const bdr = $('#btn-draw'); if (bdr) bdr.addEventListener('click', () => this.sayDraws());
    const bst = $('#btn-story'); if (bst) bst.addEventListener('click', () => this.sayStory());
    const brr = $('#btn-round'); if (brr) brr.addEventListener('click', () => this.sayRoundResults());
    const bcs = $('#btn-club-story'); if (bcs) bcs.addEventListener('click', () => this.sayClubStory());
    const bpf = $('#btn-profiles'); if (bpf) bpf.addEventListener('click', () => this.saySquadProfiles());
    const bfc = $('#btn-fedcase'); if (bfc) bfc.addEventListener('click', () => this.renderFedCase());
    const bod = $('#btn-odds'); if (bod) bod.addEventListener('click', () => this.sayTitleOdds());
    const bop = $('#btn-opp'); if (bop) bop.addEventListener('click', () => this.sayNextOpponent());
    const btv = $('#btn-tv'); if (btv) btv.addEventListener('click', () => this.renderTv());
    $('#btn-comps-back').addEventListener('click', () => this.show('home'));
    $('#btn-cups').addEventListener('click', () => this.renderCups());
    $('#btn-cups-back').addEventListener('click', () => this.show('home'));
    $('#btn-league').addEventListener('click', () => this.openLeague('league'));
    $('#btn-cup').addEventListener('click', () => this.openLeague('cup'));
    $('#btn-change-club').addEventListener('click', () => this.renderClubs());
    $('#btn-board').addEventListener('click', () => this.renderBoard());
    $('#btn-board-back').addEventListener('click', () => this.show('home'));
    $('#btn-squad').addEventListener('click', () => this.renderSquad());
    const bj = $('#btn-jobs'); if (bj) bj.addEventListener('click', () => this.renderJobs());
    const br = $('#btn-boardreq'); if (br) br.addEventListener('click', () => this.renderBoardReq());
    const bs = $('#btn-staff'); if (bs) bs.addEventListener('click', () => this.renderStaff());
    const bw = $('#btn-wages'); if (bw) bw.addEventListener('click', () => this.renderWages());
    const ba = $('#btn-appeals'); if (ba) ba.addEventListener('click', () => this.renderAppeals());
    const bwk = $('#btn-week'); if (bwk) bwk.addEventListener('click', () => this.renderWeek());
    const bch = $('#btn-challenge'); if (bch) bch.addEventListener('click', () => this.renderChallenge());
    const bfed = $('#btn-fed'); if (bfed) bfed.addEventListener('click', () => this.renderFed());
    const bhost = $('#btn-host'); if (bhost) bhost.addEventListener('click', () => this.renderHost());
    const bshop = $('#btn-shop'); if (bshop) bshop.addEventListener('click', () => this.renderShop());
    const bnm = $('#btn-next-match'); if (bnm) bnm.addEventListener('click', () => this.sayNextMatch());
    const bsc = $('#btn-scorers-team'); if (bsc) bsc.addEventListener('click', () => this.sayTeamScorers());
    const bm = $('#btn-meeting'); if (bm) bm.addEventListener('click', () => this.renderMeeting());
    const bd = $('#btn-disc'); if (bd) bd.addEventListener('click', () => this.renderDisc());
    $('#btn-squad-back').addEventListener('click', () => this.show('home'));
    $('#btn-team').addEventListener('click', () => this.renderTeam());
    $('#btn-team-back').addEventListener('click', () => this.show('home'));
    $('#btn-training').addEventListener('click', () => this.renderTraining());
    $('#btn-training-back').addEventListener('click', () => this.show('home'));
    $('#btn-bids').addEventListener('click', () => this.renderBids());
    $('#btn-bids-back').addEventListener('click', () => this.show('home'));
    $('#btn-career').addEventListener('click', () => this.renderCareer());
    $('#btn-career-back').addEventListener('click', () => this.show('home'));
    $('#btn-nation').addEventListener('click', () => this.renderNation());
    $('#btn-nation-back').addEventListener('click', () => this.show('home'));
    $('#btn-nation-intl').addEventListener('click', () => this.renderIntl());
    const nc = $('#btn-nation-confed'); if (nc) nc.addEventListener('click', () => this.openConfed());
    $('#btn-nation-callup').addEventListener('click', () => this.renderCallup());
    $('#btn-nation-play').addEventListener('click', () => this.playIntlMatch(false));
    $('#btn-intl-play').addEventListener('click', () => this.playIntlMatch(false));
    $('#btn-intl-back').addEventListener('click', () => this.show('home'));
    $('#btn-callup-back').addEventListener('click', () => this.renderNation());
    $('#btn-listen').addEventListener('click', () => Listen.open(this));
    $('#btn-listen-back').addEventListener('click', () => { Listen.active = false; Listen.M = null; this.show('home'); });
    const __bw = $('#btn-watch'); if (__bw) __bw.addEventListener('click', () => this.renderWatch());
    const __bwb = $('#btn-watch-back'); if (__bwb) __bwb.addEventListener('click', () => this.show('home'));
    $('#btn-tbl').addEventListener('click', () => this.renderDataScreen('tbl'));
    $('#btn-tbl-back').addEventListener('click', () => this.show('home'));
    $('#btn-topscorers').addEventListener('click', () => this.renderDataScreen('topscorers'));
    $('#btn-topscorers-back').addEventListener('click', () => this.show('home'));
    $('#btn-rounds').addEventListener('click', () => this.renderDataScreen('rounds'));
    $('#btn-rounds-back').addEventListener('click', () => this.show('home'));
    $('#btn-playercard').addEventListener('click', () => this.renderPlayerCard());
    $('#btn-playercard-back').addEventListener('click', () => this.show('home'));
    $('#btn-history').addEventListener('click', () => this.renderDataScreen('history'));
    $('#btn-history-back').addEventListener('click', () => this.show('home'));
    $('#btn-bulletin').addEventListener('click', () => this.renderDataScreen('bulletin'));
    $('#btn-bulletin-back').addEventListener('click', () => this.show('home'));
    $('#btn-injuries').addEventListener('click', () => this.renderInjuries());
    $('#btn-injuries-back').addEventListener('click', () => this.show('home'));
    $('#btn-academy').addEventListener('click', () => this.renderAcademy());
    $('#btn-academy-back').addEventListener('click', () => this.show('home'));
    $('#btn-trophies').addEventListener('click', () => this.renderTrophies());
    $('#btn-trophies-back').addEventListener('click', () => this.show('home'));
    $('#btn-records').addEventListener('click', () => this.renderRecords());
    $('#btn-records-back').addEventListener('click', () => this.show('home'));
    $('#btn-daily').addEventListener('click', () => this.renderDaily());
    $('#btn-daily-back').addEventListener('click', () => this.show('home'));
    $('#btn-settings').addEventListener('click', () => this.renderSettings());
    $('#btn-install').addEventListener('click', () => this.renderInstall());
    $('#btn-install-back').addEventListener('click', () => this.show('home'));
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
    const btg = $('#btn-tactic'); if (btg) btg.addEventListener('click', () => this.showTactic());
    const bvr = $('#btn-var'); if (bvr) bvr.addEventListener('click', () => this.requestVarReview());
    const bbc = $('#btn-broadcast'); if (bbc) bbc.addEventListener('click', () => this.sayBroadcast());
    const bdc = $('#btn-decisions'); if (bdc) bdc.addEventListener('click', () => this.sayDecisions());
    const btd = $('#btn-today'); if (btd) btd.addEventListener('click', () => this.sayToday());
    const bse = $('#btn-season'); if (bse) bse.addEventListener('click', () => this.saySeason());
    const bcp = $('#btn-compare'); if (bcp) bcp.addEventListener('click', () => this.sayCompare());
    const bsc2 = $('#btn-scout'); if (bsc2) bsc2.addEventListener('click', () => this.sayScout());
    $('#btn-quit').addEventListener('click', () => this.quitMatch());
    $('#btn-pause').addEventListener('click', () => this.togglePause());
  }

  maybeInstallHint(){
    try {
      if (this.isStandalone()) return;
      if (this.S.installHintShown) return;
      this.S.installHintShown = true;
      L.save(this.S);
      this.narr.say('عايز تلعب من غير ما تفتح سفاري كل مرة؟ من «ثبّت اللعبة على شاشتك» في القائمة، هتلاقي الخطوات بالصوت.');
    } catch(e){}
  }

  // مفيش اختيار للصوت: اللعبة بتتقرأ بقارئ الشاشة على طول.
  startGame(){
    try { this.S.mode = 'sr'; this.S.seenWelcome = true; L.save(this.S); } catch(e){}
    try { this.narr.setMode('sr'); } catch(e){}
    try { this.narr.setRate(this.S.rate || 1); } catch(e){}
    try { this.narr.setVolume(this.S.voiceVolume != null ? this.S.voiceVolume : 0.8); } catch(e){}
    this.announceNow('يلا بينا. هنختار فريقك دلوقتي.');
    try { const pr = this.sound.unlock(); if (pr && pr.catch) pr.catch(() => {}); } catch(e){}
    setTimeout(() => {
      try {
        if (!this.S.clubId) this.renderBoard();
        else this.show('home');
      } catch(e){ try { this.show('home'); } catch(e2){} }
      try { this.maybeInstallHint(); } catch(e){}
    }, 800);
    return false;
  }

  // تبديل وضع القراءة من غير ما نسيب شاشة الصوت
  setModeOnly(){
    try { this.S.mode = 'sr'; L.save(this.S); } catch(e){}
    try { this.narr.setMode('sr'); } catch(e){}
  }

  // كلام فوري في منطقة القراءة (assertive) عشان يتسمع مهما كان قارئ الشاشة مشغول
  // كلام فوري: بيوقف اللي بيتقال دلوقتي ويقول الجديد على طول
  sayNow(lines){
    try { this.narr.stop(); } catch(e){}
    const list = Array.isArray(lines) ? lines : [lines];
    try { const pr = this.narr.say(list); return pr; } catch(e){ return null; }
  }

  announceNow(text){
    if (!text) return;
    try {
      const live = document.getElementById('live');
      if (live){
        live.setAttribute('aria-live', 'assertive');
        live.textContent = '';
        setTimeout(() => { live.textContent = text; }, 30);
        setTimeout(() => { try { live.setAttribute('aria-live', 'polite'); } catch(e){} }, 1200);
      }
    } catch(e){}
    try { this.narr.say(text); } catch(e){}
  }

  // أول كلام في اللعبة: بيتبعت لقارئ الشاشة ولصوت اللعبة مع بعض، عشان مهما كان الجهاز الصوت ما يسكتش
  firstWords(line){
    try {
      const live = document.getElementById('live');
      if (live){ live.setAttribute('aria-live', 'polite'); live.textContent = ''; setTimeout(() => { live.textContent = line; }, 80); }
    } catch(e){}
    this.narr.say(line);
  }

  boot(){
    // وضع واحد بس: قارئ الشاشة. مفيش اختيار ومفيش صوت لعبة بديل.
    this.S.mode = 'sr';
    try { L.save(this.S); } catch(e){}
    this.narr.setMode('sr');
    this.narr.setRate(this.S.rate);
    this.narr.setVolume(this.S.voiceVolume != null ? this.S.voiceVolume : 0.8);
    this.sound.setVolume(this.S.volume);
    try { this.sound.spatial3d = this.S.spatial3d === true; this.sound.setSpatialLevel(this.S.spatialLevel != null ? this.S.spatialLevel : 0.9); } catch(e){}
    let bootNews = [];
    try { bootNews = this.catchUpTournaments(); } catch(e){ bootNews = []; }
    if (!this.S.clubId){
      if (this.S.seenWelcome) this.renderBoard();
      else this.show('welcome', { focus: true });
      this.firstWords('أهلًا بيك في كورة صوت. اللعبة بتتكلم معاك من خلال قارئ الشاشة. شغّل قارئ الشاشة ودوس ابدأ.');
      setTimeout(() => this.syncServer(), 0);
      bootNews.forEach(n => this.narr.say(n));
      this._startTournamentClock();
      return;
    }
    this.renderHome();
    bootNews.forEach(n => this.narr.say(n));
    this._startTournamentClock();
    setTimeout(() => this.syncServer(), 0);
  }

  // ---------- البطولات اللي بتشتغل لوحدها ----------
  openMatchDue(){
    if (this.M && this.mode === 'intl' && this.fixture){
      return { due: this.S.intl ? INTL.intlDueAt(this.S.intl) : null, live: true };
    }
    if (this.M && (this.mode === 'league' || this.mode === 'cup') && this.fixture){
      const due = this.mode === 'league' && this.S.league
        ? L.roundDueAt(this.S.league, this.fixture.round || this.S.league.round)
        : (this.S.cup ? L.cupStageDue(this.S.cup) : null);
      return { due, live: true };
    }
    const saved = this.S.match;
    if (!saved) return null;
    let due = null;
    if (saved.mode === 'league' && this.S.league && saved.fixture && saved.fixture.round){
      due = L.roundDueAt(this.S.league, saved.fixture.round);
    } else if (saved.mode === 'cup' && this.S.cup){
      due = L.cupStageDue(this.S.cup);
    } else if (saved.mode === 'intl' && this.S.intl){
      due = INTL.intlDueAt(this.S.intl);
    }
    return { due, saved };
  }

  // البطولة ما بتستناش حد: أي ماتش مفتوح ووقته خلص بيتقفل بالنتيجة اللي وصلها
  settleOpenMatch(){
    if (this._settling) return '';
    this._settling = true;
    try {
      const m = this.M;
      if (m){
        const sh = m.score[0], sa = m.score[1];
        let line = '';
        if (this.mode === 'league' && this.fixture && this.S.league){
          const round = this.S.league.round;
          this.fixture.hs = sh; this.fixture.as = sa;
          L.finishRound(this.S.league, this.S.clubId);
          this.pushEvent(`الجولة ${round} (وقت خلص): ${m.homeName} ${sh} - ${sa} ${m.awayName}`);
          line = `وقت الجولة خلص والماتش كان لسه شغال، فالنتيجة اتحسبت زي ما هي: ${m.homeName} ${sh} مقابل ${sa} ${m.awayName}.`;
        } else if (this.mode === 'intl' && this.fixture && this.S.intl){
          const intl = this.S.intl;
          this.fixture.hs = sh; this.fixture.as = sa;
          const me = m.userSide;
          if (intl.format === 'knockout'){
            const level = sh === sa;
            this.fixture.winner = level ? (me === 0 ? this.fixture.away : this.fixture.home) : (sh > sa ? this.fixture.home : this.fixture.away);
          }
          if (intl.format === 'league') intl.round++;
          if (intl.format === 'single') intl.done = true;
          this.pushEvent(`${intl.name} (وقت خلص): ${m.homeName} ${sh} - ${sa} ${m.awayName}`);
          line = `وقت نافذة ماتش المنتخب خلص والماتش كان لسه شغال، فالنتيجة اتحسبت زي ما هي: ${m.homeName} ${sh} مقابل ${sa} ${m.awayName}.`;
        } else if (this.mode === 'cup' && this.fixture && this.S.cup){
          this.fixture.hs = sh; this.fixture.as = sa;
          const me = m.userSide;
          const level = sh === sa;
          this.fixture.winner = level ? (me === 0 ? this.fixture.away : this.fixture.home) : (sh > sa ? this.fixture.home : this.fixture.away);
          L.advanceCup(this.S.cup, this.S.clubId);
          this.pushEvent(`كأس (وقت خلص): ${m.homeName} ${sh} - ${sa} ${m.awayName}`);
          line = `وقت دور الكأس خلص والماتش كان لسه شغال، فالنتيجة اتحسبت زي ما هي: ${m.homeName} ${sh} مقابل ${sa} ${m.awayName}.`;
        } else {
          line = 'الماتش الودي اتقفل.';
        }
        this.M = null; this.pending = null; this.paused = false; this.overlay = false; this.busy = false;
        this.S.match = null;
        try { this.sound.stopCrowd(); } catch(e){}
        try { this.narr.stop(); } catch(e){}
        const sc = document.querySelector('.small-choices'); if (sc) sc.hidden = true;
        L.save(this.S);
        this.renderHome();
        this.narr.say(line);
        return line;
      }
      const saved = this.S.match;
      if (!saved) return '';
      const st = saved.state || {};
      const sc = st.score || [0, 0];
      let line = '';
      if (saved.mode === 'league' && saved.fixture && this.S.league){
        const fx = this.S.league.fixtures.find(f => f.round === saved.fixture.round && f.home === saved.fixture.home && f.away === saved.fixture.away);
        if (fx && fx.hs === null){
          fx.hs = sc[0]; fx.as = sc[1];
          L.finishRound(this.S.league, this.S.clubId);
          this.pushEvent(`الجولة ${saved.fixture.round} (وقت خلص): ${sc[0]} - ${sc[1]}`);
        }
        line = `الماتش اللي كان متساب اتقفل بالنتيجة اللي وصلها: ${sc[0]} مقابل ${sc[1]}.`;
      } else if (saved.mode === 'intl' && saved.fixture && this.S.intl){
        const intl = this.S.intl;
        const target = intl.format === 'knockout'
          ? intl.ties.find(t => t.stage === saved.fixture.stage && t.home === saved.fixture.home && t.away === saved.fixture.away && !t.winner)
          : intl.fixtures.find(f => f.round === saved.fixture.round && f.home === saved.fixture.home && f.away === saved.fixture.away);
        if (target){
          target.hs = sc[0]; target.as = sc[1];
          if (intl.format === 'knockout'){
            const level = sc[0] === sc[1];
            target.winner = level ? (saved.userSide === 0 ? target.away : target.home) : (sc[0] > sc[1] ? target.home : target.away);
          }
          if (intl.format === 'league') intl.round++;
          if (intl.format === 'single') intl.done = true;
        }
        line = `ماتش المنتخب اللي كان متساب اتقفل بالنتيجة اللي وصلها: ${sc[0]} مقابل ${sc[1]}.`;
      } else if (saved.mode === 'cup' && saved.fixture && this.S.cup){
        const tie = this.S.cup.ties.find(t => t.stage === saved.fixture.stage && t.home === saved.fixture.home && t.away === saved.fixture.away && !t.winner);
        if (tie){
          tie.hs = sc[0]; tie.as = sc[1];
          const level = sc[0] === sc[1];
          tie.winner = level ? (saved.userSide === 0 ? tie.away : tie.home) : (sc[0] > sc[1] ? tie.home : tie.away);
          L.advanceCup(this.S.cup, this.S.clubId);
        }
        line = `ماتش الكأس اللي كان متساب اتقفل بالنتيجة اللي وصلها: ${sc[0]} مقابل ${sc[1]}.`;
      }
      this.S.match = null;
      L.save(this.S);
      return line;
    } finally {
      this._settling = false;
    }
  }

  // الماتش بيبدأ لوحده في ميعاده، من غير ما يستنى حد
  autoStartDue(){
    if (this.M || this.busy || this.overlay || this._settling) return false;
    if (this.S.match && this.S.match.state) return false;
    if (!this.S.clubId) return false;
    const screen = document.querySelector('.screen:not([hidden])');
    const id = screen ? screen.id : '';
    if (id !== 'screen-home' && id !== 'screen-league') return false;
    const tNow = now();
    const lg = this.S.league;
    if (lg && lg.round <= lg.totalRounds){
      const fx = L.userFixture(lg, this.S.clubId);
      const start = L.roundStartAt(lg, lg.round);
      const due = L.roundDueAt(lg, lg.round);
      if (fx && fx.hs === null && start && tNow >= start && (!due || tNow < due)){
        this.kind = 'league';
        this.narr.say('الماتش بدأ لوحده في ميعاده. النظام هو اللي بيمشي البطولة مش إنت.');
        this.playCompetitionMatch(false);
        return true;
      }
    }
    const cf = this.S.confed;
    if (cf && !cf.done){
      const adv3 = CONFED.autoAdvance(cf, CONFED.EGYPT);
      if (adv3.length){
        L.save(this.S);
        adv3.slice(-2).forEach(a3 => {
          const oppId = a3.home === CONFED.EGYPT ? a3.away : a3.home;
          news.push(`كأس القارات: ${CONFED.stageLabel(cf)} مع ${CONFED.nameOf(oppId)} خلصت لوحدها ${a3.hs} مقابل ${a3.as}.`);
        });
      }
    }
    const contNow = this.S.continental;
    if (contNow && !contNow.done){
      const adv2 = CONT.autoAdvance(contNow, this.S.clubId);
      if (adv2.length){
        L.save(this.S);
        adv2.slice(-2).forEach(a2 => {
          const oppId = a2.home === this.S.clubId ? a2.away : a2.home;
          const gf = a2.home === this.S.clubId ? a2.hs : a2.as;
          const ga = a2.home === this.S.clubId ? a2.as : a2.hs;
          news.push(`كأس أبطال القارات: ${CONT.stageLabel(contNow)} مع ${CONT.nameOf(oppId)} خلصت لوحدها ${gf} مقابل ${ga}.`);
        });
      }
    }
    const cup = this.S.cup;
    if (cup && !cup.done){
      const tie = L.cupOpponent(cup, this.S.clubId);
      const start = L.cupStageStartAt(cup);
      const due = L.cupStageDue(cup);
      if (tie && start && tNow >= start && (!due || tNow < due)){
        this.kind = 'cup';
        this.narr.say('دور الكأس بدأ لوحده في ميعاده. النظام هو اللي بيمشي البطولة.');
        this.playCompetitionMatch(false);
        return true;
      }
    }
    return false;
  }

  catchUpTournaments(){
    const news = [];
    const __start = news.length;
    // ماتش مفتوح ووقته خلص: بيتقفل بالنتيجة اللي وصلها
    const live = this.openMatchDue();
    if (live && live.due && now() > live.due){
      const line = this.settleOpenMatch();
      if (line) news.push(line);
    }
    news.push(...this.worldTick());
    const sync = CAREER.syncRounds(this.S);
    try { BOARD.tick(this.S).forEach(l => news.push(l)); } catch(e){}
    try { APPEALS.tick(this.S).forEach(l => news.push(l)); } catch(e){}
    try {
      if (!this.S.pendingMeeting){
        const mm = BOARDMEETING.maybeMeeting(this.S);
        if (mm){ this.S.pendingMeeting = mm; news.push('مجلس الإدارة طالب اجتماع قبل الماتش الجاي. افتح "اجتماع مجلس الإدارة" تسمع السبب والخيارات.'); }
      }
    } catch(e){}
    // الراتب الشهري بيتقبض مع الجولات
    if (sync.delta > 0 && this.S.wage && this.S.career && this.S.career.status === 'manager'){
      this.S.budget = (this.S.budget || 0) + this.S.wage * sync.delta;
      const pay = STAFF.payrollTick(this.S, sync.delta);
      news.push(`قبضت راتبك عن ${sync.delta} جولة: ${JOBS.moneyK(this.S.wage)} في الشهر${pay ? `، ودفعت ${JOBS.money(pay)} للجهاز الفني` : ''}، وميزانيتك بقت ${JOBS.money(this.S.budget)}.`);
    }
    // عرض من نادي أجنبي لما نتايجه تتحسن
    if (this.S.league && this.S.clubId){
      const pos = L.tableFor(this.S.league).findIndex(r => r.id === this.S.clubId) + 1;
      const jo2 = JOBS.maybeOffer(this.S, pos);
      if (jo2){
        L.save(this.S);
        news.push(`وصلك عرض من ${jo2.clubName} في ${jo2.country}. افتح عروض الأندية الأجنبية تسمع الشروط كلها.`);
      }
    }
    if (sync.delta > 0){ try { CAREER.recoverRound(this.S, sync.delta); } catch(e){} }
    if (sync.healed.length) news.push(`رجع من الإصابة: ${sync.healed.join('، و')}.`);
    if (sync.expired.length) news.push(`العرض على ${sync.expired[0].playerName} انتهى من غير رد، والنادي سحب طلبه.`);
    EXTRAS.ensureDaily(this.S);
    if (sync.delta > 0 && this.S.clubId){
      const y = EXTRAS.youthTick(this.S);
      if (y.added) news.push(`الأكاديمية طلّعت موهبة جديدة: ${y.added.name}، ${y.added.roleLabel}، عنده ${y.added.age} سنة، تقييمه ${y.added.rating} وممكن يوصل ${y.added.potential}.`);
      if (y.grown.length) news.push(`شباب الأكاديمية اتحسنوا: ${y.grown.join('، و')}.`);
    }
    const lg = this.S.league;
    if (lg && lg.round <= lg.totalRounds){
      const adv = L.autoAdvanceLeague(lg, this.S.clubId);
      if (adv.length){
        L.save(this.S);
        if (adv.length > 3) news.push(`وإنت بعيد خلصت ${adv.length} جولات لوحدها.`);
        adv.slice(-3).forEach(r => {
          if (!r.mine){ news.push(`الجولة ${r.round} خلصت لوحدها.`); return; }
          const oppId = r.mine.home === this.S.clubId ? r.mine.away : r.mine.home;
          const gf = r.mine.home === this.S.clubId ? r.mine.hs : r.mine.as;
          const ga = r.mine.home === this.S.clubId ? r.mine.as : r.mine.hs;
          const res = gf > ga ? 'كسبت' : gf < ga ? 'خسرت' : 'تعادلت';
          news.push(`الجولة ${r.round} اتحسبت لوحدها: ماتشك مع ${CLUB_BY_ID[oppId].short} ${gf} مقابل ${ga}، ${res}. إنت في المركز ${r.pos}.`);
        });
      }
    }
    const cup = this.S.cup;
    if (cup && !cup.done){
      const adv = L.autoAdvanceCup(cup, this.S.clubId);
      if (adv.length){
        L.save(this.S);
        adv.forEach(s2 => {
          if (!s2.mine){ news.push(`دور ${s2.stage} في الكأس خلص لوحده.`); return; }
          const oppId = s2.mine.home === this.S.clubId ? s2.mine.away : s2.mine.home;
          const gf = s2.mine.home === this.S.clubId ? s2.mine.hs : s2.mine.as;
          const ga = s2.mine.home === this.S.clubId ? s2.mine.as : s2.mine.hs;
          const won = s2.mine.winner === this.S.clubId;
          news.push(`دور ${s2.stage} في الكأس اتحسب لوحده: ${gf} مقابل ${ga} مع ${CLUB_BY_ID[oppId].short}، ${won ? 'وكملت' : 'وخرجت'}.`);
        });
      }
    }
    news.push(...this.catchUpIntl());
    // الرواتب بتتخصم بعد ما الجولات تتقفل، عشان تتحسب على الجولات اللي عدّت فعلاً
    try {
      const lateSync = CAREER.syncRounds(this.S);
      if (lateSync.delta > 0){
        SALARIES.tick(this.S, lateSync.delta).forEach(l => news.push(l));
        L.save(this.S);
      }
    } catch(e){}
    try { FEDCASE.tick(this.S).forEach(l => news.push(l)); } catch(e){}
    try { this.syncDraws(); } catch(e){}
    try {
      const r = (this.S.league && this.S.league.round) || 0;
      if (r > 0 && r !== this.S.lastStoryRound && r % 3 === 0){
        this.S.lastStoryRound = r;
        news.push('حكاية كورة: اضغط «حكاية كورة» تسمع حكاية من عالم الكورة.');
      }
    } catch(e){}
    try { this.noteResults(news.slice(__start)); } catch(e){}
    if (sync.delta > 0){
      setTimeout(() => { this.pushAllResults(); SERVER.saveCareer(this.S); }, 0);
    }
    if (sync.delta > 0 && this.S.clubId){
      const bid = CAREER.maybeBid(this.S, this.ensureSquad(), this.S.clubId);
      if (bid){
        L.save(this.S);
        news.push(CAREER.bidLine(this.S, bid) + '. تقدر تقبل أو ترفض من «عروض الأندية على لاعيبتك».');
      }
    }
    return news;
  }

  _tickTournaments(){
    const news = this.catchUpTournaments();
    const matchOpen = this.M && !document.querySelector('#screen-match').hidden;
    if (news.length){
      news.forEach(n => this.narr.say(n));
      const scr = document.querySelector('.screen:not([hidden])');
      const sid = scr ? scr.id : '';
      if (!matchOpen && sid === 'screen-home') this.renderHome();
    }
    if (!matchOpen && !this.autoStartDue()) this.autoStartIntl();
  }

  // ---------- اختيار الفريق ----------
  renderClubs(){
    const list = $('#club-list');
    list.innerHTML = '';
    for (const c of CLUBS){
      const b = el('button', 'big');
      b.type = 'button';
      b.textContent = `${c.name} (${c.nick}) — هجوم ${c.att}، وسط ${c.mid}، دفاع ${c.def}` + (c.legends && c.legends.length ? ` — ${c.legends.length} أساطير` : '');
      b.addEventListener('click', () => this.chooseClub(c.id));
      list.appendChild(b);
    }
    this.show('club', { speak: 'اختار فريقك من القائمة.' });
  }

  async chooseClub(id){
    const isNew = this.S.clubId !== id;
    this.S.clubId = id;
    if (isNew || !this.S.squad){
      const base = startingEleven(id);
      this.S.squad = [...base.xi, ...base.bench].map(p => ({ ...p, stamina: 100 }));
    }
    if (!this.S.league || isNew){ this.S.league = L.newLeague(id); this.S.cup = L.newCup(id); }
    L.save(this.S);
    await this.sound.unlock();
    this.show('home');
    this.renderHome();
    setTimeout(() => this.syncServer(), 0);
    const nx = $('#btn-next-league');
    const extra = nx && !nx.hidden ? ` ماتشك الجاي ${nx.textContent.replace(/^العب /, '')}.` : '';
    this.narr.say(`اخترت ${CLUB_BY_ID[id].name}. ملعبك ${CLUB_BY_ID[id].stadium}. الدوري جاهز، اختار من القائمة.${extra}`);
  }

  _startTournamentClock(){
    if (this._clock) return;
    this._clock = setInterval(() => { try { this._tickTournaments(); } catch(e){} }, 60000);
  }

  // ---------- مجلس الإدارة والعقود ----------
  makeOffers(n = 3){
    const pool = CLUBS.slice();
    for (let i = pool.length - 1; i > 0; i--){ const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    return pool.slice(0, n).map(c => ({
      clubId: c.id,
      seasons: 2 + Math.floor(Math.random() * 2),
      budget: 40000000 + Math.floor(Math.random() * 5) * 10000000
    }));
  }

  renderBoard(){
    const body = $('#board-body');
    body.innerHTML = '';
    const career = this.S.career || (this.S.career = { status: 'free', clubId: null, seasonsAtClub: 0, contractSeasons: 0, patience: 3, offer: null });
    const box = el('div', 'choices');
    const mk = (label, fn, cls) => { const b = el('button', 'big ' + (cls || ''), label); b.type = 'button'; b.addEventListener('click', fn); box.appendChild(b); return b; };

    if (career.status !== 'manager' || !this.S.clubId){
      const offers = career.offers && career.offers.length ? career.offers : (career.offers = this.makeOffers());
      body.appendChild(el('p', 'card', 'مجلس الإدارة. مفيش عقد في إيدك دلوقتي. دي العروض اللي وصلتلك، وكل عرض فيه مدة العقد وهدف النادي والميزانية.'));
      offers.forEach(o => {
        const c = CLUB_BY_ID[o.clubId];
        mk(`قبول العقد: ${c.name} — ${o.seasons} مواسم — الهدف: ${objectiveFor(o.clubId).text} — ميزانية ${this.moneyText(o.budget)}`, () => this.acceptOffer(o));
      });
      mk('رفض كل العروض', () => {
        career.offers = this.makeOffers();
        L.save(this.S);
        this.renderBoard();
        this.narr.say('رفضت العروض. دي عروض جديدة وصلت.');
      }, 'secondary');
      body.appendChild(box);
      this.show('board', { focus: true });
      const first = offers[0] ? CLUB_BY_ID[offers[0].clubId] : null;
      this.narr.say(`مجلس الإدارة والعقود. عندك ${offers.length} عروض${first ? '، أولهم ' + first.name : ''}. كل عرض فيه المدة والهدف والميزانية. اقبل أو ارفض.`);
      return;
    }

    const club = CLUB_BY_ID[this.S.clubId];
    body.appendChild(el('p', 'card', `${club.name}. رئيس النادي: ${club.chair || 'مجلس الإدارة'}. عقدك: ${career.contractSeasons || 0} مواسم فاضلة. أنت مع النادي من ${career.seasonsAtClub || 0} مواسم.`));
    body.appendChild(el('p', null, `هدف مجلس الإدارة: ${objectiveFor(this.S.clubId).text}. صبر المجلس: ${career.patience || 0} من 3.`));
    if (career.offer && career.offer.type === 'renew'){
      body.appendChild(el('p', 'card', `عرض تجديد من مجلس الإدارة: ${career.offer.seasons} مواسم كمان، ومكافأة ${this.moneyText(career.offer.bonus)} على الميزانية.`));
      mk('قبول التجديد', () => {
        career.contractSeasons = (career.contractSeasons || 0) + career.offer.seasons;
        this.S.budget = (this.S.budget || 0) + career.offer.bonus;
        career.patience = 3;
        career.offer = null;
        L.save(this.S);
        this.renderBoard();
        this.narr.say(`جددت مع ${club.name}. عقدك بقى ${career.contractSeasons} مواسم.`);
      });
      mk('رفض التجديد', () => {
        career.offer = null;
        L.save(this.S);
        this.renderBoard();
        this.narr.say('رفضت التجديد. عقدك الحالي بيكمل لحد آخره، وبعدها نشوف.');
      }, 'secondary');
    }
    body.appendChild(box);
    this.show('board', { focus: true });
    this.narr.say(`مجلس الإدارة. أنت مدير ${club.name}. عقدك ${career.contractSeasons || 0} مواسم. هدف النادي ${objectiveFor(this.S.clubId).text}. صبر المجلس ${career.patience || 0} من 3.${career.offer && career.offer.type === 'renew' ? ' وفيه عرض تجديد مستنيك.' : ''}`);
  }

  acceptOffer(o){
    const club = CLUB_BY_ID[o.clubId];
    this.S.clubId = o.clubId;
    this.S.budget = o.budget;
    this.S.career = { status: 'manager', clubId: o.clubId, seasonsAtClub: 0, contractSeasons: o.seasons, patience: 3, offer: null, offers: [] };
    const base = startingEleven(o.clubId);
    this.S.squad = [...base.xi, ...base.bench].map(p => ({ ...p, stamina: 100 }));
    this.S.league = L.newLeague(o.clubId);
    this.S.cup = L.newCup(o.clubId);
    L.save(this.S);
    this.renderHome();
    setTimeout(() => this.syncServer(), 0);
    this.narr.say(`وقّعت مع ${club.name}. عقدك ${o.seasons} مواسم، وميزانيتك ${this.moneyText(o.budget)}. هدف مجلس الإدارة: ${objectiveFor(o.clubId).text}. يلا نبدأ.`);
  }

  // ---------- فريقي والسوق ----------
  ensureSquad(){
    if (!this.S.squad || !this.S.squad.length){
      const base = startingEleven(this.S.clubId);
      this.S.squad = [...base.xi, ...base.bench].map(p => ({ ...p, stamina: 100 }));
      L.save(this.S);
    }
    return this.S.squad;
  }

  playerPrice(p){ return Math.max(2000000, Math.round((p.rating - 50) * 2000000 / 100000) * 100000); }
  playerValue(p){ return Math.round(this.playerPrice(p) * 0.6); }

  moneyText(n){
    const m = n / 1000000;
    return (Math.round(m * 10) / 10) + ' مليون جنيه';
  }

  renderSquad(msg){
    if (!this.S.clubId) { this.show('home'); return; }
    const squad = this.ensureSquad();
    const body = $('#squad-body');
    body.innerHTML = '';
    body.appendChild(el('p', 'card', `فريقك: ${CLUB_BY_ID[this.S.clubId].name}. الميزانية: ${this.moneyText(this.S.budget || 0)}.`));
    const badgeNames = { firstWin: 'أول فوز', bigWin: 'فوز كبير', fiveWins: 'خمس انتصارات', tenWins: 'عشرة انتصارات', cleanSheet: 'شبكة نظيفة' };
    const have = Object.keys(this.S.badges || {}).filter(k => this.S.badges[k]).map(k => badgeNames[k] || k);
    body.appendChild(el('p', null, `الجوايز: ${have.length ? have.join('، ') : 'لسه مفيش. اكسب ماتش وخد أول جايزة'}. الانتصارات: ${this.S.wins || 0}.`));
    const xi = squad.slice(0, 11), bench = squad.slice(11);
    body.appendChild(el('h3', null, 'التشكيل الأساسي'));
    const ul1 = el('ul', 'plain');
    xi.forEach(p => ul1.appendChild(el('li', null, `${p.number}. ${p.name}${p.legend ? ' (أسطورة)' : ''} — ${p.roleLabel} — ${p.rating}`)));
    body.appendChild(ul1);
    body.appendChild(el('h3', null, 'الدكة'));
    const ul2 = el('ul', 'plain');
    bench.forEach(p => ul2.appendChild(el('li', null, `${p.name}${p.legend ? ' (أسطورة)' : ''} — ${p.roleLabel} — ${p.rating}`)));
    body.appendChild(ul2);
    const box = el('div', 'choices');
    const mk = (label, fn) => { const b = el('button', 'big', label); b.type = 'button'; b.addEventListener('click', fn); box.appendChild(b); return b; };
    mk('السوق: اشتري لاعب', () => this.renderMarket());
    mk('بيع لاعب', () => this.renderSell());
    bench.forEach((p, i) => mk(`خلّي ${p.name} أساسي`, () => {
      let swap = squad.slice(0, 11).findIndex(x => x.role === p.role);
      if (swap < 0) swap = 10;
      const out = squad[swap];
      squad[swap] = squad[11 + i];
      squad[11 + i] = out;
      L.save(this.S);
      this.renderSquad(`تم. ${p.name} بقى أساسي مكان ${out.name}.`);
    }));
    body.appendChild(box);
    this.show('squad', { focus: true });
    this.narr.say(msg || `فريقي والسوق. الميزانية ${this.moneyText(this.S.budget || 0)}. ${xi.length} أساسي و${bench.length} على الدكة.`);
  }

  marketOffers(){
    const mine = new Set(this.ensureSquad().map(p => p.name));
    const pool = [];
    for (const c of CLUB_TEAMS){
      if (c.id === this.S.clubId) continue;
      for (const p of squadFor(c.id)) if (!mine.has(p.name)) pool.push({ ...p, club: c.short });
    }
    for (let i = pool.length - 1; i > 0; i--){ const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    return pool.slice(0, 6);
  }

  renderMarket(){
    const body = $('#squad-body');
    body.innerHTML = '';
    const offers = this.marketOffers();
    body.appendChild(el('p', 'card', `الميزانية: ${this.moneyText(this.S.budget || 0)}. دي عروض النهاردة:`));
    const box = el('div', 'choices');
    offers.forEach(p => {
      const price = this.playerPrice(p);
      const b = el('button', 'big', `${p.name} — ${p.roleLabel} — تقييم ${p.rating} — من ${p.club} — ${this.moneyText(price)}`);
      b.type = 'button';
      b.disabled = price > (this.S.budget || 0);
      b.addEventListener('click', () => {
        if (price > (this.S.budget || 0)) return;
        this.S.budget = (this.S.budget || 0) - price;
        const squad = this.ensureSquad();
        squad.push({ id: p.id, name: p.name, role: p.role, roleLabel: p.roleLabel, number: squad.length + 1, rating: p.rating, stamina: 100 });
        this.S.transfers = this.S.transfers || [];
        this.S.transfers.push({ in: p.name, out: null, price, when: now() });
        L.save(this.S);
        try { BOARD.onSigning(this.S); } catch(e){}
        this.renderSquad(`اشتريت ${p.name} من ${p.club} بـ${this.moneyText(price)}. بقى على الدكة.`);
      });
      box.appendChild(b);
    });
    body.appendChild(box);
    const back = el('button', 'big secondary', 'رجوع لفريقي');
    back.type = 'button'; back.addEventListener('click', () => this.renderSquad());
    body.appendChild(back);
    this.show('squad', { focus: true });
    this.narr.say(`السوق. الميزانية ${this.moneyText(this.S.budget || 0)}. ${offers.length} عروض. دوس على اللاعب اللي عايزه.`);
  }

  renderSell(){
    const squad = this.ensureSquad();
    const body = $('#squad-body');
    body.innerHTML = '';
    body.appendChild(el('p', 'card', `مين تبيعه؟ قيمته في السوق نص قيمته.`));
    const box = el('div', 'choices');
    squad.forEach((p, i) => {
      const val = this.playerValue(p);
      const b = el('button', 'big', `بيع ${p.name} — ${p.roleLabel} — ${this.moneyText(val)}`);
      b.type = 'button';
      b.disabled = squad.length <= 11;
      b.addEventListener('click', () => {
        if (this.S.squad.length <= 11) return;
        this.S.squad.splice(i, 1);
        this.S.budget = (this.S.budget || 0) + val;
        this.S.transfers = this.S.transfers || [];
        this.S.transfers.push({ in: null, out: p.name, price: val, when: now() });
        L.save(this.S);
        this.renderSquad(`بعت ${p.name} بـ${this.moneyText(val)}.`);
      });
      box.appendChild(b);
    });
    body.appendChild(box);
    const back = el('button', 'big secondary', 'رجوع لفريقي');
    back.type = 'button'; back.addEventListener('click', () => this.renderSquad());
    body.appendChild(back);
    this.show('squad', { focus: true });
    this.narr.say(`البيع. دوس على اللاعب اللي عايز تبيعه.`);
  }

  renderHome(){
    if (this.S.career && this.S.career.status === 'free') { this.renderBoard(); return; }
    const lastSync = this._lastSyncAt || 0;
    if (now() - lastSync > 45000){
      this._lastSyncAt = now();
      setTimeout(() => this.syncServer(), 0);
    }
    try { SEASON.ensure(this.S); SEASON.applyWorld(this.S); } catch(e){}
    const homeNews = this.catchUpTournaments();
    setTimeout(() => { try { this.speakNewDraw(); } catch(e){} }, 0);
    const c = CLUB_BY_ID[this.S.clubId];
    const line = c ? `فريقك: ${c.name} (${c.nick}). ملعبك: ${c.stadium}.` : 'لسه مختارتش فريق.';
    const seasonTag = (() => { try { SEASON.ensure(this.S); return ` — الموسم ${this.S.seasonNo}، ${SEASON.divLabel(this.S.division)}`; } catch(e){ return ''; } })();
    $('#home-club-line').textContent = `${line}${seasonTag} — ${VERSION_LINE}`;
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
        const dueLg = L.roundDueAt(lg, lg.round);
        if (dueLg) extra += ` والجولة بتتقفل ${L.endsText(dueLg)}، يعني فاضل ${L.timeLeftText(dueLg - now())} تلعبه، وبعدها بيتحسب لوحده وأنا بقولك النتيجة.`;
        if (lg.endsAt) extra += ` الموسم بينتهي بعد ${L.timeLeftText(lg.endsAt - now())}.`;
      } else {
        lgBtn.hidden = true;
      }
    }
    // مركزك في الدوري: بيتقال على طول من غير ما تفتح الجدول
    const lgNow = this.S.league;
    if (lgNow && lgNow.fixtures && lgNow.fixtures.length){
      const rows = L.tableFor(lgNow);
      const my = rows.findIndex(r => r.id === this.S.clubId);
      if (my >= 0 && rows[my].p > 0){
        const me = rows[my];
        extra += ` أنت ${ordAr(my + 1)} في الدوري ${pointsBe(me.pts)} من ${matchCountAr(me.p)}.`;
        const second = rows[1];
        if (my === 0){
          if (!second) extra += ' متصدر.';
          else if (me.pts === second.pts) extra += ' متصدر بفارق الأهداف.';
          else extra += ` متصدر بفارق ${pointsAr(me.pts - second.pts)}.`;
        } else if (rows[0]){
          const gap = rows[0].pts - me.pts;
          if (gap === 0) extra += ` وعلى نفس نقاط ${rows[0].name}، والفرق في الأهداف.`;
          else extra += ` فاضل ${pointsAr(gap)} عن ${rows[0].name}.`;
        }
        const form = L.formFor(lgNow, this.S.clubId, 5);
        if (form.length >= 3) extra += ` آخر ${form.length} ماتشات: ${L.formText(form)}.`;
      }
    }
    // البطولات اللي بتلف: أقرب ماتش ليك فيها على الرئيسية
    const wlBtn = $('#btn-world-play');
    if (wlBtn){
      let best = null;
      try {
        WORLD.ensure(this.S, now());
        for (const cfg of WORLD.COMPS){
          const c = this.S.world.comps[cfg.id];
          const tie = c && !c.done ? WORLD.userTie(c, this.S.clubId) : null;
          if (tie && (!best || c.dueAt < best.dueAt)) best = { cfg: cfg, c: c, tie: tie };
        }
      } catch(e){ best = null; }
      if (best){
        const opp = best.tie.home === this.S.clubId ? best.tie.away : best.tie.home;
        wlBtn.hidden = false;
        wlBtn.textContent = `العب ${best.cfg.name} (${WORLD.stageLabel(best.c)}) ضد ${WORLD.shortOf(opp)}`;
        wlBtn.onclick = () => { this.kind = 'world'; this.worldId = best.cfg.id; this.playCompetitionMatch(false); };
        extra += ` وفي ${best.cfg.name} ماتش ${WORLD.stageLabel(best.c)} ضد ${WORLD.nameOf(opp)}، وبيتقفل ${L.endsText(best.c.dueAt)}.`;
      } else {
        wlBtn.hidden = true;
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
    // كأس أبطال القارات
    if (this.S.clubId && !this.S.continental) this.S.continental = CONT.newContinental(this.S.clubId, (this.S.seasonSeed || Date.now()));
    const cont = this.S.continental;
    const contBtn = $('#btn-cont');
    if (cont && contBtn){
      if (cont.done){
        contBtn.hidden = false;
        contBtn.textContent = `كأس أبطال القارات (خلصت${cont.champ === this.S.clubId ? ' — كسبتها' : ''})`;
        extra += cont.champ === this.S.clubId ? ' وأنت بطل كأس أبطال القارات.' : '';
      } else {
        const fx2 = cont.stage === 'groups' ? CONT.userGroupFixture(cont, this.S.clubId) : CONT.userTie(cont, this.S.clubId);
        contBtn.hidden = false;
        if (fx2){
          const oppId = fx2.home === this.S.clubId ? fx2.away : fx2.home;
          contBtn.textContent = `العب ${CONT.stageLabel(cont)} — كأس أبطال القارات ضد ${CONT.shortOf(oppId)}`;
          extra += ` وفي كأس أبطال القارات، ${CONT.stageLabel(cont)}، ضد ${CONT.nameOf(oppId)}. ${CONT.needsText(cont, this.S.clubId)}`;
        } else {
          contBtn.textContent = 'كأس أبطال القارات';
        }
      }
    }
    const inj = CAREER.injuredNames(this.S);
    const rushedNow = CAREER.rushedNames(this.S);
    const injBtn = $('#btn-injuries');
    if (injBtn) injBtn.textContent = inj.length ? `الإصابات (${inj.length} مصاب)` : (rushedNow.length ? 'الإصابات (في لاعيبة راجعة بسرعة)' : 'الإصابات');
    if (inj.length) extra += inj.length === 1 ? ` وفي مصاب واحد: ${inj[0]}.` : ` وفي ${inj.length} مصابين: ${inj.join('، و')}.`;
    if (inj.length) extra += ' تقدر تسيبه ياخد وقته، أو ترجّعه بسرعة وتخاطر — القرار في زرار الإصابات.';
    if (rushedNow.length) extra += rushedNow.length === 1 ? ` و${rushedNow[0]} راجع بسرعة ولسه تحت خطر الإصابة.` : ` وفي ${rushedNow.length} راجعين بسرعة ولسه تحت خطر الإصابة.`;
    const sus = CAREER.suspendedNames(this.S);
    if (sus.length) extra += sus.length === 1 ? ` وفي موقوف واحد: ${sus[0]}.` : ` وفي موقوفين: ${sus.join('، و')}.`;
    const bids = this.S.bids || [];
    if (bids.length) extra += bids.length === 1 ? ' عندك عرض واحد من نادي تاني على لاعب من لاعيبتك.' : ` عندك ${bids.length} عروض من أندية تانية على لاعيبتك.`;
    const ac = (this.S.academy || []).length;
    if (ac) extra += ac === 1 ? ' وفي موهبة واحدة في الأكاديمية.' : ` وفي ${ac} مواهب في الأكاديمية.`;
    extra += ' ' + EXTRAS.dailyText(this.S);
    this.ensureNation();
    const intlFx = this.S.intl ? INTL.intlUserFixture(this.S.intl) : null;
    if (intlFx){
      const oppId = intlFx.home === INTL.EGYPT ? intlFx.away : intlFx.home;
      extra += ` ومع منتخب مصر فيه ${this.S.intl.name} ضد ${INTL.nationName(oppId)}.`;
    }
    const nb = $('#btn-nation');
    if (nb) nb.textContent = intlFx ? `منتخب مصر (ضد ${INTL.nationShort(intlFx.home === INTL.EGYPT ? intlFx.away : intlFx.home)})` : 'منتخب مصر';
    const tr = (this.S.trophies || []).length;
    if (tr) extra += ` عندك ${tr} بطولات في الخزانة.`;
    const ab = $('#btn-academy');
    if (ab) ab.textContent = ac ? `أكاديمية الشباب (${ac} مواهب)` : 'أكاديمية الشباب';
    const trb = $('#btn-trophies');
    if (trb) trb.textContent = tr ? `خزانة البطولات (${tr})` : 'خزانة البطولات';
    const db = $('#btn-daily');
    if (db) db.textContent = (this.S.daily && this.S.daily.done) ? 'تحدي اليوم (خلص)' : 'تحدي اليوم';
    // زرار البث بيقول كام ماتش شغال دلوقتي
    try {
      const lb = $('#btn-listen');
      const lg2 = this.S.league;
      if (lb && lg2 && lg2.fixtures){
        const live = lg2.fixtures.filter(f => f.hs === null && f.home !== this.S.clubId && f.away !== this.S.clubId && f.round === Math.min(lg2.round, lg2.totalRounds)).length;
        lb.textContent = live ? `اسمع ماتش بث — ${live} ${live === 1 ? 'ماتش' : 'ماتشات'} في الجولة` : 'اسمع ماتش بث — سماع بس من غير ما تلعب';
      }
    } catch(e){}
    const meetBtn = $('#btn-meeting');
    const meet = this.S.pendingMeeting || null;
    if (meetBtn){
      meetBtn.hidden = !meet;
      if (meet) meetBtn.textContent = `اجتماع مجلس الإدارة قبل الماتش (${meet.reason ? 'مطلوب' : ''})`;
    }
    if (meet) extra += ' ومجلس الإدارة طالب اجتماع قبل أي ماتش، ومش هتلعب غير لما تحضره.';
    const discBtn = $('#btn-disc');
    if (discBtn){ const n2 = (this.S.incidents || []).filter(i => !i.handled).length; discBtn.textContent = n2 ? `مساءلة اللاعبين (${n2})` : 'مساءلة اللاعبين'; }
    const jobs = this.S.jobOffers || [];
    const bjob = $('#btn-jobs');
    if (bjob) bjob.textContent = jobs.length ? `عروض الأندية الأجنبية (${jobs.length})` : 'عروض الأندية الأجنبية';
    if (jobs.length){
      const jo = jobs[0];
      extra += ` عندك عرض من ${jo.clubName} في ${jo.country}، راتبه ${JOBS.moneyK(jo.wage)} في الشهر.`;
    }
    if (this.S.wage && this.S.career && this.S.career.status === 'manager') extra += ` راتبك ${JOBS.moneyK(this.S.wage)} في الشهر.`;
    const bb = $('#btn-bids');
    if (bb) bb.textContent = bids.length ? `عروض الأندية على لاعيبتك (${bids.length})` : 'عروض الأندية على لاعيبتك';
    const tb = $('#btn-training');
    if (tb) tb.textContent = CAREER.trainingReady(this.S) ? 'التدريب (متاح دلوقتي)' : 'التدريب (بعد الجولة الجاية)';
    this.show('home', { speak: null });
    if (!this._sectionsSaid){
      this._sectionsSaid = true;
      extra += ' القايمة متقسمة أربع أقسام: ماتشاتك، البطولات والجداول، فريقك والإدارة، وملفك وشاشاتك — وبتنقّل بينهم بعناوين الأقسام.';
    }
    this.announce(line + extra + ` ${VERSION_SPOKEN}`);
    homeNews.forEach(n => this.narr.say(n));
  }

  // ---------- الدوري والكأس ----------
  openLeague(kind){
    this.kind = kind;
    if (kind === 'cup' && !this.S.cup) this.S.cup = L.newCup(this.S.clubId);
    if (kind === 'league' && !this.S.league) this.S.league = L.newLeague(this.S.clubId);
    this.renderLeague();
  }

  renderLeague(){
    const catchNews = this.catchUpTournaments();
    catchNews.forEach(n => this.narr.say(n));
    const body = $('#league-body');
    body.innerHTML = '';
    const isCup = this.kind === 'cup';
    // البطولات بتلف لوحدها: أول ما واحدة تخلص، اللي بعدها بتبدأ على طول
    let cupNews = null, seasonNews = null, seasonEndLines = [];
    // خلص وقت البطولة؟ تتقفل بنتيجتها، واللي بعدها يبدأ
    const tNow = now();
    if (isCup){
      if (this.S.cup && !this.S.cup.done && this.S.cup.endsAt && tNow > this.S.cup.endsAt){
        L.finalizeCup(this.S.cup);
      }
    } else if (this.S.league && this.S.league.round <= this.S.league.totalRounds && this.S.league.endsAt && tNow > this.S.league.endsAt && !this.S.match){
      L.finalizeLeague(this.S.league, this.S.clubId);
    }
    if (isCup){
      if (!this.S.cup) this.S.cup = L.newCup(this.S.clubId);
      let cup = this.S.cup;
      if (!cup.done && !L.cupOpponent(cup, this.S.clubId)){
        // فريقك خرج: كمّل البطولة بالحساب لحد ما تخلص
        let guard = 0;
        while (!this.S.cup.done && guard++ < 8) L.advanceCup(this.S.cup, this.S.clubId);
        cupNews = { name: cup.name || 'كأس النيل', champion: this.S.cup.champion, out: true };
      }
      if (this.S.cup.done){
        const prev = this.S.cup;
        if (!cupNews) cupNews = { name: prev.name || 'كأس النيل', champion: prev.champion, out: false };
        this.S.cup = L.newCup(this.S.clubId, L.nextCupFormat(prev));
        L.save(this.S);
      }
    } else {
      const lg = this.S.league;
      if (lg && lg.round > lg.totalRounds){
        const t = L.tableFor(lg);
        const pos = t.findIndex(r => r.id === this.S.clubId) + 1;
        const mine = t.find(r => r.id === this.S.clubId);
        const obj = objectiveFor(this.S.clubId);
        const met = objectiveMet(obj.id, pos, t.length);
        if (!lg.settled){
          lg.settled = true;
          if (!this.S.seasons) this.S.seasons = [];
          this.S.seasons.push({ season: this.S.seasons.length + 1, pos, pts: mine ? mine.pts : 0, champion: t[0].name, met });
          // نهاية الموسم الحقيقية: صعود وهبوط وتأهل وتاريخ ولاعيبة بتكبر
          try {
            const endLines = SEASON.endSeason(this.S, this.S.clubId);
            endLines.forEach(l => this.narr.say(l));
            seasonEndLines = endLines;
          } catch(e){}
        }
        seasonNews = { champion: t[0].name, pos, mine, obj, met, size: t.length, name: lg.name || 'الدوري' };
        if (pos === 1){
          seasonNews.trophy = EXTRAS.addTrophy(this.S, `${lg.name || 'الدوري'} — اللقب`, 'دوري', `المركز الأول بـ${mine ? mine.pts : 0} نقطة`);
          seasonNews.achievement = EXTRAS.unlock(this.S, 'leagueTitle');
        }
        // العقد ومجلس الإدارة
        const career = this.S.career;
        if (career && career.status === 'manager'){
          career.seasonsAtClub = (career.seasonsAtClub || 0) + 1;
          career.contractSeasons = Math.max(0, (career.contractSeasons || 0) - 1);
          if (met){
            career.offer = { type: 'renew', seasons: 2, bonus: 10000000 };
            seasonNews.career = 'renew';
          } else {
            career.patience = Math.max(0, (career.patience || 0) - 1);
            if (career.patience === 0){
              career.status = 'free'; career.offer = null; career.offers = this.makeOffers();
              seasonNews.career = 'sacked';
            } else {
              seasonNews.career = 'warning';
            }
          }
        }
        try { SEASON.startSeason(this.S, this.S.clubId); }
        catch(e){ this.S.league = L.newLeague(this.S.clubId, L.nextLeagueEdition(lg)); }
        L.save(this.S);
        this.narr.say(`موسم جديد بدأ: الموسم ${this.S.seasonNo}، ${SEASON.divLabel(this.S.division)}، ${this.S.league.name}.`);
      }
    }

    // حكم البطولة: واحد طول النسخة
    const compObj = isCup ? this.S.cup : this.S.league;
    if (compObj && compObj.name){
      const r = refFor(`${compObj.name}:${compObj.startsAt}`);
      body.appendChild(el('p', null, `حكم البطولة دي: ${r.name} (${REF_STYLE_TEXT[r.style] || 'متوازن'}) — ${r.note}.`));
    }
    const cup = this.S.cup;
    const h = el('h3', null, isCup
      ? (cup && cup.name ? cup.name : 'كأس النيل')
      : `${this.S.league.name || 'الدوري'} — الجولة ${Math.min(this.S.league.round, this.S.league.totalRounds)} من ${this.S.league.totalRounds}`);
    body.appendChild(h);

    if (isCup){
      if (cupNews){
        const champ = CLUB_BY_ID[cupNews.champion];
        body.appendChild(el('p', 'card', `${cupNews.name} خلص. البطل: ${champ ? champ.name : ''}. بدأنا ${cup.name} على طول.`));
      }
      if (cup.endsAt) body.appendChild(el('p', null, `وقت النسخة دي بيخلص ${L.endsText(cup.endsAt)} — فاضل ${L.timeLeftText(cup.endsAt - now())}. بعدها البطل بيتعلن ونسخة جديدة تبدأ.`));
      const tie = L.cupOpponent(cup, this.S.clubId);
      $('#btn-play-fixture').hidden = !tie; $('#btn-sim-fixture').hidden = !tie;
      if (tie){
        const opp = tie.home === this.S.clubId ? tie.away : tie.home;
        body.appendChild(el('p', 'card', `${cup.name} — ${cup.stage}. ماتشك مع ${CLUB_BY_ID[opp].name}.`));
        const dueCup = L.cupStageDue(cup);
        if (dueCup) body.appendChild(el('p', null, `دور الكأس بيتقفل ${L.endsText(dueCup)} — فاضل ${L.timeLeftText(dueCup - now())} تلعبه، وبعدها بيتحسب لوحده.`));
        const stc = STYLE_TEXT[styleOf(opp)] || STYLE_TEXT.balanced;
        body.appendChild(el('p', null, `بيلعب ${stc.name}: ${stc.note}.`));
      }
    } else {
      const league = this.S.league;
      const fx = L.userFixture(league, this.S.clubId);
      if (seasonNews){
        body.appendChild(el('p', 'card', `الموسم اللي فات: البطل ${seasonNews.champion}، وإنت خلصت في المركز ${seasonNews.pos}.`));
      }
      if (league.endsAt) body.appendChild(el('p', null, `الموسم بينتهي ${L.endsText(league.endsAt)} — فاضل ${L.timeLeftText(league.endsAt - now())}.`));
      if (this.S.seasons && this.S.seasons.length){
        const last = this.S.seasons[this.S.seasons.length - 1];
        body.appendChild(el('p', null, `سجل الموسم ${last.season}: المركز ${last.pos} بـ${last.pts} نقطة، ${last.met ? 'الهدف اتحقق' : 'الهدف ما اتحققش'}.`));
      }
      if (fx){
        $('#btn-play-fixture').hidden = false; $('#btn-sim-fixture').hidden = false;
        $('#btn-play-fixture').disabled = false; $('#btn-sim-fixture').disabled = false;
        const home = CLUB_BY_ID[fx.home], away = CLUB_BY_ID[fx.away];
        body.appendChild(el('p', 'card', `الجولة ${league.round}: ${home.name} ضد ${away.name}.`));
        const dueFx = L.roundDueAt(league, league.round);
        if (dueFx) body.appendChild(el('p', null, `الجولة بتتقفل ${L.endsText(dueFx)} — فاضل ${L.timeLeftText(dueFx - now())} تلعب ماتشك، وبعدها بيتحسب لوحده.`));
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

    if (cupNews){
      const champ = CLUB_BY_ID[cupNews.champion];
      if (cupNews.champion === this.S.clubId){ try { this.sound.goal(); this.sound.chant(champ ? champ.chant : 'drums'); } catch(e){} }
      this.narr.say(C.trophy(champ ? champ.name : ''));
      const tie = L.cupOpponent(this.S.cup, this.S.clubId);
      const opp = tie ? CLUB_BY_ID[tie.home === this.S.clubId ? tie.away : tie.home] : null;
      this.narr.say(`${cupNews.name} خلص. البطل ${champ ? champ.name : ''}. بدأنا ${this.S.cup.name} على طول${opp ? `، وماتشك في ${this.S.cup.stage} ضد ${opp.name}` : ''}.`);
      this.show('league', { focus: true });
    } else if (seasonNews){
      this.show('league', { focus: true });
      if (seasonNews.trophy) this.narr.say(`وكسبت لقب ${seasonNews.name}! اللقب اتسجل في خزانة البطولات.`);
      if (seasonNews.mine){
        this.narr.say(C.seasonSummary(seasonNews.champion, seasonNews.pos, seasonNews.mine.w, seasonNews.mine.d, seasonNews.mine.l, seasonNews.mine.gf, seasonNews.mine.ga));
        try { this.sound.knock(); } catch(e){}
        this.narr.say(C.chairVerdict(CLUB_BY_ID[this.S.clubId].short, seasonNews.met, seasonNews.pos, seasonNews.obj.text), { pitch: 0.62, rate: 0.92 });
      }
      this.narr.say(`موسم جديد بدأ على طول: ${this.S.league.name}. ${this.S.league.note}. ${this.S.league.clubs ? this.S.league.clubs.length : 12} فرق. هدف مجلس الإدارة: ${objectiveFor(this.S.clubId).text}.`);
      const car = this.S.career;
      if (seasonNews.career === 'renew'){
        this.narr.say('مجلس الإدارة عايز يجدد عقدك: موسمين كمان ومكافأة 10 مليون على الميزانية. اقبل أو ارفض من «مجلس الإدارة والعقد».');
      } else if (seasonNews.career === 'warning'){
        this.narr.say(`مجلس الإدارة حذّرك. فاضل لك ${car ? car.patience : 1} فرصة قبل ما ينهوا التعاقد.`);
      } else if (seasonNews.career === 'sacked'){
        this.narr.say('مجلس الإدارة أنهى التعاقد معاك. عندك عروض جديدة من أندية تانية، من «مجلس الإدارة والعقد».');
      }
    } else {
      const cd = isCup && cup && cup.endsAt
        ? ` وقت النسخة بيخلص بعد ${L.timeLeftText(cup.endsAt - now())}.`
        : (!isCup && this.S.league && this.S.league.endsAt ? ` الموسم بينتهي بعد ${L.timeLeftText(this.S.league.endsAt - now())}.` : '');
      this.show('league', { speak: 'البطولة. اختار من الأزرار اللي تحت.' + cd });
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
    ['#', 'الفريق', 'لعب', 'ف', 'ت', 'خ', 'أهداف', 'آخر 5', 'نقاط'].forEach(h => {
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
    const back = el('button', 'big secondary', 'رجوع للبطولة');
    back.type = 'button'; back.addEventListener('click', () => this.renderLeague());
    body.appendChild(back);
    this.show('league', { focus: false });
    // الترتيب كله بالصوت، فريق فريق، عشان تقدر توقف في أي لحظة
    const lines = [`ترتيب ${this.S.league.name || 'الدوري'}، ${t.length} فرق.`];
    t.forEach((r, i) => {
      const form = L.formShort(L.formFor(this.S.league, r.id, 5));
      lines.push(`المركز ${i + 1}: ${r.name}، ${r.pts} نقطة من ${r.p} ماتش، ${r.w} فوز و${r.d} تعادل و${r.l} خسارة، له ${r.gf} وعليه ${r.ga}${form ? `، آخر 5: ${form}` : ''}${r.id === this.S.clubId ? '، وده فريقك' : ''}.`);
    });
    const myPos = t.findIndex(r => r.id === this.S.clubId) + 1;
    if (myPos) lines.push(`إنت في المركز ${myPos} من ${t.length}.`);
    lines.forEach(l => this.narr.say(l));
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
    const back = el('button', 'big secondary', 'رجوع للبطولة');
    back.type = 'button'; back.addEventListener('click', () => this.renderLeague());
    body.appendChild(back);
    this.show('league', { focus: false });
    if (!rows.length){ this.narr.say('لسه مفيش أهداف في البطولة دي.'); return; }
    const lines = ['هدّافو الدوري.'];
    rows.forEach((r, i) => lines.push(`${i + 1}: ${r.name}، ${r.club || ''}، ${r.goals} هدف.`));
    const mine = (this.S.squad || []).map(p => p.name);
    const mineTop = rows.find(r => mine.includes(r.name));
    if (mineTop) lines.push(`أحسن هداف من فريقك: ${mineTop.name} بـ${mineTop.goals}.`);
    else lines.push('لسه مفيش حد من فريقك في الهدّافين.');
    lines.forEach(l => this.narr.say(l));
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

  // ---------- السيرفر: تسجيل البطولات ونتايجها ----------
  compMetaList(){
    const out = [];
    if (this.S.league) out.push({ meta: SERVER.leagueMeta(this.S.league), fixtures: this.S.league.fixtures, kind: 'league' });
    if (this.S.cup) out.push({ meta: SERVER.cupMeta(this.S.cup), fixtures: this.S.cup.ties, kind: 'cup' });
    if (this.S.intl) out.push({ meta: SERVER.intlMeta(this.S.intl), fixtures: this.S.intl.fixtures || this.S.intl.ties, kind: 'intl' });
    return out;
  }

  // بنسجّل البطولات على السيرفر، وبنجيب أي نتايج اتحسبت هناك وهو مش موجود
  async syncServer(){
    try {
      let applied = 0;
      for (const c of this.compMetaList()){
        await SERVER.registerComp(c.meta);
        applied += await SERVER.pullInto(c.fixtures, c.meta);
      }
      if (applied){
        L.save(this.S);
        const news = this.catchUpTournaments();
        news.forEach(n => this.narr.say(n));
        if (!document.querySelector('#screen-match').hidden) {} else this.renderHome();
      }
      await this.pushAllResults();
      await this.syncCareer();
    } catch(e){}
  }

  async pushAllResults(){
    try {
      this.S.pushed = this.S.pushed || {};
      for (const c of this.compMetaList()){
        await SERVER.registerComp(c.meta);
        const onServer = await SERVER.recordedKeys(c.meta);
        for (const m of c.meta.fixtures){
          const key = c.meta.id + '|' + m.round + '|' + m.idx;
          if (this.S.pushed[key] || onServer[m.round + '|' + m.idx]) continue;   // متسجل عند السيرفر أصلاً
          if (onServer._round && m.round < onServer._round) continue;           // الجولة دي عدّت على السيرفر
          const f = c.fixtures.find(x => x.home === m.home && x.away === m.away && (x.round === undefined || x.round === m.round));
          if (f && f.hs !== null && f.hs !== undefined){
            const ok = await SERVER.pushResult(c.meta, m.round, m.idx, m.home, m.away, f.hs, f.as);
            if (ok) this.S.pushed[key] = 1;
          }
        }
      }
    } catch(e){}
  }

  // الكارير على السيرفر: بنرفعه بعد كل ماتش، وبنسترجعه على جهاز جديد
  async syncCareer(){
    try {
      const res = await SERVER.loadCareer();
      if (!res || !res.state){ await SERVER.saveCareer(this.S); return; }
      if (!this.S.clubId && res.state.clubId){
        this.S = Object.assign(L.defaultState(), res.state);
        L.save(this.S);
        this.renderHome();
        this.narr.say('لقيت كاريرك المحفوظ على السيرفر، وحمّلته على الجهاز ده.');
        return;
      }
      if ((res.updatedAt || 0) > (this.S.savedAt || 0) + 60000){
        this.S.serverCareer = res;
        this.narr.say('فيه كارير أحدث على السيرفر من جهاز تاني. لو عايز تحمّله قول لي.');
      }
      await SERVER.saveCareer(this.S);
    } catch(e){}
  }

  // ---------- تثبيت اللعبة على الشاشة ----------
  isStandalone(){
    try {
      if (window.navigator.standalone) return true;
      if (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) return true;
    } catch(e){}
    return false;
  }

  installLines(){
    const iOS = /iPad|iPhone|iPod/.test(navigator.userAgent || '');
    const lines = [];
    if (this.isStandalone()){
      lines.push('اللعبة متثبتة على شاشتك وشغالة كتطبيق. هتفتح من الأيقونة على طول من غير سفاري.');
    } else if (iOS){
      lines.push('تثبيت اللعبة على الآيفون: افتح اللعبة في سفاري، وبعدين دوس على زرار المشاركة اللي تحت في النص (مربع وفيه سهم طالع منه).');
      lines.push('انزل في القايمة لحد ما تلاقي «إضافة إلى الشاشة الرئيسية» أو «Add to Home Screen»، ودوس عليها، وبعدين «إضافة».');
      lines.push('بعد كده هتلاقي أيقونة كورة صوت على شاشتك، ولو فتحتها هتشتغل كتطبيق لوحده من غير شريط سفاري، وبتفتح أسرع.');
    } else {
      lines.push('تثبيت اللعبة: من قايمة المتصفح اختار «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».');
      lines.push('بعد التثبيت هتفتح كتطبيق لوحده، وبتشتغل من غير نت لأن اللعبة محفوظة على جهازك.');
    }
    lines.push('اللعبة بتشتغل من غير نت بعد أول مرة تفتحها، والكارير والبطولات محفوظين على جهازك.');
    lines.push('الصوت: أول لمسة على الشاشة بتفتح الصوت في الآيفون، فدوس على أي زرار الأول وبعدها الصوت هيشتغل عادي.');
    return lines;
  }

  renderInstall(msg){
    const lines = this.installLines();
    const body = $('#install-body');
    body.innerHTML = '';
    body.appendChild(el('p', 'card', 'خطوات تثبيت كورة صوت على شاشتك.'));
    const ul = el('ul', 'plain');
    lines.forEach(t => ul.appendChild(el('li', null, t)));
    body.appendChild(ul);
    this.show('install', { focus: true });
    lines.forEach(t => this.narr.say(t));
  }

  // ---------- صفحة البطولات ----------
  compsLines(){
    const S = this.S;
    const lines = [];
    const tNow = now();
    const left = (t) => t ? L.timeLeftText(t - tNow) : '';
    // 1) اللي شغال دلوقتي
    const lg = S.league;
    if (lg){
      const t = L.tableFor(lg);
      const pos = t.findIndex(r => r.id === S.clubId) + 1;
      const mine = t.find(r => r.id === S.clubId);
      const fx = lg.round <= lg.totalRounds ? L.userFixture(lg, S.clubId) : null;
      const opp = fx ? CLUB_BY_ID[fx.home === S.clubId ? fx.away : fx.home] : null;
      lines.push(`شغال دلوقتي: ${lg.name}، الجولة ${Math.min(lg.round, lg.totalRounds)} من ${lg.totalRounds}، وفاضل ${left(lg.endsAt)} على آخر الموسم.${pos ? ` إنت في المركز ${pos} بـ${mine ? mine.pts : 0} نقطة.` : ''}${opp ? ` ماتشك الجاي ضد ${opp.name}.` : ''}`);
    }
    const cup = S.cup;
    if (cup && !cup.done){
      const tie = L.cupOpponent(cup, S.clubId);
      const opp = tie ? CLUB_BY_ID[tie.home === S.clubId ? tie.away : tie.home] : null;
      lines.push(`وفي الكؤوس: ${cup.name}، ${cup.stage}${cup.note ? ` (${cup.note})` : ''}، وفاضل ${left(cup.endsAt)}.${opp ? ` ماتشك ضد ${opp.name}.` : ' وفريقك مش في البطولة دي دلوقتي، وبتكمل لوحدها.'}`);
    }
    const intl = S.intl;
    if (intl){
      const fx = INTL.intlUserFixture(intl);
      const opp = fx ? (fx.home === INTL.EGYPT ? fx.away : fx.home) : null;
      lines.push(`ومع المنتخب: ${intl.name}${opp ? ` ضد ${INTL.nationName(opp)}` : ''}، وفاضل ${left(INTL.intlDueAt(intl))}.`);
    }
    // البطولات اللي بتلف لوحدها
    lines.push(...this.worldCalendarLines());
    // 2) اللي جاي
    if (lg){
      const nextId = L.nextLeagueEdition({ editionId: lg.editionId });
      const nextEd = L.LEAGUE_EDITIONS.find(e => e.id === nextId);
      if (nextEd){
        const sizeText = /أندية|الـ/.test(nextEd.note || '') ? '' : ` ${nextEd.size} أندية،`;
        lines.push(`الدوري اللي بعده: ${nextEd.name}، ${nextEd.note}${sizeText} وبيبدأ أول ما الموسم ده يخلص.`);
      }
    }
    if (cup){
      const upcoming = [];
      let cur = cup.format;
      for (let i = 0; i < 3; i++){
        cur = L.nextCupFormat({ format: cur });
        const f = L.CUP_FORMATS[cur];
        if (f) upcoming.push(`${f.name} (${f.note || f.size + ' أندية'})`);
      }
      lines.push(`الكؤوس اللي جاية بعد كده: ${upcoming.join('، وبعده ')}.`);
    }
    if (intl){
      const next = intl.kind === 'worldcup' ? 'تصفيات كأس العالم' : intl.kind === 'qualifiers' ? 'كأس العالم لو اتأهلنا، وإلا ماتش ودي دولي' : 'تصفيات كأس العالم';
      lines.push(`اللي جاي مع المنتخب: ${next}.`);
    }
    // 3) اللي خلص
    const trophies = S.trophies || [];
    if (trophies.length){
      const last = trophies.slice(-5).reverse().map(t => EXTRAS.trophyLine(t));
      lines.push(`بطولات خلصت وكسبتها: ${last.join('، و')}.`);
    } else {
      lines.push('لسه ما كسبتش بطولة. البطولات اللي خلصت هتتسجل هنا.');
    }
    if (S.seasons && S.seasons.length){
      const last = S.seasons[S.seasons.length - 1];
      lines.push(`آخر موسم دوري: البطل ${last.champion}، وإنت خلصت في المركز ${last.pos} بـ${last.pts} نقطة.`);
    }
    if (S.intlHistory && S.intlHistory.length){
      const last = S.intlHistory.slice(-3).reverse().map(h => `${h.name}: ${h.result}`);
      lines.push(`آخر البطولات الدولية: ${last.join('، و')}.`);
    }
    return lines;
  }

  renderComps(){
    this.ensureNation();
    const lines = this.compsLines();
    const body = $('#comps-body');
    body.innerHTML = '';
    body.appendChild(el('p', 'card', 'كل بطولات اللعبة في مكان واحد: الشغال دلوقتي، واللي جاي، واللي خلص.'));
    const ul = el('ul', 'plain');
    lines.forEach(t => ul.appendChild(el('li', null, t)));
    body.appendChild(ul);
    this.show('comps', { focus: true });
    lines.forEach(t => this.narr.say(t));
  }

  // ---------- تقويم البطولات اللي بتلف ----------
  worldCalendarLines(){
    try { return WORLD.calendarLines(this.S, this.S.clubId, now()); } catch(e){ return []; }
  }

  // ---------- صفحة بطولات الكأس ----------
  cupsLines(){
    const S = this.S;
    const lines = [];
    const tNow = now();
    const left = (t) => t ? L.timeLeftText(t - tNow) : '';
    const cup = S.cup;
    if (cup){
      const tie = L.cupOpponent(cup, S.clubId);
      const opp = tie ? CLUB_BY_ID[tie.home === S.clubId ? tie.away : tie.home] : null;
      lines.push(`الكأس الشغالة دلوقتي: ${cup.name}${cup.note ? `، ${cup.note}` : ''}. الدور: ${cup.stage}. وفاضل ${left(cup.endsAt)}.`);
      if (opp) lines.push(`ماتشك في البطولة دي ضد ${opp.name}، وبيبدأ لوحده في معاده.`);
      else lines.push('فريقك مش في البطولة دي، وهي بتكمل لوحدها وآخرها بطل بيتعلن.');
      const remaining = cup.ties ? cup.ties.filter(t => !t.winner).length : 0;
      if (remaining) lines.push(`فاضل ${remaining} ماتشات في البطولة دي.`);
    }
    // الكؤوس اللي جاية
    const upcoming = [];
    let cur = cup ? cup.format : null;
    for (let i = 0; i < 4; i++){
      cur = L.nextCupFormat(cur ? { format: cur } : null);
      const f = L.CUP_FORMATS[cur];
      if (f) upcoming.push(`${f.name}: ${f.note || ''}`.trim());
    }
    lines.push(`الكؤوس اللي لسه جاية: ${upcoming.join('، ثم ')}.`);
    // الكؤوس اللي خلصت
    const cups = (S.trophies || []).filter(t => t.kind === 'كأس');
    if (cups.length) lines.push(`كؤوس كسبتها: ${cups.slice(-6).reverse().map(t => `${EXTRAS.trophyLine(t)} (${L.endsText(t.when)})`).join('، و')}.`);
    else lines.push('لسه ما كسبتش كأس. أول كأس تكسبها هتتسجل هنا بتاريخها.');
    const intlCups = (S.trophies || []).filter(t => t.kind === 'منتخب');
    if (intlCups.length) lines.push(`ومع المنتخب: ${intlCups.map(t => EXTRAS.trophyLine(t)).join('، و')}.`);
    return lines;
  }

  renderCups(){
    const lines = this.cupsLines();
    const body = $('#cups-body');
    body.innerHTML = '';
    body.appendChild(el('p', 'card', 'بطولات الكأس: الشغال دلوقتي، واللي جاي، واللي خلص.'));
    const ul = el('ul', 'plain');
    lines.forEach(t => ul.appendChild(el('li', null, t)));
    body.appendChild(ul);
    this.show('cups', { focus: true });
    lines.forEach(t => this.narr.say(t));
  }

  // ---------- منتخب مصر ----------
  // البطولة الدولية بتتجهز على طول (خفيفة)، لكن تشكيلة المنتخب بتتبني وقت الحاجة بس
  ensureNation(){
    if (!this.S.intl) this.S.intl = INTL.newIntlQualifiers();
    if (!this.S.intlHistory) this.S.intlHistory = [];
    return this.S.nationSquad || [];
  }

  ensureNationSquad(){
    if (!this.S.nationSquad || !this.S.nationSquad.length){
      this.S.nationSquad = INTL.buildNationSquad();
      L.save(this.S);
    }
    return this.S.nationSquad;
  }

  intlLineFor(n){
    const short = (id) => INTL.nationShort(id);
    if (n.kind === 'round'){
      if (!n.mine) return `الجولة ${n.round} في التصفيات خلصت لوحدها.`;
      const gf = n.mine.home === INTL.EGYPT ? n.mine.hs : n.mine.as;
      const ga = n.mine.home === INTL.EGYPT ? n.mine.as : n.mine.hs;
      const opp = n.mine.home === INTL.EGYPT ? n.mine.away : n.mine.home;
      const res = gf > ga ? 'كسبنا' : gf < ga ? 'خسرنا' : 'تعادلنا';
      return `الجولة ${n.round} في تصفيات كأس العالم اتحسبت لوحدها: مصر ${gf} مقابل ${ga} ${short(opp)}، ${res}.`;
    }
    if (n.kind === 'qualifiersEnd'){
      return `التصفيات خلصت، ومصر في المركز ${n.pos}${n.qualified ? '، والصعود لكأس العالم!' : '، وما اتأهلناش.'}`;
    }
    if (n.kind === 'stage'){
      if (!n.mine) return `${n.stage} في كأس العالم خلص لوحده.`;
      const opp = n.mine.home === INTL.EGYPT ? n.mine.away : n.mine.home;
      const gf = n.mine.home === INTL.EGYPT ? n.mine.hs : n.mine.as;
      const ga = n.mine.home === INTL.EGYPT ? n.mine.as : n.mine.hs;
      const won = n.mine.winner === INTL.EGYPT;
      return `${n.stage} في كأس العالم اتحسب لوحده: مصر ${gf} مقابل ${ga} ${short(opp)}، ${won ? 'وكملنا' : 'وخرجنا'}.`;
    }
    if (n.kind === 'cupEnd'){
      if (n.champion === INTL.EGYPT) return 'مصر بطل العالم! كأس العالم في خزانة البطولات.';
      return `كأس العالم خلص، والبطل ${short(n.champion)}.`;
    }
    if (n.kind === 'friendlyEnd'){
      const f = n.fixture;
      if (!f) return 'الماتش الودي الدولي خلص.';
      const opp = f.home === INTL.EGYPT ? f.away : f.home;
      const gf = f.home === INTL.EGYPT ? f.hs : f.as;
      const ga = f.home === INTL.EGYPT ? f.as : f.hs;
      return `الودي الدولي اتحسب لوحده: مصر ${gf} مقابل ${ga} ${short(opp)}.`;
    }
    return '';
  }

  catchUpIntl(){
    this.ensureNation();
    const intl = this.S.intl;
    if (!intl) return [];
    const news = INTL.autoAdvanceIntl(intl);
    const lines = news.map(n => this.intlLineFor(n)).filter(Boolean);
    const cupEnd = news.find(n => n.kind === 'cupEnd');
    if (cupEnd && cupEnd.champion === INTL.EGYPT){
      EXTRAS.addTrophy(this.S, 'كأس العالم', 'منتخب', 'بطل العالم مع منتخب مصر');
      const wcAch = EXTRAS.unlock(this.S, 'worldCup');
      if (wcAch) lines.push(`إنجاز جديد: ${wcAch}!`);
      try { this.sound.goal(); } catch(e){}
    }
    if (intl.done){
      this.S.intlHistory.push({
        name: intl.name,
        result: intl.kind === 'worldcup' ? (intl.champion === INTL.EGYPT ? 'بطل' : 'خروج') : intl.kind === 'qualifiers' ? (intl.qualified ? 'صعود' : 'ما اتأهلناش') : 'خلص',
        when: now()
      });
      const next = intl.kind === 'worldcup' ? INTL.newIntlQualifiers() : intl.kind === 'qualifiers' ? (intl.qualified ? INTL.newIntlWorldCup() : INTL.newIntlFriendly()) : INTL.newIntlQualifiers();
      this.S.intl = next;
      if (intl.kind === 'qualifiers' && intl.qualified){
        lines.push('عدّيت التصفيات، وكأس العالم بدأت. أنت في البطولة الرسمية.');
      } else if (intl.kind === 'qualifiers' && !intl.qualified){
        lines.push('ما اتأهلناش لكأس العالم من التصفيات، فهتلعب ماتش ودي دولي بدلًا منها، والتصفيات بتاعة النسخة الجاية هتبدأ بعدها.');
      }
      lines.push(`البطولة الدولية اللي بعدها بدأت على طول: ${next.name}.`);
    }
    L.save(this.S);
    return lines;
  }

  playIntlMatch(simulate){
    this.ensureNation();
    this.ensureNationSquad();
    const intl = this.S.intl;
    if (!intl || intl.done) return;
    const fx = INTL.intlUserFixture(intl);
    if (!fx) return;
    const userIsHome = fx.home === INTL.EGYPT;
    if (simulate){
      const r = quickSim(fx.home, fx.away);
      fx.hs = r.home; fx.as = r.away;
      if (intl.format === 'knockout') fx.winner = fx.hs >= fx.as ? fx.home : fx.away;
      if (intl.format === 'league') intl.round++;
      if (intl.format === 'single') intl.done = true;
      if (intl.format === 'league' && intl.round > intl.totalRounds){ intl.done = true; intl.finalPos = INTL.intlTable(intl).findIndex(r => r.id === INTL.EGYPT) + 1; intl.qualified = intl.finalPos <= 2; }
      L.save(this.S);
      const lines = this.catchUpIntl();
      this.renderIntl();
      lines.forEach(l => this.narr.say(l));
      return;
    }
    this.kind = 'intl';
    this.startMatch(fx.home, fx.away, userIsHome ? 0 : 1, 'intl', fx);
  }

  renderNation(){
    const squad = this.ensureNationSquad();
    const body = $('#nation-body');
    body.innerHTML = '';
    const rating = INTL.squadRating(squad);
    body.appendChild(el('p', 'card', `منتخب مصر (الفراعنة). تقييم التشكيلة ${rating}. المدرب ${INTL.nationOf(INTL.EGYPT).coach}.`));
    const pairs = INTL.rivalPairs(squad);
    if (pairs.length){
      const p = pairs[0];
      body.appendChild(el('p', null, `في التشكيلة غريمان بقوا زمايل: ${p.a.name} من ${p.clubA} و${p.b.name} من ${p.clubB}.`));
    }
    body.appendChild(el('p', null, `المنتخب متجمّع من: ${INTL.clubMixLine(squad)}.`));
    const ul = el('ul', 'plain');
    squad.forEach(p => ul.appendChild(el('li', null, `${p.number}. ${p.name} — ${p.roleLabel} — ${p.rating} — من ${p.fromClubShort}`)));
    body.appendChild(ul);
    const intl = this.S.intl;
    const fx = intl ? INTL.intlUserFixture(intl) : null;
    if (fx){
      const opp = fx.home === INTL.EGYPT ? fx.away : fx.home;
      const due = INTL.intlDueAt(intl);
      body.appendChild(el('p', 'card', `${intl.name}. ماتشك الجاي مع ${INTL.nationName(opp)}${due ? `، والنافذة بتتقفل ${L.endsText(due)} وفاضل ${L.timeLeftText(due - now())}` : ''}.`));
    }
    this.show('nation', { focus: true });
    const pairLine = pairs.length ? ` غريمان في فريق واحد: ${pairs[0].a.name} من ${pairs[0].clubA} و${pairs[0].b.name} من ${pairs[0].clubB}.` : '';
    this.narr.say(`منتخب مصر. تقييم التشكيلة ${rating}. ${INTL.clubMixLine(squad)}.${pairLine}${fx ? ` ماتشك الجاي مع ${INTL.nationName(fx.home === INTL.EGYPT ? fx.away : fx.home)}.` : ''}`);
  }

  renderIntl(){
    this.ensureNation();
    const intl = this.S.intl;
    const body = $('#intl-body');
    body.innerHTML = '';
    if (!intl){ this.show('intl'); return; }
    body.appendChild(el('h3', null, intl.name));
    const fx = INTL.intlUserFixture(intl);
    if (fx){
      const opp = fx.home === INTL.EGYPT ? fx.away : fx.home;
      const due = INTL.intlDueAt(intl);
      const start = INTL.intlStartAt(intl);
      body.appendChild(el('p', 'card', `ماتشك الجاي مع ${INTL.nationName(opp)}${due ? ` — والنافذة بتتقفل ${L.endsText(due)}، وفاضل ${L.timeLeftText(due - now())}` : ''}.`));
      if (start) body.appendChild(el('p', null, `النافذة بتفتح ${L.endsText(start)}، والماتش بيبدأ لوحده.`));
    } else {
      body.appendChild(el('p', 'card', 'مفيش ماتش ليك في البطولة دي دلوقتي. البطولة بتكمل لوحدها.'));
    }
    if (intl.format === 'league'){
      const t = INTL.intlTable(intl);
      const ul = el('ul', 'plain');
      t.forEach((r, i) => ul.appendChild(el('li', null, `${i + 1}. ${r.name} — ${r.pts} نقطة من ${r.p} ماتش`)));
      body.appendChild(el('h3', null, `ترتيب المجموعة — الجولة ${Math.min(intl.round, intl.totalRounds)} من ${intl.totalRounds}`));
      body.appendChild(ul);
    } else if (intl.format === 'knockout'){
      const ul = el('ul', 'plain');
      intl.ties.filter(t => t.stage === intl.stage).forEach(t => {
        ul.appendChild(el('li', null, `${INTL.nationShort(t.home)} ${t.hs == null ? '-' : t.hs} / ${t.as == null ? '-' : t.as} ${INTL.nationShort(t.away)}`));
      });
      body.appendChild(el('h3', null, intl.stage));
      body.appendChild(ul);
    }
    if (this.S.intlHistory && this.S.intlHistory.length){
      const ul = el('ul', 'plain');
      this.S.intlHistory.slice(-4).reverse().forEach(h => ul.appendChild(el('li', null, `${h.name}: ${h.result}`)));
      body.appendChild(el('h3', null, 'آخر البطولات الدولية'));
      body.appendChild(ul);
    }
    this.show('intl', { focus: true });
    const lines = [`${intl.name}.`];
    if (fx) lines.push(`ماتشك الجاي مع ${INTL.nationName(fx.home === INTL.EGYPT ? fx.away : fx.home)}، وبيبدأ لوحده في معاده.`);
    if (intl.format === 'league'){
      const t = INTL.intlTable(intl);
      const pos = t.findIndex(r => r.id === INTL.EGYPT) + 1;
      lines.push(`مصر في المركز ${pos} في المجموعة بـ${t[pos - 1] ? t[pos - 1].pts : 0} نقطة.`);
    }
    lines.forEach(l => this.narr.say(l));
  }

  renderCallup(msg){
    const squad = this.ensureNationSquad();
    const body = $('#callup-body');
    body.innerHTML = '';
    body.appendChild(el('p', 'card', `التشكيلة الحالية ${squad.length} لاعب، تقييمها ${INTL.squadRating(squad)}. أي لاعب في الدوري متاح للمنتخب، حتى من غريم فريقك.`));
    const box1 = el('div', 'choices');
    squad.forEach(p => {
      const b = el('button', 'big secondary', `استبعد ${p.name} — ${p.roleLabel} — ${p.rating} — ${p.fromClubShort}`);
      b.type = 'button';
      b.addEventListener('click', () => {
        if (this.S.nationSquad.length <= 11) { this.renderCallup('مينفعش تقل عن 11 لاعب.'); return; }
        this.S.nationSquad = this.S.nationSquad.filter(x => x.id !== p.id);
        L.save(this.S);
        this.renderCallup(`استبعدت ${p.name} من المنتخب.`);
      });
      box1.appendChild(b);
    });
    body.appendChild(box1);
    const inSquad = new Set(squad.map(p => p.id));
    const pool = INTL.callUpPool().filter(p => !inSquad.has(p.id)).slice(0, 24);
    body.appendChild(el('h3', null, 'لاعيبة متاحة للاستدعاء'));
    const box2 = el('div', 'choices');
    pool.forEach(p => {
      const b = el('button', 'big', `استدعي ${p.name} — ${p.roleLabel} — ${p.rating} — من ${p.fromClubShort}`);
      b.type = 'button';
      b.addEventListener('click', () => {
        this.S.nationSquad = this.S.nationSquad.concat([{ ...p, number: this.S.nationSquad.length + 1 }]);
        L.save(this.S);
        this.renderCallup(`استدعيت ${p.name} من ${p.fromClubShort} للمنتخب.`);
      });
      box2.appendChild(b);
    });
    body.appendChild(box2);
    this.show('callup', { focus: true });
    this.narr.say(msg || `استدعاء لاعيبة المنتخب. التشكيلة ${squad.length} لاعب. اختار مين يستبعد ومين يتستدعى.`);
  }

  autoStartIntl(){
    if (this.M || this.busy || this.overlay || this._settling) return false;
    if (this.S.match && this.S.match.state) return false;
    const scr = document.querySelector('.screen:not([hidden])');
    const sid = scr ? scr.id : '';
    if (sid !== 'screen-home' && sid !== 'screen-nation' && sid !== 'screen-intl') return false;
    const intl = this.S.intl;
    if (!intl || intl.done) return false;
    const fx = INTL.intlUserFixture(intl);
    const start = INTL.intlStartAt(intl);
    const due = INTL.intlDueAt(intl);
    if (fx && fx.hs === null && start && now() >= start && (!due || now() < due)){
      this.narr.say('ماتش المنتخب بدأ لوحده في ميعاده.');
      this.playIntlMatch(false);
      return true;
    }
    return false;
  }

  // ---------- أكاديمية الشباب ----------
  renderAcademy(msg){
    EXTRAS.ensure(this.S);
    const body = $('#academy-body');
    body.innerHTML = '';
    const ac = this.S.academy;
    body.appendChild(el('p', 'card', 'الأكاديمية بتطلّع موهبة جديدة كل شوية، والشباب بيتحسنوا مع الجولات لحد ما يوصلوا لأقصى مستواهم. تقدر تطلع أي موهبة للفريق الأول، أو تسيبها تتمرن.'))
    if (!ac.length){
      body.appendChild(el('p', null, 'مفيش مواهب في الأكاديمية دلوقتي. كمل جولات والمواهب هتظهر.'));
    } else {
      ac.forEach(p => {
        const card = el('div', 'card');
        card.appendChild(el('p', null, `${p.name} — ${p.roleLabel} — عنده ${p.age} سنة — تقييمه ${p.rating} — ممكن يوصل ${p.potential}.`));
        const box = el('div', 'choices');
        const up = el('button', 'big', `طلّع ${p.name} للفريق الأول`);
        up.type = 'button';
        up.addEventListener('click', () => {
          const r = EXTRAS.promoteYouth(this.S, p.id);
          if (r.ok){ try { BOARD.onYouth(this.S); } catch(e){} }
          const acAch = r.ok ? EXTRAS.unlock(this.S, 'academyStar') : null;
          L.save(this.S);
          this.renderAcademy(acAch ? `${r.msg} إنجاز جديد: ${acAch}!` : r.msg);
        });
        const out = el('button', 'big secondary', `سيب ${p.name} يمشي`);
        out.type = 'button';
        out.addEventListener('click', () => {
          const r = EXTRAS.releaseYouth(this.S, p.id);
          L.save(this.S);
          this.renderAcademy(r.msg);
        });
        box.appendChild(up); box.appendChild(out);
        card.appendChild(box);
        body.appendChild(card);
      });
    }
    this.show('academy', { focus: true });
    this.narr.say(msg || (ac.length
      ? `الأكاديمية. عندك ${ac.length} مواهب. ${ac.map(p => `${p.name} ${p.roleLabel}، تقييمه ${p.rating} وممكن يوصل ${p.potential}`).join('، و')}.`
      : 'الأكاديمية فاضية دلوقتي.'));
  }

  // ---------- وضع المستمع: قايمة ماتشات تسمعها من غير ما تديرها ----------
  renderWatch(msg){
    const body = $('#watch-body');
    if (!body) return;
    body.innerHTML = '';
    const lg = this.S.league;
    if (!lg){
      body.appendChild(el('p', 'card', 'لسه مفيش دوري شغال. ابدأ موسم وهتلاقي ماتشات تسمعها هنا.'));
      this.show('watch', { focus: true });
      this.narr.say('لسه مفيش دوري شغال، فمفيش ماتشات تسمعها.');
      return;
    }
    body.appendChild(el('p', 'card', 'دي ماتشات الدوري اللي تقدر تسمعها من غير ما تديرها. إنت مستمع بس: مفيش قرارات ولا تبديلات، وماتشك إنت وفريقك ما بيتأثروش.'));
    const mine = this.S.clubId;
    const roundNow = Math.min(lg.round, lg.totalRounds);
    let list = L.roundFixtures(lg, roundNow).filter(f => f.hs === null && f.home !== mine && f.away !== mine);
    if (!list.length) list = lg.fixtures.filter(f => f.hs === null && f.home !== mine && f.away !== mine).slice(0, 8);
    if (!list.length){
      body.appendChild(el('p', null, 'مفيش ماتشات تانية مستنية دلوقتي. كل ماتشات الجولة اتلعبت.'));
      this.show('watch', { focus: true });
      this.narr.say('مفيش ماتشات تانية مستنية دلوقتي، كل ماتشات الجولة اتلعبت.');
      return;
    }
    list.forEach(fx => {
      const b = el('button', 'big', `${CLUB_BY_ID[fx.home] ? CLUB_BY_ID[fx.home].name : fx.home} ضد ${CLUB_BY_ID[fx.away] ? CLUB_BY_ID[fx.away].name : fx.away}`);
      b.type = 'button';
      b.addEventListener('click', () => { this.watchFixture(fx); });
      body.appendChild(b);
    });
    this.show('watch', { focus: true });
    this.narr.say(msg || `ماتشات تسمعها. عندك ${list.length} ماتش مستني. اختار واحد وهيشتغل بث من غير أي قرارات منك.`);
  }

  // ---------- شاشات البيانات: الجدول، الهدافين، الجولات، البطاقة، التاريخ، الأخبار ----------
  renderDataScreen(kind){
    const map = { tbl: SCREENS.leagueTable, topscorers: SCREENS.scorersBoard, rounds: SCREENS.fixturesBoard, history: SCREENS.honours, bulletin: SCREENS.bulletin };
    const fn = map[kind];
    if (!fn) return;
    let r;
    try { r = fn(this.S); } catch(e){ r = { title: 'مشكلة', lines: ['حصلت مشكلة في قراءة البيانات. جرّب تاني.'] }; }
    const body = $('#' + kind + '-body');
    if (!body) return;
    body.innerHTML = '';
    const h = $('#h-' + kind);
    if (h && r.title) h.textContent = r.title;
    r.lines.forEach((l, i) => body.appendChild(el('p', i === 0 ? 'card' : null, l)));
    this.show(kind, { focus: true });
    this.narr.say(`${r.title}. ${r.lines.join(' ')}`);
  }

  renderPlayerCard(msg){
    const list = SCREENS.squadList(this.S);
    const body = $('#playercard-body');
    if (!body) return;
    body.innerHTML = '';
    if (!list.length){
      body.appendChild(el('p', 'card', 'لسه مفيش لاعيبة في فريقك.'));
      this.show('playercard', { focus: true });
      this.narr.say('لسه مفيش لاعيبة في فريقك.');
      return;
    }
    body.appendChild(el('p', 'card', `اختار لاعب من ${list.length} في فريقك، وهتسمع بطاقته كاملة.`));
    list.forEach(p => {
      const b = el('button', 'big', p.label);
      b.type = 'button';
      b.addEventListener('click', () => {
        const r = SCREENS.playerCard(this.S, p.name);
        const box = $('#playercard-body');
        box.innerHTML = '';
        r.lines.forEach((l, i) => box.appendChild(el('p', i === 0 ? 'card' : null, l)));
        const back = el('button', 'big secondary', 'رجوع لقايمة اللاعيبة');
        back.type = 'button';
        back.addEventListener('click', () => this.renderPlayerCard());
        box.appendChild(back);
        this.show('playercard', { focus: true });
        this.narr.say(r.lines.join(' '));
      });
      body.appendChild(b);
    });
    this.show('playercard', { focus: true });
    this.narr.say(msg || `بطاقة لاعب. اختار لاعب من ${list.length} في فريقك تسمع بطاقته: تقييمه وفورم ومصاب ولا جاهز وأهدافه.`);
  }

  // ---------- الإصابات والرجوع السريع ----------
  renderInjuries(msg){
    CAREER.ensure(this.S);
    const body = $('#injuries-body');
    body.innerHTML = '';
    const inj = CAREER.injuredNames(this.S);
    const rushed = CAREER.rushedNames(this.S);
    const injBtn2 = $('#btn-injuries');
    body.appendChild(el('p', 'card', 'كل لاعب مصاب عنده قرارين: تسيبه ياخد العلاج كامل، أو ترجّعه بسرعة عشان يلعب الماتش الجاي. الرجوع السريع بيكسبك اللاعب بدري، بس لو اتصاب تاني في الماتشين اللي بعده، الغيبة هتطول.'));
    if (!inj.length) body.appendChild(el('p', null, 'مفيش مصابين دلوقتي.'));
    inj.forEach(name => {
      const card = el('div', 'card');
      card.appendChild(el('p', null, `${name} — ${CAREER.injuryText(this.S, name)}.`));
      const box = el('div', 'choices');
      const b = el('button', 'big', `رجّع ${name} بسرعة (مخاطرة)`);
      b.type = 'button';
      b.addEventListener('click', () => {
        const r = CAREER.rushBack(this.S, name);
        L.save(this.S);
        this.renderInjuries(r.text);
      });
      box.appendChild(b);
      card.appendChild(box);
      body.appendChild(card);
    });
    if (rushed.length){
      const card = el('div', 'card');
      card.appendChild(el('p', null, 'راجعين بسرعة ولسه تحت الخطر:'));
      const ul = el('ul', 'plain');
      rushed.forEach(n => ul.appendChild(el('li', null, `${n} — ${CAREER.rushRiskText(this.S, n)}.`)));
      card.appendChild(ul);
      body.appendChild(card);
    }
    this.show('injuries', { focus: true });
    if (injBtn2) injBtn2.textContent = inj.length ? `الإصابات (${inj.length} مصاب)` : (rushed.length ? 'الإصابات (في لاعيبة راجعة بسرعة)' : 'الإصابات');
    const spoken = [];
    if (inj.length){
      spoken.push(inj.length === 1 ? `عندك مصاب واحد: ${inj[0]}، ${CAREER.injuryText(this.S, inj[0])}.` : `عندك ${inj.length} مصابين: ${inj.map(n => `${n} ${CAREER.injuryText(this.S, n)}`).join('، و')}.`);
      spoken.push('تقدر ترجّع أي واحد منهم بسرعة، بس ساعتها لو اتصاب تاني في الماتشين الجايين الغيبة هتطول.');
    } else {
      spoken.push('مفيش مصابين دلوقتي، كل اللاعيبة جاهزين.');
    }
    if (rushed.length) spoken.push(`${rushed.map(n => `${n} ${CAREER.rushRiskText(this.S, n)}`).join('، و')}.`);
    this.narr.say(msg || spoken);
  }

  // ---------- خزانة البطولات ----------
  renderTrophies(msg){
    EXTRAS.ensure(this.S);
    const body = $('#trophies-body');
    body.innerHTML = '';
    const list = this.S.trophies || [];
    body.appendChild(el('p', 'card', list.length ? `عندك ${list.length} بطولات في الخزانة.` : 'الخزانة فاضية. اكسب بطولة وهتلاقيها هنا.'));
    if (list.length){
      const ul = el('ul', 'plain');
      list.slice().reverse().forEach(t => ul.appendChild(el('li', null, `${EXTRAS.trophyLine(t)} — ${L.endsText(t.when)}`)));
      body.appendChild(ul);
    }
    this.show('trophies', { focus: true });
    this.narr.say(msg || (list.length
      ? `خزانة البطولات. ${list.slice().reverse().map(t => EXTRAS.trophyLine(t)).join('، و')}.`
      : 'خزانة البطولات فاضية.'));
  }

  // ---------- الإنجازات والسجلات ----------
  renderRecords(){
    const lines = EXTRAS.recordsLines(this.S).concat(EXTRAS.h2hLines(this.S, (id) => (CLUB_BY_ID[id] ? CLUB_BY_ID[id].name : id), 6));
    try { lines.push(...SCREENS.recordsBoard(this.S).lines); } catch(e){}
    const body = $('#records-body');
    body.innerHTML = '';
    body.appendChild(el('p', 'card', 'إنجازاتك وسجلاتك في المسيرة كلها.'));
    const ul = el('ul', 'plain');
    lines.forEach(t => ul.appendChild(el('li', null, t)));
    body.appendChild(ul);
    this.show('records', { focus: true });
    lines.forEach(t => this.narr.say(t));
  }

  // ---------- تحدي اليوم ----------
  renderDaily(msg){
    const d = EXTRAS.ensureDaily(this.S);
    const body = $('#daily-body');
    body.innerHTML = '';
    body.appendChild(el('p', 'card', `تحدي النهاردة: ${d.text}. الجايزة ${EXTRAS.moneyText(d.reward)}.`));
    body.appendChild(el('p', null, d.done ? 'خلصت التحدي، وخدت الجايزة.' : 'التحدي بيتحسب في أي ماتش بتلعبه، وبيتغير كل يوم بليل.'));
    body.appendChild(el('p', null, `جمهورك دلوقتي ${this.S.fans} من 100، وعلاقتك بمجلس الإدارة ${this.S.boardRel} من 100.`));
    this.show('daily', { focus: true });
    this.narr.say(msg || (d.done ? `تحدي النهاردة خلص: ${d.text}.` : `تحدي النهاردة: ${d.text}. الجايزة ${EXTRAS.moneyText(d.reward)}.`));
  }

  // ---------- حالة الفريق كاملة ----------
  renderTeam(){
    const lines = CAREER.teamReport(this.S);
    const body = $('#team-body');
    body.innerHTML = '';
    body.appendChild(el('p', 'card', 'دي حالة فريقك كلها. هتسمعها بالصوت، وتقدر توقف في أي لحظة.'));
    const ul = el('ul', 'plain');
    lines.forEach(t => ul.appendChild(el('li', null, t)));
    body.appendChild(ul);
    this.show('team', { focus: true });
    lines.forEach(t => this.narr.say(t));
  }

  // ---------- التدريب ----------
  renderTraining(msg){
    const body = $('#training-body');
    body.innerHTML = '';
    const ready = CAREER.trainingReady(this.S);
    body.appendChild(el('p', 'card', ready
      ? 'التدريب متاح دلوقتي. اختار نوع التدريب: بيرفع تقييم تلات لاعيبة من المركز بنقطة، وبيدي الوحدة اللي دربتها دفعة في الماتش الجاي بس — الهجوم بيبقى أخطر، الوسط بيمسك الكورة أحسن، والدفاع بيقفل أحسن.'
      : 'دربت الفريق في الجولة دي. التدريب الجاي بعد الجولة اللي بعدها.'));
    const box = el('div', 'choices');
    CAREER.TRAINING.forEach(t => {
      const b = el('button', 'big', `${t.label} — ${t.note}`);
      b.type = 'button';
      b.disabled = !ready;
      b.addEventListener('click', () => {
        const r = CAREER.applyTraining(this.S, t.id);
        L.save(this.S);
        this.renderTraining(r.msg);
      });
      box.appendChild(b);
    });
    body.appendChild(box);
    const squad = CAREER.ensurePlayers(this.S);
    const top = squad.slice().sort((a, b) => b.rating - a.rating).slice(0, 3);
    body.appendChild(el('p', null, `أقوى لاعيبتك دلوقتي: ${top.map(p => `${p.name} ${p.rating}`).join('، و')}.`));
    body.appendChild(el('h3', null, 'تدريب فردي — لاعب واحد كل جولة'));
    const round = this.S.league ? this.S.league.round : 1;
    const solo = squad.slice().sort((a, b) => (b.potential - b.rating) - (a.potential - a.rating)).slice(0, 12);
    const sbox = el('div', 'choices');
    solo.forEach(p => {
      const canTrain = p.trainRound !== round && p.rating < p.potential;
      const b = el('button', 'big' + (canTrain ? '' : ' secondary'),
        `درّب ${p.name} — ${p.roleLabel} — تقييم ${p.rating} من ${p.potential} — لياقة ${Math.round(p.fitness || 100)} (${CAREER.fitnessWord(p.fitness || 100)})`);
      b.type = 'button';
      b.disabled = !canTrain;
      b.addEventListener('click', () => {
        const r = CAREER.trainPlayer(this.S, p.id);
        L.save(this.S);
        this.renderTraining(r.msg);
      });
      sbox.appendChild(b);
    });
    body.appendChild(sbox);
    this.show('training', { focus: true });
    this.narr.say(msg || (ready ? 'التدريب. اختار هجوم ولا وسط ولا دفاع.' : 'التدريب مش متاح دلوقتي، بعد الجولة الجاية.'));
  }

  // ---------- عروض الأندية على لاعيبتك ----------
  renderBids(msg, askId){
    const body = $('#bids-body');
    body.innerHTML = '';
    const bids = this.S.bids || [];
    if (!bids.length){
      body.appendChild(el('p', 'card', 'مفيش عروض دلوقتي. العروض بتيجي من أندية تانية بعد الجولات، لما يبقى عندك لاعيبة مطلوبة.'));
      this.show('bids', { focus: true });
      this.narr.say(msg || 'مفيش عروض دلوقتي.');
      return;
    }
    bids.forEach(b => {
      const c = CLUB_BY_ID[b.fromClub];
      const card = el('div', 'card');
      card.appendChild(el('p', null, `${c ? c.name : ''} عايز ${b.playerName} بـ${CAREER.moneyText(b.price)}. العرض ساري لحد الجولة ${b.expiresRound}.`));
      const box = el('div', 'choices');
      const ok = el('button', 'big', `اقبل: بيع ${b.playerName} بـ${CAREER.moneyText(b.price)}`);
      ok.type = 'button';
      ok.addEventListener('click', () => {
        const r = CAREER.acceptBid(this.S, b);
        L.save(this.S);
        this.renderBids(r.msg);
      });
      const no = el('button', 'big secondary', 'ارفض العرض');
      no.type = 'button';
      no.addEventListener('click', () => {
        const r = CAREER.rejectBid(this.S, b);
        L.save(this.S);
        this.renderBids(r.msg);
      });
      box.appendChild(ok); box.appendChild(no);
      if (askId === b.id){
        // طلبات جاهزة بدل ما يكتب رقم: كل زرار بيقول المبلغ
        [0.08, 0.18, 0.3].forEach(step => {
          const ask = Math.round((b.price * (1 + step)) / 100000) * 100000;
          const ab = el('button', 'big', `اطلب ${CAREER.moneyText(ask)}`);
          ab.type = 'button';
          ab.addEventListener('click', () => {
            const r = CAREER.counterBid(this.S, b, ask);
            L.save(this.S);
            this.renderBids(r.msg);
          });
          box.appendChild(ab);
        });
      } else {
        const neg = el('button', 'big', 'فاوض: اطلب أكتر');
        neg.type = 'button';
        neg.addEventListener('click', () => this.renderBids(`${c ? c.name : ''} عرض ${CAREER.moneyText(b.price)} على ${b.playerName}. اطلب اللي إنت عايزه، والنادي هيقولك موافق ولا لأ.`, b.id));
        box.appendChild(neg);
      }
      card.appendChild(box);
      body.appendChild(card);
    });
    this.show('bids', { focus: true });
    this.narr.say(msg || `عندك ${bids.length} عروض. ${bids.map(b => CAREER.bidLine(this.S, b)).join('. ')}. لكل عرض: اقبل، أو ارفض، أو فاوض واطلب أكتر.`);
  }

  // ---------- الكارير المحفوظ ----------
  renderCareer(){
    const S = this.S;
    const body = $('#career-body');
    body.innerHTML = '';
    const club = CLUB_BY_ID[S.clubId];
    body.appendChild(el('p', 'card', club
      ? `فريقك: ${club.name}. الموسم ${(S.seasons ? S.seasons.length : 0) + 1}. الجولة ${S.league ? Math.min(S.league.round, S.league.totalRounds) : 1}.`
      : 'لسه مفيش كارير محفوظ. اختار فريق وابدأ.'));
    body.appendChild(el('p', null, S.savedAt ? `آخر حفظ: ${L.endsText(S.savedAt)}.` : 'الكارير بيتحفظ لوحده بعد كل ماتش وكل جولة.'));
    body.appendChild(el('p', null, 'الكارير كله على جهازك: لو قفلت الصفحة أو سبت الموبايل ورجعت بعد يوم، هتلاقي فريقك وموسمك وفلوسك زي ما هما.'));
    // كود الكارير: بيتنقل بيه من جهاز لجهاز
    body.appendChild(el('h3', null, 'كود الكارير'));
    const myCode = SERVER.careerCode();
    body.appendChild(el('p', 'card', myCode
      ? `كود كاريرك: ${myCode.split('').join(' ')}. الكود ده بيتقرا مرة واحدة على أي جهاز تاني، وبعدها بيتغير لوحده.`
      : 'كود كاريرك هيظهر هنا بعد أول ماتش أو أول حفظ.'));
    const codeRow = el('div', 'choices');
    const inp = document.createElement('input');
    inp.type = 'text';
    inp.id = 'career-code-input';
    inp.setAttribute('inputmode', 'text');
    inp.setAttribute('autocomplete', 'off');
    inp.setAttribute('aria-label', 'كود الكارير');
    inp.placeholder = 'اكتب كود الكارير هنا';
    inp.maxLength = 6;
    inp.style.fontSize = '1.2rem';
    inp.style.padding = '0.6rem';
    inp.style.width = '100%';
    codeRow.appendChild(inp);
    const loadBtn = el('button', 'big', 'حمّل الكارير بالكود');
    loadBtn.type = 'button';
    loadBtn.addEventListener('click', async () => {
      const typed = String(inp.value || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (typed.length < 6){ this.narr.say('الكود مش صح. اكتب 6 حروف أو أرقام زي ما هما.'); return; }
      this.narr.say('بجيب الكارير.');
      const res = await SERVER.claimCareer(typed);
      if (res && res.state && res.state.clubId){
        this.S = Object.assign(L.defaultState(), res.state);
        L.save(this.S);
        this.renderHome();
        this.narr.say(`حمّلت الكارير. فريقك ${CLUB_BY_ID[this.S.clubId] ? CLUB_BY_ID[this.S.clubId].name : ''}. كودك الجديد ${String(res.code || '').split('').join(' ')}.`);
      } else {
        this.narr.say(`الكود ${typed} مش موجود أو اتستخدم قبل كده. اتأكد من الكود وجرب تاني.`);
      }
    });
    codeRow.appendChild(loadBtn);
    body.appendChild(codeRow);

    // نسخة نصية من الكارير: يحفظها عنده، ويرجّعها لو الصف ضاع
    body.appendChild(el('h3', null, 'نسخة احتياطية'));
    const area = document.createElement('textarea');
    area.id = 'career-text';
    area.setAttribute('aria-label', 'نص الكارير');
    area.rows = 4;
    area.style.width = '100%';
    area.style.fontSize = '0.9rem';
    area.style.display = 'none';
    const backupRow = el('div', 'choices');
    const mkB = (label, fn, cls) => { const b = el('button', 'big ' + (cls || ''), label); b.type = 'button'; b.addEventListener('click', fn); backupRow.appendChild(b); return b; };
    const textOf = () => { try { return JSON.stringify(this.S); } catch(e){ return ''; } };
    mkB('احفظ كاريرك كنص', () => {
      area.value = textOf();
      area.style.display = 'block';
      area.setAttribute('readonly', 'readonly');
      area.focus();
      try { area.select(); } catch(e){}
      this.narr.say('الكارير بقى نص في الخانة اللي قدامك. انسخه واحفظه عندك في الملاحظات، ولو ضاع أي حاجة تقدر ترجّعه من نفس الشاشة.');
    });
    mkB('انسخ النص', async () => {
      const txt = area.value || textOf();
      area.value = txt;
      area.style.display = 'block';
      let ok = false;
      try { await navigator.clipboard.writeText(txt); ok = true; } catch(e){
        try { area.select(); ok = document.execCommand('copy'); } catch(e2){ ok = false; }
      }
      this.narr.say(ok ? 'اتنسخ. حطه في الملاحظات أو ابعته لنفسك.' : 'مقدرتش أنسخ لوحده. افتح الخانة واختار الكل وانسخ بإيدك.');
    });
    mkB('رجّع كاريرك من نص', async () => {
      area.style.display = 'block';
      area.removeAttribute('readonly');
      area.focus();
      if (!String(area.value || '').trim()){
        this.narr.say('الصق نص الكارير في الخانة الأول، وبعدها اضغط الزرار ده تاني.');
        return;
      }
      let parsed = null;
      try { parsed = JSON.parse(area.value); } catch(e){ parsed = null; }
      if (!parsed || !parsed.clubId){ this.narr.say('النص ده مش كارير كورة صوت. اتأكد إنك نسخت النص كله.'); return; }
      this.S = Object.assign(L.defaultState(), parsed);
      L.save(this.S);
      await SERVER.saveCareer(this.S);
      this.renderHome();
      this.narr.say(`رجّعت الكارير. فريقك ${CLUB_BY_ID[this.S.clubId] ? CLUB_BY_ID[this.S.clubId].name : ''}، والجولة ${this.S.league ? Math.min(this.S.league.round, this.S.league.totalRounds) : 1}.`);
    }, 'secondary');
    body.appendChild(backupRow);
    body.appendChild(area);
    const box = el('div', 'choices');
    const mk = (label, fn, cls) => { const b = el('button', 'big ' + (cls || ''), label); b.type = 'button'; b.addEventListener('click', fn); box.appendChild(b); return b; };
    mk('احفظ دلوقتي', () => { L.save(S); this.renderCareer(); });
    mk('رجوع للقائمة', () => this.show('home'), 'secondary');
    body.appendChild(box);
    this.show('career', { focus: true });
    this.narr.say(club
      ? `الكارير. فريقك ${club.name}، الجولة ${S.league ? Math.min(S.league.round, S.league.totalRounds) : 1} من ${S.league ? S.league.totalRounds : 0}. ${S.savedAt ? 'آخر حفظ ' + L.endsText(S.savedAt) : ''}. الكارير بيتحفظ لوحده بعد كل ماتش، ولو قفلت ورجعت هتلاقيه زي ما هو.`
      : 'لسه مفيش كارير محفوظ.');
  }

  // ---------- كأس أبطال القارات ----------
  openContinental(){
    if (!this.S.clubId) return;
    if (!this.S.continental) this.S.continental = CONT.newContinental(this.S.clubId, this.S.seasonSeed || Date.now());
    this.renderContinental();
  }

  renderContinental(){
    const cont = this.S.continental;
    const body = $('#cont-body');
    if (!cont || !body) return;
    body.innerHTML = '';
    try { this.sound.anthemContinental(); } catch(e){}
    const clubId = this.S.clubId;
    body.appendChild(el('p', 'card', `${CONT.CONT_NAME} — 16 نادي من كل قارات العالم. ${CONT.stageLabel(cont)}.`));

    if (cont.done){
      body.appendChild(el('p', 'card', cont.champ === clubId
        ? 'أنت بطل كأس أبطال القارات. الكأس في خزانتك.'
        : (cont.out && !cont.champ
          ? 'ما اتأهلتش للبطولة دي. خسرت في التصفيات، والبطولة كمّلت من غيرك، والبطل اتعلن آخرها.'
          : `البطل: ${CONT.nameOf(cont.champ || '')}. البطولة خلصت.`)));
      const nb = el('button', 'big primary', 'ابدأ بطولة جديدة');
      nb.type = 'button';
      nb.addEventListener('click', () => {
        this.S.continental = CONT.newContinental(clubId, Date.now());
        L.save(this.S);
        this.renderContinental();
        this.narr.say('بطولة جديدة بدأت. المجموعات اتوزعت من أول وجديد.');
      });
      body.appendChild(nb);
      const bk = el('button', 'big secondary', 'رجوع للقائمة');
      bk.type = 'button';
      bk.addEventListener('click', () => this.show('home'));
      body.appendChild(bk);
      if (!cont.drawHeard && cont.drawLines){
      cont.drawHeard = true; L.save(this.S);
      STUDIO.occasionLines('draw').forEach(l => this.narr.say(l));
      cont.drawLines.forEach(l => this.narr.say(l));
    }
    this.show('cont', { focus: true });
      this.narr.say(cont.champ === clubId ? 'كأس أبطال القارات. أنت البطل.'
        : (cont.out && !cont.champ ? 'كأس أبطال القارات: خرجت من التصفيات، والبطولة كمّلت من غيرك لحد ما البطل اتعلن.' : `كأس أبطال القارات خلصت، والبطل ${CONT.nameOf(cont.champ || '')}.`));
      return;
    }

    // جدول مجموعته
    const g = CONT.groupOf(cont, clubId);
    if (g){
      body.appendChild(el('h3', null, `مجموعة ${g.name}`));
      const ul = el('ul', 'plain');
      CONT.groupTable(g).forEach((r, i) => {
        ul.appendChild(el('li', null, `${i + 1}: ${r.name} — ${r.pts} نقطة من ${r.p} ماتش، له ${r.gf} وعليه ${r.ga}`));
      });
      body.appendChild(ul);
    }

    const fx = cont.stage === 'groups' ? CONT.userGroupFixture(cont, clubId) : CONT.userTie(cont, clubId);
    const info = el('p', 'card', CONT.needsText(cont, clubId) || CONT.othersLine(cont, clubId));
    body.appendChild(info);

    const box = el('div', 'choices');
    if (fx){
      const oppId = fx.home === clubId ? fx.away : fx.home;
      const b = el('button', 'big primary', `العب ${CONT.stageLabel(cont)} ضد ${CONT.nameOf(oppId)}`);
      b.type = 'button';
      b.addEventListener('click', () => this.playContinental());
      box.appendChild(b);
    } else if (cont.stage === 'groups'){
      box.appendChild(el('p', null, 'مفيش ماتش ليك في الجولة دي. اضغط رجوع، والجولة هتتحسب لوحدها.'));
    }
    const back = el('button', 'big secondary', 'رجوع للقائمة');
    back.type = 'button';
    back.addEventListener('click', () => this.show('home'));
    box.appendChild(back);
    body.appendChild(box);

    this.show('cont', { focus: true });
    const lines = [`كأس أبطال القارات. ${CONT.stageLabel(cont)}.`];
    if (g){
      const t = CONT.groupTable(g);
      const mine = t.findIndex(r => r.id === clubId);
      lines.push(`أنت ${mine + 1} في مجموعة ${g.name} بـ${t[mine].pts} نقطة من ${t[mine].p} ماتش.`);
    }
    if (fx){
      const oppId = fx.home === clubId ? fx.away : fx.home;
      lines.push(`الماتش الجاي ضد ${CONT.nameOf(oppId)}${fx.home === clubId ? '، وأنت على أرضك' : '، وبره أرضك'}.`);
    }
    lines.push(CONT.needsText(cont, clubId));
    lines.filter(Boolean).forEach(l => this.narr.say(l));
  }

  // ---------- الماتش الجاي في سطر واحد ----------
  sayNextMatch(){
    const items = this.weekItems();
    if (!items.length){ this.narr.say('مفيش ماتش جاي دلوقتي. كل البطولات خلصت أو مستنية.'); return; }
    const upcoming = items.filter(x => !x.past);
    const it = upcoming.length ? upcoming[0] : items[0];
    if (it.past){
      this.narr.say(`الماتش الجاي: ${it.name} — الوقت بتاعه عدّى، فالعبه دلوقتي، ولو ما لعبتوش هيتحسب لوحده وأنا بقولك النتيجة.`);
      return;
    }
    const left = L.timeLeftText(it.due - now());
    this.narr.say(`الماتش الجاي: ${it.name}، وبيتقفل ${L.endsText(it.due)}، يعني فاضل ${left} تلعبه.`);
  }

  // ---------- هدافي فريقي ----------
  sayTeamScorers(){
    const mine = (this.S.squad || []).map(p => p.name);
    const rows = Object.keys(this.S.scorers || {})
      .filter(n => mine.includes(n))
      .map(n => ({ name: n, goals: (this.S.scorers[n] || {}).goals || 0 }))
      .sort((a, b) => b.goals - a.goals)
      .slice(0, 5);
    if (!rows.length){ this.narr.say('لسه مفيش أهداف من لاعيبة فريقك.'); return; }
    this.narr.say('هدافي فريقك:');
    rows.forEach((r, i) => this.narr.say(`${i + 1}: ${r.name} — ${r.goals} هدف.`));
  }

  // ---------- الاتحاد الدولي ----------
  renderFed(){
    const body = $('#fed-body');
    if (!body) return;
    body.innerHTML = '';
    FED.ensure(this.S);
    body.appendChild(el('p', 'card', `${FED.FED.name} — ${FED.FED.motto}.`));
    body.appendChild(el('p', null, `${FED.FED.hq}، رئيسه ${FED.FED.president}، ${FED.FED.founded}.`));
    body.appendChild(el('h3', null, 'قوانين الاتحاد'));
    const ul = el('ul', 'plain');
    FED.ruleLines().forEach(l => ul.appendChild(el('li', null, l)));
    body.appendChild(ul);
    body.appendChild(el('h3', null, 'قرارات الاتحاد'));
    const ulc = el('ul', 'plain');
    FED.sanctionLines(this.S).forEach(l => ulc.appendChild(el('li', null, l)));
    body.appendChild(ulc);
    body.appendChild(el('h3', null, 'اتحاد مصر'));
    FED.demandStatusLines(this.S).forEach(l => body.appendChild(el('p', null, l)));
    const row = el('div', 'choices');
    const mk = (label, fn, cls) => { const b2 = el('button', 'big ' + (cls || ''), label); b2.type = 'button'; b2.addEventListener('click', fn); row.appendChild(b2); return b2; };
    mk('اجتماع اتحاد مصر', () => {
      FED.meetingLines(this.S).forEach(l => this.narr.say(l));
      FED.demandLines(this.S).forEach(l => this.narr.say(l));
    });
    mk('إعلانات الاتحاد', () => {
      FED.announceWorldCup().forEach(l => this.narr.say(l));
      FED.announceConfed().forEach(l => this.narr.say(l));
    }, 'secondary');
    const bk = el('button', 'big secondary', 'رجوع للقائمة');
    bk.type = 'button'; bk.addEventListener('click', () => this.show('home'));
    row.appendChild(bk);
    body.appendChild(row);
    this.show('fed', { focus: true });
    FED.introLines().forEach(l => this.narr.say(l));
    FED.demandStatusLines(this.S).forEach(l => this.narr.say(l));
  }

  // ---------- كأس مصر الدولية ----------
  renderHost(){
    const body = $('#host-body');
    if (!body) return;
    if (!this.S.hostCup) this.S.hostCup = HOST.newHostCup(this.S.seasonSeed || Date.now());
    const c = this.S.hostCup;
    body.innerHTML = '';
    try { this.sound.anthemContinental(); } catch(e){}
    body.appendChild(el('p', 'card', `${HOST.HOST_NAME} — مصر هي المستضيف. ${HOST.stageLabel(c)}.`));
    body.appendChild(el('p', null, `توقّع الاتحاد المصري: ${HOST.HOST_EXPECTATION}. وميزة المستضيف: كل ماتشاتك على أرضك.`));
    if (!c.drawHeard && c.drawLines){
      c.drawHeard = true; L.save(this.S);
      STUDIO.occasionLines('draw').forEach(l => this.narr.say(l));
      c.drawLines.forEach(l => this.narr.say(l));
    }
    if (c.done){
      body.appendChild(el('p', 'card', c.champ === HOST.EGYPT ? 'مصر كسبت كأس مصر الدولية على أرضها.' : (c.out && !c.champ ? 'مصر خرجت من البطولة اللي هي مستضيفها، والبطولة كمّلت من غيرها لحد ما البطل اتعلن.' : `البطل: ${HOST.nameOf(c.champ || '')}.`)));
      const nb = el('button', 'big primary', 'نسخة جديدة');
      nb.type = 'button'; nb.addEventListener('click', () => { this.S.hostCup = HOST.newHostCup(Date.now()); L.save(this.S); this.renderHost(); });
      body.appendChild(nb);
      const bk0 = el('button', 'big secondary', 'رجوع للقائمة');
      bk0.type = 'button'; bk0.addEventListener('click', () => this.show('home'));
      body.appendChild(bk0);
      this.show('host', { focus: true });
      this.narr.say(c.champ === HOST.EGYPT ? 'كأس مصر الدولية. مصر البطلة على أرضها.' : 'كأس مصر الدولية خلصت.');
      return;
    }
    const g = HOST.groupOf(c, HOST.EGYPT);
    if (g){
      body.appendChild(el('h3', null, `مجموعة ${g.name}`));
      const ul = el('ul', 'plain');
      HOST.groupTable(g).forEach((r, i) => ul.appendChild(el('li', null, `${i + 1}: ${r.name} — ${r.pts} نقطة من ${r.p} ماتش`)));
      body.appendChild(ul);
    }
    const fx = c.stage === 'groups' ? HOST.userGroupFixture(c, HOST.EGYPT) : HOST.userTie(c, HOST.EGYPT);
    body.appendChild(el('p', 'card', HOST.needsText(c, HOST.EGYPT)));
    const row = el('div', 'choices');
    if (fx){
      const opp = fx.home === HOST.EGYPT ? fx.away : fx.home;
      const b2 = el('button', 'big primary', `العب ${HOST.stageLabel(c)} ضد ${HOST.nameOf(opp)} — على أرضك`);
      b2.type = 'button'; b2.addEventListener('click', () => this.playHost());
      row.appendChild(b2);
    }
    const bk = el('button', 'big secondary', 'رجوع للقائمة');
    bk.type = 'button'; bk.addEventListener('click', () => this.show('home'));
    row.appendChild(bk);
    body.appendChild(row);
    this.show('host', { focus: true });
    this.narr.say(`كأس مصر الدولية. ${HOST.stageLabel(c)}. ${HOST.needsText(c, HOST.EGYPT)}`);
  }

  playHost(){
    const c = this.S.hostCup;
    if (!c || c.done) return;
    if (this.S.pendingMeeting){ this.renderMeeting(); return; }
    const fx = c.stage === 'groups' ? HOST.userGroupFixture(c, HOST.EGYPT) : HOST.userTie(c, HOST.EGYPT);
    if (!fx) return;
    this.ensureNationSquad();
    const userIsHome = fx.home === HOST.EGYPT;
    this.startMatch(fx.home, fx.away, userIsHome ? 0 : 1, 'host', fx);
  }

  // ---------- متجر اللاعيبة ----------
  renderShop(){
    const body = $('#shop-body');
    if (!body) return;
    SHOP.ensure(this.S);
    if (!this.S.shopStock || !this.S.shopStock.length) SHOP.refreshStock(this.S, Date.now());
    body.innerHTML = '';
    body.appendChild(el('p', 'card', `ميزانيتك: ${this.moneyText(this.S.budget || 0)}. الأسعار بتتغيّر كل ما تشتري.`));
    const row = el('div', 'choices');
    for (const item of this.S.shopStock){
      const card = el('div', 'card');
      card.appendChild(el('h3', null, `${item.name} — ${item.role} — تقييم ${item.rating}`));
      card.appendChild(el('p', null, `من ${item.club}. السعر ${SHOP.money(item.price)}. الراتب ${Math.round(item.wage / 1000)} ألف في الجولة.`));
      const b2 = el('button', 'big', `اشتري ${item.name} بـ${SHOP.money(item.price)}`);
      b2.type = 'button';
      b2.addEventListener('click', () => {
        const r = SHOP.buy(this.S, item);
        if (r.ok){ try { BOARD.onSigning(this.S); } catch(e){} }
        L.save(this.S);
        this.renderShop();
        r.lines.forEach(l => this.narr.say(l));
      });
      card.appendChild(b2);
      body.appendChild(card);
    }
    const refresh = el('button', 'big secondary', 'متجر جديد (لاعيبة تانية)');
    refresh.type = 'button';
    refresh.addEventListener('click', () => { SHOP.refreshStock(this.S, Date.now()); L.save(this.S); this.renderShop(); this.narr.say('جبت لاعيبة جديدة للمتجر.'); });
    row.appendChild(refresh);
    const bk = el('button', 'big secondary', 'رجوع للقائمة');
    bk.type = 'button'; bk.addEventListener('click', () => this.show('home'));
    row.appendChild(bk);
    body.appendChild(row);
    this.show('shop', { focus: true });
    this.narr.say(`متجر اللاعيبة. ميزانيتك ${this.moneyText(this.S.budget || 0)}. عندك ${this.S.shopStock.length} لاعيبة معروضين.`);
    SHOP.stockLines(this.S).forEach(l => this.narr.say(l));
  }

  // ---------- تحدي مع صاحبك ----------
  challengeTeams(ch){
    const h = CLUB_BY_ID[ch.home], a = CLUB_BY_ID[ch.away];
    return { homeName: h ? h.name : (ch.homeName || ch.home), awayName: a ? a.name : (ch.awayName || ch.away) };
  }

  renderChallenge(){
    const body = $('#challenge-body');
    if (!body) return;
    body.innerHTML = '';
    const ch = this.S.challenge;
    const sayCode = (code) => String(code || '').split('').join(' ');
    if (ch && ch.code){
      const t = this.challengeTeams(ch);
      body.appendChild(el('p', 'card', `كود التحدي: ${sayCode(ch.code)}. الكود صالح 7 أيام، وقوله لصاحبك في التليفون عادي — ده كود ماتش مش كود كارير.`));
      body.appendChild(el('p', null, `الماتش: ${t.homeName} ضد ${t.awayName}. أنت بتلعب ${ch.slot === 'b' ? 'الفريق التاني' : 'الفريق الأول'}.`));
      const other = ch.other || null;
      const theirs = other ? (ch.slot === 'a' ? other.b : other.a) : null;
      body.appendChild(el('p', 'card', theirs
        ? `صاحبك لعب وطلع ${theirs.hs} مقابل ${theirs.as}.`
        : 'لسه صاحبك ما لعبش. لما يلعب هتلاقي نتيجته هنا.'));
      const row = el('div', 'choices');
      const mk = (label, fn, cls) => { const b2 = el('button', 'big ' + (cls || ''), label); b2.type = 'button'; b2.addEventListener('click', fn); row.appendChild(b2); return b2; };
      mk('العب الماتش', () => {
        const isHome = ch.slot !== 'b';
        this.startMatch(ch.home, ch.away, isHome ? 0 : 1, 'challenge', { home: ch.home, away: ch.away });
      });
      mk('حدّث نتيجة صاحبك', async () => {
        const fresh = await SERVER.getChallenge(ch.code);
        if (fresh){ this.S.challenge = Object.assign({}, ch, { other: fresh }); L.save(this.S); this.renderChallenge(); }
        else this.narr.say('مش لاقي التحدي. اتأكد إن الكود صح وإن النت صالح.');
      }, 'secondary');
      mk('تحدي جديد', () => { this.S.challenge = null; L.save(this.S); this.renderChallenge(); }, 'secondary');
      body.appendChild(row);
      const bk = el('button', 'big secondary', 'رجوع للقائمة');
      bk.type = 'button'; bk.addEventListener('click', () => this.show('home'));
      body.appendChild(bk);
      this.show('challenge', { focus: true });
      this.narr.say(`كود التحدي ${sayCode(ch.code)}. الماتش ${t.homeName} ضد ${t.awayName}.`);
      return;
    }

    body.appendChild(el('p', 'card', 'تحدي مع صاحبك: واحد يعمل كود، التاني يدخله، والاتنين يلعبوا نفس الماتش، وكل واحد يسمع نتيجة التاني.'));
    const row = el('div', 'choices');
    const mk = (label, fn, cls) => { const b2 = el('button', 'big ' + (cls || ''), label); b2.type = 'button'; b2.addEventListener('click', fn); row.appendChild(b2); return b2; };
    mk('اعمل تحدي جديد', async () => {
      if (!this.S.clubId){ this.narr.say('اختار فريق الأول.'); return; }
      const others = CLUBS.filter(c => c.id !== this.S.clubId);
      const opp = others[Math.floor(Math.random() * others.length)];
      const my = CLUB_BY_ID[this.S.clubId];
      this.narr.say('بجيب كود التحدي.');
      const r = await SERVER.createChallenge({ home: this.S.clubId, away: opp.id, homeName: my.name, awayName: opp.name, seed: Date.now() % 1000000 });
      if (!r){ this.narr.say('مقدرتش أعمل التحدي دلوقتي. اتأكد من النت وجرب تاني.'); return; }
      this.S.challenge = { code: r.code, slot: 'a', home: this.S.clubId, away: opp.id, homeName: my.name, awayName: opp.name };
      L.save(this.S);
      this.renderChallenge();
    });
    const inp = document.createElement('input');
    inp.type = 'text';
    inp.id = 'challenge-code-input';
    inp.setAttribute('aria-label', 'كود التحدي');
    inp.setAttribute('inputmode', 'text');
    inp.setAttribute('autocomplete', 'off');
    inp.placeholder = 'اكتب كود التحدي';
    inp.maxLength = 6;
    inp.style.fontSize = '1.2rem';
    inp.style.padding = '0.6rem';
    inp.style.width = '100%';
    body.appendChild(inp);
    mk('ادخل كود التحدي', async () => {
      const code = String(inp.value || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (code.length < 6){ this.narr.say('الكود 6 حروف أو أرقام. اكتبه كامل.'); return; }
      this.narr.say('بدوّر على التحدي.');
      const fresh = await SERVER.getChallenge(code);
      if (!fresh){ this.narr.say('مفيش تحدي بالكود ده. اتأكد من الكود وجرب تاني.'); return; }
      this.S.challenge = { code: fresh.code, slot: 'b', home: fresh.home, away: fresh.away, homeName: fresh.homeName, awayName: fresh.awayName, other: fresh };
      L.save(this.S);
      this.renderChallenge();
      this.narr.say(`لقيت التحدي: ${fresh.homeName} ضد ${fresh.awayName}.`);
    });
    const bk = el('button', 'big secondary', 'رجوع للقائمة');
    bk.type = 'button'; bk.addEventListener('click', () => this.show('home'));
    row.appendChild(bk);
    body.appendChild(row);
    this.show('challenge', { focus: true });
    this.narr.say('تحدي مع صاحبك. تقدر تعمل كود وتقوله له، أو تدخل كود جالك منه.');
  }

  // ---------- الأسبوع الجاي ----------
  // ---------- العالم ما بيقفش: بطولات بتلف لوحدها ----------
  worldTick(){
    const news = [];
    let evs = [];
    try { evs = WORLD.tick(this.S, now(), this.S.clubId); } catch(e){ evs = []; }
    for (const ev of evs){
      const line = WORLD.eventLine(ev);
      if (line) news.push(line);
      if (ev.type === 'champ'){
        try { FED.announceChampion(ev.name, WORLD.nameOf(ev.champ), ev.edition).forEach(l => news.push(l)); } catch(e){}
        try {
          FED.clubResultStatement(this.S, { clubName: this.S.clubId ? WORLD.nameOf(this.S.clubId) : 'فريقك', compName: ev.name, wonFinal: ev.mine, lostFinal: false }).forEach(l => news.push(l));
        } catch(e){}
      }
      if (ev.type === 'userAuto' && ev.won === false && /النهائي/.test(String(ev.stage))){
        try { FED.clubResultStatement(this.S, { clubName: WORLD.nameOf(this.S.clubId), compName: ev.name, lostFinal: true }).forEach(l => news.push(l)); } catch(e){}
      }
      if (ev.type === 'champ' && ev.mine){
        try {
          EXTRAS.addTrophy(this.S, ev.name, 'كأس', `بطل النسخة ${ev.edition}`);
          this.S.budget = (this.S.budget || 0) + 3000000;
          news.push(`كسبت ${ev.name}! المكافأة 3 مليون جنيه.`);
        } catch(e){}
      }
    }
    if (evs.length){ try { L.save(this.S); } catch(e){} }
    return news;
  }

  // ---------- القرعة: بتتسمع كورة كورة ----------
  noteDraw(name, lines){
    if (!Array.isArray(lines) || !lines.length) return;
    if (!this.S.drawsLog) this.S.drawsLog = [];
    this.S.drawsLog.push({ when: now(), name: name || 'قرعة', lines: lines.slice(0, 40), heard: false });
    this.S.drawsLog = this.S.drawsLog.slice(-12);
  }

  syncDraws(){
    const S = this.S;
    try {
      const cup = S.cup;
      if (cup && !cup.drawLogged && cup.ties && cup.ties.length){
        cup.drawLogged = true;
        this.noteDraw(cup.name || 'كأس النيل', DRAWS.koDrawLines(cup.name || 'كأس النيل', cup.ties, L.nameOf, S.clubId));
      }
    } catch(e){}
    try {
      const c = S.continental;
      if (c && !c.drawLogged && c.drawLines){
        c.drawLogged = true;
        const lines = c.drawLines.slice();
        try {
          const g = CONT.groupOf(c, S.clubId);
          if (g){ const others = g.teams.map(t => CONT.nameOf ? CONT.nameOf(t) : t).filter(nm => nm !== CONT.nameOf(S.clubId)); lines.push(`يعني إيه بالنسبة لك: أنت في المجموعة ${g.name} مع ${others.join('، و')}. لازم تعدّي منهم عشان تكمّل.`); }
        } catch(e){}
        this.noteDraw(CONT.CONT_NAME, lines);
      }
    } catch(e){}
    try {
      const c = S.confed;
      if (c && !c.drawLogged && c.drawLines){
        c.drawLogged = true;
        const lines = c.drawLines.slice();
        try {
          const g = CONFED.groupOf(c, CONFED.EGYPT);
          if (g){ const others = g.nations.filter(nm => nm !== CONFED.EGYPT).map(nm => CONFED.nameOf(nm)); lines.push(`يعني إيه بالنسبة لمصر: في المجموعة ${g.name} مع ${others.join('، و')}.`); }
        } catch(e){}
        this.noteDraw(CONFED.CONFED_NAME, lines);
      }
    } catch(e){}
    try {
      const c = S.hostCup;
      if (c && !c.drawLogged && c.drawLines){
        c.drawLogged = true;
        const lines = c.drawLines.slice();
        try {
          const g = HOST.groupOf(c, HOST.EGYPT);
          if (g){ const others = g.nations.filter(nm => nm !== HOST.EGYPT).map(nm => HOST.nameOf(nm)); lines.push(`يعني إيه بالنسبة لمصر: في المجموعة ${g.name} مع ${others.join('، و')}، وكل ماتشاتها على أرضها.`); }
        } catch(e){}
        this.noteDraw(HOST.HOST_NAME, lines);
      }
    } catch(e){}
    try {
      const comps = S.world && S.world.comps ? S.world.comps : {};
      for (const id of Object.keys(comps)){
        const c = comps[id];
        if (!c || c.drawLogged || !c.drawLines || !c.drawLines.length) continue;
        c.drawLogged = true;
        const lines = c.drawLines.slice();
        const mine = (c.ties || []).find(t => t.home === S.clubId || t.away === S.clubId);
        if (mine){
          const opp = mine.home === S.clubId ? mine.away : mine.home;
          lines.push(`يعني إيه بالنسبة لك: فريقك بيلعب ضد ${WORLD.nameOf(opp)}${mine.home === S.clubId ? '، والماتش على أرضك' : '، والماتش بره أرضك'}.`);
        } else {
          lines.push('يعني إيه بالنسبة لك: فريقك مش في النسخة دي، والبطولة ماشية لوحدها.');
        }
        this.noteDraw(c.name, lines);
      }
    } catch(e){}
    try { L.save(S); } catch(e){}
  }

  // نتايج الجولة: لوحة نتايج زي برامج النتايج
  // الشكاوى والطلبات مع الاتحاد
  // حظوظك في اللقب
  sayTitleOdds(){
    try {
      const lg = this.S.league;
      if (!lg) { this.narr.say('مفيش دوري شغال دلوقتي.'); return; }
      const t = L.tableFor(lg);
      const myIdx = t.findIndex(r => r.id === this.S.clubId);
      if (myIdx < 0) { this.narr.say('فريقك مش في جدول الدوري.'); return; }
      const me = t[myIdx], top = t[0];
      const played = Math.max(1, lg.round - 1);
      const left = Math.max(0, lg.totalRounds - (lg.round - 1));
      const gap = top.pts - me.pts;
      let odds = 5;
      if (myIdx === 0) odds = 60;
      else if (gap <= 3) odds = 35;
      else if (gap <= 6) odds = 18;
      else if (gap <= 10) odds = 8;
      else odds = 3;
      odds = Math.max(1, Math.min(90, Math.round(odds + (left / Math.max(1, lg.totalRounds)) * 20)));
      const word = odds >= 50 ? 'إنت المرشح الأول' : odds >= 25 ? 'فيه فرصة حقيقية' : odds >= 10 ? 'الفرصة بعيدة بس موجودة' : 'محتاج معجزة';
      this.narr.say(`حظوظك في لقب ${lg.name || 'الدوري'}: ${odds}%. ${word}.`);
      this.narr.say(`إنت في المركز ${myIdx + 1} بـ${me.pts} نقطة، والبطل الحالي ${top.name} بـ${top.pts}، وفاضل ${left} جولة.`);
    } catch(e){ this.narr.say('مش قادر أحسب الحظوظ دلوقتي.'); }
  }

  // تقرير الخصم الجاي
  sayNextOpponent(){
    try {
      const items = this.weekItems().filter(x => x.kind === 'league' || x.kind === 'cup');
      const lg = this.S.league;
      const fx = lg && lg.round <= lg.totalRounds ? L.userFixture(lg, this.S.clubId) : null;
      const oppId = fx ? (fx.home === this.S.clubId ? fx.away : fx.home) : null;
      if (!oppId){ this.narr.say('مفيش خصم معروف في الجولة الجاية.'); return; }
      const opp = CLUB_BY_ID[oppId];
      const t = L.tableFor(lg);
      const oppPos = t.findIndex(r => r.id === oppId) + 1;
      const form = L.formFor(lg, oppId, 5);
      this.narr.say(`تقرير الخصم: ${opp.name} (${opp.nick})، ${opp.coach}.`);
      this.narr.say(`قوته: هجوم ${opp.att}، وسط ${opp.mid}، دفاع ${opp.def}. أسلوبه: ${STYLE_TEXT[styleOf(oppId)] ? STYLE_TEXT[styleOf(oppId)].name : 'متوازن'}.`);
      if (oppPos) this.narr.say(`هو في المركز ${oppPos} في الدوري${form.length ? `، وآخر ${form.length} ماتشات: ${L.formText(form)}` : ''}.`);
      const mine = CLUB_BY_ID[this.S.clubId];
      let starName = 'أقوى لاعب عنده';
      try { const sq = squadFor(oppId) || []; const best = sq.slice().sort((a, b) => (b.rating || 0) - (a.rating || 0))[0]; if (best) starName = best.name; } catch(e){}
      if (mine) this.narr.say(`إنت أقوى منه في ${mine.att > opp.att ? 'الهجوم' : mine.mid > opp.mid ? 'الوسط' : 'الدفاع'}، وخد بالك من ${starName}.`);
    } catch(e){ this.narr.say('مش قادر أطلع تقرير الخصم.'); }
  }

  // ---------- الصوت والقراءة ----------
  renderSound(msg){
    const body = $('#sound-body');
    if (!body) return;
    body.innerHTML = '';
    const S = this.S;
    const rate = S.rate || 1;
    const vol = Math.round((S.voiceVolume != null ? S.voiceVolume : 0.8) * 100);
    body.appendChild(el('p', 'card', `القراءة عن طريق قارئ الشاشة. سرعة الكلام ${rate.toFixed(2)}. صوت الكلام ${vol} من 100.`));
    const mk = (label, fn, cls) => { const b = el('button', 'big ' + (cls || ''), label); b.type = 'button'; b.addEventListener('click', fn); body.appendChild(b); return b; };
    mk('سرعة أبطأ', () => { S.rate = Math.max(0.6, Math.round((rate - 0.1) * 100) / 100); this.narr.setRate(S.rate); L.save(S); this.renderSound(`السرعة بقت ${S.rate.toFixed(2)}.`); }, 'secondary');
    mk('سرعة أسرع', () => { S.rate = Math.min(1.5, Math.round((rate + 0.1) * 100) / 100); this.narr.setRate(S.rate); L.save(S); this.renderSound(`السرعة بقت ${S.rate.toFixed(2)}.`); }, 'secondary');
    mk('صوت الكلام أعلى', () => { S.voiceVolume = Math.min(1, Math.round(((S.voiceVolume != null ? S.voiceVolume : 0.8) + 0.1) * 100) / 100); this.narr.setVolume(S.voiceVolume); L.save(S); this.renderSound(`صوت الكلام بقى ${Math.round(S.voiceVolume * 100)} من 100.`); }, 'secondary');
    mk('صوت الكلام أوطى', () => { S.voiceVolume = Math.max(0.1, Math.round(((S.voiceVolume != null ? S.voiceVolume : 0.8) - 0.1) * 100) / 100); this.narr.setVolume(S.voiceVolume); L.save(S); this.renderSound(`صوت الكلام بقى ${Math.round(S.voiceVolume * 100)} من 100.`); }, 'secondary');
    const spOn = S.spatial3d === true;
    mk(spOn ? 'الصوت المجسم: شغال (دوس يقفله)' : 'الصوت المجسم: مقفول (دوس يشتغله)', () => {
      S.spatial3d = !spOn;
      this.sound.spatial3d = S.spatial3d;
      L.save(S);
      this.renderSound(S.spatial3d ? 'الصوت المجسم شغال. هتسمع التسديدة والصفارة والهدف في مكانهم في الملعب.' : 'الصوت المجسم اتقفل. الصوت رجع عادي.');
    }, 'secondary');
    mk('الصوت المجسم أعلى', () => { S.spatialLevel = Math.min(1, Math.round(((S.spatialLevel != null ? S.spatialLevel : 0.9) + 0.1) * 100) / 100); this.sound.setSpatialLevel(S.spatialLevel); L.save(S); this.renderSound(`مستوى الصوت المجسم بقى ${Math.round(S.spatialLevel * 100)} من 100.`); }, 'secondary');
    mk('الصوت المجسم أوطى', () => { S.spatialLevel = Math.max(0, Math.round(((S.spatialLevel != null ? S.spatialLevel : 0.9) - 0.1) * 100) / 100); this.sound.setSpatialLevel(S.spatialLevel); L.save(S); this.renderSound(`مستوى الصوت المجسم بقى ${Math.round(S.spatialLevel * 100)} من 100.`); }, 'secondary');
    mk('جرّب الصوت دلوقتي', () => {
      try { this.sound.ready(); this.sound.whistle(0.3); } catch(e){}
      this.announceNow('ده اختبار الصوت. لو سمعت صفارة قبل السطر ده، يبقى المؤثرات شغالة.');
    }, 'secondary');
    mk('صلّح الصوت لو وقف', () => {
      try { this.sound.ctx = null; this.sound.ready(); this.sound.unlock(); this.sound.whistle(0.3); } catch(e){}
      this.announceNow('جربت أشغّل الصوت من جديد. لو ما سمعتش حاجة، اقفل التاب وافتحه.');
    }, 'secondary');
    const back = el('button', 'big secondary', 'رجوع للقائمة');
    back.type = 'button'; back.addEventListener('click', () => this.show(this.S.clubId ? 'home' : 'welcome'));
    body.appendChild(back);
    // الإصدار بالصوت: يعرف بالظبط هو على أنهي نسخة من غير ما يشوف حاجة
    const build = (() => { try { return VERSION_LINE; } catch(e){ return ''; } })();
    body.appendChild(el('p', 'card', build ? `النسخة اللي شغالة عندك: ${build}.` : ''));
    mk('إصدار اللعبة (اسمع النسخة)', () => {
      let line = VERSION_SPOKEN;
      try {
        const reg = navigator.serviceWorker && navigator.serviceWorker.controller;
        if (reg) line += ' الصفحة شغالة من السيرفس وركر.';
      } catch(e){}
      this.narr.say(line);
    }, 'secondary');
    this.show('sound', { focus: true });
    const line = msg || `السرعة وصوت القراءة. سرعة الكلام ${rate.toFixed(2)}، وصوت الكلام ${vol} من 100. النسخة اللي شغالة عندك ${VERSION}.`;
    this.narr.say(line);
    L.save(S);
  }

  // ---------- حالة الموسم والضغط ----------
  saySeason(){
    const lines = [];
    try { lines.push(...PRESSURE.statusLines(this.S)); } catch(e){ lines.push('مفيش أرقام موسم لسه.'); }
    try {
      if (this.S.league){
        const t = L.tableFor(this.S.league);
        const pos = t.findIndex(r => r.id === this.S.clubId) + 1;
        if (pos) lines.push(`إنت في المركز ${pos} في الدوري بعد ${t[pos - 1].p} ماتش.`);
      }
    } catch(e){}
    try {
      const inj = (this.S.injuries && Object.keys(this.S.injuries)) || [];
      lines.push(inj.length ? `الإصابات: ${inj.map(n => `${n} (${this.S.injuries[n]} ماتش)`).join('، ')}.` : 'مفيش إصابات مؤثرة دلوقتي.');
    } catch(e){}
    this.sayNow(lines);
  }

  // ---------- مين بيلعب النهاردة ----------
  sayToday(){
    const S = this.S;
    const out = [];
    out.push('مين بيلعب النهاردة:');
    try {
      for (const id of Object.keys(S.world.comps || {})){
        const c = S.world.comps[id];
        if (!c) continue;
        const tv = TV.pickFor(c.id, c.edition);
        const mins = c.done ? null : Math.max(1, Math.round((c.dueAt - Date.now()) / 60000));
        const tie = WORLD.userTie ? WORLD.userTie(c, S.clubId) : null;
        let line = `${c.name}: ${WORLD.stageLabel(c)}`;
        if (c.done) line += `، خلصت، البطل ${c.champ ? WORLD.nameOf(c.champ) : 'ما اتحددش'}`;
        else if (tie) line += `، وإنت مع ${WORLD.nameOf(tie.home === S.clubId ? tie.away : tie.home)}، والقفل بعد ${mins} دقيقة`;
        else line += `، وإنت مش في الدور ده، والقفل بعد ${mins} دقيقة`;
        line += `، على ${tv.channel.name}.`;
        out.push(line);
      }
    } catch(e){}
    try {
      if (S.league){
        const lg = S.league;
        const fx = (lg.fixtures || []).find(f => f.round === lg.round && (f.home === S.clubId || f.away === S.clubId));
        if (fx){
          const opp = CLUB_BY_ID[fx.home === S.clubId ? fx.away : fx.home];
          out.push(`الدوري: الجولة ${lg.round} من ${lg.totalRounds}، وإنت مع ${opp ? opp.name : 'الخصم'}.`);
        } else out.push(`الدوري: الجولة ${lg.round} من ${lg.totalRounds}، ومفيش ماتش ليك فيها.`);
      }
    } catch(e){}
    out.push('اضغط "العب ماتش الجولة" أو "العب ماتش البطولة اللي بتلف" عشان تبدأ.');
    this.sayNow(out);
  }

  // ---------- قارن نفسك بالخصم ----------
  sayCompare(){
    const S = this.S;
    const me = CLUB_BY_ID[S.clubId];
    if (!me){ this.narr.say('اختار فريقك الأول.'); return; }
    const oppId = (() => {
      try {
        if (S.league){
          const lg = S.league;
          const fx = (lg.fixtures || []).find(f => f.round === lg.round && (f.home === S.clubId || f.away === S.clubId));
          if (fx) return fx.home === S.clubId ? fx.away : fx.home;
        }
      } catch(e){}
      return null;
    })();
    if (!oppId){ this.narr.say('مفيش ماتش جاي أحدده. ابدأ ماتش الجولة الأول.'); return; }
    const op = CLUB_BY_ID[oppId];
    const out = [];
    out.push(`مقارنة بينك وبين ${op.name}:`);
    out.push(`الهجوم: إنت ${me.att}، وهو ${op.att}. الوسط: إنت ${me.mid}، وهو ${op.mid}. الدفاع: إنت ${me.def}، وهو ${op.def}.`);
    const mine = me.att + me.mid + me.def, theirs = op.att + op.mid + op.def;
    out.push(mine > theirs + 3 ? 'الأرقام لصالحك.' : mine < theirs - 3 ? 'الأرقام لصالحه، ومحتاج ماتش ذكي.' : 'الأرقام متكافئة تقريبًا.');
    try {
      const star = starOf(oppId);
      if (star) out.push(`أخطر لاعب عنده: ${star.name}، تقييمه ${star.rating}.`);
    } catch(e){}
    try {
      const table = L.tableFor(S.league);
      const myPos = table.findIndex(r => r.id === S.clubId) + 1;
      const opPos = table.findIndex(r => r.id === oppId) + 1;
      if (myPos && opPos) out.push(`في الجدول: إنت ${myPos}، وهو ${opPos}.`);
    } catch(e){}
    this.sayNow(out);
  }

  // ---------- تقرير الكشاف ----------
  sayScout(){
    const S = this.S;
    const me = CLUB_BY_ID[S.clubId];
    if (!me){ this.narr.say('اختار فريقك الأول.'); return; }
    let oppId = null;
    try {
      const lg = S.league;
      const fx = lg && (lg.fixtures || []).find(f => f.round === lg.round && (f.home === S.clubId || f.away === S.clubId));
      if (fx) oppId = fx.home === S.clubId ? fx.away : fx.home;
    } catch(e){}
    if (!oppId){ this.narr.say('مفيش ماتش جاي أعملك تقرير عليه.'); return; }
    const op = CLUB_BY_ID[oppId];
    const st = STYLE_TEXT[styleOf(oppId)] || STYLE_TEXT.balanced;
    const out = [];
    out.push(`تقرير الكشاف عن ${op.name}:`);
    out.push(`بيلعب ${st.name}، و${st.note}.`);
    const weak = op.def <= op.att && op.def <= op.mid ? 'الدفاع' : op.mid <= op.att ? 'الوسط' : 'الدفاع';
    const strong = op.att >= op.mid && op.att >= op.def ? 'الهجوم' : op.mid >= op.def ? 'الوسط' : 'الدفاع';
    out.push(`أقوى خط عنده ${strong}، وأضعف خط ${weak}. ركّز شغلك على ${weak}.`);
    const tactic = weak === 'الدفاع' ? 'كورة طويلة ورا الدفاع' : weak === 'الوسط' ? 'ضغط عالي في النص' : 'اقفل ورا واضرب بالمرتدة';
    out.push(`الخطة المقترحة: ${tactic}. تقدر تغيّرها من "الخطة والجو" جوه الماتش.`);
    try {
      const w = WX.pick(`${me.id}|${oppId}|${new Date().toISOString().slice(0, 10)}`);
      out.push(`والجو المتوقع ${w.name}: ${w.note}.`);
    } catch(e){}
    this.sayNow(out);
  }

  // ---------- القنوات الناقلة ----------
  renderTv(){
    const body = $('#tv-body');
    if (!body) return;
    TV.ensure(this.S);
    const S = this.S;
    const comps = [];
    try {
      for (const k of Object.keys(S.world.comps || {})){
        const c = S.world.comps[k];
        if (c) comps.push({ id: c.id, name: c.name, edition: c.edition });
      }
    } catch(e){}
    const lines = [];
    // نفس سطر التنبيه اللي في tv.js بالحرف، عشان الشاشة تبقى متسقة من أول كلمة
    lines.push('القنوات الناقلة. ' + TV.DISCLAIMER);
    for (const c of comps){
      const tv = TV.pickFor(c.id, c.edition);
      lines.push(`${c.name}: ${tv.channel.name}، والمعلق ${tv.commentator.name}، والاستوديو ${tv.pundits.map(p => p.name).join(' و')}.`);
    }
    try {
      if (S.league){
        const tv = TV.pickFor('league', S.league.round);
        lines.push(`الدوري: ${tv.channel.name}، والمعلق ${tv.commentator.name}. ماتشك الجاي بيتنقل عليها.`);
      }
      if (S.cup){
        const tv = TV.pickFor('cup', 0);
        lines.push(`كأس مصر: ${tv.channel.name}، والمعلق ${tv.commentator.name}.`);
      }
    } catch(e){}
    lines.push('ولو حبيت تعرف قنوات اللعبة كلها، اضغط زرار قايمة القنوات.');
    body.innerHTML = '';
    body.appendChild(el('p', 'card', lines[0]));
    const ul = el('ul', 'plain');
    lines.slice(1).forEach(l => ul.appendChild(el('li', null, l)));
    body.appendChild(ul);
    const mk = (label, fn, cls) => { const b = el('button', 'big ' + (cls || ''), label); b.type = 'button'; b.addEventListener('click', fn); body.appendChild(b); return b; };
    mk('قايمة القنوات كلها', () => { TV.channelListLines().forEach(l => this.narr.say(l)); }, 'secondary');
    mk('مين المعلق النهاردة؟', () => {
      const tv = TV.pickFor(S.league ? 'league' : 'cup', S.league ? S.league.round : 0);
      this.narr.say(`${tv.channel.name}، ومعاك ${tv.commentator.name}، ${tv.commentator.note}.`);
    }, 'secondary');
    const bk = el('button', 'big secondary', 'رجوع للقائمة');
    bk.type = 'button'; bk.addEventListener('click', () => this.show('home'));
    body.appendChild(bk);
    this.show('tv', { focus: true });
    lines.forEach(l => this.narr.say(l));
    L.save(this.S);
  }

  renderFedCase(){
    const body = $('#fedcase-body');
    if (!body) return;
    FEDCASE.ensure(this.S);
    body.innerHTML = '';
    const mk = (label, fn, cls) => { const b = el('button', 'big ' + (cls || ''), label); b.type = 'button'; b.addEventListener('click', fn); body.appendChild(b); return b; };
    const say = (lines) => { lines.forEach(l => this.narr.say(l)); L.save(this.S); this.renderFedCase(); };
    body.appendChild(el('p', 'card', 'الشكاوى والطلبات: الاتحاد بيسمعك، وبيفحص، وبيقرر — وممكن القرار يطلع معاك أو ضدك.'));
    FEDCASE.relationLines(this.S).forEach(l => { body.appendChild(el('p', null, l)); this.narr.say(l); });
    FEDCASE.caseLines(this.S).forEach(l => { body.appendChild(el('p', null, l)); this.narr.say(l); });
    mk('قدّم شكوى على الحكم (تحيّز للخصم)', () => { const r = FEDCASE.fileComplaint(this.S, {}); say(r.lines); });
    mk('اطلب دعم مالي', () => { say(FEDCASE.request(this.S, 'money')); }, 'secondary');
    mk('اطلب إعادة الماتش', () => { say(FEDCASE.request(this.S, 'replay')); }, 'secondary');
    mk('اطلب مراجعة إيقاف لاعب', () => { say(FEDCASE.request(this.S, 'banReview')); }, 'secondary');
    mk('اطلب معاقبة الحكم', () => { say(FEDCASE.request(this.S, 'refSanction')); }, 'secondary');
    const bk = el('button', 'big secondary', 'رجوع للقائمة');
    bk.type = 'button'; bk.addEventListener('click', () => this.show('home'));
    body.appendChild(bk);
    this.show('fedcase', { focus: true });
  }

  saySquadProfiles(){
    try {
      PLAYERS.ensureSquad(this.S);
      const lines = PLAYERS.squadFormLines(this.S, 3);
      lines.forEach(l => this.narr.say(l));
      const squad = (this.S.squad || []).slice().sort((a, b) => (b.rating || 0) - (a.rating || 0)).slice(0, 6);
      for (const p of squad){
        const roleAr = p.role === 'GK' ? 'حارس' : p.role === 'DEF' ? 'مدافع' : p.role === 'MID' ? 'وسط' : 'مهاجم';
        const f = PLAYERS.formAvg(p);
        this.narr.say(`${p.name}: ${roleAr}، ${p.age} سنة، تقييمه ${p.rating}، ${f === null ? 'مفيش فورم لسه' : 'فورم ' + f}، لعب ${p.apps || 0} ماتش وسجل ${p.goals || 0} هدف، ولياقته ${p.fitness}%.`);
      }
    } catch(e){ this.narr.say('مفيش ملفات لاعيبة لسه.'); }
  }

  sayClubStory(){
    let lines = [];
    try { lines = SEASON.storyLines(this.S); } catch(e){ lines = ['مفيش تاريخ لسه.']; }
    lines.forEach(l => this.narr.say(l));
  }

  sayRoundResults(){
    const S = this.S;
    const out = [];
    try {
      const lg = S.league;
      if (lg && lg.round <= lg.totalRounds){
        // آخر جولة فيها نتايج: الجولة الحالية لو اتلعبت، وإلا اللي قبلها
        let showRound = lg.round;
        let fx = L.roundFixtures(lg, showRound).filter(f => f.hs !== null && f.hs !== undefined);
        for (let r = Math.min(lg.round, lg.totalRounds); r >= 1 && !fx.length; r--){
          const cand = L.roundFixtures(lg, r).filter(f => f.hs !== null && f.hs !== undefined);
          if (cand.length){ showRound = r; fx = cand; }
        }
        if (fx.length){
          out.push(`نتايج الجولة ${showRound} من ${lg.name || 'الدوري'}:`);
          fx.forEach(f => {
            const home = CLUB_BY_ID[f.home], away = CLUB_BY_ID[f.away];
            const mine = f.home === S.clubId || f.away === S.clubId;
            out.push(`${home ? home.short : f.home} ${f.hs} مقابل ${f.as} ${away ? away.short : f.away}${mine ? ' — ماتشك إنت' : ''}.`);
          });
          const left = L.roundFixtures(lg, showRound).filter(f => f.hs === null || f.hs === undefined).length;
          if (left) out.push(`وفاضل ${left} ماتش في الجولة ما اتلعبوش.`);
        } else {
          out.push(`الجولة ${lg.round} من الدوري لسه ما بدأتش.`);
        }
      }
    } catch(e){}
    try {
      const comps = S.world && S.world.comps ? S.world.comps : {};
      for (const id of Object.keys(comps)){
        const c = comps[id];
        if (!c || c.done || !c.ties) continue;
        const done = c.ties.filter(t => t.winner);
        if (!done.length) continue;
        out.push(`${c.name} — ${WORLD.stageLabel(c)}:`);
        done.forEach(t => {
          const mine = t.home === S.clubId || t.away === S.clubId;
          out.push(`${WORLD.shortOf(t.home)} ${t.hs} مقابل ${t.as} ${WORLD.shortOf(t.away)}${mine ? ' — ماتشك إنت' : ''}.`);
        });
      }
    } catch(e){}
    if (!out.length){ this.narr.say('لسه مفيش نتايج في الجولة الحالية. العب ماتش أو استنى الجولة تتقفل.'); return; }
    out.forEach(l => this.narr.say(l));
  }

  sayStory(){
    const lines = STORIES.storyLines();
    lines.forEach(l => this.narr.say(l));
    try { L.save(this.S); } catch(e){}
  }

  sayDraws(){
    const log = this.S.drawsLog || [];
    if (!log.length){ this.narr.say('لسه مفيش قرعة اتعلنت. أول ما بطولة تتعمل قرعتها هتلاقيها هنا كورة كورة.'); return; }
    const last = log[log.length - 1];
    this.narr.say(`آخر قرعة: ${last.name}، واتعملت ${L.endsText(last.when)}.`);
    try { STUDIO.occasionLines('draw').forEach(l => this.narr.say(l)); } catch(e){}
    try { FED.announceDraw(last.name, []).slice(0, 1).forEach(l => this.narr.say(l)); } catch(e){}
    last.lines.forEach(l => this.narr.say(l));
    last.heard = true;
    if (log.length > 1){
      const others = log.slice(0, -1).slice(-4).reverse().map(d => `${d.name} (${L.endsText(d.when)})`);
      this.narr.say(`وقبلها قرعات: ${others.join('، و')}. لو عايز تسمع واحدة منهم قول لي.`);
    }
    try { L.save(this.S); } catch(e){}
  }

  // القرعة اللي لسه ما سمعها: بتتقال لوحدها أول ما يرجع
  speakNewDraw(){
    const log = this.S.drawsLog || [];
    const unheard = log.filter(d => !d.heard);
    if (!unheard.length) return;
    const d = unheard[unheard.length - 1];
    this.narr.say(`قرعة ${d.name} اتعملت وانت مش موجود، وأنا بقولها لك كورة كورة.`);
    try { STUDIO.occasionLines('draw').forEach(l => this.narr.say(l)); } catch(e){}
    d.lines.forEach(l => this.narr.say(l));
    d.heard = true;
    try { L.save(this.S); } catch(e){}
  }

  // نتايج فاتتك: كل نتيجة اتحسبت لوحدها وانت مش موجود
  noteResults(lines){
    if (!Array.isArray(lines) || !lines.length) return;
    const auto = lines.filter(l => typeof l === 'string' && (l.includes('لوحده') || l.includes('لوحدها') || l.includes('اتحسب')));
    if (!auto.length) return;
    if (!this.S.resultsLog) this.S.resultsLog = [];
    for (const l of auto) this.S.resultsLog.push({ when: now(), text: l });
    this.S.resultsLog = this.S.resultsLog.slice(-40);
    try { L.save(this.S); } catch(e){}
  }

  sayMissedResults(){
    const log = (this.S.resultsLog || []).slice(-8).reverse();
    if (!log.length){ this.narr.say('مفيش نتايج فاتتك. كل ماتشاتك لعبتها بنفسك.'); return; }
    this.narr.say(`نتايج فاتتك، اتحسبت في وقتها وأنا بقولها لك: ${log.length} نتيجة.`);
    log.forEach(x => this.narr.say(x.text));
  }

  sayWorld(){
    const lines = WORLD.calendarLines(this.S, this.S.clubId, now());
    lines.forEach(l => this.narr.say(l));
    const body = $('#comps-body');
    if (body && body.closest('.screen') && !body.closest('.screen').hidden){ try { this.renderComps(); } catch(e){} }
  }

  weekItems(){
    const S = this.S, out = [];
    const t = now();
    // الدوري: بس لو فيه ماتش لسه ما اتلعبش
    if (S.league && S.league.round <= S.league.totalRounds){
      const fx = L.userFixture(S.league, S.clubId);
      if (fx && (fx.hs === null || fx.hs === undefined)){
        const opp = fx.home === S.clubId ? fx.away : fx.home;
        out.push({ name: `الدوري: الجولة ${S.league.round}${opp ? ' ضد ' + (CLUB_BY_ID[opp] ? CLUB_BY_ID[opp].short : opp) : ''}`, due: L.roundDueAt(S.league, S.league.round), note: 'لو ما لعبتهوش في وقته بيتحسب لوحده وأنا بقولك النتيجة', kind: 'league' });
      }
    }
    if (S.cup && !S.cup.done){
      const tie = L.cupOpponent(S.cup, S.clubId);
      if (tie){
        const opp = tie.home === S.clubId ? tie.away : tie.home;
        out.push({ name: `الكأس: ${S.cup.stage}${opp ? ' ضد ' + (CLUB_BY_ID[opp] ? CLUB_BY_ID[opp].short : opp) : ''}`, due: L.cupStageDue(S.cup), note: 'ماتش خروج مغلوب، ولو ما لعبتهوش بيتحسب لوحده', kind: 'cup' });
      }
    }
    if (S.continental && !S.continental.done){
      const f = S.continental.stage === 'groups' ? CONT.userGroupFixture(S.continental, S.clubId) : CONT.userTie(S.continental, S.clubId);
      if (f) out.push({ name: `كأس أبطال القارات: ${CONT.stageLabel(S.continental)}`, due: S.continental.dueAt, note: 'لو ما لعبتهوش بيتحسب لوحده', kind: 'cont' });
    }
    if (S.confed && !S.confed.done){
      const f = S.confed.stage === 'groups' ? CONFED.userGroupFixture(S.confed, CONFED.EGYPT) : CONFED.userTie(S.confed, CONFED.EGYPT);
      if (f) out.push({ name: `كأس القارات: ${CONFED.stageLabel(S.confed)}`, due: S.confed.dueAt, note: 'لو ما لعبتهوش بيتحسب لوحده', kind: 'confed' });
    }
    if (S.hostCup && !S.hostCup.done){
      const f = S.hostCup.stage === 'groups' ? HOST.userGroupFixture(S.hostCup, HOST.EGYPT) : HOST.userTie(S.hostCup, HOST.EGYPT);
      if (f) out.push({ name: `كأس مصر الدولية: ${HOST.stageLabel(S.hostCup)}`, due: S.hostCup.dueAt, note: 'على أرضك، ولو ما لعبتهوش بيتحسب لوحده', kind: 'host' });
    }
    if (S.intl && !S.intl.done && INTL.intlUserFixture(S.intl)){
      out.push({ name: `${S.intl.name}`, due: INTL.intlDueAt(S.intl), note: 'بطولة المنتخب', kind: 'intl' });
    }
    // البطولات اللي بتلف لوحدها: إقليمي وعربي ومحلي
    try {
      WORLD.ensure(this.S, t);
      for (const cfg of WORLD.COMPS){
        const c = this.S.world && this.S.world.comps ? this.S.world.comps[cfg.id] : null;
        const tie = c && !c.done ? WORLD.userTie(c, S.clubId) : null;
        if (tie){
          const opp = tie.home === S.clubId ? tie.away : tie.home;
          out.push({ name: `${cfg.name}: ${WORLD.stageLabel(c)} ضد ${WORLD.shortOf(opp)}`, due: c.dueAt, note: 'لو ما لعبتهوش بيتحسب لوحده وأنا بقولك النتيجة', kind: 'world', worldId: cfg.id });
        }
      }
    } catch(e){}
    // الترتيب: اللي لسه جاي الأول، واللي وقته خلص يبقى "العبه دلوقتي"
    out.sort((a, b) => (a.due || 0) - (b.due || 0));
    return out.map(x => ({ ...x, past: !!x.due && x.due < t }));
  }

  renderWeek(){
    const body = $('#week-body');
    if (!body) return;
    body.innerHTML = '';
    const items = this.weekItems();
    if (!items.length){
      body.appendChild(el('p', 'card', 'مفيش حاجة مطلوبة منك الأسبوع ده.'));
    }
    const ul = el('ul', 'plain');
    items.forEach(it => {
      const left = it.due && !it.past ? L.timeLeftText(it.due - now()) : '';
      ul.appendChild(el('li', null, `${it.name} — ${it.past ? 'وقته خلص، العبه دلوقتي' : (it.due ? L.endsText(it.due) : 'مفتوح')}${left ? ` (فاضل ${left})` : ''} — ${it.note}`));
    });
    body.appendChild(ul);
    const bk = el('button', 'big secondary', 'رجوع للقائمة');
    bk.type = 'button'; bk.addEventListener('click', () => this.show('home'));
    body.appendChild(bk);
    this.show('week', { focus: true });
    if (!items.length) this.narr.say('مفيش حاجة مطلوبة منك الأسبوع ده.');
    items.forEach(it => {
      const left = it.due && !it.past ? L.timeLeftText(it.due - now()) : '';
      this.narr.say(`${it.name}${it.past ? '، وقته خلص فالعبه دلوقتي' : (left ? `، فاضل ${left}` : '')}.`);
    });
  }

  // ---------- الرواتب ----------
  renderWages(){
    const body = $('#wages-body');
    if (!body) return;
    SALARIES.ensure(this.S);
    body.innerHTML = '';
    const bill = SALARIES.billOf(this.S);
    const cov = SALARIES.coverage(this.S);
    body.appendChild(el('p', 'card', `فاتورة الرواتب كل جولة: ${SALARIES.moneyK(bill.total)}. ميزانيتك: ${this.moneyText(this.S.budget || 0)} — يعني تكفي ${cov.rounds} جولة لو مفيش دخل جديد.`));
    const lastLog = (this.S.wageLog || []).slice(-1)[0];
    const lastLine = lastLog
      ? `آخر مرة اتخصمت الرواتب: ${SALARIES.moneyK(lastLog.bill)} عن ${lastLog.rounds} جولة، والميزانية اللي فاضلة ${this.moneyText(this.S.budget || 0)}.`
      : 'الرواتب لسه ما اتخصمتش ولا مرة. أول جولة تتحسب هتتخصم لوحدها.';
    body.appendChild(el('p', null, lastLine));
    const ul = el('ul', 'plain');
    bill.rows.slice(0, 10).forEach(r => ul.appendChild(el('li', null, `${r.name} — ${SALARIES.moneyK(r.wage)} في الجولة`)));
    body.appendChild(ul);
    const demands = this.S.wageDemands || [];
    if (!demands.length) body.appendChild(el('p', null, 'مفيش حد طالب زيادة دلوقتي.'));
    for (const d of demands){
      const card = el('div', 'card');
      card.appendChild(el('h3', null, `${d.name} طالب زيادة`));
      card.appendChild(el('p', null, `بياخد ${SALARIES.moneyK(d.current)} في الجولة، وعايز ${SALARIES.moneyK(d.ask)}.`));
      const row = el('div', 'choices');
      const mk = (label, fn, cls) => { const b2 = el('button', 'big ' + (cls || ''), label); b2.type = 'button'; b2.addEventListener('click', fn); row.appendChild(b2); return b2; };
      mk(`وافق على الزيادة`, () => { const l2 = SALARIES.acceptDemand(this.S, d); L.save(this.S); this.renderWages(); l2.forEach(x => this.narr.say(x)); });
      mk(`فاوضه على النص`, () => { const l2 = SALARIES.negotiateDemand(this.S, d); L.save(this.S); this.renderWages(); l2.forEach(x => this.narr.say(x)); }, 'secondary');
      mk(`ارفض الزيادة`, () => { const l2 = SALARIES.refuseDemand(this.S, d); L.save(this.S); this.renderWages(); l2.forEach(x => this.narr.say(x)); }, 'secondary');
      card.appendChild(row);
      body.appendChild(card);
    }
    const morale = this.S.morale || {};
    const mNames = Object.keys(morale).filter(n => morale[n] !== 0);
    const moraleUp = mNames.filter(n => morale[n] > 0);
    const moraleDown = mNames.filter(n => morale[n] < 0);
    if (moraleUp.length) body.appendChild(el('p', null, `معنويات عالية: ${moraleUp.map(n => `${n} (+${morale[n]})`).join('، و')}.`));
    if (moraleDown.length) body.appendChild(el('p', null, `معنويات نازلة: ${moraleDown.map(n => `${n} (${morale[n]})`).join('، و')}.`));
    const tl = this.S.transferList || [];
    if (tl.length) body.appendChild(el('p', 'card', `قائمة البيع: ${tl.map(x => `${x.name} (${x.why || 'طلب الخروج'})`).join('، و')}.`));
    const bk = el('button', 'big secondary', 'رجوع للقائمة');
    bk.type = 'button'; bk.addEventListener('click', () => this.show('home'));
    body.appendChild(bk);
    this.show('wages', { focus: true });
    if (lastLine) this.narr.say(lastLine);
    if (moraleUp.length) this.narr.say(`معنويات عالية: ${moraleUp.join('، و')}.`);
    if (moraleDown.length) this.narr.say(`معنويات نازلة: ${moraleDown.join('، و')}.`);
    if (tl.length) this.narr.say(`قائمة البيع: ${tl.map(x => x.name).join('، و')}.`);
    SALARIES.billLines(this.S).forEach(l => this.narr.say(l));
    demands.forEach(d => this.narr.say(`${d.name} طالب ${SALARIES.moneyK(d.ask)} بدل ${SALARIES.moneyK(d.current)}.`));
  }

  // ---------- الاستئنافات ----------
  renderAppeals(){
    const body = $('#appeals-body');
    if (!body) return;
    APPEALS.ensure(this.S);
    body.innerHTML = '';
    if (!(this.S.appeals || []).length){
      body.appendChild(el('p', 'card', 'مفيش استئنافات. الاستئنافات بتيجي في الديربي لما الفرق بتبقى كبيرة.'));
    }
    (this.S.appeals || []).slice().reverse().forEach(a => {
      const card = el('div', 'card');
      card.appendChild(el('h3', null, `${APPEALS.nameOf(a.clubId)} — ${a.by === 'them' ? 'استئناف ضد نتيجتك' : 'استئناف من ناديك'}`));
      card.appendChild(el('p', null, `السبب: ${a.reason}.`));
      card.appendChild(el('p', null, `القرار: ${a.decision || 'لسه في الجلسة، هيطلع بعد الجولة الجاية'}.`));
      body.appendChild(card);
    });
    const bk = el('button', 'big secondary', 'رجوع للقائمة');
    bk.type = 'button'; bk.addEventListener('click', () => this.show('home'));
    body.appendChild(bk);
    this.show('appeals', { focus: true });
    APPEALS.lines(this.S).forEach(l => this.narr.say(l));
  }

  // ---------- اجتماع مجلس الإدارة ----------
  renderMeeting(){
    const m = this.S.pendingMeeting;
    const body = $('#meeting-body');
    if (!body) return;
    body.innerHTML = '';
    if (!m){
      body.appendChild(el('p', 'card', 'مفيش اجتماع مطلوب دلوقتي.'));
      const bk0 = el('button', 'big secondary', 'رجوع للقائمة');
      bk0.type = 'button'; bk0.addEventListener('click', () => this.show('home'));
      body.appendChild(bk0);
      this.show('meeting', { focus: true });
      this.narr.say('مفيش اجتماع مطلوب دلوقتي.');
      return;
    }
    body.appendChild(el('p', 'card', `سبب الاجتماع: ${m.reason.text}.`));
    const row = el('div', 'choices');
    for (const o of BOARDMEETING.OPTIONS){
      const b2 = el('button', 'big ' + (o.id === 'play' ? 'primary' : ''), `${o.label} — ${o.note}`);
      b2.type = 'button';
      b2.addEventListener('click', () => {
        const res = BOARDMEETING.resolve(this.S, m, o.id);
        this.S.pendingMeeting = null;
        if (res.mode === 'postpone' && this.S.league){
          try {
            const fx = L.userFixture(this.S.league, this.S.clubId);
            if (fx && (fx.hs === null || fx.hs === undefined)){
              const r = detSim(this.S.league.seed, fx.round, fx.idx || 0, fx.home, fx.away);
              fx.hs = r.home; fx.as = r.away;
              L.finishRound(this.S.league, this.S.clubId);
              const gf = fx.home === this.S.clubId ? fx.hs : fx.as;
              const ga = fx.home === this.S.clubId ? fx.as : fx.hs;
              res.lines.push(`النتيجة اللي اتحسبت لوحدها: ${gf} مقابل ${ga}.`);
            }
          } catch(e){}
        }
        L.save(this.S);
        this.renderHome();
        res.lines.forEach(l => this.narr.say(l));
      });
      row.appendChild(b2);
    }
    body.appendChild(row);
    this.show('meeting', { focus: true });
    BOARDMEETING.introLines(m).forEach(l => this.narr.say(l));
  }

  // ---------- الجهاز الفني وكلام الماتش ----------
  renderStaff(){
    const body = $('#staff-body');
    if (!body) return;
    STAFF.ensure(this.S);
    body.innerHTML = '';
    body.appendChild(el('p', 'card', `الجهاز الفني. ميزانيتك: ${this.moneyText(this.S.budget || 0)}.`));
    for (const role of Object.keys(STAFF.ROLES)){
      const cur = this.S.staff[role];
      const card = el('div', 'card');
      card.appendChild(el('h3', null, `${STAFF.ROLES[role].label} — ${STAFF.ROLES[role].effect}`));
      card.appendChild(el('p', null, cur ? `الحالي: ${cur.name}، مستوى ${cur.quality} من 3، بـ${Math.round(cur.cost / 1000)} ألف في الشهر.` : 'فاضي دلوقتي.'));
      const row = el('div', 'choices');
      const mk = (label, fn, cls) => { const b2 = el('button', 'big ' + (cls || ''), label); b2.type = 'button'; b2.addEventListener('click', fn); row.appendChild(b2); return b2; };
      for (const cand of STAFF.CANDIDATES[role]){
        if (cur && cur.id === cand.id) continue;
        mk(`تعاقد مع ${cand.name} — مستوى ${cand.quality} — ${Math.round(cand.cost / 1000)} ألف`, () => {
          const lines2 = STAFF.hire(this.S, role, cand);
          L.save(this.S);
          this.renderStaff();
          lines2.forEach(l => this.narr.say(l));
        });
      }
      if (cur) mk(`اسْتَغْنَى عن ${cur.name}`, () => {
        const lines2 = STAFF.fire(this.S, role);
        L.save(this.S);
        this.renderStaff();
        lines2.forEach(l => this.narr.say(l));
      }, 'secondary');
      card.appendChild(row);
      body.appendChild(card);
    }
    const focusCard = el('div', 'card');
    focusCard.appendChild(el('h3', null, 'تركيز التدريب'));
    const frow = el('div', 'choices');
    for (const key of Object.keys(STAFF.FOCUS)){
      const b2 = el('button', 'big ' + (this.S.focus === key ? 'primary' : ''), `${STAFF.FOCUS[key].label} — ${STAFF.FOCUS[key].note}`);
      b2.type = 'button';
      b2.addEventListener('click', () => {
        const lines2 = STAFF.setFocus(this.S, key);
        L.save(this.S);
        this.renderStaff();
        lines2.forEach(l => this.narr.say(l));
      });
      frow.appendChild(b2);
    }
    focusCard.appendChild(frow);
    body.appendChild(focusCard);

    const talkCard = el('div', 'card');
    talkCard.appendChild(el('h3', null, 'كلام قبل الماتش'));
    const trow = el('div', 'choices');
    for (const key of Object.keys(STAFF.TALKS)){
      const b2 = el('button', 'big', `${STAFF.TALKS[key].label} — ${STAFF.TALKS[key].note}`);
      b2.type = 'button';
      b2.addEventListener('click', () => {
        const lines2 = STAFF.talk(this.S, key);
        L.save(this.S);
        lines2.forEach(l => this.narr.say(l));
      });
      trow.appendChild(b2);
    }
    talkCard.appendChild(trow);
    body.appendChild(talkCard);

    const bk = el('button', 'big secondary', 'رجوع للقائمة');
    bk.type = 'button'; bk.addEventListener('click', () => this.show('home'));
    body.appendChild(bk);
    this.show('staff', { focus: true });
    STAFF.staffLines(this.S).forEach(l => this.narr.say(l));
  }

  // ---------- مطالب مجلس الإدارة ----------
  renderBoardReq(){
    const body = $('#boardreq-body');
    if (!body) return;
    body.innerHTML = '';
    const b = BOARD.ensure(this.S);
    const p = BOARD.progress(this.S);
    body.appendChild(el('p', 'card', `مطالب الموسم ${b.season}:`));
    const ul = el('ul', 'plain');
    ul.appendChild(el('li', null, `الدوري: ${b.demands.league.text} — ${p.met.league ? 'تم' : 'لسه'}${p.pos ? ` (أنت ${p.pos} من ${p.size})` : ''}`));
    ul.appendChild(el('li', null, `الكأس: ${b.demands.cup.text} — ${p.met.cup ? 'تم' : 'لسه'}`));
    ul.appendChild(el('li', null, `${b.demands.signing.text} — ${p.met.signing ? 'تم' : 'لسه'}`));
    ul.appendChild(el('li', null, `${b.demands.youth.text} — ${p.met.youth ? 'تم' : 'لسه'}`));
    body.appendChild(ul);
    body.appendChild(el('p', 'card', `تحذيرات المجلس: ${b.warnings} من 3. لو وصلت 3: خصم 10 مليون من الميزانية، وصبر المجلس ينزل. لو نفّذت كل المطالب: 15 مليون مكافأة، وتجديد عقدك موسم، وصبر كامل.`));
    const bk = el('button', 'big secondary', 'رجوع للقائمة');
    bk.type = 'button'; bk.addEventListener('click', () => this.show('home'));
    body.appendChild(bk);
    this.show('boardreq', { focus: true });
    BOARD.demandsLines(this.S).forEach(l => this.narr.say(l));
    BOARD.statusLines(this.S).forEach(l => this.narr.say(l));
  }

  // ---------- مساءلة اللاعبين ----------
  renderDisc(){
    const body = $('#disc-body');
    if (!body) return;
    DISC.ensure(this.S);
    body.innerHTML = '';
    const list = (this.S.incidents || []);
    body.appendChild(el('p', 'card', `معنويات الفريق: ${DISC.squadMood(this.S).text}`));
    if (!list.length){
      body.appendChild(el('p', null, 'مفيش حد محتاج مساءلة دلوقتي. لو حد أخد أحمر، أو ضيّع الماتش، هتلاقيه هنا بعد الماتش.'));
    }
    for (const inc of list){
      const card = el('div', 'card');
      card.appendChild(el('h3', null, `${inc.name} — ${inc.note}`));
      card.appendChild(el('p', null, `معنوياته دلوقتي: ${DISC.moraleWord(this.S, inc.name)}.`));
      const row = el('div', 'choices');
      const mk = (label, fn, cls) => { const b2 = el('button', 'big ' + (cls || ''), label); b2.type = 'button'; b2.addEventListener('click', fn); row.appendChild(b2); return b2; };
      const run = (fn) => {
        const lines2 = fn(this.S, inc);
        L.save(this.S);
        this.renderDisc();
        lines2.forEach(l => this.narr.say(l));
      };
      if (!inc.handled){
        mk(`غرّمه 200 ألف على ${inc.name}`, () => run(DISC.fine));
        mk(`نذّره`, () => run(DISC.warn), 'secondary');
        mk(`استبعده من الماتش الجاي`, () => run(DISC.bench), 'secondary');
        mk(`حطه في قائمة البيع`, () => run(DISC.sell), 'secondary');
      } else {
        card.appendChild(el('p', null, 'اتصرف، والقرار اتسجل.'));
      }
      card.appendChild(row);
      body.appendChild(card);
    }
    if (this.S.benched && this.S.benched.length){
      body.appendChild(el('p', 'card', `مستبعدين من الماتش الجاي: ${this.S.benched.join('، و')}.`));
    }
    if (this.S.transferList && this.S.transferList.length){
      body.appendChild(el('p', 'card', `في قائمة البيع: ${this.S.transferList.map(x => x.name).join('، و')}.`));
    }
    const bk = el('button', 'big secondary', 'رجوع للقائمة');
    bk.type = 'button'; bk.addEventListener('click', () => this.show('home'));
    body.appendChild(bk);
    this.show('disc', { focus: true });
    DISC.incidentsLines(this.S).forEach(l => this.narr.say(l));
    this.narr.say(DISC.squadMood(this.S).text);
  }

  // ---------- عروض الأندية الأجنبية ----------
  renderJobs(){
    const body = $('#jobs-body');
    if (!body) return;
    body.innerHTML = '';
    const offers = this.S.jobOffers || [];
    if (!offers.length){
      body.appendChild(el('p', 'card', 'مفيش عروض جديدة دلوقتي. الأندية الأجنبية بتتابع نتايجك، وكل ما تكسب وتتقدم في الدوري العروض بتيجي.'));
      const bk0 = el('button', 'big secondary', 'رجوع للقائمة');
      bk0.type = 'button'; bk0.addEventListener('click', () => this.show('home'));
      body.appendChild(bk0);
      this.show('jobs', { focus: true });
      this.narr.say('مفيش عروض جديدة دلوقتي. العروض بتيجي لما نتايجك تتحسن.');
      return;
    }
    body.appendChild(el('p', 'card', `عندك ${offers.length} عرض. كل عرض فيه النادي وبلده والراتب ومدة العقد والهدف.`));
    for (const o of offers){
      const card = el('div', 'card');
      card.appendChild(el('h3', null, `${o.clubName} — ${o.country}`));
      card.appendChild(el('p', null, `راتب ${JOBS.moneyK(o.wage)} في الشهر، عقد ${o.seasons} مواسم، مكافأة توقيع ${JOBS.money(o.signOn)}، ميزانية ${JOBS.money(o.budget)}. الهدف: ${o.expectation}.`));
      const row = el('div', 'choices');
      const mk = (label, fn, cls) => { const b = el('button', 'big ' + (cls || ''), label); b.type = 'button'; b.addEventListener('click', fn); row.appendChild(b); return b; };
      mk(`اقبل عرض ${o.clubName}`, () => {
        const lines3 = JOBS.accept(this.S, o);
        L.save(this.S);
        this.renderHome();
        setTimeout(() => this.syncServer(), 0);
        lines3.forEach(l => this.narr.say(l));
      });
      mk(`تفاوض على راتب أعلى مع ${o.clubName}`, () => {
        const r = JOBS.negotiate(this.S, o);
        L.save(this.S);
        this.renderJobs();
        r.lines.forEach(l => this.narr.say(l));
      }, 'secondary');
      mk(`ارفض عرض ${o.clubName}`, () => {
        const lines4 = JOBS.refuse(this.S, o);
        L.save(this.S);
        this.renderJobs();
        lines4.forEach(l => this.narr.say(l));
      }, 'secondary');
      card.appendChild(row);
      body.appendChild(card);
    }
    const bk = el('button', 'big secondary', 'رجوع للقائمة');
    bk.type = 'button'; bk.addEventListener('click', () => this.show('home'));
    body.appendChild(bk);
    this.show('jobs', { focus: true });
    offers.forEach(o => JOBS.offerLines(o).forEach(l => this.narr.say(l)));
  }

  // ---------- كأس القارات للمنتخبات ----------
  openConfed(){
    if (!this.S.confed) this.S.confed = CONFED.newConfed(this.S.seasonSeed || Date.now());
    this.renderConfed();
  }

  renderConfed(){
    const c = this.S.confed || (this.S.confed = CONFED.newConfed(Date.now()));
    const body = $('#confed-body');
    if (!body) return;
    body.innerHTML = '';
    try { this.sound.anthemContinental(); } catch(e){}
    const me = CONFED.EGYPT;
    body.appendChild(el('p', 'card', `${CONFED.CONFED_NAME} — 8 منتخبات من كل العالم. ${CONFED.stageLabel(c)}.`));
    if (c.done){
      body.appendChild(el('p', 'card', c.champ === me ? 'مصر بطل كأس القارات.'
        : (c.out && !c.champ ? 'ما اتأهلناش لكأس القارات. خسرنا في الملحق المؤهل، والنسخة دي خلصت.' : `البطل: ${CONFED.nameOf(c.champ || '')}.`)));
      const nb = el('button', 'big primary', 'ابدأ بطولة جديدة');
      nb.type = 'button';
      nb.addEventListener('click', () => {
        this.S.confed = CONFED.newConfed(Date.now());
        L.save(this.S);
        this.renderConfed();
        this.narr.say('بطولة جديدة بدأت للمنتخبات.');
      });
      body.appendChild(nb);
      const bk = el('button', 'big secondary', 'رجوع');
      bk.type = 'button';
      bk.addEventListener('click', () => this.renderNation());
      body.appendChild(bk);
      if (!c.drawHeard && c.drawLines){
      c.drawHeard = true; L.save(this.S);
      STUDIO.occasionLines('draw').forEach(l => this.narr.say(l));
      c.drawLines.forEach(l => this.narr.say(l));
    }
    this.show('confed', { focus: true });
      this.narr.say(c.champ === me ? 'كأس القارات. مصر البطل.' : `كأس القارات خلصت، والبطل ${CONFED.nameOf(c.champ || '')}.`);
      return;
    }
    if (c.out && !c.done && c.stage !== 'qual'){
      body.appendChild(el('p', 'card', 'مصر ما اتأهلتش لكأس القارات، والقرعة اتعملت من غيرها. البطولة بتكمل من غيرنا.'));
    }
    const g = CONFED.groupOf(c, me);
    if (g){
      body.appendChild(el('h3', null, `مجموعة ${g.name}`));
      const ul = el('ul', 'plain');
      CONFED.groupTable(g).forEach((r, i) => ul.appendChild(el('li', null, `${i + 1}: ${r.name} — ${r.pts} نقطة من ${r.p} ماتش`)));
      body.appendChild(ul);
    }
    const fx = c.stage === 'groups' ? CONFED.userGroupFixture(c, me) : CONFED.userTie(c, me);
    body.appendChild(el('p', 'card', CONFED.needsText(c, me)));
    const box = el('div', 'choices');
    if (fx){
      const opp = fx.home === me ? fx.away : fx.home;
      const b = el('button', 'big primary', `العب ${CONFED.stageLabel(c)} ضد ${CONFED.nameOf(opp)}`);
      b.type = 'button';
      b.addEventListener('click', () => this.playConfed());
      box.appendChild(b);
    }
    const back = el('button', 'big secondary', 'رجوع');
    back.type = 'button';
    back.addEventListener('click', () => this.renderNation());
    box.appendChild(back);
    body.appendChild(box);
    this.show('confed', { focus: true });
    const lines2 = [`كأس القارات. ${CONFED.stageLabel(c)}.`];
    if (g){
      const t = CONFED.groupTable(g);
      const mine = t.findIndex(r => r.id === me);
      lines2.push(`مصر ${mine + 1} في مجموعة ${g.name} بـ${t[mine].pts} نقطة من ${t[mine].p} ماتش.`);
    }
    if (fx){
      const opp = fx.home === me ? fx.away : fx.home;
      lines2.push(`الماتش الجاي ضد ${CONFED.nameOf(opp)}.`);
    }
    lines2.push(CONFED.needsText(c, me));
    lines2.filter(Boolean).forEach(l => this.narr.say(l));
  }

  playConfed(){
    if (this.S.pendingMeeting){ this.renderMeeting(); this.narr.say('لازم تحضر اجتماع مجلس الإدارة الأول قبل ما تلعب.'); return; }
    const c = this.S.confed;
    if (!c || c.done) return;
    const fx = c.stage === 'groups' ? CONFED.userGroupFixture(c, CONFED.EGYPT) : CONFED.userTie(c, CONFED.EGYPT);
    if (!fx) return;
    this.ensureNationSquad();
    const userIsHome = fx.home === CONFED.EGYPT;
    this.startMatch(fx.home, fx.away, userIsHome ? 0 : 1, 'confed', fx);
  }

  playContinental(){
    if (this.S.pendingMeeting){ this.renderMeeting(); this.narr.say('لازم تحضر اجتماع مجلس الإدارة الأول قبل ما تلعب.'); return; }
    const cont = this.S.continental;
    if (!cont || cont.done) return;
    const fx = cont.stage === 'groups' ? CONT.userGroupFixture(cont, this.S.clubId) : CONT.userTie(cont, this.S.clubId);
    if (!fx) return;
    const userIsHome = fx.home === this.S.clubId;
    this.startMatch(fx.home, fx.away, userIsHome ? 0 : 1, 'cont', fx);
  }

  playCompetitionMatch(simulate){
    if (this.S.pendingMeeting){ this.renderMeeting(); this.narr.say('لازم تحضر اجتماع مجلس الإدارة الأول قبل ما تلعب.'); return; }
    if (this.kind === 'world'){
      const wid = this.worldId;
      const cfg = WORLD.compById(wid);
      const c = this.S.world && this.S.world.comps ? this.S.world.comps[wid] : null;
      const tie = c && !c.done ? WORLD.userTie(c, this.S.clubId) : null;
      if (!cfg || !tie){
        this.narr.say('مفيش ماتش ليك في البطولة دي دلوقتي. البطولة بتكمل لوحدها.');
        return;
      }
      const userIsHome = tie.home === this.S.clubId;
      if (simulate){
        WORLD.autoCloseOwn(this.S, wid, this.S.clubId);
        L.save(this.S);
        const gf = tie.home === this.S.clubId ? tie.hs : tie.as;
        const ga = tie.home === this.S.clubId ? tie.as : tie.hs;
        this.narr.say(`خلصت. ${WORLD.nameOf(tie.home)} ${tie.hs} مقابل ${tie.as} ${WORLD.nameOf(tie.away)}.`);
        return;
      }
      this.worldCompName = cfg.name;
      this.startMatch(tie.home, tie.away, userIsHome ? 0 : 1, 'world', tie);
      return;
    }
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
    const pool = Math.random() < 0.35 ? CLUB_TEAMS : CLUBS;
    const others = pool.filter(c => c.id !== this.S.clubId);
    const opp = others[Math.floor(Math.random() * others.length)].id;
    const userIsHome = Math.random() < 0.5;
    if (userIsHome) this.startMatch(this.S.clubId, opp, 0, 'friendly', null);
    else this.startMatch(opp, this.S.clubId, 1, 'friendly', null);
  }
}
