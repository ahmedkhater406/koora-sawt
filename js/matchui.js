// حلقة الماتش: التعليق، الأصوات، القرارات، والحفظ بعد الماتش.
import { CLUB_BY_ID, STYLE_TEXT, styleOf, starOf, isDerby } from './data.js';
import { Match, Shootout } from './match.js';
import * as L from './league.js';
import { statusLine, C } from './commentary.js';
import * as CAREER from './career.js';
import * as EXTRAS from './extras.js';
import * as INTL from './intl.js';
import * as CONT from './continental.js';
import * as CONFED from './confed.js';
import * as DISC from './discipline.js';
import * as BOARD from './board.js';
import * as STAFF from './staff.js';
import * as APPEALS from './appeals.js';
import * as POSTMATCH from './postmatch.js';
import * as HOST from './hostcup.js';
import * as FED from './federation.js';
import * as STUDIO from './studio.js';
import * as WORLD from './world.js';
import { VERSION, VERSION_LINE, VERSION_SPOKEN } from './version.js';
import * as RITUAL from './ritual.js';
import * as PLAYERS from './players.js';
import * as FEDCASE from './fedcase.js';
import * as ATM from './atmosphere.js';
import { now } from './clock.js';
import { refFor, REF_STYLE_TEXT, refBias } from './refs.js';
import * as SERVER from './server.js';
import * as TV from './tv.js';
import * as WX from './weather.js';
import * as PRESSURE from './pressure.js';
import * as SALARIES from './salaries.js';

const $ = s => document.querySelector(s);
const oppIdFor = (g) => (g.M.userSide === 0 ? g.M.sides[1].club.id : g.M.sides[0].club.id);
const wait = ms => new Promise(r => setTimeout(r, ms));

export function installMatchUI(Game){

  Game.prototype.startMatch = async function(homeId, awayId, userSide, mode, fixture){
    // تصفير حالة التشغيل: لو ماتش قديم ساب paused أو busy معلّق، الماتش الجديد ما يتأثرش
    this.paused = false;
    this.overlay = false;
    this.busy = false;
    this._skipIntro = false;
    this._skipCountdown = false;
    // الموقوفين من الماتش اللي فات
    const myClubId = this.S.clubId;
    const disc = this.S.discipline || (this.S.discipline = {});
    const suspended = [];
    for (const name of Object.keys(disc)){
      const rec = disc[name];
      if (rec && rec.ban > 0 && (!rec.club || rec.club === myClubId)){
        suspended.push(name);
        rec.ban--;
        if (rec.ban <= 0 && !rec.yellow) delete disc[name];
        else if (rec.ban <= 0) rec.ban = 0;
      }
    }
    const isIntl = mode === 'intl' || mode === 'confed' || mode === 'host';
    if (isIntl && (!this.S.nationSquad || !this.S.nationSquad.length)) this.ensureNationSquad();
    const injured = isIntl ? [] : CAREER.injuredNames(this.S);
    const intlKnockout = isIntl && this.S.intl && this.S.intl.format === 'knockout';
    L.save(this.S);
    this.M = new Match({ homeId, awayId, userSide, suspended: isIntl ? [] : [...suspended, ...injured], needsWinner: mode === 'cup' || mode === 'friendly' || mode === 'world' || !!intlKnockout, squad: isIntl ? (this.S.nationSquad || null) : this.matchSquad() });
    this.M.difficulty = this.S.difficulty || 'normal';
    this.mode = mode;
    // لو اللاعب انسحب والماتش اتقفل في نص المقدمة، بنقف هنا ومش بنكمل كلام
    const startedMatch = this.M;
    const alive = () => !!this.M && this.M === startedMatch;
    this.needsWinner = mode === 'challenge' ? false : mode === 'cup' || mode === 'friendly' || mode === 'world' || !!intlKnockout || (mode === 'cont' && this.S.continental && this.S.continental.stage !== 'groups') || (mode === 'confed' && this.S.confed && this.S.confed.stage !== 'groups') || (mode === 'host' && this.S.hostCup && this.S.hostCup.stage !== 'groups');
    this.fixture = fixture;
    this.userSide = userSide;
    // تدريب الأسبوع بيتستهلك في أول ماتش بعده
    this._trainingNote = null;
    try {
      const tf = this.S.trainingFocus;
      if (tf && tf.unit && !isIntl){
        const effect = tf.unit === 'att' ? 'مهاجمينك داخلين الماتش أخطر من العادة'
          : tf.unit === 'mid' ? 'وسطك داخل الماتش ماسك الكورة أحسن من العادة'
          : 'خط دفاعك داخل الماتش مقفول أكتر من العادة';
        this._trainingNote = `تدريب الأسبوع: ${tf.label}. ${effect}، وده هيبان في قوة الفريق في الماتش.`;
        this.S.trainingFocus = null;
        L.save(this.S);
      }
    } catch(e){}
    this.saveMatch();
    this.paused = false;
    this.lastLines = [];
    try {
      const b = STAFF.matchBonus(this.S);
      if (b && b.note && b.note.length) this._staffNote = b.note.join('، ');
    } catch(e){}
    this._crowdMood = null;
    this._halfStudioDone = false;
    this._crowdSaid = {};
    this._derbySaid = false;
    await this.sound.unlock();
    this.sound.startCrowd();
    this.updateScoreline();
    const sc = document.querySelector('.small-choices'); if (sc) sc.hidden = false;
    this.show('match', { focus: false });
    $('#match-actions').innerHTML = '';
    if (suspended.length){
      await this.narr.say(`النهاردة من غير ${suspended.join(' و')}: موقوف من الماتش اللي فات، والبدلاء بياخدوا مكانهم.`);
    }
    if (injured.length){
      await this.narr.say(`وفي ${injured.length} مصابين مش هيلعبوا النهاردة: ${injured.map(n => `${n} ${CAREER.injuryText(this.S, n)}`).join('، و')}.`);
    }
    if (this._trainingNote) await this.narr.say(this._trainingNote);
    // المحلل بيقول نقطة ضعف الخصم قبل الماتش
    try {
      if (this.S.staff && this.S.staff.analyst){
        const oppId = this.M.sides[1 - userSide].club.id;
        const opp = CLUB_BY_ID[oppId];
        if (opp){
          const parts = [['att', 'هجومهم'], ['mid', 'وسطهم'], ['def', 'دفاعهم']].sort((a, b) => (opp[a[0]] || 70) - (opp[b[0]] || 70));
          const weakest = parts[0][1], strongest = parts[2][1];
          await this.narr.say(`تقرير المحلل: أضعف حاجة في ${opp.short} هي ${weakest}، وأقوى حاجة ${strongest}. العب على الضعف ده.`);
        }
      }
    } catch(e){}
    const unsettled = CAREER.unsettledNames(this.S);
    if (unsettled.length){
      await this.narr.say(`${unsettled.join(' و')} دماغه مش في الفريق ومستواه هينزل شوية النهاردة.`);
    }
    // المناسبات الكبيرة: حضور رؤساء الاتحادات
    try {
      const stage = (this.fixture && this.fixture.stage) || '';
      const isFinal = /النهائي/.test(String(stage)) ||
        (mode === 'cont' && this.S.continental && this.S.continental.stage === 'final') ||
        (mode === 'confed' && this.S.confed && this.S.confed.stage === 'final') ||
        (mode === 'host' && this.S.hostCup && this.S.hostCup.stage === 'final');
      if (isFinal) for (const l of STUDIO.occasionLines('final')) await this.narr.say(l);
    } catch(e){}
    const me = CLUB_BY_ID[this.S.clubId].name;
    const hc = CLUB_BY_ID[homeId], ac = CLUB_BY_ID[awayId];
    // فورم اللاعيبة: فورم فريقك بيأثر على قوته في الماتش (لاعب في فورمة وحشة بيلعب أضعف)
    try {
      const mine = [];
      for (const pl of (this.S.squad || []).slice(0, 11)){
        if (pl.form && pl.form.length) mine.push(pl.form.reduce((a, b) => a + b, 0) / pl.form.length);
      }
      const avg = mine.length ? mine.reduce((a, b) => a + b, 0) / mine.length : null;
      const mod = avg == null ? 0 : Math.max(-0.06, Math.min(0.06, (avg - 70) / 120));
      this.M.formMod = [0, 0];
      this.M.formMod[this.M.userSide] = mod;
    } catch(e){}
    // أول حاجة: نوقف أي كلام قديم من الشاشة اللي قبل الماتش، عشان البث يتسمع فورًا
    try { this.narr.stop(); this.narr.warmup(); } catch(e){}
    // البث أول حاجة: القناة والمعلق، قبل أي حاجة تانية
    try {
      TV.ensure(this.S);
      const tvEdition = (this.S.league && this.S.league.round) ? this.S.league.round : 0;
      const tvKey = this.mode === 'league' ? 'league' : this.mode === 'cup' ? 'cup' : this.mode === 'intl' ? 'intl'
        : this.mode === 'world' ? 'world' : this.mode === 'cont' ? 'cont' : this.mode === 'confed' ? 'confed'
        : this.mode === 'host' ? 'host' : this.mode === 'super' ? 'super' : 'league';
      this.tv = TV.pickFor(tvKey, tvEdition);
      this.tv.place = hc.stadium;
      try {
        const meClub = CLUB_BY_ID[this.S.clubId] || hc;
        const opClub = CLUB_BY_ID[this.M.userSide === 0 ? awayId : homeId] || ac;
        const rate = (c) => (c.att * 0.4 + c.mid * 0.35 + c.def * 0.25);
        this.tv.myRating = rate(meClub); this.tv.oppRating = rate(opClub);
        this.tv.isHome = this.M.userSide === 0;
        this.tv.weather = this.M.weather || null;
      } catch(e){}
      try { this.updateScoreline(); } catch(e){}
      await this.narr.say(TV.openingLines(this.tv)[0]);
      try { if (this.M && this.M.weather) await this.narr.say(WX.line(this.M.weather)); } catch(e){}
    } catch(e){}
    if (!alive()) return;
    await this.narr.say(`${hc.name}، ${hc.nick}، ضد ${ac.name}، ${ac.nick}. إنت بتلعب بـ${me}.`);
    // الملعب: لو الماتش بره أرضك (أو بره مصر) بنقولها صريح
    const iAmAway = userSide === 1;
    const myTeam = CLUB_BY_ID[this.S.clubId] || hc;
    const abroad = iAmAway && hc.city && myTeam && hc.city !== myTeam.city;
    if (!alive()) return;
    await this.narr.say(C.venue(hc.stadium, hc.city, iAmAway, abroad));
    // لوحة التوقعات: محللين بيتوقعوا النتيجة قبل الصافرة.
    // دي مش بتتخطى مع "اختصر المقدمة": القناة والتوقع بيتقالوا دايًا.
    try {
      if (this.tv){
        for (const l of TV.predictionLines(this.tv)) await this.narr.say(l);
        const hint = WX.punditHint(this.tv.weather);
        if (hint) await this.narr.say(hint);
        if (!this.S.tv.noted){ this.S.tv.noted = true; await this.narr.say(TV.disclaimerLine()); }
      }
    } catch(e){}
    // الحكم: نفس الحكم طول البطولة، وبيتغيّر مع بطولة جديدة
    const compKey = this.mode === 'league' && this.S.league ? `${this.S.league.name}:${this.S.league.startsAt}`
      : this.mode === 'cup' && this.S.cup ? `${this.S.cup.name}:${this.S.cup.startsAt}`
      : this.mode === 'intl' && this.S.intl ? `${this.S.intl.name}:${this.S.intl.startsAt}`
      : 'ودي';
    // اسم البطولة اللي بيتقال في الماتش — لكل نوع بطولة اسمه، ومفيش حاجة اسمها "ودي" غير الودية
    const compName = this.mode === 'league' && this.S.league ? this.S.league.name
      : this.mode === 'cup' && this.S.cup ? this.S.cup.name
      : this.mode === 'intl' && this.S.intl ? this.S.intl.name
      : this.mode === 'cont' ? (this.S.continental && this.S.continental.name) || 'كأس أبطال القارات'
      : this.mode === 'confed' ? (this.S.confed && this.S.confed.name) || 'كأس القارات'
      : this.mode === 'host' ? (this.S.hostCup && this.S.hostCup.name) || 'كأس مصر الدولية'
      : this.mode === 'world' ? (this.worldCompName || 'بطولة العالم للأندية')
      : this.mode === 'challenge' ? 'ماتش التحدي'
      : 'الماتش الودي';
    let ref = refFor(compKey);
    try {
      const sus = this.S.refSuspended;
      if (sus && sus.name === ref.name && (sus.until || 0) > Date.now()){
        // الحكم الموقوف ما بيديرش ماتشاتك لحد ما الإيقاف يخلص
        for (let i = 0; i < 12; i++){
          const cand = refFor(compKey + ':' + i);
          if (cand.name !== sus.name){ ref = cand; break; }
        }
        await this.narr.say(`الحكم ${sus.name} موقوف بقرار الاتحاد، فمش هيدير الماتش النهاردة. الحكم النهاردة ${ref.name}.`);
      }
    } catch(e){}
    if (!alive()) return;
    this.referee = ref;
    try { if (this.M) this.M.refBias = refBias(ref.name); } catch(e){ if (this.M) this.M.refBias = 0; }
    await this.narr.say(C.referee(ref.name, REF_STYLE_TEXT[ref.style] || 'متوازن', ref.note, compName));
    if (!alive()) return;
    await this.narr.say(C.buildUp(hc.stadium));
    if (!alive()) return;
    this.sound.crowdSwell(0.3, 2.5);
    // زرار يختصر المقدمة لو مش عايز يسمعها كلها
    this._skipIntro = false;
    this._skipCountdown = false;
    try {
      const box = $('#match-actions');
      if (box){
        box.innerHTML = '';
        const sk = document.createElement('button');
        sk.type = 'button'; sk.className = 'big secondary'; sk.textContent = 'اختصر المقدمة وابدأ';
        sk.addEventListener('click', () => { this._skipIntro = true; this._skipCountdown = true; });
        box.appendChild(sk);
      }
    } catch(e){}
    // طقس الماتش: النفق، بنداء الفريق، وقرعة العملة
    try {
      const meSide = this.M.sides[userSide], oppSide = this.M.sides[1 - userSide];
      const fullSheet = mode === 'cup' || mode === 'world' || mode === 'cont' || mode === 'confed' || mode === 'host' || (mode === 'intl' && !!intlKnockout);
      if (!this._skipIntro) for (const l of RITUAL.tunnelLines(hc.stadium)){ if (this._skipIntro) break; await this.narr.say(l); }
      const sheet = fullSheet ? RITUAL.teamSheetLines(me, meSide.xi) : RITUAL.shortSheetLines(me, meSide.xi);
      if (!this._skipIntro) for (const l of sheet){ if (this._skipIntro) break; await this.narr.say(l); }
      try { if (this.tv && !this._skipIntro) await this.narr.say(TV.kickoffLine(this.tv)); } catch(e){}
      const myCap = RITUAL.captainOf(meSide.xi), oppCap = RITUAL.captainOf(oppSide.xi);
      if (!this._skipIntro) for (const l of RITUAL.coinTossLines(this.referee ? this.referee.name : 'الحكم', myCap ? myCap.name : '', oppCap ? oppCap.name : '', Math.random() < 0.5)){ if (this._skipIntro) break; await this.narr.say(l); }
    } catch(e){}
    if (isIntl && this.S.nationSquad){
      const intro = INTL.squadIntroLines(this.S.nationSquad);
      for (const l of intro) await this.narr.say(l);
    }
    // كلمة اتحاد الخصم قبل الماتشات الدولية
    try {
      if (isIntl && this.M){
        const oppId = this.M.sides[1 - userSide].club.id;
        await this.narr.say(FED.opponentFedLine(oppId, INTL.nationName ? INTL.nationName(oppId) : oppId));
      }
    } catch(e){}
    if (this.S.league && this.mode !== 'intl'){
      const table = L.tableFor(this.S.league);
      const played = table.some(r => r.p > 0);
      const myPos = table.findIndex(r => r.id === this.S.clubId) + 1;
      const oppPos = table.findIndex(r => r.id === oppIdFor(this)) + 1;
      let kind = '';
      if (this.mode === 'cup') kind = 'cup';
      else if (played){
        if (myPos <= 2 && oppPos <= 2) kind = 'top';
        else if (Math.abs(myPos - oppPos) <= 1) kind = 'close';
        else if (myPos > 7 && oppPos <= 3) kind = 'underdog';
      }
      if (kind){
        const line = C.stakes(kind);
        if (line) await this.narr.say(line);
      }
      if (this.mode === 'league') await this.narr.say(`الجولة ${this.S.league.round} من ${this.S.league.totalRounds}.`);
    }
    const oppId = this.M.userSide === 0 ? awayId : homeId;
    const derby = isDerby(homeId, awayId);
    const oppClub = CLUB_BY_ID[oppId];
    const st = STYLE_TEXT[styleOf(oppId)] || STYLE_TEXT.balanced;
    await this.narr.say(C.scout(oppClub.name, st.name, st.note));
    if (oppClub.coach) await this.narr.say(C.coachIntro(oppClub.coach, oppClub.short, st.name), { pitch: 0.55, rate: Math.min(1.05, (this.S.rate || 1) * 0.9) });
    if (oppClub.identity) await this.narr.say(oppClub.identity);
    const star = starOf(oppId);
    if (star) await this.narr.say(`نجم ${oppClub.short}: ${star.name}. خد بالك منه.`);
    const stage = this.mode === 'cup' && this.fixture ? this.fixture.stage : null;
    if (stage === 'نصف النهائي'){
      await this.narr.say(C.cupSemiIntro(this.M.sides[this.M.userSide].club.short, oppClub.short));
    } else if (stage === 'النهائي'){
      const stadium = 'استاد النيل الأولمبي';
      this.sound.drum(12, 0.16);
      try { this.sound.setCrowdMood('hype'); } catch(e){}
      await this.narr.say(C.cupFinalIntro(stadium, this.M.sides[this.M.userSide].club.short, oppClub.short));
    }
    if (derby){
      this.sound.drum(10, 0.18);
      try { this.sound.setCrowdMood('hostile'); } catch(e){}
      await this.narr.say(C.derbyIntro(this.M.sides[this.M.userSide].club.short, oppClub.short));
      await this.narr.say(C.derbyStakes(oppClub.short));
    }
    if (this.S.league && this.mode === 'league'){
      const of = L.formFor(this.S.league, oppId, 5);
      const mf = L.formFor(this.S.league, this.S.clubId, 5);
      if (mf.length) await this.narr.say(`آخر ماتشاتك: ${L.formText(mf)}.`);
      if (of.length) await this.narr.say(`آخر ماتشات ${oppClub.short}: ${L.formText(of)}.`);
    }
    this.sound.whistle();
    // ماتش كأس: جرس وإعلان وعد تنازلي قبل الصافرة
    try {
      const isCupTie = mode === 'cup' || mode === 'world' || mode === 'cont' || mode === 'confed' || mode === 'host' || (mode === 'intl' && !!intlKnockout);
      if (isCupTie && !this._skipIntro){
        this._skipCountdown = false;
        try { this.sound.bell(); } catch(e){}
        await this.narr.say('جرس! ده ماتش كأس. اللي بيخسر هنا بيمشي، واللي بيكسب بيكمل.');
        const cupName = mode === 'cup' ? (this.S.cup && this.S.cup.name ? this.S.cup.name : 'الكأس')
          : mode === 'cont' ? CONT.CONT_NAME : mode === 'confed' ? CONFED.CONFED_NAME
          : mode === 'host' ? HOST.HOST_NAME : mode === 'world' ? (WORLD.compById(this.worldId) ? WORLD.compById(this.worldId).name : 'البطولة') : 'بطولة المنتخبات';
        await this.narr.say(`الماتش بتاع ${cupName} هيبدأ بعد نص دقيقة. خد نفسك، وسمّعني العد.`);
        const words = ['عشرة', 'تسعة', 'تمانية', 'سبعة', 'ستة', 'خمسة', 'أربعة', 'تلاتة', 'اتنين', 'واحد'];
        for (let i = 0; i < words.length; i++){
          if (this._skipCountdown) break;
          try { this.sound.tick ? this.sound.tick() : null; } catch(e){}
          await this.narr.say(words[i]);
          await new Promise(r => setTimeout(r, 850));
        }
        if (!this._skipCountdown) await this.narr.say('يلا بينا.');
      }
    } catch(e){}
    try { const bx = $('#match-actions'); if (bx && this._skipIntro) bx.innerHTML = ''; } catch(e){}
    try {
      await this.narr.say(ATM.stadiumAtmosphere(this.S.clubId));
      if (isDerby(this.M.sides[0].club.id, this.M.sides[1].club.id)) await this.narr.say(ATM.derbyAtmosphere(this.M.sides[0].club.short, this.M.sides[1].club.short));
      await this.narr.say(ATM.chantLine(this.S.clubId, 'kickoff'));
    } catch(e){}
    await this.narr.say('صافرة البداية!');
    this.loop();
  };

  // ---------- مصدر واحد للحقيقة ----------
  // أي زرار بيسأل "فيه ماتش شغال؟" لازم يسأل هنا، مش يقرا نسخة تانية.
  Game.prototype.currentMatch = function(){
    const m = this.M;
    if (m && !m.done) return m;
    return null;
  };

  // فريق البث: لو مش متسجل (ماتش مكمّل من حفظ قديم مثلًا) بنبنيه من الماتش الحالي
  Game.prototype.ensureTv = function(){
    const m = this.currentMatch();
    if (!m) return null;
    if (this.tv && this.tv.channel) return this.tv;
    try {
      const key = this.mode === 'league' ? 'league' : this.mode === 'cup' ? 'cup' : this.mode === 'intl' ? 'intl'
        : this.mode === 'world' ? 'world' : this.mode === 'cont' ? 'cont' : this.mode === 'confed' ? 'confed'
        : this.mode === 'host' ? 'host' : this.mode === 'super' ? 'super' : 'league';
      const ed = (this.S.league && this.S.league.round) ? this.S.league.round : 0;
      this.tv = TV.pickFor(key, ed);
      this.tv.place = m.sides[0].club ? m.sides[0].club.stadium : '';
      this.tv.weather = m.weather || null;
      this.tv.isHome = m.userSide === 0;
      const meClub = m.sides[m.userSide].club, opClub = m.sides[1 - m.userSide].club;
      const rate = (c) => (c.att * 0.4 + c.mid * 0.35 + c.def * 0.25);
      this.tv.myRating = rate(meClub); this.tv.oppRating = rate(opClub);
    } catch(e){ return null; }
    return this.tv;
  };

  // ---------- وضع المستمع: يسمع أي ماتش في الدوري من غير ما يديره ----------
  Game.prototype.watchFixture = async function(fx){
    if (!fx) return;
    this.watchMode = true;
    this.paused = false;
    this.overlay = false;
    this.busy = false;
    this._skipIntro = false;
    const M = new Match({ homeId: fx.home, awayId: fx.away, userSide: 0, needsWinner: false });
    M.difficulty = 'normal';
    this.M = M;
    this.mode = 'watch';
    this.userSide = 0;
    this.fixture = fx;
    this.lastLines = [];
    try { this.sound.unlock(); this.sound.startCrowd(); } catch(e){}
    this.show('match', { focus: false });
    // شاشة المستمع: مفيش أي أزرار إدارة، بس زرار واحد يخرج من البث
    try {
      const sc = document.querySelector('.small-choices'); if (sc) sc.hidden = true;
      const acts = $('#match-actions');
      if (acts){
        acts.innerHTML = '';
        const out = document.createElement('button');
        out.type = 'button'; out.className = 'big secondary'; out.id = 'btn-leave-watch';
        out.textContent = 'اطلع من البث (ماتشك ما بيتأثرش)';
        out.addEventListener('click', () => this.stopWatching());
        acts.appendChild(out);
      }
    } catch(e){}
    this.updateScoreline();
    try {
      await this.narr.say(`ده ماتش بتسمعه بس، مش ماتشك. ${M.homeName} ضد ${M.awayName}. مفيش قرارات ولا تبديلات ولا مسؤولية، إنت مستمع. تقدر تطلع في أي وقت من غير ما يحصل حاجة لفريقك.`);
      let tv = null;
      try { TV.ensure(this.S); tv = TV.pickFor('league', (this.S.league && this.S.league.round) || 0); this.tv = tv; } catch(e){}
      if (tv){
        try { await this.narr.say(TV.openingLines(tv)[0]); } catch(e){}
        try { for (const l of TV.predictionLines(tv)) await this.narr.say(l); } catch(e){}
      }
      const ref = refFor('watch:' + fx.home + ':' + fx.away);
      try { this.M.refBias = refBias(ref.name); } catch(e){ this.M.refBias = 0; }
      await this.narr.say(`الحكم ${ref.name}. يلا، الصافرة.`);
    } catch(e){}
    let guard = 0;
    let lastMinute = -1;
    let stalls = 0;
    while (this.M === M && !M.done && guard < 400){
      guard++;
      // النظام هو اللي بيلعب الفريقين: مفيش أي قرار بيستنى حد
      try { M.pending = null; } catch(e){}
      let r;
      try { r = M.next(); } catch(e){ break; }
      try { await this.playBeats(r.beats || []); } catch(e){}
      // لو المحرك طلب قرار، النظام بيقرر مكانه وبيلعب نتيجته
      let pends = 0;
      while (r && r.pending && pends < 6){
        pends++;
        const id = (r.pending.choices && r.pending.choices[0] && r.pending.choices[0].id) || 'continue';
        let rr = null;
        try { rr = M.choose(id); } catch(e){ rr = null; }
        try { if (rr && rr.beats && rr.beats.length) await this.playBeats(rr.beats); } catch(e){}
        if (rr && rr.pending) r = rr;
        else { r = null; }
      }
      try { this.updateScoreline(); } catch(e){}
      if (this.M !== M) return;      // خرج من البث
      // حارس التقدّم: لو الدقيقة واقفة، بنزق الماتش للأمام بدل ما يعلّق
      const min = M.minute;
      if (min === lastMinute){ stalls++; } else { stalls = 0; lastMinute = min; }
      if (stalls >= 8){
        stalls = 0;
        try { M.pending = null; M._clock && M._clock(); } catch(e){}
      }
      await wait(120);
    }
    try {
      await this.narr.say(`خلص الماتش. ${M.homeName} ${M.score[0]} مقابل ${M.score[1]} ${M.awayName}.`);
      const mom = M.manOfTheMatch();
      if (mom) await this.narr.say(`أحسن لاعب في الماتش: ${mom.name} من ${M.sides[M.userSide].club.short}.`);
    } catch(e){}
    // النتيجة بتتسجل في الدوري زي أي ماتش عادية
    try {
      const lg = this.S.league;
      if (lg && fx.hs === null){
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
        L.save(this.S);
        try { await this.narr.say('النتيجة اتسجلت في جدول الدوري زي أي ماتش عادية.'); } catch(e){}
      }
    } catch(e){}
    this.watchMode = false;
    this.M = null;
    this.tv = null;
    try { const sc = document.querySelector('.small-choices'); if (sc) sc.hidden = false; } catch(e){}
    try { const acts = $('#match-actions'); if (acts) acts.innerHTML = ''; } catch(e){}
    try { this.sound.stopCrowd && this.sound.stopCrowd(); } catch(e){}
    this.show('home', { focus: true });
    try { this.renderHome(); } catch(e){}
  };

  Game.prototype.stopWatching = function(){
    if (!this.watchMode) return;
    this.watchMode = false;
    this.M = null;
    try { const sc = document.querySelector('.small-choices'); if (sc) sc.hidden = false; } catch(e){}
    try { const acts = $('#match-actions'); if (acts) acts.innerHTML = ''; } catch(e){}
    try { this.narr.stop(); } catch(e){}
    try { this.sound.stopCrowd && this.sound.stopCrowd(); } catch(e){}
    this.show('home', { focus: true });
    try { this.renderHome(); } catch(e){}
    try { this.narr.say('خرجت من البث. ماتشك وفريقك زي ما هما، مفيش حاجة اتغيرت.'); } catch(e){}
  };

  Game.prototype.matchSquad = function(){
    const sq = CAREER.ensurePlayers(this.S);
    const un = CAREER.unsettledNames(this.S);
    const benchList = this.S.benched || [];
    let bonus = { att: 0, mid: 0, def: 0, injury: 0, note: [] };
    try { bonus = STAFF.matchBonus(this.S); } catch(e){}
    return sq.map(p => {
      let r = CAREER.effectiveRating(p);
      if (un.includes(p.name)) r = Math.max(40, r - 6);
      try { r += DISC.ratingBonus(this.S, p.name); } catch(e){}
      if (p.role === 'ATT') r += bonus.att;
      else if (p.role === 'MID') r += bonus.mid;
      else r += bonus.def;
      if (this.S.trainingBoost) r += this.S.trainingBoost;         // تدريب إضافي
      // تدريب الأسبوع: بيزوّد الوحدة اللي اتدربت بس، في الماتش اللي بعديه
      const tf = this.S.trainingFocus;
      if (tf && tf.unit){
        const unitRole = tf.unit === 'att' ? 'ATT' : tf.unit === 'mid' ? 'MID' : null;
        if (unitRole ? p.role === unitRole : (p.role === 'DEF' || p.role === 'GK')) r += 2.5;
      }
      const sb = this.S.studioBoost;
      if (sb && Date.now() - (sb.when || 0) < 3 * 60 * 60 * 1000){
        if (p.role === 'ATT') r += (sb.att || 0) * 1.5;
        else if (p.role !== 'MID') r += (sb.def || 0) * 1.5;
      }
      try { r += PLAYERS.formModifier(p) + PLAYERS.fitnessModifier(p); } catch(e){}
      if (this.S.restFlag) r += 1;                                 // لاعبين مرتاحين
      if (this.S.matchEffect === 'closed') r -= 2;                 // من غير جمهور
      if (this.S.matchEffect === 'pressure') r -= 1.5;             // اللاعيبة تحت ضغط المجلس
      if (benchList.includes(p.name)) r = Math.max(40, r - 25);   // مستبعد بقرار المدرب
      return { ...p, rating: Math.max(40, Math.round(r)) };
    });
  };

  Game.prototype.saveMatch = function(){
    if (!this.M){ this.S.match = null; L.save(this.S); return; }
    this.S.match = {
      mode: this.mode,
      userSide: this.M.userSide,
      fixture: this.fixture ? { home: this.fixture.home, away: this.fixture.away, round: this.fixture.round || null, stage: this.fixture.stage || null } : null,
      state: this.M.toJSON()
    };
    L.save(this.S);
  };

  Game.prototype.resumeMatch = function(){
    const saved = this.S.match;
    if (!saved || !saved.state){ this.renderHome(); return; }
    const m = Match.fromJSON(saved.state);
    if (!m){ this.S.match = null; L.save(this.S); this.renderHome(); return; }
    this.M = m;
    this.mode = saved.mode || 'friendly';
    this.paused = false;
    this.overlay = false;
    this.userSide = m.userSide;
    // رجّع الماتش للبطولة لو كان تابع لها
    this.fixture = null;
    if (saved.fixture && this.mode === 'league' && this.S.league){
      this.fixture = this.S.league.fixtures.find(f => f.round === saved.fixture.round && f.home === saved.fixture.home && f.away === saved.fixture.away) || null;
    } else if (saved.fixture && this.mode === 'intl' && this.S.intl){
      const intl = this.S.intl;
      this.fixture = intl.format === 'knockout'
        ? (intl.ties.find(t => t.stage === saved.fixture.stage && t.home === saved.fixture.home && t.away === saved.fixture.away) || null)
        : (intl.fixtures.find(f => f.round === saved.fixture.round && f.home === saved.fixture.home && f.away === saved.fixture.away) || null);
    } else if (saved.fixture && this.mode === 'cup' && this.S.cup){
      this.fixture = this.S.cup.ties.find(t => t.stage === saved.fixture.stage && t.home === saved.fixture.home && t.away === saved.fixture.away) || null;
    }
    this.sound.unlock();
    this.sound.startCrowd();
    this.paused = false; this.overlay = false; this.busy = false;
    try { this.ensureTv(); } catch(e){}
    this.updateScoreline();
    const sc = document.querySelector('.small-choices'); if (sc) sc.hidden = false;
    this.show('match', { focus: false });
    this._crowdMood = null; this._crowdSaid = {};
    this.narr.say(`كمّلنا الماتش من الدقيقة ${m.minute}. النتيجة ${m.homeName} ${m.score[0]} مقابل ${m.score[1]} ${m.awayName}.`);
    if (m.pending) this.renderActions(m.pending);
    else this.loop();
  };

  Game.prototype.updateScoreline = function(){
    if (!this.M) return;
    const m = this.M;
    const tvName = this.tv && this.tv.channel ? ` — ${this.tv.channel.name}` : '';
    $('#match-teams').textContent = `${m.homeName} ${m.score[0]} — ${m.score[1]} ${m.awayName} (الدقيقة ${m.minute})${tvName}`;
  };

  // مزاج الجمهور بيتغيّر مع النتيجة والدقايق
  Game.prototype.updateCrowdMood = function(){
    if (!this.M) return;
    const m = this.M, me = m.userSide;
    const diff = m.score[me] - m.score[1 - me];
    const late = m.minute >= 75;
    const derby = isDerby(m.sides[0].club.id, m.sides[1].club.id);
    let mood = derby ? 'hostile' : 'calm';
    if (late && Math.abs(diff) <= 1) mood = diff < 0 ? 'push' : diff > 0 ? 'nervous' : 'hype';
    else if (Math.abs(diff) >= 2) mood = diff > 0 ? 'hype' : 'quiet';
    if (mood === this._crowdMood) return;
    this._crowdMood = mood;
    try { this.sound.setCrowdMood(mood); } catch(e){}
    if (mood === 'push' || mood === 'nervous' || mood === 'hype'){
      if (!this._crowdSaid) this._crowdSaid = {};
      if (!this._crowdSaid[mood]){
        this._crowdSaid[mood] = true;
        const line = C.crowdMoodLine(mood, this.M.sides[me].club.short);
        if (line) this.narr.say(line);
      }
    }
  };

  Game.prototype.playBeats = async function(beats){
    for (const b of (beats || [])){
      // في وضع المستمع بنقول نهاية الماتش بنفسنا، مش بنسيب سطر المحرك
      if (this.watchMode && b && typeof b.line === 'string' && /^خلص الماتش/.test(b.line)) continue;
      if (b.pause) await wait(b.pause);
      if (b.sound && typeof this.sound[b.sound] === 'function'){ try { this.sound[b.sound](b.soundArg); } catch(e){} }
      // صوت مجسم: التسديدة والصفارة والهدف ليهم مكان في الملعب
      try {
        const pan = typeof b.pan === 'number' ? b.pan : (this.M && this.M.possession === this.M.userSide ? 0.55 : -0.55);
        if (b.sound === 'kick') this.sound.play3d('shot', pan);
        else if (b.sound === 'whistle') this.sound.play3d('whistle', 0);
        else if (b.sound === 'goal') this.sound.play3d('goal', 0);
        else if (b.sound === 'pass') this.sound.play3d('pass', pan);
      } catch(e){}
      if (b.line){
        this.lastLines = this.lastLines.concat(b.line).slice(-3);
        $('#match-last').textContent = b.line;
        this.updateScoreline();
        this.sound.duckStart();
        // شبكة أمان: لو الكلام اتقطع، الصوت ما يفضلش مكتوم
        const unduck = setTimeout(() => { try { this.sound.duckEnd(); } catch(e){} }, 12000);
        const voice = { remember: false };
        if (b.who === 'coach'){ voice.pitch = 0.72; voice.rate = Math.min(1.05, (this.S.rate || 1) * 0.95); }
        else if (b.who === 'captain'){ voice.pitch = 0.82; voice.rate = Math.min(1.1, (this.S.rate || 1) * 1.0); }
        else if (b.who === 'rival'){ voice.pitch = 0.55; voice.rate = Math.min(1.05, (this.S.rate || 1) * 0.9); }
        try {
          await this.narr.say(b.line, voice);
          if (b.ring) await wait(b.ring);
          // أرقام اللاعب معاك: أهداف بالموسم، وأول هدف
          if (b.tone === 'goal' && b.mine && b.scorer){
            const prior = ((this.S.scorers || {})[b.scorer] || {}).goals || 0;
            const inMatch = (this.M && this.M.goalCount && this.M.goalCount[b.scorer]) || 0;
            const total = prior + inMatch;
            if (total > 0 && total % 10 === 0) await this.narr.say(`وده هدفه رقم ${total} معاك.`);
            else if (total === 1) await this.narr.say(`وده أول هدف ليه معاك.`);
          }
        } finally {
          clearTimeout(unduck);
          try { this.sound.duckEnd(); } catch(e){}
        }
      }
    }
  };

  Game.prototype.loop = async function(){
    if (this.busy) return;
    this.busy = true;
    while (this.M && !this.M.done && !this.paused && !this.overlay){
      const r = this.M.next();
      await this.playBeats(r.beats);
      this.updateCrowdMood();
      try { this.sayMomentum(); } catch(e){}
      // الخصم بيطلب مراجعة على هدفك أحيانًا
      try {
        const m = this.M;
        if (m && !this._oppReviewDone && m.score[m.userSide] > (this._myScoreSeen || 0) && Math.random() < 0.45){
          this._oppReviewDone = true;
          const lines = m.opponentReview(m.userSide);
          if (lines && lines.length) await this.playBeats([{ line: lines[0], sound: 'whistle' }].concat(lines.slice(1).map(l => ({ line: l }))));
        }
        if (m) this._myScoreSeen = m.score[m.userSide];
      } catch(e){}
      if (isDerby(this.M.sides[0].club.id, this.M.sides[1].club.id) && this.M.minute >= 70 && !this._derbySaid){
        this._derbySaid = true;
        const me = this.M.userSide;
        const winning = this.M.score[me] > this.M.score[1 - me];
        this.narr.say(C.derbyLine(this.M.sides[me].club.short, this.M.sides[1 - me].club.short, winning));
      }
      this.updateScoreline();
      this.saveMatch();
      // حارس الصوت: لو المتصفح علّق الصوت، بنفكّه في أول فرصة
      try { if (!this._lastAudioCheck || Date.now() - this._lastAudioCheck > 4000){ this._lastAudioCheck = Date.now(); this.sound.ready(); } } catch(e){}
      if (this.M.done) break;
      if (this.overlay){ this.busy = false; this.pending = r.pending || null; return; }
      // الاستوديو بين الشوطين بيشتغل قبل أي حاجة تانية في نص الوقت
      if (r.halftime && !this._halfStudioDone){
        this._halfStudioDone = true;
        await this.halftimeStudio();
      }
      if (r.pending){ this.busy = false; this.renderActions(r.pending); return; }
      if (r.halftime){
        this.busy = false;
        this.renderChoices([{ id: 'continue', label: 'ابدأ الشوط التاني' }], 'وقفة بين الشوطين.');
        return;
      }
      await wait(350);
    }
    this.busy = false;
    if (this.M && this.M.done) await this.finishMatch();
  };

  Game.prototype.renderChoices = function(choices, prompt){
    const box = $('#match-actions');
    box.innerHTML = '';
    this.pending = { choices };
    choices.forEach(c => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'big'; b.textContent = c.label;
      b.addEventListener('click', () => this.resolve(c.id));
      box.appendChild(b);
    });
    const first = box.querySelector('button');
    if (first) first.focus();
    if (prompt) this.narr.say(prompt);
  };

  Game.prototype.renderActions = function(pending){
    this.pending = pending;
    try { this.sound.turnCue(); } catch(e){}
    const box = $('#match-actions');
    box.innerHTML = '';
    pending.choices.forEach(c => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'big'; b.textContent = c.label;
      b.addEventListener('click', () => this.resolve(c.id));
      box.appendChild(b);
    });
    const first = box.querySelector('button');
    if (first) first.focus();
    {
      const labels = pending.choices.map(c => c.label).join('، ولا ');
      this.narr.say('قرارك: ' + labels + '؟');
    }
  };

  Game.prototype.resolve = async function(id){
    if (!this.M) return;
    const box = $('#match-actions');
    box.innerHTML = '';
    this.pending = null;
    if (id === 'continue'){ this.loop(); return; }
    if (id === 'back-to-match'){ this.afterOverlay(); return; }
    const pend = this.pending;
    const r = this.M.choose(id);
    if (pend && pend.type === 'injury' && this.S.clubId){
      const n = CAREER.addInjury(this.S, pend.player, this.S.clubId, 1 + Math.floor(Math.random() * 3));
      L.save(this.S);
      this.narr.say(`${pend.player} اتصاب، وهيفضل بره ${n} ${n === 1 ? 'جولة' : 'جولات'}.`);
    }
    await this.playBeats(r.beats);
    this.updateScoreline();
    this.saveMatch();
    if (r.openLineup){ this.showLineup(); return; }
    if (r.pending){ this.renderActions(r.pending); return; }
    this.loop();
  };

  Game.prototype.afterOverlay = function(){
    this.overlay = false;
    this.paused = false;
    if (this.pending) this.renderActions(this.pending);
    else this.loop();
  };

  Game.prototype.togglePause = function(){
    if (!this.M) return;
    if (this.paused){
      this.paused = false;
      this.narr.say('بنكمل.');
      if (this.pending) this.renderActions(this.pending); else this.loop();
      return;
    }
    this.paused = true;
    this.narr.stop();
    const box = $('#match-actions');
    box.innerHTML = '';
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'big'; b.textContent = 'كمّل اللعب';
    b.addEventListener('click', () => this.togglePause());
    box.appendChild(b);
    b.focus();
    this.narr.say('وقفت اللعب. دوس كمّل لما تكون جاهز.');
  };

  Game.prototype.showEvents = function(){
    if (!this.M) return;
    this.overlay = true; this.paused = true;
    const box = $('#match-actions');
    box.innerHTML = '';
    const h = document.createElement('h3'); h.textContent = 'أحداث الماتش'; box.appendChild(h);
    if (!this.M.events.length){
      const p = document.createElement('p'); p.textContent = 'لسه مفيش أحداث. النتيجة سلبية.'; box.appendChild(p);
    } else {
      const ul = document.createElement('ul'); ul.className = 'plain';
      this.M.events.slice().reverse().forEach(e => {
        const li = document.createElement('li'); li.textContent = e.text; ul.appendChild(li);
      });
      box.appendChild(ul);
    }
    const back = document.createElement('button');
    back.type = 'button'; back.className = 'big secondary'; back.textContent = 'رجوع للماتش';
    back.addEventListener('click', () => this.resolve('back-to-match'));
    box.appendChild(back); back.focus();
    this.narr.say('أحداث الماتش على الشاشة.');
  };

  // الموميمنتم: لما اللعب يتحوّل معاك أو عليك، التعليق يقولها
  Game.prototype._varyMom = function(key, arr){
    if (!this._momUsed) this._momUsed = {};
    const used = this._momUsed[key] || (this._momUsed[key] = new Set());
    let pool = arr.filter(x => !used.has(x));
    if (!pool.length){ used.clear(); pool = arr.slice(); }
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    used.add(chosen);
    return chosen;
  };

  Game.prototype.sayMomentum = function(){
    const m = this.M;
    if (!m) return;
    if (!this._momSaid) this._momSaid = { up: false, down: false };
    const mom = m.momentum || 0;
    if (mom >= 25 && !this._momSaid.up){
      this._momSaid.up = true; this._momSaid.down = false;
      this.narr.say(this._varyMom('up', [
        'اللعب بقى ماسك معاك. الجمهور حاسس بيها، والخصم بقى بيدافع.',
        'ال momentum معاك دلوقتي. الفريق بقى أخطر، والخصم بيتراجع.',
        'إنت اللي ماسك الماتش دلوقتي، والفرص بتيجي ورا بعضها.'
      ]));
    } else if (mom <= -25 && !this._momSaid.down){
      this._momSaid.down = true; this._momSaid.up = false;
      this.narr.say(this._varyMom('down', [
        'اللعب ماسك مع الخصم. محتاج تهدّي اللعب وتوقف النزيف.',
        'الخصم بقى هو اللي ماسك اللعب، ومحتاج تقفل المساحات.',
        'ال momentum راح للخصم. وقّف الكورة شوية وارجع للتنظيم.'
      ]));
    } else if (Math.abs(mom) < 10 && (this._momSaid.up || this._momSaid.down)){
      this._momSaid.up = false; this._momSaid.down = false;
      this.narr.say(this._varyMom('even', [
        'الماتش رجع متوازن، ومفيش حد ماسك اللعب دلوقتي.',
        'اللعب اتوازن تاني، والكرة بقت في النص.',
        'مفيش فريق ماسك اللعب دلوقتي، والماتش مفتوح.'
      ]));
    }
  };

  Game.prototype.sayStatus = function(){
    if (!this.currentMatch()){ this.sayNow(['مفيش ماتش شغال دلوقتي.']); return; }
    const oppId = this.M.userSide === 0 ? this.M.sides[1].club.id : this.M.sides[0].club.id;
    const st = STYLE_TEXT[styleOf(oppId)] || STYLE_TEXT.balanced;
    let line = statusLine(this.M.summary()) + ` الخصم بيلعب ${st.name}.`;
    // المدرب الأعمى مش شايف الكروت ولا اللياقة ولا التبديلات: الحالة لازم تقولهم
    try {
      const me = this.M.sides[this.M.userSide];
      const them = this.M.sides[1 - this.M.userSide];
      const myYellows = {};
      for (const y of (me.yellows || [])) myYellows[y.player] = (myYellows[y.player] || 0) + 1;
      const onYellow = Object.keys(myYellows).filter(n => myYellows[n] === 1 && (me.xi || []).some(p => p.name === n));
      if (onYellow.length) line += onYellow.length === 1 ? ` وفي ${onYellow[0]} عليه إنذار، كارت تاني ويطرد.` : ` وفي ${onYellow.length} عليهم إنذار: ${onYellow.join(' و')}.`;
      const reds = (me.reds || []).length;
      if (reds) line += ` وناقص ${reds} ${reds === 1 ? 'لاعب' : 'لاعيبين'} بالطرد.`;
      const tired = (me.xi || []).filter(p => (p.stamina || 100) < 55).sort((a, b) => a.stamina - b.stamina).slice(0, 2);
      if (tired.length) line += tired.length === 1
        ? ` و${tired[0].name} تعبان، لياقته ${Math.round(tired[0].stamina)} من 100.`
        : ` و${tired[0].name} و${tired[1].name} تعبانين، لياقتهم ${Math.round(tired[0].stamina)} و${Math.round(tired[1].stamina)} من 100.`;
      const oppYellows = {};
      for (const y of (them.yellows || [])) oppYellows[y.player] = (oppYellows[y.player] || 0) + 1;
      const oppOnYellow = Object.keys(oppYellows).filter(n => oppYellows[n] === 1);
      if (oppOnYellow.length) line += ` وعلى ${oppOnYellow[0]} من الخصم إنذار، ممكن تستفيد من ده.`;
      const left = 3 - (me.subs || 0);
      line += left > 0 ? ` وفاضل لك ${left} ${left === 1 ? 'تبديل' : 'تبديلات'}.` : ' وخلصت التبديلات التلاتة.';
    } catch(e){}
    try {
      if (this.tv) line += ` البث على ${this.tv.channel.name}، ومعاك ${this.tv.commentator.name}.`;
      if (this.M.weather) line += ` والجو ${this.M.weather.name}.`;
      line += ` وخطتك ${this.M.tactic === 'press' ? 'ضغط عالي' : this.M.tactic === 'park' ? 'قافل ورا' : this.M.tactic === 'long' ? 'كورة طويلة' : 'متوازنة'}.`;
      const mom = this.M.momentum || 0;
      line += mom >= 25 ? ' واللعب ماسك معاك.' : mom <= -25 ? ' واللعب ماسك مع الخصم.' : ' واللعب متوازي.';
    } catch(e){}
    $('#match-last').textContent = line;
    this.narr.say(line);
  };

  // الخطة والجو: تغيير أسلوب اللعب في نص الماتش، والجو اللي بيتأثر بيه الماتش
  // طلب مراجعة من الفار في نص الماتش: بيتقال المراجعة والقرار
  // البث والتوقعات عند الطلب: أي وقت، من غير ما نغيّر حالة الماتش
  Game.prototype.sayBroadcast = function(){
    const m = this.currentMatch();
    const tv = m ? this.ensureTv() : null;
    if (!m || !tv || !tv.channel){
      this.sayNow(['مفيش ماتش شغال دلوقتي. البث بيتقال جوه الماتش.']);
      return;
    }
    const wasPaused = this.paused;
    this.paused = true;
    let resumed = false;
    const finish = () => {
      if (resumed) return;
      resumed = true;
      if (!wasPaused && this.M && !this.M.done){ this.paused = false; this.loop(); }
    };
    // شبكة أمان: لو الكلام اتقطع أو الوعد ما رجعش، الماتش يكمّل بعد 15 ثانية بالكتير
    setTimeout(finish, 15000);
    try { this.narr.stop(); } catch(e){}
    const ctx = Object.assign({}, tv, { weather: (this.M && this.M.weather) || tv.weather || null });
    const lines = TV.onDemandLines(ctx);
    const pr = this.narr.say(lines);
    if (pr && pr.then) pr.then(finish).catch(finish); else finish();
  };

  // قرارات الحكم: أي وقت في الماتش
  Game.prototype.sayDecisions = function(){
    const m = this.currentMatch();
    if (!m){ this.sayNow(['مفيش ماتش شغال دلوقتي.']); return; }
    const lines = m.decisionLog();
    if (!lines.length){ this.sayNow(['مفيش قرارات لسه في الماتش.']); return; }
    this.sayNow(['قرارات الحكم في الماتش:'].concat(lines));
  };

  Game.prototype.requestVarReview = function(){
    const m = this.currentMatch();
    if (!m){ this.sayNow(['مفيش ماتش شغال دلوقتي.']); return; }
    // المراجعة لازم تتسمع على طول: بنوقف اللعب والكلام، بنقول المراجعة والقرار، وبعدين نكمّل
    const wasPaused = this.paused;
    this.paused = true;
    let resumed = false;
    try { this.narr.stop(); } catch(e){}
    const r = m.requestReview(m.userSide);
    const lines = r.ok ? r.lines : [r.text];
    try { this.sound.whistle && this.sound.whistle(0.35); } catch(e){}
    try { this.sound.play3d && this.sound.play3d('whistle', 0); } catch(e){}
    const finish = () => {
      if (resumed) return;
      resumed = true;
      this.updateScoreline();
      try { this.saveMatch(); } catch(e){}
      if (!wasPaused && this.M && !this.M.done){ this.paused = false; this.loop(); }
    };
    setTimeout(finish, 15000);
    const pr = this.narr.say(lines);
    if (pr && pr.then) pr.then(finish).catch(finish); else finish();
  };

  Game.prototype.showTactic = function(){
    const m = this.currentMatch();
    if (!m){ this.sayNow(['مفيش ماتش شغال دلوقتي.']); return; }
    this.overlay = true; this.paused = true;
    const box = $('#match-actions');
    box.innerHTML = '';
    const h = document.createElement('h3'); h.textContent = 'الخطة والجو'; box.appendChild(h);
    const w = m.weather || { name: 'جو صافي', note: '' };
    const p1 = document.createElement('p'); p1.textContent = `الجو: ${w.name} — ${w.note}.`; box.appendChild(p1);
    const pMom = document.createElement('p');
    const momNow = m.momentum || 0;
    pMom.textContent = momNow >= 25 ? 'اللعب ماسك معاك دلوقتي.' : momNow <= -25 ? 'اللعب ماسك مع الخصم دلوقتي.' : 'اللعب متوازي دلوقتي.';
    box.appendChild(pMom);
    const p2 = document.createElement('p'); p2.textContent = `خطتك دلوقتي: ${m.tactic === 'press' ? 'ضغط عالي' : m.tactic === 'park' ? 'قافل ورا' : m.tactic === 'long' ? 'كورة طويلة' : 'متوازن'}.`; box.appendChild(p2);
    const mk = (id, label, note) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'big';
      b.textContent = label;
      b.addEventListener('click', () => {
        m.tactic = id;
        this.sound.whistle && this.sound.whistle(0.4);
        this.narr.say(note);
        this.overlay = false; this.paused = false;
        box.innerHTML = '';
        this.show('match', { focus: false });
        if (m.pending) this.renderActions(m.pending); else this.loop();
      });
      box.appendChild(b);
    };
    mk('press', 'اضغط عالي', 'ضغط عالي. هتكسب الكورة بدري، بس لياقتك هتنزل أسرع، والمساحات هتفتح وراك.');
    mk('park', 'اقفل ورا', 'قافل ورا. الدفاع هيبقى حديد، والهجوم هيقل، وممكن تسيب الخصم يشتغل بالكورة.');
    mk('long', 'كورة طويلة', 'كورة طويلة ورا الدفاع. هتقل السيطرة في الوسط، بس هتوصلك لهجمات مرتدة.');
    mk('balanced', 'متوازن', 'رجعت للخطة المتوازنة. الفريق بيلعب على حسب الماتش.');
    const back = document.createElement('button');
    back.type = 'button'; back.className = 'big secondary'; back.textContent = 'رجوع للماتش';
    back.addEventListener('click', () => {
      this.overlay = false; this.paused = false; box.innerHTML = '';
      this.show('match', { focus: false });
      if (m.pending) this.renderActions(m.pending); else this.loop();
    });
    box.appendChild(back);
    back.focus();
    this.narr.say(`الخطة والجو. الجو النهاردة ${w.name}. اختار أسلوبك، والتغيير بيمشي على طول.`);
  };

  Game.prototype.showLineup = function(){
    if (!this.M) return;
    this.overlay = true; this.paused = true;
    const s = this.M.sides[this.M.userSide];
    const box = $('#match-actions');
    box.innerHTML = '';
    const h = document.createElement('h3'); h.textContent = 'التشكيل'; box.appendChild(h);
    const ul = document.createElement('ul'); ul.className = 'plain';
    s.xi.forEach(p => {
      const li = document.createElement('li');
      li.textContent = `${p.name} — ${p.roleLabel} — لياقة ${Math.round(p.stamina)}`;
      ul.appendChild(li);
    });
    box.appendChild(ul);
    if (s.subs < 3){
      const subH = document.createElement('h3'); subH.textContent = 'تبديل (فاضل ' + (3 - s.subs) + ')'; box.appendChild(subH);
      s.xi.filter(p => p.role !== 'GK').forEach(p => {
        const b = document.createElement('button');
        b.type = 'button'; b.textContent = 'بدّل ' + p.name;
        b.addEventListener('click', () => this.pickBench(p.name));
        box.appendChild(b);
      });
    } else {
      const p = document.createElement('p'); p.textContent = 'خلصت التبديلات التلاتة.'; box.appendChild(p);
    }
    const back = document.createElement('button');
    back.type = 'button'; back.className = 'big secondary'; back.textContent = 'رجوع للماتش';
    back.addEventListener('click', () => this.resolve('back-to-match'));
    box.appendChild(back);
    back.focus();
    this.narr.say('التشكيل. تقدر تبدّل أي لاعب غير الحارس.');
  };

  Game.prototype.pickBench = function(outName){
    const s = this.M.sides[this.M.userSide];
    const box = $('#match-actions');
    box.innerHTML = '';
    const h = document.createElement('h3'); h.textContent = 'مين يدخل مكان ' + outName + '؟'; box.appendChild(h);
    s.bench.forEach(p => {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = `${p.name} — ${p.roleLabel} — تقييم ${p.rating}`;
      b.addEventListener('click', () => {
        const r = this.M.substitute(outName, p.name);
        this.sound.sub();
        this.narr.say(r.msg);
        this.showLineup();
      });
      box.appendChild(b);
    });
    const back = document.createElement('button');
    back.type = 'button'; back.className = 'big secondary'; back.textContent = 'رجوع';
    back.addEventListener('click', () => this.showLineup());
    box.appendChild(back);
    const first = box.querySelector('button'); if (first) first.focus();
  };

  Game.prototype.quitMatch = async function(){
    if (this.watchMode){ this.stopWatching(); return; }
    if (!this.M) return;
    this.overlay = false; this.paused = false;
    const m = this.M;
    let sh = m.score[0], sa = m.score[1];
    const me = m.userSide;
    let counted = false;
    let line = '';
    if (this.mode === 'league' && this.fixture){
      const round = this.S.league.round;
      this.fixture.hs = sh; this.fixture.as = sa;
      L.finishRound(this.S.league, this.S.clubId);
      this.pushEvent(`الجولة ${round} (انسحاب): ${m.homeName} ${sh} - ${sa} ${m.awayName}`);
      counted = true;
      line = `خرجت من الماتش، والنتيجة اتحسبت زي ما هي: ${m.homeName} ${sh} مقابل ${sa} ${m.awayName}. الماتش خلص خلاص ومينفعش يتلعب تاني.`;
    } else if (this.mode === 'intl' && this.fixture){
      const intl = this.S.intl;
      this.fixture.hs = sh; this.fixture.as = sa;
      if (intl && intl.format === 'knockout'){
        const level = sh === sa;
        this.fixture.winner = level ? (me === 0 ? this.fixture.away : this.fixture.home) : (sh > sa ? this.fixture.home : this.fixture.away);
      }
      try { FED.reactToResult(this.S, sh > sa, true).forEach(l => this.pushEvent(l)); } catch(e){}
      if (intl && intl.format === 'league') intl.round++;
      if (intl && intl.format === 'single') intl.done = true;
      this.pushEvent(`${intl ? intl.name : 'منتخب'} (انسحاب): ${m.homeName} ${sh} - ${sa} ${m.awayName}`);
      counted = true;
      line = `خرجت من ماتش المنتخب، والنتيجة اتحسبت زي ما هي: ${m.homeName} ${sh} مقابل ${sa} ${m.awayName}. الماتش خلص ومينفعش يتلعب تاني.`;
    } else if (this.mode === 'cup' && this.fixture){
      // الانسحاب في الكأس: لو متعادل، الخصم هو اللي بيكمل
      this.fixture.hs = sh; this.fixture.as = sa;
      const level = sh === sa;
      this.fixture.winner = level ? (me === 0 ? this.fixture.away : this.fixture.home)
        : (sh > sa ? this.fixture.home : this.fixture.away);
      L.advanceCup(this.S.cup, this.S.clubId);
      this.pushEvent(`كأس (انسحاب): ${m.homeName} ${sh} - ${sa} ${m.awayName}`);
      counted = true;
      line = level
        ? `خرجت والنتيجة متعادلة، والانسحاب بيتحسب للخصم. ${m.homeName} ${sh} مقابل ${sa} ${m.awayName}، والخصم كمل. الماتش خلص ومينفعش يتلعب تاني.`
        : `خرجت من الماتش، والنتيجة اتحسبت زي ما هي: ${m.homeName} ${sh} مقابل ${sa} ${m.awayName}. الماتش خلص خلاص ومينفعش يتلعب تاني.`;
    } else if (this.mode === 'world' && this.fixture && this.worldId){
      // الانسحاب في البطولات اللي بتلف: لو متعادل، الخصم بيكمل
      const level = sh === sa;
      const pensId = level ? (me === 0 ? this.fixture.away : this.fixture.home) : null;
      this.fixture.hs = sh; this.fixture.as = sa;
      try { WORLD.recordUserResult(this.S, this.worldId, this.S.clubId, sh, sa, pensId); } catch(e){}
      const wname = WORLD.compById(this.worldId) ? WORLD.compById(this.worldId).name : 'البطولة';
      this.pushEvent(`${wname} (انسحاب): ${m.homeName} ${sh} - ${sa} ${m.awayName}`);
      counted = true;
      line = level
        ? `خرجت والنتيجة متعادلة، والانسحاب بيتحسب للخصم. ${m.homeName} ${sh} مقابل ${sa} ${m.awayName}، والخصم كمل في ${wname}.`
        : `خرجت من ماتش ${wname}، والنتيجة اتحسبت زي ما هي: ${m.homeName} ${sh} مقابل ${sa} ${m.awayName}. الماتش خلص ومينفعش يتلعب تاني.`;
    } else {
      line = 'خرجت من الماتش الودي. الودي مش بيتحسب في أي بطولة.';
    }
    try {
      const meS = m.sides[me], opS = m.sides[1 - me];
      FEDCASE.noteMatch(this.S, {
        refName: this.referee ? this.referee.name : 'الحكم',
        mineCards: (meS.yellows || []).length + (meS.reds || []).length,
        theirCards: (opS.yellows || []).length + (opS.reds || []).length,
        score: [sh, sa], id: 'm-' + Date.now()
      });
    } catch(e){}
    this.S.match = null; L.save(this.S);
    const sc = document.querySelector('.small-choices'); if (sc) sc.hidden = true;
    this.M = null;
    this.pending = null;
    this.sound.stopCrowd();
    this.narr.stop();
    await this.narr.say(line);
    if (counted) await this.narr.say('الماتش اتسجل في البطولة ومش هيتعاد.');
    this.renderHome();
    try { this.pushAllResults(); SERVER.saveCareer(this.S); } catch(e){}
  };

  Game.prototype.finishMatch = async function(){
    const m = this.M;
    if (!m) return;
    const sc = document.querySelector('.small-choices'); if (sc) sc.hidden = true;
    const sh = m.score[0], sa = m.score[1];
    let shootoutWinner = null;
    if (this.needsWinner && sh === sa){
      this.overlay = true; this.paused = true;
      await this.narr.say('لسه متعادلين بعد الأشواط الإضافية. يلا للركلات الترجيح.');
      shootoutWinner = await this.runShootout();
      this.overlay = false; this.paused = false;
    }
    this.S.match = null; L.save(this.S);
    this.sound.stopCrowd();
    try { await this.narr.say(VERSION_SPOKEN); } catch(e){}
    // تسجيل النتيجة
    if (this.mode === 'league' && this.fixture){
      const round = this.S.league.round;
      this.fixture.hs = sh; this.fixture.as = sa;
      L.finishRound(this.S.league, this.S.clubId);
      this.pushEvent(`الجولة ${round}: ${m.homeName} ${sh} - ${sa} ${m.awayName}`);
      L.save(this.S);
    } else if (this.mode === 'intl' && this.fixture){
      const intl = this.S.intl;
      this.fixture.hs = sh; this.fixture.as = sa;
      if (intl && intl.format === 'knockout'){
        const winSide = shootoutWinner !== null ? shootoutWinner : (sh > sa ? 0 : 1);
        this.fixture.winner = winSide === 0 ? this.fixture.home : this.fixture.away;
        this.fixture.pens = shootoutWinner !== null;
      }
      if (intl && intl.format === 'league') intl.round++;
      if (intl && intl.format === 'single') intl.done = true;
      if (intl && intl.format === 'league' && intl.round > intl.totalRounds){
        intl.done = true;
        intl.finalPos = INTL.intlTable(intl).findIndex(r => r.id === INTL.EGYPT) + 1;
        intl.qualified = intl.finalPos <= 2;
      }
      this.pushEvent(`${intl ? intl.name : 'منتخب'}: ${m.homeName} ${sh} - ${sa} ${m.awayName}`);
      L.save(this.S);
    } else if (this.mode === 'cup' && this.fixture){
      this.fixture.hs = sh; this.fixture.as = sa;
      const winSide = shootoutWinner !== null ? shootoutWinner : (sh > sa ? 0 : 1);
      this.fixture.winner = winSide === 0 ? this.fixture.home : this.fixture.away;
      this.fixture.pens = shootoutWinner !== null;
      L.advanceCup(this.S.cup, this.S.clubId);
      this.pushEvent(`كأس النيل: ${m.homeName} ${sh} - ${sa} ${m.awayName}`);
      L.save(this.S);
    }
    if (this.mode === 'host' && this.fixture){
      const c = this.S.hostCup;
      const pensId = shootoutWinner === null ? null : (shootoutWinner === 0 ? this.fixture.home : this.fixture.away);
      this.fixture.hs = sh; this.fixture.as = sa;
      HOST.recordUserResult(c, HOST.EGYPT, sh, sa, pensId);
      this.pushEvent(`${HOST.HOST_NAME}: ${m.homeName} ${sh} - ${sa} ${m.awayName}`);
      try { FED.reactToResult(this.S, sh > sa, true).forEach(l => this.pushEvent(l)); } catch(e){}
      if (c && c.champ === HOST.EGYPT){
        EXTRAS.addTrophy(this.S, HOST.HOST_NAME, 'منتخب', 'بطل كأس مصر الدولية على أرضها');
        this.S.budget = (this.S.budget || 0) + 7000000;
        this.pushEvent(`مصر كسبت ${HOST.HOST_NAME}! المكافأة 7 مليون جنيه.`);
        try { FED.markDemand(this.S, 'confed'); } catch(e){}
      }
      L.save(this.S);
    }
    if (this.mode === 'challenge' && this.fixture){
      try {
        const ch = this.S.challenge;
        if (ch && ch.code){
          const slot = ch.slot || 'a';
          const other = await SERVER.postChallengeResult(ch.code, slot, sh, sa);
          this.S.challenge = Object.assign({}, ch, { posted: true, other });
          L.save(this.S);
          const meIsA = slot === 'a';
          const mine = { hs: sh, as: sa };
          const theirs = other ? (meIsA ? other.b : other.a) : null;
          if (theirs){
            const myGoals = meIsA ? mine.hs : mine.as;
            const theirGoals = meIsA ? theirs.as : theirs.hs;
            const line = myGoals > theirGoals ? 'كسبت التحدي!' : myGoals < theirGoals ? 'خسرت التحدي.' : 'التحدي انتهى بالتعادل.';
            await this.narr.say(`صاحبك لعب نفس الماتش وطلع ${theirs.hs} مقابل ${theirs.as}. ${line}`);
          } else {
            await this.narr.say('نتيجتك اتسجلت في التحدي. صاحبك لما يلعب هتلاقي نتيجته في شاشة التحدي.');
          }
        }
      } catch(e){}
    }
    if (this.mode === 'confed' && this.fixture){
      const cf = this.S.confed;
      const pensId = shootoutWinner === null ? null : (shootoutWinner === 0 ? this.fixture.home : this.fixture.away);
      this.fixture.hs = sh; this.fixture.as = sa;
      CONFED.recordUserResult(cf, CONFED.EGYPT, sh, sa, pensId);
      this.pushEvent(`${CONFED.CONFED_NAME}: ${m.homeName} ${sh} - ${sa} ${m.awayName}`);
      if (cf && cf.champ === CONFED.EGYPT){
        EXTRAS.addTrophy(this.S, CONFED.CONFED_NAME, 'منتخب', 'بطل القارات مع مصر');
        this.S.budget = (this.S.budget || 0) + 6000000;
        this.pushEvent(`مصر كسبت ${CONFED.CONFED_NAME}! المكافأة 6 مليون جنيه.`);
      }
      L.save(this.S);
    }
    if (this.mode === 'cont' && this.fixture){
      const cont = this.S.continental;
      const pensWinnerId = shootoutWinner === null ? null : (shootoutWinner === 0 ? this.fixture.home : this.fixture.away);
      this.fixture.hs = sh; this.fixture.as = sa;
      CONT.recordUserResult(cont, this.S.clubId, sh, sa, pensWinnerId);
      this.pushEvent(`${CONT.CONT_NAME}: ${m.homeName} ${sh} - ${sa} ${m.awayName}`);
      if (cont && cont.champ === this.S.clubId){
        EXTRAS.addTrophy(this.S, CONT.CONT_NAME, 'قارات', 'البطل');
        this.S.budget = (this.S.budget || 0) + 8000000;
        this.pushEvent(`كسبت ${CONT.CONT_NAME}! المكافأة 8 مليون جنيه.`);
      }
      L.save(this.S);
    }
    if (this.mode === 'world' && this.fixture && this.worldId){
      try {
        const pensId = shootoutWinner === null ? null : (shootoutWinner === 0 ? this.fixture.home : this.fixture.away);
        this.fixture.hs = sh; this.fixture.as = sa;
        WORLD.recordUserResult(this.S, this.worldId, this.S.clubId, sh, sa, pensId);
        const wname = WORLD.compById(this.worldId) ? WORLD.compById(this.worldId).name : 'البطولة';
        this.pushEvent(`${wname}: ${m.homeName} ${sh} - ${sa} ${m.awayName}`);
        L.save(this.S);
      } catch(e){}
    }
    // رفع الكأس: لما النهائي يتكسب
    try {
      const meName = CLUB_BY_ID[this.S.clubId] ? CLUB_BY_ID[this.S.clubId].name : 'فريقك';
      const capName = (RITUAL.captainOf(m.sides[m.userSide].xi) || {}).name || 'الكابتن';
      let wonComp = null;
      if (this.mode === 'cup' && this.S.cup && this.S.cup.done && this.S.cup.champion === this.S.clubId) wonComp = this.S.cup.name || 'كأس النيل';
      if (this.mode === 'world' && this.worldId && this.S.world && this.S.world.comps[this.worldId]){
        const c = this.S.world.comps[this.worldId];
        if (c.done && c.champ === this.S.clubId) wonComp = c.name;
      }
      if (this.mode === 'cont' && this.S.continental && this.S.continental.champ === this.S.clubId) wonComp = CONT.CONT_NAME;
      if (this.mode === 'confed' && this.S.confed && this.S.confed.champ === CONFED.EGYPT) wonComp = CONFED.CONFED_NAME;
      if (this.mode === 'host' && this.S.hostCup && this.S.hostCup.champ === HOST.EGYPT) wonComp = HOST.HOST_NAME;
      if (wonComp){
        for (const l of RITUAL.trophyLiftLines(wonComp, meName, capName)){ this.pushEvent(l); await this.narr.say(l); }
        try { this.sound.anthemContinental(); } catch(e){}
        try { this.sound.crowdSwell(0.5, 4); } catch(e){}
      }
    } catch(e){}
    // ملف اللاعب: فورم وماتشات وأهداف ولياقة
    try { PLAYERS.recordMatch(this.S, m.sides[m.userSide]); L.save(this.S); } catch(e){}
    // ضغط الموسم: جمهور، مجلس، فلوس، وخطر إقالة
    try {
      const me = m.userSide;
      const myGoals = m.score[me], theirGoals = m.score[1 - me];
      const won = myGoals > theirGoals, drew = myGoals === theirGoals;
      // إيراد التذاكر بيتحسب في مكانه (homeGate) وبيتحط في الميزانية، فمش بنضيفه تاني هنا
      const gate = 0;
      const prize = won ? (this.mode === 'league' ? 1500000 : 2500000) : drew ? 400000 : 0;
      const wages = (() => { try { const b = SALARIES.billOf(this.S); return (b && b.total) || 0; } catch(e){ return 0; } })();
      const res = PRESSURE.postMatch(this.S, {
        won, drew, gf: myGoals, ga: theirGoals,
        derby: isDerby(m.sides[0].club.id, m.sides[1].club.id),
        gate, prize, wages
      });
      for (const l of res.lines) await this.narr.say(l);
      if (res.fired){
        await this.narr.say('خلاص، إنت مش مدرب النادي دلوقتي. افتح شاشة مجلس الإدارة تشوف العروض.');
      }
      L.save(this.S);
    } catch(e){}
    // مكانك في الجدول بعد الماتش: هو اللي بيديه إحساس إنه بيلعب موسم
    if (this.mode === 'league' && this.S.league){
      try {
        const t = L.tableFor(this.S.league);
        const i = t.findIndex(r => r.id === this.S.clubId);
        if (i >= 0){
          const me = t[i];
          let line = `إنت دلوقتي ${i + 1} في الجدول بـ${me.pts} ${me.pts === 1 ? 'نقطة' : 'نقطة'} بعد ${me.p} ماتش.`;
          if (i === 0) line += ' وإنت متصدر الدوري.';
          else {
            const up = t[i - 1];
            const gap = up.pts - me.pts;
            line += gap === 0 ? ` واللي فوقك ${up.name} بنفس النقاط.` : ` واللي فوقك ${up.name} بفارق ${gap} ${gap === 1 ? 'نقطة' : 'نقاط'}.`;
          }
          if (i < t.length - 1){
            const dn = t[i + 1];
            const gap2 = me.pts - dn.pts;
            line += gap2 === 0 ? ` واللي تحتك ${dn.name} بنفس النقاط.` : ` واللي تحتك ${dn.name} متأخر ${gap2} ${gap2 === 1 ? 'نقطة' : 'نقاط'}.`;
          }
          await this.narr.say(line);
        }
      } catch(e){}
    }
    try {
      const meS = m.sides[m.userSide], opS = m.sides[1 - m.userSide];
      FEDCASE.noteMatch(this.S, {
        refName: this.referee ? this.referee.name : (this.M.referee && this.M.referee.name) || 'الحكم',
        mineCards: (meS.yellows || []).length + (meS.reds || []).length,
        theirCards: (opS.yellows || []).length + (opS.reds || []).length,
        score: [sh, sa], id: 'm-' + Date.now()
      });
    } catch(e){}
    // هدافين الموسم
    if (!this.S.scorers) this.S.scorers = {};
    if (this.S.league && !this.S.league.topScorers) this.S.league.topScorers = {};
    for (const s of m.sides){
      for (const g of s.goals){
        const cur = this.S.scorers[g.scorer] || { goals: 0, club: s.club.short };
        cur.goals++; cur.club = s.club.short;
        this.S.scorers[g.scorer] = cur;
        try {
          const lg = this.S.league;
          if (lg){
            const t = lg.topScorers[g.scorer] || { goals: 0, club: s.club.id };
            t.goals = (t.goals || 0) + 1; t.club = s.club.id;
            lg.topScorers[g.scorer] = t;
          }
        } catch(e){}
      }
    }
    // الكروت والايقافات للماتش الجاي
    if (!this.S.discipline) this.S.discipline = {};
    const meSide = m.sides[m.userSide];
    const myClub = this.S.clubId;
    const bannedNow = [];
    for (const y of meSide.yellows){
      const rec = this.S.discipline[y.player] || (this.S.discipline[y.player] = { yellow: 0, ban: 0, club: myClub });
      rec.yellow++;
      rec.club = myClub;
      if (rec.yellow % 2 === 0){ rec.ban = (rec.ban || 0) + 1; bannedNow.push(y.player); }
    }
    for (const r of meSide.reds){
      const rec = this.S.discipline[r.player] || (this.S.discipline[r.player] = { yellow: 0, ban: 0, club: myClub });
      rec.ban = (rec.ban || 0) + 1;
      rec.club = myClub;
      bannedNow.push(r.player);
    }
    try {
      for (const nm of bannedNow){
        const rec = (this.S.discipline || {})[nm] || {};
        await this.narr.say(FED.disciplineDecision(nm, Math.max(1, rec.ban || 1), rec.ban > 1 ? 'تكرار الكروت' : 'كارت أحمر'));
      }
    } catch(e){}
    if (this.S.clubId && Math.random() < (0.18 + (STAFF.injuryChanceMod ? STAFF.injuryChanceMod(this.S) : 0))){
      const outAlready = CAREER.injuredNames(this.S);
      const pool = meSide.xi.filter(p => !outAlready.includes(p.name));
      if (pool.length){
        const hurt = pool[Math.floor(Math.random() * pool.length)];
        const n = CAREER.addInjury(this.S, hurt.name, this.S.clubId, 1 + Math.floor(Math.random() * 4));
        L.save(this.S);
        await this.narr.say(`${hurt.name} اتصاب${n >= 3 ? ' إصابة قوية' : ''} في الماتش، وهيفضل بره ${n} ${n === 1 ? 'جولة' : 'جولات'}.`);
        await this.narr.say('عندك قرار: تسيبه ياخد العلاج كامل، أو ترجّعه بسرعة من زرار الإصابات وتخاطر.');
      }
    }
    // اللي رجع بسرعة ممكن يتصاب تاني
    try {
      const rr = CAREER.afterMatchRushed(this.S, (meSide.xi || []).map(p => p.name));
      L.save(this.S);
      if (rr) await this.narr.say(rr.text);
    } catch(e){}
    // مساءلة: بنسجّل اللي حصل في الماتش
    try {
      let worst = null, worstRating = 99;
      for (const p of (meSide.xi || [])){
        const rt = typeof p.rating === 'number' ? p.rating : 99;
        if (rt < worstRating){ worstRating = rt; worst = p.name; }
      }
      const redNames = (meSide.reds || []).map(r => r.player);
      DISC.recordMatch(this.S, {
        reds: meSide.reds || [],
        worst: worst && !redNames.includes(worst) ? worst : null,
        worstRating: Math.round(worstRating),
        lost: sh < sa, drew: sh === sa, conceded: (m.userSide === 0 ? sa : sh)
      });
      if (this.S.incidents && this.S.incidents.length){
        L.save(this.S);
        await this.narr.say(`فيه ${this.S.incidents.length} لاعبين محتاجين مساءلة بعد الماتش. افتح مساءلة اللاعبين من القائمة.`);
      }
    } catch(e){}
    try {
      const derbyNow = isDerby(m.sides[0].club.id, m.sides[1].club.id);
      const myGf = m.userSide === 0 ? sh : sa;
      const myGa = m.userSide === 0 ? sa : sh;
      this._closedDoors = this.S.matchEffect === 'closed';
      const ap = APPEALS.maybeFile(this.S, {
        derby: derbyNow, gf: myGf, conceded: myGa,
        oppId: m.sides[1 - m.userSide].club.id,
        fixture: this.fixture, mode: this.mode
      });
      if (ap) this._appealFiled = ap;
      this.S.matchEffect = null;
    } catch(e){}
    L.save(this.S);
    if (bannedNow.length){
      await this.narr.say(`${[...new Set(bannedNow)].join(' و')} كمل بالأصفر أو الأحمر، ومش هيلعب الماتش الجاي.`);
    }
    const motm = m.manOfTheMatch();
    if (motm){
      try {
        this.S.motm = this.S.motm || { names: {}, count: 0 };
        this.S.motm.names[motm.name] = (this.S.motm.names[motm.name] || 0) + 1;
        this.S.motm.count = (this.S.motm.count || 0) + 1;
        const times = this.S.motm.names[motm.name];
        const ord = times === 2 ? 'التانية' : times === 3 ? 'التالتة' : `رقم ${times}`;
        this.narr.say(`${C.manOfMatch(motm.name, motm.club)} ${motm.reason ? motm.reason + '.' : ''} ${times > 1 ? `ودي المرة ${ord} اللي ياخد فيها اللقب معاك.` : 'ودي أول مرة ياخد اللقب معاك.'}`);
      } catch(e){ this.narr.say(C.manOfMatch(motm.name, motm.club)); }
    }
    const meIdx = m.userSide;
    const iWon = meIdx === 0 ? sh > sa : sa > sh;
    const drew = sh === sa;
    const extra = shootoutWinner !== null
      ? (shootoutWinner === meIdx ? 'وكسبنا الترجيح!' : 'وخسرنا الترجيح.')
      : (drew ? 'تعادل.' : (iWon ? 'فوز ليك!' : 'خسارة، بس الماتش كان حلو.'));
    await this.narr.say(`خلص الماتش. ${m.homeName} ${sh} مقابل ${sa} ${m.awayName}. ${extra}`);
    await this.narr.say(`التسديدات: ${m.homeName} ${m.stats.shots[0]}، ${m.awayName} ${m.stats.shots[1]}. الركنيات: ${m.stats.corners[0]} مقابل ${m.stats.corners[1]}.`);
    // ملخص الأهداف بالدقيقة: زي ما بيتقال في برامج النتايج
    try {
      const all = [];
      m.sides.forEach((side) => (side.goals || []).forEach(g => all.push({ minute: g.minute, scorer: g.scorer, club: side.club.short })));
      all.sort((a, b) => a.minute - b.minute);
      if (all.length) await this.narr.say(`أهداف الماتش بالدقيقة: ${all.map(g => `دقيقة ${g.minute}، ${g.scorer} لـ${g.club}`).join('، و')}.`);
      else await this.narr.say('ماتش من غير أهداف. الدفاعين كانوا أفضل من الهجوم.');
      const yc = m.sides.reduce((n, side) => n + (side.yellows || []).length, 0);
      const rc = m.sides.reduce((n, side) => n + (side.reds || []).length, 0);
      if (yc || rc) await this.narr.say(`الكروت في الماتش: ${yc} أصفر${rc ? ` و${rc} أحمر` : ''}.`);
    } catch(e){}
    try { if (iWon) await this.narr.say(ATM.chantLine(this.S.clubId, 'win')); } catch(e){}
    // حفل الكاس بعد النهائي
    if (this.mode === 'cup' && this.fixture && this.fixture.stage === 'النهائي'){
      const me = m.userSide;
      const iWonFinal = shootoutWinner !== null ? shootoutWinner === me : (me === 0 ? sh > sa : sa > sh);
      const myShort = m.sides[me].club.short;
      const oppShort = m.sides[1 - me].club.short;
      const coach = m.sides[me].club.coach || 'المدرب';
      if (iWonFinal){
        try { this.sound.goal(); this.sound.chant(m.sides[me].club.chant || 'drums'); } catch(e){}
        const cupName = (this.S.cup && this.S.cup.name) || 'كأس النيل';
        EXTRAS.addTrophy(this.S, cupName, 'كأس', 'البطل');
        L.save(this.S);
        await this.narr.say(C.cupCeremonyWin(myShort, coach));
        try {
          const myClub = CLUB_BY_ID[this.S.clubId];
          for (const l of ATM.cityCelebration(myClub ? myClub.name : myShort, myClub ? myClub.city : '')) await this.narr.say(l);
        } catch(e){}
        const cupAch = EXTRAS.unlock(this.S, 'cupWinner');
        await this.narr.say(`${cupName} بقى في خزانة البطولات.`);
        if (cupAch){ try { this.sound.rewardJingle(); } catch(e){} await this.narr.say(`إنجاز جديد: ${cupAch}!`); }
      } else {
        try { this.sound.boo(); } catch(e){}
        await this.narr.say(C.cupCeremonyLose(myShort, oppShort));
      }
    }
    if (this.mode === 'league' && this.S.league){
      const stk = L.streakFor(this.S.league, this.S.clubId);
      if (stk && stk.count >= 2){
        const word = stk.result === 'W' ? 'فوز' : stk.result === 'L' ? 'خسارة' : 'تعادل';
        await this.narr.say(`بقى عندك ${stk.count} ${word} على التوالي.`);
      }
    }

    // ---------- الجوايز التشجيعية ----------
    const wonMatch = shootoutWinner !== null ? shootoutWinner === meIdx : (meIdx === 0 ? sh > sa : sa > sh);
    const drewMatch = shootoutWinner === null && sh === sa;
    const conceded = meIdx === 0 ? sa : sh;
    if (wonMatch){ try { this.sound.winStinger(); } catch(e){} }
    else if (drewMatch){ try { this.sound.drawStinger(); } catch(e){} }
    else { try { this.sound.lossStinger(); } catch(e){} }
    const reward = wonMatch ? (Math.abs(sh - sa) >= 3 ? 9000000 : 5000000) : (drewMatch ? 2500000 : 1000000);
    this.S.budget = (this.S.budget || 0) + reward;
    this.S.rewards = (this.S.rewards || 0) + reward;
    if (!this.S.badges) this.S.badges = {};
    if (wonMatch) this.S.wins = (this.S.wins || 0) + 1;
    const newBadges = [];
    if (wonMatch && this.S.wins === 1 && !this.S.badges.firstWin){ this.S.badges.firstWin = true; newBadges.push('أول فوز'); }
    if (wonMatch && Math.abs(sh - sa) >= 3 && !this.S.badges.bigWin){ this.S.badges.bigWin = true; newBadges.push('فوز كبير'); }
    if (wonMatch && this.S.wins >= 5 && !this.S.badges.fiveWins){ this.S.badges.fiveWins = true; newBadges.push('خمس انتصارات'); }
    if (wonMatch && conceded === 0 && !this.S.badges.cleanSheet){ this.S.badges.cleanSheet = true; newBadges.push('شبكة نظيفة'); }
    if (wonMatch && this.S.wins >= 10 && !this.S.badges.tenWins){ this.S.badges.tenWins = true; newBadges.push('عشرة انتصارات'); }
    L.save(this.S);
    if (newBadges.length){ try { this.sound.rewardJingle(); } catch(e){} }
    await this.narr.say(wonMatch
      ? `مكسب! جايزة ${this.moneyText(reward)} في ميزانية الفريق.`
      : drewMatch
        ? `تعادل، وخدت ${this.moneyText(reward)} تشجيعي.`
        : `خسارة، وخدت ${this.moneyText(reward)} تشجيعي عشان كمّلت.`);
    for (const b of newBadges) await this.narr.say(`جايزة جديدة: ${b}!`);

    // لياقة اللاعيبة بعد الماتش
    try { CAREER.afterMatchFitness(this.S, meSide.xi.map(p => p.name)); L.save(this.S); } catch(e){}
    // سجل المواجهات مع الخصم
    try {
      const oppId = m.sides[1 - meIdx].club.id;
      const myGoals = meIdx === 0 ? sh : sa, theirGoals = meIdx === 0 ? sa : sh;
      EXTRAS.updateH2H(this.S, oppId, myGoals, theirGoals);
      L.save(this.S);
    } catch(e){}
    // السجلات والإنجازات
    try {
      const stk = L.streakFor(this.S.league, this.S.clubId) || {};
      const rec = EXTRAS.afterMatchRecords(this.S, {
        won: wonMatch, drew: drewMatch, gf: meIdx === 0 ? sh : sa, conceded,
        oppShort: m.sides[1 - meIdx].club.short, winStreak: stk.result === 'W' ? stk.count : 0
      });
      const unlocked = EXTRAS.checkAchievements(this.S, {
        won: wonMatch, gf: meIdx === 0 ? sh : sa, conceded,
        winStreak: stk.result === 'W' ? stk.count : 0
      });
      L.save(this.S);
      for (const name of unlocked){
        try { this.sound.rewardJingle(); } catch(e){}
        await this.narr.say(`إنجاز جديد: ${name}!`);
      }
    } catch(e){}
    // مزاج الجمهور بيتحرك مع النتايج
    const fanDelta = wonMatch ? (Math.abs(sh - sa) >= 3 ? 6 : 3) : (drewMatch ? 0 : -4);
    this.S.fans = Math.max(0, Math.min(100, (this.S.fans || 60) + fanDelta));
    this.S.boardRel = Math.max(0, Math.min(100, (this.S.boardRel || 60) + (wonMatch ? 2 : drewMatch ? 0 : -2)));
    // إيراد التذاكر لما تلعب على ملعبك
    if (this.mode !== 'friendly' && this.S.clubId && m.sides[meIdx].isHome){
      const tb = this.S.league ? L.tableFor(this.S.league) : [];
      const pos = tb.findIndex(r => r.id === this.S.clubId) + 1;
      const gate = EXTRAS.homeGate(this.S, this.S.clubId, pos, tb.length || 12);
      L.save(this.S);
      await this.narr.say(`الجمهور النهاردة ${gate.att.toLocaleString('ar-EG')} متفرج في ملعب سعته ${gate.cap.toLocaleString('ar-EG')}. إيراد التذاكر ${EXTRAS.moneyText(gate.income)} دخل ميزانية الفريق.`);
    }
    // تحدي اليوم
    const daily = EXTRAS.dailyCheck(this.S, { won: wonMatch, drawn: drewMatch, diff: Math.abs(sh - sa), conceded, gf: meIdx === 0 ? sh : sa });
    if (daily){
      L.save(this.S);
      try { this.sound.rewardJingle(); } catch(e){}
      await this.narr.say(`خلصت تحدي النهاردة: ${daily.text}! وخدت ${EXTRAS.moneyText(daily.reward)}.`);
    }
    try { this.pushAllResults(); SERVER.saveCareer(this.S); } catch(e){}
    if (this.mode === 'intl'){
      const intlLines = this.catchUpIntl();
      for (const l of intlLines) await this.narr.say(l);
    }
    // المؤتمر الصحفي بعد الماتشات الرسمية، وأسئلته من اللي حصل في الماتش
    if (this.mode !== 'friendly'){
      const lastGoal = m.sides[meIdx].goals.length ? m.sides[meIdx].goals[m.sides[meIdx].goals.length - 1].scorer : null;
      const stk = L.streakFor(this.S.league, this.S.clubId) || {};
      const pressCtx = {
        won: wonMatch, drew: drewMatch, lost: !wonMatch && !drewMatch,
        gf: meIdx === 0 ? sh : sa, conceded,
        bigWin: wonMatch && Math.abs(sh - sa) >= 3,
        cleanSheet: conceded === 0,
        scorer: lastGoal,
        goalsByScorer: lastGoal ? m.sides[meIdx].goals.filter(g => g.scorer === lastGoal).length : 0,
        red: meSide.reds.length > 0,
        streak: stk.count || 0,
        streakKind: stk.result || null,
        appealFiled: this._appealFiled ? this._appealFiled.by : null,
        closedDoors: !!this._closedDoors,
        wageDemand: (this.S.wageDemands || []).length > 0,
        attendance: this.S.attendance,
        atHome: !!m.sides[meIdx].isHome,
        myShort: m.sides[meIdx].club.short,
        oppShort: m.sides[1 - meIdx].club.short
      };
      await this.pressConference(pressCtx);
      await this.fulltimeStudio();
      await this.boardroomAfter({ won: wonMatch, drew: drewMatch, lost: !wonMatch && !drewMatch, m });
      if (this._appealFiled){
        for (const l of APPEALS.filingLines(this.S, this._appealFiled)) await this.narr.say(l);
        this._appealFiled = null;
      }
    }

    const box = $('#match-actions');
    box.innerHTML = '';
    const mk = (label, fn, cls) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'big ' + (cls || ''); b.textContent = label;
      b.addEventListener('click', fn); box.appendChild(b); return b;
    };
    if (this.mode !== 'friendly'){
      mk('رجوع للبطولة', () => { this.M = null; this.openLeague(this.mode === 'cup' ? 'cup' : 'league'); });
    }
    mk('ماتش ودّي جديد', () => { this.M = null; this.startFriendly(); });
    mk('القائمة الرئيسية', () => { this.M = null; this.renderHome(); }, 'secondary');
    const first = box.querySelector('button'); if (first) first.focus();
  };

  // ---------- المؤتمر الصحفي ----------
  Game.prototype.pressChoice = function(container, labels){
    return new Promise(resolve => {
      const box = document.createElement('div');
      box.className = 'choices';
      labels.forEach((label, i) => {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'big'; b.textContent = label;
        b.addEventListener('click', () => { box.innerHTML = ''; resolve(i); });
        box.appendChild(b);
      });
      container.appendChild(box);
      const first = box.querySelector('button'); if (first) first.focus();
    });
  };

  Game.prototype.pressConference = async function(ctx){
    const qs = EXTRAS.pressQuestions(this.S, ctx || {}, 2);
    this.overlay = true; this.paused = true;
    const body = $('#press-body');
    body.innerHTML = '';
    const log = document.createElement('ul');
    log.className = 'plain';
    this.show('press', { focus: true });
    await this.narr.say('المؤتمر الصحفي. الصحفيين عندهم سؤالين، وكل رد بيأثر على مزاج الجمهور وعلاقتك بمجلس الإدارة.');
    for (const q of qs){
      const p = document.createElement('p');
      p.className = 'card'; p.textContent = q.q;
      body.appendChild(p);
      await this.narr.say(q.q);
      const idx = await this.pressChoice(body, q.opts.map(o => o.t));
      const opt = q.opts[idx];
      const msg = EXTRAS.applyPressAnswer(this.S, opt);
      L.save(this.S);
      const li = document.createElement('li');
      li.textContent = `${q.q} — ${opt.t}`;
      log.appendChild(li);
      body.appendChild(log);
      await this.narr.say(msg);
    }
    await this.narr.say(`الجمهور بقى ${this.S.fans} من 100، وعلاقتك بمجلس الإدارة ${this.S.boardRel} من 100.`);
    this.overlay = false; this.paused = false;
    this.show('match', { focus: false });
  };

  // أهم لحظات الماتش: أهداف وكروت بالدقيقة، عشان يسمعها تاني لو فاته حاجة
  Game.prototype.matchHighlights = function(){
    const m = this.M;
    if (!m) return [];
    const out = [];
    for (const side of m.sides){
      for (const g of (side.goals || [])) out.push({ minute: g.minute || 0, text: `الدقيقة ${g.minute}: هدف ${side.club.short} — ${g.scorer}` });
      for (const y of (side.yellows || [])) out.push({ minute: y.minute || 0, text: `الدقيقة ${y.minute}: كارت أصفر لـ${y.player}` });
      for (const r of (side.reds || [])) out.push({ minute: r.minute || 0, text: `الدقيقة ${r.minute}: كارت أحمر لـ${r.player}` });
    }
    out.sort((a, b) => a.minute - b.minute);
    const score = `النتيجة النهائية: ${m.homeName} ${m.score[0]} مقابل ${m.score[1]} ${m.awayName}.`;
    return [score].concat(out.map(o => o.text));
  };

  // استوديو التحليل بين الشوطين
  Game.prototype.halftimeStudio = async function(){
    try {
      const m = this.M;
      if (!m) return;
      this.overlay = true;
      await this.narr.say(STUDIO.introLine('half'));
      try { if (this.tv) await this.narr.say(TV.halftimeLine(this.tv)); } catch(e){}
      for (const l of STUDIO.statsLines(m, m.userSide)) await this.narr.say(l);
      const q = STUDIO.halfQuestion(this.S);
      const body = $('#boardroom-body');
      if (!body) return;
      body.innerHTML = '';
      this.show('boardroom', { focus: true });
      const p = document.createElement('p');
      p.className = 'card'; p.textContent = q.q;
      body.appendChild(p);
      await this.narr.say(q.q);
      const picked = await new Promise(resolve => {
        const row = document.createElement('div'); row.className = 'choices';
        // لو اللمسة ضاعت أو الشاشة قفلت، الماتش ما يقفش للأبد
        const bail = setTimeout(() => resolve(null), 120000);
        q.opts.forEach(o => {
          const b = document.createElement('button');
          b.type = 'button'; b.className = 'big'; b.textContent = o.t;
          b.addEventListener('click', () => { clearTimeout(bail); row.innerHTML = ''; resolve(o); });
          row.appendChild(b);
        });
        body.appendChild(row);
        const f = row.querySelector('button'); if (f) f.focus();
      });
      if (picked) for (const l of STUDIO.apply(this.S, picked)) await this.narr.say(l);
      else await this.narr.say('مفيش تغيير في الخطة. هنكمل بنفس الأسلوب.');
      L.save(this.S);
    } catch(e){} finally {
      this.overlay = false;
      this.show('match', { focus: false });
    }
  };

  // استوديو بعد الماتش
  Game.prototype.fulltimeStudio = async function(){
    try {
      const m = this.M;
      if (!m) return;
      this.overlay = true; this.paused = true;
      const body = $('#boardroom-body');
      if (!body) return;
      body.innerHTML = '';
      this.show('boardroom', { focus: true });
      await this.narr.say(STUDIO.introLine('full'));
      try { if (this.tv) await this.narr.say(TV.fulltimeLine(this.tv)); } catch(e){}
      for (const l of STUDIO.statsLines(m, m.userSide)) await this.narr.say(l);
      const q = STUDIO.fullQuestion(this.S);
      const p = document.createElement('p'); p.className = 'card'; p.textContent = q.q;
      body.appendChild(p);
      await this.narr.say(q.q);
      const picked = await new Promise(resolve => {
        const row = document.createElement('div'); row.className = 'choices';
        q.opts.forEach(o => {
          const b = document.createElement('button');
          b.type = 'button'; b.className = 'big'; b.textContent = o.t;
          b.addEventListener('click', () => { row.innerHTML = ''; resolve(o); });
          row.appendChild(b);
        });
        body.appendChild(row);
        const f = row.querySelector('button'); if (f) f.focus();
      });
      for (const l of STUDIO.apply(this.S, picked)) await this.narr.say(l);
      L.save(this.S);
      this.overlay = false; this.paused = false;
      this.show('match', { focus: false });
    } catch(e){ this.overlay = false; this.paused = false; this.show('match', { focus: false }); }
  };

  // ---------- اجتماع مجلس الإدارة بعد الماتش ----------
  Game.prototype.boardroomAfter = async function(ctx){
    try {
      const S = this.S;
      POSTMATCH.ensure(S);
      const body = $('#boardroom-body');
      if (!body) return;
      body.innerHTML = '';
      this.overlay = true; this.paused = true;
      this.show('boardroom', { focus: true });
      await this.narr.say('بعد الماتش، مجلس الإدارة اجتمع.');
      // قرارات المجلس من غير سؤال
      const autos = POSTMATCH.autoDecision(S, ctx);
      for (const a of autos) await this.narr.say(a.text);
      // الوفاء بالوعد
      for (const l of POSTMATCH.settlePromise(S, !!ctx.won)) await this.narr.say(l);
      // الاتحاد بيحاسب
      try {
        const fanTrouble = (S.appeals || []).some(a => a.by === 'them' && a.status === 'filed');
        for (const l of FED.judge(S, { fanTrouble })) await this.narr.say(l);
      } catch(e){}
      // تقييمات اللاعيبة
      const meSide = this.M ? this.M.sides[this.M.userSide] : null;
      for (const l of POSTMATCH.ratingsLines(meSide)) await this.narr.say(l);
      // سؤال المجلس
      // زرار أهم اللحظات
      const hlRow = document.createElement('div');
      hlRow.className = 'choices';
      const hlBtn = document.createElement('button');
      hlBtn.type = 'button'; hlBtn.className = 'big secondary';
      hlBtn.textContent = 'اسمع أهم لحظات الماتش';
      hlBtn.addEventListener('click', async () => {
        const lines = this.matchHighlights();
        if (!lines.length){ await this.narr.say('مفيش لحظات مسجلة للماتش ده.'); return; }
        for (const l of lines) await this.narr.say(l);
      });
      hlRow.appendChild(hlBtn);
      body.appendChild(hlRow);
      const q = POSTMATCH.question(S, ctx);
      const p = document.createElement('p');
      p.className = 'card'; p.textContent = q.q;
      body.appendChild(p);
      await this.narr.say(q.q);
      const picked = await new Promise(resolve => {
        const row = document.createElement('div');
        row.className = 'choices';
        q.opts.forEach(o => {
          const b = document.createElement('button');
          b.type = 'button'; b.className = 'big';
          b.textContent = `${o.label} — ${o.note}`;
          b.addEventListener('click', () => { row.innerHTML = ''; resolve(o.id); });
          row.appendChild(b);
        });
        body.appendChild(row);
        const first = row.querySelector('button'); if (first) first.focus();
      });
      const applied = POSTMATCH.applyChoice(S, picked);
      for (const l of applied) await this.narr.say(l);
      for (const l of POSTMATCH.nextStepLines(S, {})) await this.narr.say(l);
      const done = document.createElement('button');
      done.type = 'button'; done.className = 'big primary';
      done.textContent = 'خلص الاجتماع، ارجع للقائمة';
      done.addEventListener('click', () => {
        this.overlay = false; this.paused = false;
        L.save(S);
        this.renderHome();
      });
      body.appendChild(done);
      L.save(S);
    } catch(e){
      this.overlay = false; this.paused = false;
    }
  };

  // ---------- ركلات الترجيح ----------
  Game.prototype.waitChoice = function(choices, prompt){
    return new Promise(resolve => {
      const box = $('#match-actions');
      box.innerHTML = '';
      choices.forEach(c => {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'big'; b.textContent = c.label;
        b.addEventListener('click', () => { box.innerHTML = ''; resolve(c.id); });
        box.appendChild(b);
      });
      const first = box.querySelector('button'); if (first) first.focus();
      if (prompt) this.narr.say(prompt);
    });
  };

  Game.prototype.runShootout = async function(){
    const so = new Shootout(this.M, this.M.userSide);
    while (!so.done){
      const r = so.next();
      await this.playBeats(r.beats);
      if (r.done) break;
      const pick = await this.waitChoice(r.pending.choices, r.pending.kind === 'kick' ? 'سدد فين؟' : 'الحارس يروح فين؟');
      const rr = so.choose(pick);
      await this.playBeats(rr.beats);
    }
    return so.winner;
  };

  Game.prototype.pushEvent = function(text){
    if (!this.S.history) this.S.history = [];
    this.S.history.push(text);
    if (this.S.history.length > 30) this.S.history = this.S.history.slice(-30);
  };

  // ---------- الإعدادات ----------
  Game.prototype.renderSettings = function(){
    const body = $('#settings-body');
    body.innerHTML = '';
    body.appendChild(Object.assign(document.createElement('p'), { className: 'card', textContent: VERSION_LINE }));
    const S = this.S;
    const mkGroup = (title, options, current, onPick) => {
      const h = document.createElement('h3'); h.textContent = title; body.appendChild(h);
      const box = document.createElement('div'); box.className = 'choices';
      options.forEach(o => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'big' + (o.value === current ? ' primary' : '');
        b.textContent = o.label + (o.value === current ? ' (مختار)' : '');
        b.addEventListener('click', async () => { await onPick(o.value); L.save(S); this.renderSettings(); });
        box.appendChild(b);
      });
      body.appendChild(box);
    };
    if (S.noArabicVoice){
      const note = document.createElement('p');
      note.className = 'card';
      note.textContent = 'جهازك مفيهوش صوت عربي متاح، فاللعبة بستخدم قارئ الشاشة. تقدر تنزّل صوت عربي من إعدادات الجهاز وتختار صوت اللعبة تاني.';
      body.appendChild(note);
    }
    mkGroup('مستوى الصعوبة', [
      { value: 'easy', label: 'سهل' },
      { value: 'normal', label: 'متوسط' },
      { value: 'hard', label: 'صعب' }
    ], S.difficulty || 'normal', async v => { S.difficulty = v; this.narr.say('مستوى الصعوبة اتغير.'); });
    mkGroup('سرعة الكلام', [
      { value: 0.85, label: 'بطيء' },
      { value: 1.0, label: 'عادي' },
      { value: 1.2, label: 'سريع' }
    ], S.rate, async v => { S.rate = v; this.narr.setRate(v); this.narr.say('السرعة اتغيرت.'); });
    mkGroup('علو المؤثرات والجمهور', [
      { value: 0.8, label: 'المؤثرات هادية' },
      { value: 1.2, label: 'المؤثرات عادية' },
      { value: 1.9, label: 'المؤثرات عالية' }
    ], S.volume, async v => { S.volume = v; this.sound.setVolume(v); this.narr.say(`المؤثرات بقت ${v >= 1.5 ? 'عالية' : v <= 0.9 ? 'هادية' : 'عادية'}.`); });
    mkGroup('علو التعليق', [
      { value: 0.5, label: 'التعليق هادي' },
      { value: 0.8, label: 'التعليق عادي' },
      { value: 1.0, label: 'التعليق عالي' }
    ], S.voiceVolume != null ? S.voiceVolume : 0.8, async v => { S.voiceVolume = v; this.narr.setVolume(v); this.narr.say(`التعليق بقى ${v >= 0.9 ? 'عالي' : v <= 0.6 ? 'هادي' : 'عادي'}.`); });

    const h = document.createElement('h3'); h.textContent = 'بداية جديدة'; body.appendChild(h);
    const reset = document.createElement('button');
    reset.type = 'button'; reset.className = 'big secondary';
    reset.textContent = 'امسح الموسم وابدأ من أول';
    reset.addEventListener('click', () => {
      L.reset();
      this.S = L.defaultState();
      this.S.clubId = null;
      this.show('welcome');
      this.narr.say('مسحت كل حاجة. اختار فريقك من جديد.');
    });
    body.appendChild(reset);
    this.show('settings', { speak: 'الإعدادات.' });
  };

  Game.prototype.renderHelp = function(){
    const body = $('#help-body');
    body.innerHTML = '';
    const paras = [
      'كورة صوت لعبة كورة بتتسمع. كل الأصوات اللي هتسمعها معمولة جوه اللعبة نفسها: صافرة الحكم، رفسة الكورة، الجمهور، شبكة المرمى.',
      'اللعبة بتشتغل لوحدها وبتقف لما يبقى في قرار في إيدك. ساعتها هتلاقي أزرار القرار: سدد، اعرض، مرر، اركض. دوس على اللي تشوفه.',
      'لما الخصم يهجم عليك، القرار بيبقى دفاعي: اضغط، قف قدامه، أو دخل عليه. التدخل القوي ممكن يجيب كارت.',
      'أزرار تحت الماتش: «أعد آخر تعليق» يعيد اللي اتقال، «الحالة» تقولك النتيجة والدقيقة والتسديدات، «التشكيل والتبديلات» تشوف اللاعيبة ولياقتهم وتعمل تبديل.',
      'البطولات بتبدّل على مدار اليوم: 8 نسخ مختلفة من الدوري — دوري المكفوفين الممتاز، الدوري الودي الممتاز، دوري الصاعدين، دوري النخبة، دوري المحترفين، دوري النجوم، دوري القاهرة الكبرى، ودوري الدرجة التانية — وكل نسخة بشكل وحجم مختلف. والكؤوس 6 نسخ: كأس النيل، كأس الأبطال، كأس السوبر المصري، كأس الرابطة، كأس الصداقة، وكأس التحدي، من ماتش نهائي واحد لحد 8 أندية وتلات أدوار. النتائج والترتيب بيتحفظوا على جهازك، فتقدر تكمل بعدين.',
      'مجلس إدارة ناديك حدّد هدف للموسم على حسب قوة الفريق: بطولة، أو مركز رابع، أو ثامن، أو الهروب من الهبوط. الهدف بتشوفه في شاشة الدوري مع مركزك الحالي، وفي آخر الموسم رئيس النادي بيقيّم شغلك، وسجل المواسم بيتحفظ.',
      'لما تاخد الكورة في الدفاع، بتبقى في إيدك هجمة مرتدة: تنطلق بالكورة، تمررها على الطرف واعرض، تلعبها ورا الدفاع، أو ترجع وتهدّي. المرتدة اللي بتنجح بتوصل للمرمى أسرع من أي هجمة عادية.',
      'الماتش بيتقفل أول ما يبدأ: لو انسحبت في النص، النتيجة اللي وصلتلها هي اللي بتتحسب ومش هتقدر تلعبه تاني. ولو سبت الماتش من غير ما تكمله، النظام بيقفله في ميعاده بالنتيجة اللي وصلها.',
      'البطولة ما بتستناش حد. كل ماتش ليه معاد، والماتش بيبدأ لوحده في معاده من غير ما تدوس على زرار، ولو المعاد عدّى والنتيجة لسه ما اتسجلتش، النظام بيسجلها باللي وصلها وبيمشي الجولة اللي بعدها على طول. مفيش حالة انتظار ومفيش تعطيل: النظام هو اللي بيمشي البطولة، مش إنت ولا أي لاعب.',
      'مجلس الإدارة بيديك عقد قبل ما تبقى مدير: مدة العقد وهدف النادي والميزانية، وانت تقبل أو ترفض. كل موسم المجلس بيقيّمك: لو الهدف اتحقق بيجيلك عرض تجديد بمكافأة، ولو ما اتحققش صبره بيقل، ولو خلص بيسيبوك تمشي وتجيلك عروض من أندية تانية.',
      'من الإعدادات تقدر تظبط الصوت على مزاجك: علو المؤثرات والجمهور لوحده، وعلو التعليق لوحده. المؤثرات بقت أعلى من الأول والتعليق أهدى، عشان الهدف والفرصة والجمهور يبانوا قبل الكلام.',
      'كل ماتش بيكسبك جايزة تشجيعية في ميزانية الفريق: 5 مليون على الفوز، 9 مليون لو الفرق 3 أهداف أو أكتر، 2.5 على التعادل، ومليون على الخسارة عشان كمّلت. وفي جوايز على أول فوز، الفوز الكبير، خمس انتصارات، عشرة انتصارات، والماتش اللي بتخلصه من غير ما ياخدوا منك هدف. كله جوه اللعبة، ومفيش أي حاجة بفلوس حقيقية.',
      'الكروت بتتحسب في الموسم: لاعب ياخد كارت أحمر أو أصفر تاني في الموسم بيغيب عن الماتش اللي بعده، وبديله بينزل مكانه. هتلاقي الموقوفين في شاشة البطولة، والتعليق بيقولك مين مش هيلعب.',
      'كل نادي فيه أساطيره: أسماء حقيقية معروفة في تاريخ النادي، ومعاهم لاعيبة اللعبة. الأساطير أعلى تقييم وبيلعبوا أساسي، وتقدر تبيعهم وتشتري غيرهم. أسماء الأندية والأساطير كلها في ملف واحد يقدر يتغيّر.',
      'الأندية بقت أندية حقيقية: الأهلي والزمالك وبيراميدز والمصري والإسماعيلي وإنبي وسموحة وسيراميكا ومودرن سبورت والجونة والبنك الأهلي والمقاولون. أسماء اللاعيبة لسه أسماء اللعبة، وقايمة الانتقالات جاية في التحديث اللي بعده.',
      'الدوري نفسه بيتغيّر كل موسم: مرة دوري المكفوفين الممتاز بأقوى 8 أندية، ومرة الدوري الودي بكل الـ12، ومرة دوري الصاعدين، ومرة دوري النخبة بـ6 أندية. اسم الدوري وشكله بيتعلنوا في أول الموسم.',
      'كل بطولة ليها وقت قصير عشان اليوم يبقى فيه أكتر من بطولة: الدوري من أربع لست ساعات، والكأس ساعتين. على شاشة البطولة بتسمع وقت النهاية وفاضل قد إيه. لما الوقت يخلص، الماتشات اللي ما لعبتش بتتحسب لوحدها، البطل والترتيب النهائي بيتعلنوا، والبطولة اللي بعدها بتبدأ على طول. يعني في اليوم الواحد ممكن تلعب دوري وكأس وكمان بطولة تانية.',
      'الأكاديمية: كل شوية بتطلع موهبة جديدة بعمر صغير وتقييم أقل من الفريق الأول، بس ليها سقف أعلى. الشباب بيتحسنوا مع كل جولة لحد ما يوصلوا لسقفهم، وتقدر تطلع أي موهبة للفريق الأول أو تسيبها.',
      'بعد كل ماتش رسمي فيه مؤتمر صحفي: الصحفيين بيسألوا سؤالين، وإنت بتختار الرد. الأسئلة بتتغير كل مرة وبتتولد من اللي حصل في الماتش نفسه (كسبت ولا خسرت، مين سجل، كارت أحمر، شبكة نظيفة، سلسلة نتايج)، ومفيش سؤال بيعيد نفسه قريب. كل رد بيحرّك مزاج الجمهور وعلاقتك بمجلس الإدارة، واللعبة بتقولك النتيجة.',
      'الجمهور ليه مزاج، والمدرجات بتتأثر بيه: لما تكسب الجمهور بيحمى وإيراد التذاكر بيزيد، ولما تخسر الجمهور بيسقع. قبل كل ماتش على ملعبك بتسمع عدد المتفرجين في الملعب وإيراد التذاكر اللي دخل ميزانية الفريق.',
      'خزانة البطولات: كل كأس تكسبه وكل لقب دوري بياخده فريقك بيتسجل في «خزانة البطولات» بتاريخه، وتقدر تسمعها كلها في أي وقت.',
      'تحدي اليوم: كل يوم بيجي تحدي مختلف — اكسب ماتش، أو اكسب بفارق هدفين، أو سجل تلاتة — وله جايزة فلوس. التحدي بيتحسب في أي ماتش، وبيتغير كل يوم بليل.',
      'البطولات بتلف لوحدها: أول ما الكأس يخلص، نسخة جديدة بتبدأ على طول باسم وشكل مختلف (كأس النيل 8 أندية، كأس الأبطال 4، كأس السوبر ماتش نهائي واحد ضد أقوى نادي، وكأس الرابطة وكأس الصداقة وكأس التحدي)، وأول ما الموسم يخلص، الموسم اللي بعده بيبدأ فورًا بدوري مختلف. عمرك ما هتوصل لشاشة مفيهاش ماتش.',
      'الكاس ليه حكاية: ربع نهائي، وبعده نصف نهائي، والنهائي في استاد النيل الأولمبي بحضور جمهور الفريقين. لو كسبت النهائي فيه حفل تسليم الكاس مع مدربك وجمهورك.',
      'كل فريق ليه غريم، وماتش الغريم (الديربي) ليه طعم مختلف: جمهور معادي من أول دقيقة، وطبل، والتعليق بيقولك الديربي ماشي إزاي في آخر ربع ساعة. تقدر تشوف الديربي الجاي في شاشة البطولة.',
      'الجمهور مش صوت ثابت: بيرتفع لما تكون متقدم، وبيهدي ويبقى قلقان في آخر الماتش وإنت متقدم بهدف، وبينزل بالصوت كله لو إنت متأخر في آخر ربع ساعة. هتحس بالفرق في دمدمة المدرجات نفسها، والتعليق بيقولك الجمهور حاسس بإيه.',
      'كل فريق ليه مدرب باسمه، وصوته مختلف. لو إنت متقدم، مدرب الخصم بيغيّر خطته في الشوط التاني عشان يرجع: ممكن يطلع هجوم صريح، أو يضغط عالي عليك. ولو هو متقدم، بيقفل ورا. التعليق بيقولك إمتى غيّر وإيه اللي غيّره.',
      'في الاستراحة بين الشوطين، كابتن سامي المدرب المساعد بيسألك خطة الشوط التاني: تضغط عالي وتطلع عليهم، أو تهدّي اللعب وتمسك الكورة، أو تلعبها طويلة ورا الدفاع. كل خطة ليها طعم مختلف في الشوط التاني، وكابتن سامي بيرجع يقيّمها بعد شوية.',
      'في الفاولات القريبة من المنطقة والركنيات، القرار بيبقى في إيدك: تسدد مباشرة، تعرض في المنطقة، أو تلعبها قصيرة. ولما الخصم ياخد ركنية، إنت اللي بتختار الدفاع: رجل لرجل، ولا منطقة، ولا الحارس يخرج ويمسكها. الحارس الخروج بيعرّض مرماك لخطر لو ما لحقش. الإصابة بتوقف اللعب وبتسألك تبدّل المصاب ولا يكمّل، والفار بيراجع الأهداف اللي عليها شك.',
      'لو بتلعب من الكمبيوتر: الأرقام من 1 لـ4 بتختار القرار، حرف R بيعيد آخر تعليق، S بيقولك النتيجة والدقيقة، P بيوقف اللعب، وL بيفتح التشكيل.',
      'من القائمة الرئيسية فيه زرارين على طول: «العب ماتش الجولة» و«العب ماتش الكأس»، ومكتوب فيهم الخصم. مش محتاج تدخل البطولة كل مرة.',
      'عايز تلعب من غير ما تختار كل قرار؟ من البطولة دوس «حاكي ماتش الجولة بسرعة» وهيحسبها لك.',
      'في الكأس، لو الماتش خلص بتعادل بعد الـ90، بيلعبوا شوطين إضافيين 15 دقيقة لكل واحد. لو حد كسب فيهم، الماتش بيخلص. ولو لسه متعادلين، بتروح لركلات الترجيح: إنت اللي بتسدد، وإنت كمان اللي بيختار ناحية الحارس لما الخصم يسدد. خمس ركلات لكل فريق، ولو اتعدلوا بتكمل ركلة بركلة.',
      'من القائمة الرئيسية دوس «حالة الفريق كاملة» وهتسمع في حوالي دقيقة كل حاجة عن فريقك: مركزك في الدوري، آخر نتايجك، مين مصاب ومين موقوف، مين مش مرتاح، أقوى لاعيبتك، هدافينك، ميزانيتك، عقدك وصبر مجلس الإدارة، وماتشك الجاي ومعاده.',
      'الإصابات بتحصل في الماتش وبعده، وكل إصابة ليها مدة بالجولات، والتعليق بيقولك مين خارج ومدة قد إيه. المصاب مابيلعبش لحد ما يرجع، والبدلاء بينزلوا مكانه. الإيقاف كمان بيتعلن قبل الماتش.',
      'التدريب: من «التدريب» في القائمة تختار تدريب هجوم أو وسط أو دفاع، وكل تدريب بيرفع تقييم تلات لاعيبة من المركز بنقطة. التدريب متاح مرة كل جولة، وبكده فريقك بيتحسن على مدار الموسم.',
      'أندية تانية بتطلب لاعيبتك: بعد الجولات بتوصلك عروض من أندية على لاعيبة عندك، والتعليق بيقولك العرض أول ما يوصل. من «عروض الأندية على لاعيبتك» تقبل البيع وتاخد الفلوس في الميزانية، أو ترفض. لو رفضت، اللاعب ممكن يزعل ومستواه ينزل شوية في الماتشين الجايين، والعرض بيقف لو ما رديتش في جولتين.',
      'الكارير بيتحفظ على جهازك لوحده بعد كل ماتش وكل جولة. تقدر تقفل الصفحة أو تسيب الموبايل وترجع بعد يوم، وهتلاقي فريقك وموسمك وفلوسك زي ما هما. ومن «الكارير المحفوظ» تعرف آخر حفظ إمتى.',
      'فيه أندية أجنبية كمان: ريال مدريد وبرشلونة ومانشستر سيتي وليفربول وبايرن وباريس سان جيرمان وإنتر وأياكس، وبوروسيا دورتموند وأتلتيكو مدريد ويوفنتوس ونابولي وبنفيكا وبورتو وسبورتنغ وفنربخشة وشاختار وسلتيك والنصر والاتحاد والسد والكويت، وأندية إفريقية زي صن داونز والوداد والرجاء وسطيف وسيمبا وأسيك وفيتا وغور ماهيا. بتنزل معاك في «كأس العالم للأندية» بـ32 نادي من دور الـ32 لحد النهائي، وفي كأس العرب وكأس الأندية الأفريقية بـ16 نادي، وكأس المدن المصرية بـ16 نادي فيها فرق من الدرجة التانية. وتقدر تشتري لاعيبة منهم في السوق، وتلعب ماتش ودي ضدهم.',
      'الجو بيدخل في اللعب: مطر أو ريح أو حر أو برد، وكل واحد بيغيّر الماتش فعلًا — المطر بيقلل دقة التسديد وبيكتر الكروت والركنيات، والحر بيستهلك اللياقة أسرع، والريح بتلعب بالكرات الطويلة. من «الخطة والجو» في الماتش تشوف الجو وتغيّر أسلوبك في أي لحظة: ضغط عالي، اقفال ورا، أو كورة طويلة، وكل واحدة بتغيّر قوة فريقك ولياقته على طول.',
      'البث والقنوات: كل بطولة ليها قناة ناقلة ومعلق ومحلل في الاستوديو. أول ما الماتش يبدأ تسمع إن البث بدأ على القناة الفلانية ومين معاك في التعليق، والاستوديو بيتوقع نتيجة الماتش بالأرقام، وبين الشوطين المحلل بيتكلم باسم القناة. من «القنوات الناقلة والبث» تعرف مين ناقل إيه ومين المعلقين. أسماء القنوات حقيقية ومشهورة، لكن اللعبة غير رسمية والبث محاكاة خيالية، ومفيش أي بث حقيقي ولا صلة بأي قناة.',
      'الأصوات بقت متغيّرة على حسب الموقف: تسديدة قريبة صوتها أعلى وأحدّ من تسديدة من بعيد، الهدف صوته مختلف لو رأسية أو فاول أو بينالتي أو هجمة مرتدة، والعارضة ليها صوت معدني مختلف عن القائم، والكورة اللي بتعدي قريبة ليها شهقة جمهور، والحارس لما يلمسها بصباعه صوت الجوانتي. مفيش صوت واحد لكل حاجة.',
      'تقدر تثبّت اللعبة على شاشة موبايلك: من «ثبّت اللعبة على شاشتك» في القائمة هتلاقي الخطوات بالصوت (في الآيفون: زرار المشاركة ثم «إضافة إلى الشاشة الرئيسية»). بعد التثبيت اللعبة بتفتح كتطبيق لوحده من غير شريط سفاري، وبتشتغل من غير نت بعد أول مرة، وكل حاجة محفوظة على جهازك.',
      'كل الأندية واللاعبين خياليين، ومفيش أي شعارات أو صور.'
    ];
    paras.push(`${VERSION_LINE}. الترقيم بيتزوّد مع كل شحنة: الرقم الكبير للتحديثات الكبيرة، والرقم الصغير لكل شحنة عادية.`);
    paras.forEach(t => { const p = document.createElement('p'); p.textContent = t; body.appendChild(p); });
    this.narr.say(VERSION_SPOKEN);
    this.show('help', { speak: 'شرح اللعبة.' });
  };
}
