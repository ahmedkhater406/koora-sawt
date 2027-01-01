// محرك الماتش: الدقايق، الوقت البدل، القرارات، الأهداف، الكروت، التبديلات.
import { CLUB_BY_ID, startingEleven, styleOf, starOf } from './data.js';
import { C, resetCommentary } from './commentary.js';
import * as WX from './weather.js';

const rnd = () => Math.random();
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));

function sideOf(clubId, isHome, suspended = [], squad = null){
  const club = CLUB_BY_ID[clubId];
  let xi, bench;
  if (squad && squad.length >= 11){
    // تشكيلة اللاعب نفسه (اللي بيشتري ويبيع فيها)
    const list = squad.map(p => ({ ...p, stamina: 100 }));
    xi = list.slice(0, 11);
    bench = list.slice(11, 16);
  } else {
    const base = startingEleven(clubId);
    xi = base.xi; bench = base.bench;
  }
  // الموقوفين بيقعدوا برة، والبدلاء بينزلوا مكانهم
  if (suspended && suspended.length){
    for (let i = 0; i < xi.length; i++){
      if (!suspended.includes(xi[i].name)) continue;
      const rep = bench.find(b => !suspended.includes(b.name) && !xi.some(x => x.name === b.name));
      if (rep){ bench.splice(bench.indexOf(rep), 1); xi[i] = rep; }
    }
  }
  return { club, xi, bench, subs: 0, goals: [], yellows: [], reds: [], isHome };
}

export class Match {
  constructor({ homeId, awayId, userSide = 0, suspended = [], needsWinner = false, squad = null }){
    this.needsWinner = !!needsWinner;
    this.levelAfterET = false;
    this.sides = [sideOf(homeId, true, userSide === 0 ? suspended : [], userSide === 0 ? squad : null),
                  sideOf(awayId, false, userSide === 1 ? suspended : [], userSide === 1 ? squad : null)];
    this.styles = [styleOf(homeId), styleOf(awayId)];
    // الجو بيدخل في حسابات الماتش كلها: التسديد، اللياقة، الكروت، الركنيات
    this.weather = WX.pick(`${homeId}|${awayId}|${new Date().toISOString().slice(0, 10)}`);
    // خطة اللاعب في نص الماتش: بتغيّر القوة واللياقة فعليًا
    this.tactic = 'balanced';
    // الموميمنتم: مين ماسك اللعب دلوقتي. بيزيد مع الهدف والفرص وبيقل مع الكروت،
    // وبيأثر على القوة والتسديد، وبيتصفّر بالتدريج لو مفيش حاجة بتحصل.
    this.momentum = 0;
    // فورم اللاعيبة: بيرفع أو ينزّل قوة الفريق في الماتش
    this.formMod = [0, 0];
    this._usedLines = new Map();
    // قرارات قابلة للمراجعة: آخر الأحداث المهمة في الماتش
    this.decisions = [];
    this.varReviews = 0;
    this.stars = [starOf(homeId), starOf(awayId)];
    this.difficulty = 'normal';
    this.userSide = userSide;
    this.minute = 0;
    this.score = [0, 0];
    this.phase = 'first';
    this.possession = rnd() < 0.5 ? 0 : 1;
    this.zone = 1;
    this.pending = null;
    this.done = false;
    this.events = [];
    this.stats = { shots: [0,0], onTarget: [0,0], corners: [0,0], fouls: [0,0] };
    this.added1 = ri(1, 3);
    this.added2 = ri(2, 5);
    this._saidAdded1 = false;
    this._saidAdded2 = false;
    this._landmarks = {};
    this.goalCount = {};
    this.talk = null;
    this.talkId = null;
    this.captain = null;
    this.captainId = null;
    this._captainDone = false;
    this._captainChecked = false;
    this._lateDone = false;
    this.halfScore = [0, 0];
    this.halfShots = [0, 0];
    this._talkChecked = false;
    this._coachDone = false;
    resetCommentary();
  }

  get homeName(){ return this.sides[0].club.name; }
  get awayName(){ return this.sides[1].club.name; }
  get endFirst(){ return 45 + this.added1; }
  get endSecond(){ return 90 + this.added2; }

  // الفرق بين تقييم اللاعيبة اللي في الملعب وأرقام النادي: التدريب والإصابات
  // واللياقة والاستبعاد كلهم بيبقى ليهم وزن حقيقي في القوة
  xiEdge(side, part){
    const s = this.sides[side];
    if (!s || !s.xi || !s.xi.length) return 0;
    const roles = part === 'att' ? ['ATT'] : part === 'mid' ? ['MID'] : ['DEF', 'GK'];
    const list = s.xi.filter(p => roles.includes(p.role));
    if (!list.length) return 0;
    let sum = 0;
    for (const p of list) sum += (Number(p.rating) || 70);
    const avg = sum / list.length;
    const nominal = part === 'att' ? s.club.att : part === 'mid' ? s.club.mid : s.club.def;
    return (avg - (Number(nominal) || 75)) * 0.5;
  }

  strength(side, part){
    const s = this.sides[side];
    let diff = 1;
    if (this.difficulty === 'easy') diff = side === this.userSide ? 1.08 : 0.94;
    else if (this.difficulty === 'hard') diff = side === this.userSide ? 0.92 : 1.08;
    let base = part === 'att' ? s.club.att : part === 'mid' ? s.club.mid : s.club.def;
    base += this.xiEdge(side, part);
    const st = this.styles[side];
    if (st === 'attacking') base += part === 'att' ? 4 : (part === 'def' ? -3 : 0);
    else if (st === 'defensive') base += part === 'def' ? 4 : (part === 'att' ? -3 : 0);
    else if (st === 'pressing') base += part === 'mid' ? 3 : (part === 'def' ? 2 : 0);
    // خطة الاستراحة بتأثر على الشوط التاني بس
    if (this.talk && side === this.userSide && this.minute >= 45){
      base += this.talk[part] || 0;
    }
    // قرار الكابتن في آخر ربع ساعة
    if (this.captain && this.minute >= 76){
      if (side === this.userSide) base += this.captain[part] || 0;
      else base += this.captain.opp || 0;
    }
    // خطة اللاعب في نص الماتش: ضغط عالي، اقفال ورا، أو كورة طويلة
    if (side === this.userSide && this.tactic && this.tactic !== 'balanced'){
      if (this.tactic === 'press') base += part === 'mid' ? 4 : part === 'att' ? 2 : 0;
      else if (this.tactic === 'park') base += part === 'def' ? 6 : part === 'att' ? -5 : 0;
      else if (this.tactic === 'long') base += part === 'att' ? 3 : part === 'mid' ? -3 : 1;
    }
    // الموميمنتم: اللي ماسك اللعب بيلعب أسرع وأجرأ
    const fm = (this.formMod && this.formMod[side]) || 0;
    if (fm) base = base * (1 + fm);
    const mom = this.momentum || 0;
    if (mom) base += (side === this.userSide ? mom : -mom) / 12;
    const avgStam = s.xi.reduce((a,p) => a + p.stamina, 0) / Math.max(1, s.xi.length);
    const fatigue = 0.78 + 0.22 * (avgStam / 100);
    const men = s.xi.length / 11;
    return base * diff * fatigue * men + (s.isHome ? 3 : 0);
  }

  player(side, role){
    const pool = this.sides[side].xi.filter(p => p.role === role);
    if (!pool.length) return this.sides[side].xi[0];
    return pool[Math.floor(rnd() * pool.length)];
  }

  // اسم اللاعب: ساعات بالاسم الأول بس، عشان التعليق ما يبقاش مكرر
  nm(p){
    if (!p) return '';
    const parts = p.name.split(' ');
    return (parts.length > 1 && rnd() < 0.45) ? parts[0] : p.name;
  }

  summary(){
    return {
      minute: this.minute, score: this.score.slice(), possession: this.possession,
      homeName: this.homeName, awayName: this.awayName, stats: this.stats,
      done: this.done, phase: this.phase
    };
  }

  _log(text){
    this.events.push({ minute: this.minute, text });
    if (this.events.length > 60) this.events.shift();
  }

  _clock(){
    this.minute += ri(1, 2);
    this.momentum = Math.round((this.momentum || 0) * 0.94);
    for (let i = 0; i < this.sides.length; i++){
      const s = this.sides[i];
      const extra = this.styles[i] === 'pressing' ? 0.35 : 0;
      const talkDrain = i !== this.userSide ? 0
        : this.talkId === 'talk-push' ? 0.3
        : this.talkId === 'talk-calm' ? -0.2 : 0;
      for (const p of s.xi) p.stamina = Math.max(18, p.stamina - Math.max(0.15, 0.5 + rnd() * 0.8 + extra + talkDrain) * (this.weather ? this.weather.staminaMul : 1) * (i === this.userSide && this.tactic === 'press' ? 1.22 : i === this.userSide && this.tactic === 'park' ? 0.85 : 1));
    }
    // إصابة نادرة
    if (!this.injuryPending && rnd() < 0.007){
      const s = this.sides[this.userSide];
      const pool = s.xi.filter(p => p.role !== 'GK');
      if (pool.length > 1 && s.subs < 3){
        const p = pool[Math.floor(rnd() * pool.length)];
        p.stamina = Math.max(15, p.stamina - 35);
        this.injuryPending = p.name;
        this._log(`${this.minute}′ إصابة: ${p.name}`);
      }
    }
  }

  // تنويع السطور اللي بتتقال كتير في الماتش: نفس الجملة ما تتكررش في نفس الماتش
  _vary(key, arr){
    if (!this._usedLines) this._usedLines = new Map();
    let used = this._usedLines.get(key);
    if (!used){ used = new Set(); this._usedLines.set(key, used); }
    let pool = arr.filter(x => !used.has(x));
    if (!pool.length){ used.clear(); pool = arr.slice(); }
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    used.add(chosen);
    return chosen;
  }

  // تسجيل قرار مهم عشان الفار يقدر يراجعه بعدين
  noteDecision(kind, side, extra){
    this.decisions.push(Object.assign({ kind, side, minute: this.minute, at: Date.now() }, extra || {}));
    if (this.decisions.length > 12) this.decisions.shift();
  }

  // طلب مراجعة من الفار: بيراجع آخر قرار مهم، وبيطلع قرار نهائي
  requestReview(userSide){
    if (this.done) return { ok: false, text: 'الماتش خلص.' };
    if (this.varReviews >= 2) return { ok: false, text: 'استهلكت مراجعتين الفار في الماتش ده. مفيش مراجعة تانية.' };
    const recent = this.decisions.filter(d => d.minute >= this.minute - 12);
    if (!recent.length) return { ok: false, text: 'مفيش قرار قريب يستاهل مراجعة. الفار بيراجع الأهداف والكروت والجزاءات بس.' };
    this.varReviews++;
    const d = recent[recent.length - 1];
    const bias = this.refBias || 0;
    const mine = d.side === userSide;
    // القرار بيتقلب لو الدليل قوي: البias بيقلل فرصة التصحيح لصالحك
    const flipChance = Math.max(0.15, Math.min(0.6, 0.35 + (mine ? -bias : bias) * 0.5));
    const flip = Math.random() < flipChance;
    const lines = [`طلب مراجعة على قرار الدقيقة ${d.minute}. الفار بيراجع...`];
    if (d.kind === 'goal'){
      if (flip){
        this.score[d.side] = Math.max(0, this.score[d.side] - 1);
        const g = this.sides[d.side].goals;
        if (g.length) g.pop();
        this._log(`${this.minute}′ الفار لغى هدف في الدقيقة ${d.minute}`);
        lines.push(mine
          ? `الفار لغى الهدف! تسلل في البداية، والنتيجة بقت ${this.score[0]} مقابل ${this.score[1]}.`
          : `الفار لغى هدف ${this.sides[d.side].club.short}! تسلل، والنتيجة بقت ${this.score[0]} مقابل ${this.score[1]}.`);
      } else {
        lines.push(`المراجعة خلصت: الهدف صحيح، والنتيجة زي ما هي ${this.score[0]} مقابل ${this.score[1]}.`);
      }
    } else if (d.kind === 'card'){
      if (flip){
        const arr = this.sides[d.side].yellows;
        const idx = arr.findIndex(y => y.player === d.player);
        if (idx >= 0) arr.splice(idx, 1);
        lines.push(mine ? `الكارت اتلغى! ${d.player} ما كانش يستاهل الإنذار.` : `الكارت على ${d.player} اتلغى بعد المراجعة.`);
      } else {
        lines.push('المراجعة أكدت الكارت. القرار ثابت.');
      }
    } else if (d.kind === 'penalty'){
      if (flip){
        lines.push(mine ? 'الفار شاف إنها مش جزاء. الكورة رجعت للعب.' : 'الفار أكد إنها جزاء للخصم.');
        this.pending = null;
      } else {
        lines.push('المراجعة أكدت الجزاء.');
      }
    } else {
      lines.push('المراجعة خلصت، والقرار ثابت.');
    }
    if (!flip && mine) lines.push('الحكم مش مقتنع، وده ممكن يخليه أقسى معاك بعد كده.');
    if (!flip && mine) this.refBias = Math.min(0.6, (this.refBias || 0) + 0.08);
    return { ok: true, lines };
  }

  // رجل الماتش: الأكثر تأثيرًا في فريقه
  manOfTheMatch(){
    const me = this.userSide;
    const side = this.sides[me];
    const tally = {};
    for (const g of (side.goals || [])) tally[g.scorer] = (tally[g.scorer] || 0) + 3;
    let best = null, bestScore = -1;
    for (const p of side.xi){
      const sc = (tally[p.name] || 0) + (p.rating || 70) / 40;
      if (sc > bestScore){ bestScore = sc; best = p; }
    }
    if (!best) return null;
    if (!(side.goals || []).length){
      // من غير أهداف: أحسن تقييم في الفريق
      let pick = null;
      for (const pl of side.xi){ if (!pick || (pl.rating || 0) > (pick.rating || 0)) pick = pl; }
      if (pick) return { name: pick.name, goals: 0, reason: this.score[1 - me] === 0 ? 'قاد الفريق لماتش من غير أهداف' : 'كان أحسن واحد في فريقه النهاردة', club: side.club.name };
    }
    const goals = (side.goals || []).filter(g => g.scorer === best.name).length;
    const conceded = this.score[1 - me];
    let reason;
    if (goals >= 2) reason = `سجل ${goals} أهداف، وكان الفرق في الماتش`;
    else if (goals === 1) reason = 'سجل الهدف وكان أخطر واحد في فريقه';
    else if (conceded === 0 && best.role === 'GK') reason = 'حافظ على شباكه نضيفة وأنقذ أكتر من كورة';
    else if (conceded === 0) reason = 'قاد الدفاع لماتش من غير أهداف';
    else reason = 'كان أكتر واحد بيلعب وبيحاول لحد آخر دقيقة';
    return { name: best.name, goals, reason, club: side.club.name };
  }

  // سجل قرارات الحكم في الماتش
  decisionLog(){
    const out = [];
    const nm = (side) => (side === 0 ? this.homeName : this.awayName);
    for (const d of (this.decisions || [])){
      if (d.kind === 'goal') out.push(`الدقيقة ${d.minute}: هدف لـ${nm(d.side)}، سجله ${d.player || 'لاعب'}.`);
      else if (d.kind === 'card') out.push(`الدقيقة ${d.minute}: إنذار لـ${d.player || 'لاعب'} من ${nm(d.side)}.`);
      else if (d.kind === 'penalty') out.push(`الدقيقة ${d.minute}: جزاء لـ${nm(d.side)}.`);
    }
    for (const y of (this.sides[0].yellows || [])) if (!out.some(l => l.indexOf(y.player) >= 0)) out.push(`الدقيقة ${y.minute || '؟'}: إنذار لـ${y.player} من ${this.homeName}.`);
    for (const y of (this.sides[1].yellows || [])) if (!out.some(l => l.indexOf(y.player) >= 0)) out.push(`الدقيقة ${y.minute || '؟'}: إنذار لـ${y.player} من ${this.awayName}.`);
    if (this.varReviews) out.push(`عدد مراجعات الفار في الماتش: ${this.varReviews}.`);
    return out;
  }

  // الخصم بيطلب مراجعة على هدفك: ممكن يتلغي لو فيه تسلل
  opponentReview(userSide){
    const recent = this.decisions.filter(d => d.side === userSide && d.kind === 'goal' && d.minute >= this.minute - 3);
    if (!recent.length) return null;
    const d = recent[recent.length - 1];
    const bias = this.refBias || 0;
    const flip = Math.random() < Math.max(0.2, Math.min(0.65, 0.4 + bias * 0.6));
    const lines = [`الخصم طلب مراجعة على هدفك في الدقيقة ${d.minute}. الفار بيراجع...`];
    if (flip){
      this.score[userSide] = Math.max(0, this.score[userSide] - 1);
      const g = this.sides[userSide].goals;
      if (g.length) g.pop();
      this._log(`${this.minute}′ الفار لغى هدفك في الدقيقة ${d.minute}`);
      lines.push(`الفار لغى الهدف! تسلل في بداية الهجمة، والنتيجة بقت ${this.score[0]} مقابل ${this.score[1]}.`);
    } else {
      lines.push(`المراجعة خلصت: الهدف صحيح، والنتيجة زي ما هي ${this.score[0]} مقابل ${this.score[1]}.`);
    }
    return lines;
  }

  _mom(delta){
    this.momentum = Math.max(-100, Math.min(100, (this.momentum || 0) + delta));
    return this.momentum;
  }

  _flip(newPoss, zone = 0){
    this.possession = newPoss;
    this.zone = zone;
  }

  _flavor(){
    const m = this.minute;
    const diff = Math.abs(this.score[0] - this.score[1]);
    if (m >= 80 && diff <= 1 && rnd() < 0.4) return { line: C.tension(), sound: 'tension' };
    const mark = [15, 30, 60, 75, 85].find(v => m >= v && !this._landmarks[v]);
    if (mark && rnd() < 0.55){
      this._landmarks[mark] = true;
      return { line: C.landmark(mark) };
    }
    if (rnd() < 0.22){
      if (rnd() < 0.35) return { line: C.chant(this.sides[this.possession].club.short), sound: 'chant', soundArg: this.sides[this.possession].club.chant || 'drums' };
      return { line: C.atmosphere(m) };
    }
    return null;
  }

  next(){
    if (this.done) return { beats: [], pending: null, done: true };

    // الشوط الأول
    if (this.phase === 'first'){
      if (this.minute >= this.endFirst){
        this.phase = 'half';
        this.possession = rnd() < 0.5 ? 0 : 1;
        this.zone = 1;
        this.halfScore = this.score.slice();
        this.halfShots = this.stats.shots.slice();
        const me = this.userSide;
        const talkPending = { type: 'talk', choices: C.talkChoices() };
        this.pending = talkPending;
        return { beats: [
          { line: C.halfTime(this.homeName, this.awayName, this.score[0], this.score[1]), sound: 'halfTime' },
          { line: `التسديدات في الشوط الأول: ${this.homeName} ${this.stats.shots[0]}، ${this.awayName} ${this.stats.shots[1]}.` },
          { who: 'coach', line: C.coachAsk(this.sides[me].club.short, this.score[me], this.score[1 - me]), pause: 300 }
        ], pending: talkPending, halftime: true };
      }
      if (this.minute >= 45 && !this._saidAdded1){
        this._saidAdded1 = true;
        return { beats: [{ line: C.added(this.added1) }], pending: null };
      }
    }
    if (this.phase === 'half'){
      this.phase = 'second';
      this.minute = 45;
      return { beats: [{ line: C.secondHalf(this.talkId), sound: 'whistle' }], pending: null };
    }
    if (this.phase === 'second'){
      if (this.minute >= this.endSecond){
        // ماتش محتاج فايز ومتعادل؟ أشواط إضافية قبل الترجيح
        if (this.needsWinner && this.score[0] === this.score[1]){
          this.phase = 'et1';
          this.minute = 90;
          return { beats: [
            { line: C.etStart(this.score[0], this.score[1]), sound: 'whistle' },
            { line: `الأشواط الإضافية: 15 دقيقة + 15 دقيقة، وبعدها ركلات ترجيح لو فضلنا متعادلين.` }
          ], pending: null };
        }
        this.done = true;
        return { beats: [
          { line: C.fullTime(this.homeName, this.awayName, this.score[0], this.score[1]), sound: 'fullTime' },
          { line: `الركنيات: ${this.stats.corners[0]} مقابل ${this.stats.corners[1]}. الأخطاء: ${this.stats.fouls[0]} مقابل ${this.stats.fouls[1]}.` }
        ], pending: null, done: true };
      }
      if (this.minute >= 90 && !this._saidAdded2){
        this._saidAdded2 = true;
        return { beats: [{ line: C.added(this.added2) }], pending: null };
      }
    }
    if (this.phase === 'et1'){
      if (this.minute >= 105){
        this.phase = 'etbreak';
        return { beats: [{ line: C.etBreak(this.score[0], this.score[1]), sound: 'whistle' }], pending: null };
      }
    }
    if (this.phase === 'etbreak'){
      this.phase = 'et2';
      this.minute = 105;
      return { beats: [{ line: C.etSecond(), sound: 'whistle' }], pending: null };
    }
    if (this.phase === 'et2'){
      if (this.minute >= 120){
        this.done = true;
        if (this.score[0] === this.score[1]) this.levelAfterET = true;
        return { beats: [
          { line: this.score[0] === this.score[1] ? C.etEnd(this.score[0], this.score[1]) : C.fullTime(this.homeName, this.awayName, this.score[0], this.score[1]), sound: 'fullTime' },
          { line: `الركنيات: ${this.stats.corners[0]} مقابل ${this.stats.corners[1]}. الأخطاء: ${this.stats.fouls[0]} مقابل ${this.stats.fouls[1]}.` }
        ], pending: null, done: true };
      }
    }

    const coachBeat = this._managerBeat();
    if (coachBeat) return coachBeat;
    const lateBeat = this._lateBeat();
    if (lateBeat) return lateBeat;

    if (this.phase === 'second' && !this._captainDone && this.minute >= 76){
      const diff = this.score[this.userSide] - this.score[1 - this.userSide];
      if (Math.abs(diff) === 1){
        this._captainDone = true;
        const cap = this._captain();
        this.pending = { type: 'captain', player: cap ? cap.name : '', choices: C.captainChoices(diff > 0) };
        return { beats: [{ who: 'captain', line: C.captainIntro(cap ? cap.name : 'الكابتن', diff > 0), pause: 200 }], pending: this.pending };
      }
    }
    if (this.phase === 'second' && this.captainId && !this._captainChecked && this.minute >= 88){
      this._captainChecked = true;
      const me = this.userSide;
      const diff = this.score[me] - this.score[1 - me];
      const ok = this.captainId === 'cap-allin' ? diff >= 0 : diff > 0;
      return { beats: [{ who: 'captain', line: C.captainEffect(this.captainId, ok) }], pending: null };
    }
    if (this.phase === 'second' && this.talkId && !this._talkChecked && this.minute >= 58){
      this._talkChecked = true;
      return { beats: [{ line: C.talkEffect(this.talkId, this._talkPositive()), who: 'coach' }], pending: null };
    }

    this._clock();
    const beats = [];
    const fl = this._flavor();
    if (fl) beats.push(fl);
    const r = this._decide();
    return { beats: beats.concat(r.beats), pending: r.pending };
  }

  _decide(){
    if (this.injuryPending){
      const name = this.injuryPending;
      this.injuryPending = null;
      this.pending = { type: 'injury', player: name, choices: [
        { id: 'sub-injured', label: `بدّل ${name}` },
        { id: 'keep-injured', label: 'يكمّل لحد ما نقدر' }
      ] };
      return { beats: [{ line: C.injury(name), sound: 'injuryHush' }], pending: this.pending };
    }
    if (this.possession === this.userSide){
      const me = this.sides[this.userSide];
      const p = this.player(this.userSide, this.zone >= 2 ? 'ATT' : 'MID');
      const choices = C.attackChoices(this.nm(p), this.zone);
      this.pending = { type: 'attack', zone: this.zone, player: p.name, choices };
      return { beats: [{ line: this.zone >= 2
          ? this._vary('arrive', [
              `${this.nm(p)} وصل بيه الكورة لحد المنطقة، و${me.club.short} قدام المرمى.`,
              `${this.nm(p)} دخل بالكورة جوه المنطقة، و${me.club.short} في وضع خطير.`,
              `الكورة وصلت لـ${this.nm(p)} جوه المنطقة، والفرصة كبيرة.`,
              `${this.nm(p)} بقى قدام المرمى، والدفاع بيتحرك نحوه.`
            ])
          : C.buildup(me.club.short, this.nm(p)) }],
        pending: this.pending };
    }
    if (this.zone >= 1){
      const opp = this.sides[1 - this.userSide];
      const att = this.player(1 - this.userSide, 'ATT');
      this.pending = { type: 'defend', player: att.name, choices: C.defendChoices(opp.club.short) };
      return { beats: [{ line: this._vary('oppRun', [
          `${this.nm(att)} بيجري بالكورة ناحية مرماك، و${opp.club.short} في هجمة.`,
          `${this.nm(att)} خد الكورة وطلع بيها، و${opp.club.short} بيبني هجمة.`,
          `${opp.club.short} بيعمل هجمة من ناحية ${this.nm(att)}، ودفاعك بيتراجع.`,
          `الكورة مع ${this.nm(att)} في النص، و${opp.club.short} بيدور على ثغرة.`
        ]) }],
               pending: this.pending };
    }
    return { beats: this._opponentBuildUp() };
  }

  _opponentBuildUp(){
    const opp = 1 - this.userSide;
    const me = this.userSide;
    const p = this.player(opp, 'MID');
    const beats = [{ line: C.buildup(this.sides[opp].club.short, this.nm(p)), sound: rnd() < 0.5 ? 'pass' : null }];
    const pAdv = clamp(0.62 + (this.strength(opp,'mid') - this.strength(me,'mid')) / 150, 0.3, 0.9);
    if (rnd() < pAdv){
      this.zone = 1;
      if (rnd() < 0.3){
        const shooter = this.player(opp, 'ATT');
        beats.push({ line: `${this.nm(shooter)} جرّب تسديدة من بعيد!`, sound: 'kick', soundArg: 0.8 });
        this._shot(opp, shooter, 0.55, beats);
      }
    } else {
      this._flip(me, 0);
      beats.push({ line: pickOwnBallLine(this.sides[me].club.short, this._vary.bind(this)) });
    }
    return beats;
  }

  choose(actionId){
    const pend = this.pending;
    this.pending = null;
    if (!pend) return { beats: [], pending: null };
    if (pend.type === 'attack') return this._attack(actionId);
    if (pend.type === 'defend') return this._defend(actionId);
    if (pend.type === 'talk') return this._talk(actionId);
    if (pend.type === 'captain') return this._captainCall(actionId);
    if (pend.type === 'penalty') return this._penalty(actionId);
    if (pend.type === 'freekick') return this._freeKick(actionId);
    if (pend.type === 'corner') return this._corner(actionId);
    if (pend.type === 'defcorner') return this._defCorner(actionId);
    if (pend.type === 'counter') return this._counter(actionId);
    if (pend.type === 'injury'){
      if (actionId === 'sub-injured') return { beats: [], pending: null, openLineup: true };
      return { beats: [{ line: C.injuryStay(pend.player), sound: 'injuryHush' }], pending: null };
    }
    return { beats: [], pending: null };
  }

  _attack(action){
    const me = this.userSide, opp = 1 - me;
    const beats = [];
    const att = this.strength(me, 'att'), def = this.strength(opp, 'def');
    const midA = this.strength(me, 'mid'), midD = this.strength(opp, 'mid');
    const shooter = this.player(me, 'ATT');
    const creator = this.player(me, 'MID');

    // خط التسلل: كل هجمة فيها احتمال إن المهاجم سبق الدفاع، والقرار على تمركزه
    if (['shoot', 'through', 'cross', 'forward', 'dribble'].includes(action)){
      const lineChk = this._offsideCall(me, opp, shooter, beats, { base: Math.max(0.05, Math.min(0.16, 0.10 - (att - def) / 400)) });
      if (lineChk && lineChk.offside){ this._flip(opp, 0); return { beats, pending: null }; }
    }

    if (action === 'shoot'){
      beats.push({ line: this._vary('shot', [
        `${this.nm(shooter)} بيشوط!`,
        `${this.nm(shooter)} جرّبها من مكانه!`,
        `تسديدة من ${this.nm(shooter)}!`,
        `${this.nm(shooter)} بيضرب ناحية المرمى!`
      ]), sound: 'kick', soundArg: 1.3 });
      return this._shot(me, shooter, this.zone >= 2 ? 1.0 : 0.6, beats);
    }
    if (action === 'cross'){
      const p = clamp(0.45 + (midA - def) / 160, 0.2, 0.8);
      if (rnd() < p){
        beats.push({ line: `عرضية حلوة من ${this.nm(creator)} في المنطقة!`, sound: 'pass' });
        const header = this.player(me, 'ATT');
        beats.push({ line: `${this.nm(header)} بيضربها برأسه!`, sound: 'kick', soundArg: 0.95 });
        return this._shot(me, header, 0.75, beats, 'header');
      }
      beats.push({ line: 'العرضية طلعت ضعيفة، والدفاع شالها.', sound: 'tackle' });
      this._flip(opp, 0);
      return { beats, pending: null };
    }
    if (action === 'through'){
      const p = clamp(0.5 + (midA - def) / 150, 0.2, 0.82);
      if (rnd() < p){
        beats.push({ line: `تمريرة بين المدافعين، و${this.nm(shooter)} لوحده قدام المرمى!`, sound: 'pass' });
        return this._shot(me, shooter, 1.25, beats, 'break');
      }
      beats.push({ line: 'التمريرة اتقطعت، والخصم خد الكورة.', sound: 'tackle' });
      this._flip(opp, 0);
      return { beats, pending: null };
    }
    if (action === 'dribble'){
      const p = clamp(0.5 + (att - def) / 150, 0.2, 0.8);
      if (rnd() < p){
        beats.push({ line: C.dribbleOk(this.nm(shooter)), sound: 'roll' });
        if (this.zone >= 2) return this._shot(me, shooter, 1.1, beats);
        this.zone = Math.min(2, this.zone + 1);
        return { beats, pending: null };
      }
      if (rnd() < 0.3){
        this.stats.fouls[opp]++;
        beats.push({ line: C.foul(this.nm(this.player(opp,'DEF')), this.nm(shooter)), sound: 'whistle' });
        if (this.zone >= 2 && rnd() < 0.35){
          beats.push({ line: C.penalty(this.sides[me].club.short), sound: 'whistle' });
          this._log('بينالتي لـ' + this.sides[me].club.short);
          this.pendingPlayer = shooter.name;
          this.pending = { type: 'penalty', player: shooter.name, choices: C.penaltyChoices() };
          return { beats, pending: this.pending };
        }
        beats.push({ line: C.freeKick(this.sides[me].club.short) });
        this.pending = { type: 'freekick', player: shooter.name, choices: C.freekickChoices() };
        return { beats, pending: this.pending };
      }
      beats.push({ line: C.dribbleBad(this.nm(shooter), this.nm(this.player(opp,'DEF'))), sound: 'tackle' });
      this._flip(opp, 0);
      return { beats, pending: null };
    }
    if (action === 'forward'){
      const p = clamp(0.62 + (midA - midD) / 170, 0.3, 0.9);
      if (rnd() < p){
        const to = this.player(me, 'ATT');
        beats.push({ line: C.passOk(this.nm(creator), this.nm(to)), sound: 'pass' });
        this.zone = Math.min(2, this.zone + 1);
        return { beats, pending: null };
      }
      beats.push({ line: C.passBad(this.nm(creator), this.nm(this.player(opp,'MID'))), sound: 'tackle' });
      this._flip(opp, 0);
      return { beats, pending: null };
    }
    if (action === 'long'){
      const p = clamp(0.42 + (midA - def) / 150, 0.15, 0.75);
      if (rnd() < p){
        beats.push({ line: C.longOk(this.nm(shooter)), sound: 'pass' });
        this.zone = 2;
        return { beats, pending: null };
      }
      beats.push({ line: C.longBad(this.nm(this.sides[opp].xi[0])), sound: 'glove' });
      this._flip(opp, 0);
      return { beats, pending: null };
    }
    beats.push({ line: 'رجّعت الكورة ورا، وبتبني من جديد.', sound: 'pass' });
    this.zone = 0;
    return { beats, pending: null };
  }

  // التسلل: القرار على حسب تمركز المهاجم وسرعته مقابل خط الدفاع، مش عملة عشوائية.
  // بيرجع true لو اتاحتسب تسلل (وبيتكلم لو الفار راجعه).
  _offsideCall(side, opp, player, beats, opts = {}){
    const att = this.strength(side, 'att'), def = this.strength(opp, 'def');
    const edge = (att - def) / 100;                       // الفريق الأسرع بيكسر التسلل أكتر
    const base = opts.base != null ? opts.base : Math.max(0.10, Math.min(0.34, 0.22 - edge));
    const roll = rnd();
    if (roll >= base) return false;
    const tight = (base - roll) < base * 0.45;            // قرار على الحد
    beats.push({ line: C.offside(this.nm(player)), sound: 'offsideFlag' });
    // الفار بيراجع القرارات الحدّية أكتر
    const reviewChance = tight ? 0.85 : 0.35;
    if (rnd() < reviewChance){
      beats.push({ line: C.varOffsideCheck(this.nm(player)), sound: 'varDrone', pause: 700 });
      const overturn = tight ? 0.75 : 0.35;
      if (rnd() < overturn){
        beats.push({ line: C.varOffsideOverturned(this.nm(player)), sound: 'ooh' });
        return { offside: false, overturned: true };
      }
      beats.push({ line: C.varOffsideStands(this.nm(player)), sound: 'boo' });
    }
    return { offside: true, overturned: false };
  }

  _shot(side, shooter, quality, beats, kind){
    this._goalFlavor = kind || '';
    const opp = 1 - side;
    const att = this.strength(side, 'att'), def = this.strength(opp, 'def');
    let p = clamp(0.19 + (att - def) / 85, 0.07, 0.55) * quality;
    // الجو بيأثر على دقة التسديد، وخطة اللاعب كمان
    try { if (this.weather) p *= this.weather.shotMul; } catch(e){}
    try { p *= 1 + ((side === this.userSide ? (this.momentum || 0) : -(this.momentum || 0)) / 220); } catch(e){}
    if (side === this.userSide && this.tactic === 'long') p *= 0.94;
    if (side === this.userSide && this.tactic === 'press') p *= 1.05;
    p = clamp(p, 0.03, 0.6);
    this.stats.shots[side]++;
    const r = rnd();
    const keeper = this.sides[opp].xi[0];
    const me = this.userSide;

    if (r < p){
      if (rnd() < 0.28){
        beats.push({ line: C.varCheck(), sound: 'varDrone', pause: 600 });
        if (rnd() < 0.45){
          beats.push({ line: C.varNoGoal(this.nm(shooter)), sound: 'boo', pause: 900 });
          this._flip(opp, 0);
          return { beats, pending: null };
        }
        beats.push({ line: C.varGoal(), sound: 'goal' });
      }
      this.score[side]++;
      this.stats.onTarget[side]++;
      this._mom(side === this.userSide ? 28 : -28);
      const before = this.score[1 - side];
      const scored = this.score[side];
      const isMine = side === me;
      const key = shooter.name;
      this.goalCount[key] = (this.goalCount[key] || 0) + 1;
      this.sides[side].goals.push({ minute: this.minute, scorer: shooter.name });
      this.noteDecision('goal', side, { player: shooter.name });
      const ctx = {
        equalizer: scored === before,
        goAhead: scored === before + 1 && before > 0,
        late: this.minute >= 85,
        hatTrick: this.goalCount[key] === 3
      };
      const isStar = this.stars[side] && this.stars[side].name === shooter.name;
      const kindUse = kind || (quality >= 1.2 ? 'break' : quality <= 0.62 ? 'long' : null);
      let line = isMine
        ? (kindUse
            ? C.goalOfKind(kindUse, this.nm(shooter), this.minute, scored, before)
            : C.goal(this.nm(shooter), this.sides[side].club.short, this.minute, scored, before, this.sides[opp].club.short, ctx))
        : (kindUse
            ? C.goalAgainstOfKind(kindUse, this.nm(shooter), this.sides[side].club.name, this.minute, this.score[me], this.score[1 - me])
            : C.goalAgainst(this.nm(shooter), this.sides[side].club.name, this.minute, this.score[me], this.score[1 - me]));
      if (isStar) line += ' نجم الفريق بيسجل.';
      this._log(`${this.minute}′ ${isMine ? 'هدف' : 'هدف عليك'}: ${shooter.name}`);
      beats.push({ line, sound: 'goal', soundArg: this._goalFlavor || '', tone: 'goal', pause: 350, ring: 1400, scorer: shooter.name, mine: isMine });
      if (!isMine) beats.push({ sound: 'crowdQuiet' });
      beats.push({ line: C.replay(kindUse || 'open', this.nm(shooter)), pause: 500 });
      this._flip(opp, 0);
      return { beats, pending: null };
    }
    if (r < p + 0.24){
      this.stats.onTarget[side]++;
      this._mom(side === this.userSide ? 6 : -6);
      beats.push({ line: side === me ? C.savedShot(this.nm(keeper), this.nm(shooter)) : `${this.nm(shooter)} سدد، و${this.nm(keeper)} صدّها!`, sound: 'save' });
      this._flip(opp, 0);
      return { beats, pending: null };
    }
    if (r < p + 0.34){
      const bar = rnd() < 0.45;
      this._mom(side === this.userSide ? 5 : -5);
      beats.push({ line: C.post(this.nm(shooter)), sound: bar ? 'crossbar' : 'post' });
      return { beats, pending: null };
    }
    if (r < p + 0.44){ beats.push({ line: C.blocked(this.nm(this.player(opp,'DEF'))), sound: 'tackle' }); this._flip(opp, 0); return { beats, pending: null }; }
    if (r < p + 0.44 + 0.08 * (this.weather ? this.weather.cornerMul : 1)){
      this.stats.corners[side]++;
      this._mom(side === this.userSide ? 4 : -4);
      beats.push({ line: C.corner(this.sides[side].club.short), sound: 'ooh' });
      if (side === me){
        this.pending = { type: 'corner', choices: C.cornerChoices() };
        return { beats, pending: this.pending };
      }
      beats.push({ line: C.defCornerAsk(this.sides[side].club.short) });
      this.pending = { type: 'defcorner', choices: C.defCornerChoices() };
      return { beats, pending: this.pending };
    }
    beats.push({ line: C.wide(this.nm(shooter)), sound: 'ballOut' });
    this._flip(opp, 0);
    return { beats, pending: null };
  }

  _defend(action){
    const me = this.userSide, opp = 1 - me;
    const beats = [];
    const att = this.strength(opp, 'att'), def = this.strength(me, 'def');
    const defender = this.player(me, 'DEF');
    const attacker = this.player(opp, 'ATT');

    if (action === 'press'){
      const p = clamp(0.42 + (this.strength(me,'mid') - this.strength(opp,'mid')) / 150, 0.15, 0.75);
      if (rnd() < p){
        beats.push({ line: C.pressOk(this.nm(defender)), sound: 'tackle' });
        this._flip(me, 1);
        return this._maybeCounter(beats);
      }
      beats.push({ line: C.pressBad(this.nm(attacker)), sound: 'pass' });
      return this._opponentAttack(beats);
    }
    if (action === 'contain'){
      beats.push({ line: C.containOk(this.nm(defender)) });
      if (rnd() < 0.55){ this.zone = Math.max(0, this.zone - 1); return { beats, pending: null }; }
      return this._opponentAttack(beats);
    }
    const p = clamp(0.5 + (def - att) / 150, 0.2, 0.78);
    if (rnd() < p){
      beats.push({ line: C.tackleOk(this.nm(defender)), sound: 'tackle' });
      this._flip(me, 1);
      return this._maybeCounter(beats);
    }
    this.stats.fouls[me]++;
    beats.push({ sound: 'tackleHard' });
    beats.push({ line: C.foul(this.nm(defender), this.nm(attacker)), sound: 'whistle' });
    const cardRoll = rnd();
    const biasMul = 1 + (Number(this.refBias) || 0);
    if (cardRoll < 0.16 * biasMul * (this.weather ? this.weather.cardMul : 1)){
      this.sides[me].yellows.push({ minute: this.minute, player: defender.name });
      this.noteDecision('card', me, { player: defender.name });
      this._log(`${this.minute}′ كارت أصفر: ${defender.name}`);
      beats.push({ line: C.yellow(this.nm(defender)), sound: 'card' });
      if (this.sides[me].yellows.filter(y => y.player === defender.name).length >= 2){
        this.sides[me].reds.push({ minute: this.minute, player: defender.name });
        this.sides[me].xi = this.sides[me].xi.filter(x => x.name !== defender.name);
        this._log(`${this.minute}′ كارت أحمر: ${defender.name}`);
        beats.push({ line: C.red(this.nm(defender)), sound: 'card' });
      }
    } else if (cardRoll < 0.19){
      // الفار بيراجع الكارت الأحمر
      if (rnd() < 0.5){
        beats.push({ line: C.varRedCheck(this.nm(defender)), sound: 'varDrone', pause: 700 });
        if (rnd() < 0.4){
          this.sides[me].yellows.push({ minute: this.minute, player: defender.name });
          beats.push({ line: C.varRedDowngraded(this.nm(defender)), sound: 'ooh' });
        } else {
          this.sides[me].reds.push({ minute: this.minute, player: defender.name });
          this.sides[me].xi = this.sides[me].xi.filter(x => x.name !== defender.name);
          this._log(`${this.minute}′ كارت أحمر: ${defender.name}`);
          beats.push({ line: C.varRedStands(this.nm(defender)), sound: 'card' });
        }
      } else {
        this.sides[me].reds.push({ minute: this.minute, player: defender.name });
        this.sides[me].xi = this.sides[me].xi.filter(x => x.name !== defender.name);
        this._log(`${this.minute}′ كارت أحمر: ${defender.name}`);
        beats.push({ line: C.red(this.nm(defender)), sound: 'card' });
      }
    }
    if (this.zone >= 2 && rnd() < 0.3){
      beats.push({ line: C.penalty(this.sides[opp].club.short), sound: 'whistle' });
      const keeper = this.sides[me].xi[0];
      const scored = rnd() < 0.75;
      if (scored){
        this.score[opp]++;
        this.sides[opp].goals.push({ minute: this.minute, scorer: attacker.name });
      if (opp !== this.userSide) beats.push({ sound: 'crowdQuiet' });
        this._log(`${this.minute}′ هدف عليك من بينالتي: ${attacker.name}`);
        beats.push({ line: `${this.nm(attacker)} سددها ودخلت. هدف للخصم من البينالتي.`, sound: 'goal', soundArg: 'pen', tone: 'goal' });
      } else {
        beats.push({ line: `الحارس ${this.nm(keeper)} صد البينالتي!`, sound: 'save' });
      }
      this._flip(me, 0);
      return { beats, pending: null };
    }
    return this._opponentAttack(beats);
  }

  _opponentAttack(beats){
    const opp = 1 - this.userSide, me = this.userSide;
    const attacker = this.player(opp, 'ATT');
    if (this.zone < 2 && rnd() < 0.45){
      this.zone = 2;
      beats.push({ line: `${this.nm(attacker)} دخل المنطقة!`, sound: 'roll' });
      return { beats, pending: null };
    }
    beats.push({ line: this._vary('oppShot', [
      `${this.nm(attacker)} بيشوط!`,
      `تسديدة من ${this.nm(attacker)}!`,
      `${this.nm(attacker)} بيجرب حظه من بعيد!`,
      `${this.nm(attacker)} بيضرب الكورة!`
    ]), sound: 'kick', soundArg: 1.25 });
    return this._shot(opp, attacker, 1.0, beats);
  }

  // مدرب الخصم بيغيّر خطته على حسب النتيجة
  _lateBeat(){
    if (this._lateDone || this.phase !== 'second') return null;
    const m = this.minute;
    if (m < 78) return null;
    const me = this.userSide, opp = 1 - me;
    const diff = this.score[me] - this.score[opp];
    if (diff === 0) return null;
    this._lateDone = true;
    const line = C.lateState(diff > 0, this.sides[me].club.short, this.sides[opp].club.short, m);
    return { beats: [{ line, sound: 'drumBuild', soundArg: 8 }], pending: null };
  }

  _captain(){
    const xi = this.sides[this.userSide].xi.filter(p => p.role !== 'GK');
    if (!xi.length) return this.sides[this.userSide].xi[0] || null;
    return xi.slice().sort((a, b) => (b.rating || 0) - (a.rating || 0))[0];
  }

  _managerBeat(){
    if (this._coachDone || this.phase !== 'second') return null;
    const opp = 1 - this.userSide;
    const diff = this.score[this.userSide] - this.score[opp];
    const m = this.minute;
    const club = this.sides[opp].club;
    let plan = null;
    if (m >= 55 && diff >= 2 && this.styles[opp] !== 'pressing') plan = 'pressing';
    else if (m >= 62 && diff === 1 && this.styles[opp] !== 'attacking') plan = 'attacking';
    else if (m >= 72 && diff <= -1 && this.styles[opp] !== 'defensive') plan = 'defensive';
    if (!plan) return null;
    this._coachDone = true;
    this.styles[opp] = plan;
    this._log(`${this.minute}′ ${club.coach || 'مدرب الخصم'} غيّر خطة ${club.short}`);
    return { beats: [{ who: 'rival', line: C.coachReaction(club.coach || 'مدرب الخصم', club.short, plan), sound: 'turnCue' }], pending: null };
  }

  _talk(actionId){
    const plans = {
      'talk-push':   { att: 5, mid: 3, def: -4 },
      'talk-calm':   { att: -3, mid: 3, def: 5 },
      'talk-direct': { att: 6, mid: -2, def: -2 }
    };
    const id = plans[actionId] ? actionId : 'talk-calm';
    this.talkId = id;
    this.talk = Object.assign({ id }, plans[id]);
    this.halfScore = this.score.slice();
    this.halfShots = this.stats.shots.slice();
    const label = id === 'talk-push' ? 'ضغط عالي' : id === 'talk-direct' ? 'كورة طويلة' : 'مسك الكورة';
    this._log(`${this.minute}′ الاستراحة: ${label}`);
    return { beats: [{ who: 'coach', line: C.talkLine(id), sound: 'turnCue' }], pending: null };
  }

  _captainCall(actionId){
    const leading = this.score[this.userSide] > this.score[1 - this.userSide];
    const plans = leading
      ? { 'cap-lock':  { att: -3, mid: 1, def: 6, opp: -4 },
          'cap-press': { att: 4, mid: 2, def: -3, opp: 2 },
          'cap-time':  { att: -2, mid: 2, def: 4, opp: -6 } }
      : { 'cap-allin': { att: 7, mid: -2, def: -7, opp: 3 },
          'cap-build': { att: 3, mid: 3, def: -1, opp: -1 },
          'cap-long':  { att: 5, mid: -3, def: -2, opp: 1 } };
    const fallback = leading ? 'cap-lock' : 'cap-build';
    const id = plans[actionId] ? actionId : fallback;
    this.captainId = id;
    this.captain = Object.assign({ id }, plans[id]);
    const beats = [{ who: 'captain', line: C.captainLine(id), sound: 'turnCue' }];
    if (id === 'cap-time' && rnd() < 0.35 * (1 + (Number(this.refBias) || 0))){
      const me = this.userSide;
      const cap = this._captain();
      if (cap){
        this.sides[me].yellows.push({ minute: this.minute, player: cap.name });
        this._log(`${this.minute}′ كارت أصفر لـ${cap.name} بسبب لعب على الوقت`);
        beats.push({ line: C.yellow(cap.name), sound: 'whistle' });
      }
    }
    return { beats, pending: null };
  }

  _talkPositive(){
    const me = this.userSide, opp = 1 - me;
    const goalsDiff = (this.score[me] - this.halfScore[me]) - (this.score[opp] - this.halfScore[opp]);
    if (goalsDiff !== 0) return goalsDiff > 0;
    const shotsDiff = (this.stats.shots[me] - this.halfShots[me]) - (this.stats.shots[opp] - this.halfShots[opp]);
    return shotsDiff >= 1;
  }

  _freeKick(action){
    const me = this.userSide, opp = 1 - me;
    const beats = [];
    const shooter = this.sides[me].xi.find(p => p.name === this.pendingPlayer) || this.player(me, 'ATT');
    this.pendingPlayer = null;
    if (action === 'fk-shoot'){
      beats.push({ line: `${this.nm(shooter)} بيحط الكورة وبيشوطها مباشرة!`, sound: 'kick' });
      return this._shot(me, shooter, 0.85, beats, 'freekick');
    }
    if (action === 'fk-cross'){
      const header = this.player(me, 'ATT');
      beats.push({ line: `عرضية من الفاول في المنطقة!`, sound: 'pass' });
      if (rnd() < 0.5){
        beats.push({ line: `${this.nm(header)} بيضربها برأسه!`, sound: 'kick' });
        return this._shot(me, header, 0.85, beats, 'header');
      }
      beats.push({ line: C.cornerCleared(), sound: 'tackle' });
      this._flip(opp, 0);
      return { beats, pending: null };
    }
    beats.push({ line: C.fkShort(), sound: 'pass' });
    this.zone = 2;
    return { beats, pending: null };
  }

  _corner(action){
    const me = this.userSide, opp = 1 - me;
    const beats = [];
    if (action === 'ck-lift'){
      const header = this.player(me, 'ATT');
      beats.push({ line: `الكورة مرفوعة في المنطقة... ${this.nm(header)} بيطلع لها!`, sound: 'pass' });
      if (rnd() < 0.42){
        beats.push({ line: `${this.nm(header)} بيضربها برأسه!`, sound: 'kick' });
        return this._shot(me, header, 0.85, beats, 'header');
      }
      beats.push({ line: C.cornerCleared(), sound: 'tackle' });
      this._flip(opp, 0);
      return { beats, pending: null };
    }
    beats.push({ line: C.cornerShort(), sound: 'pass' });
    this.zone = 2;
    return { beats, pending: null };
  }

  // هجمة مرتدة بعد ما تاخد الكورة في الدفاع
  _maybeCounter(beats){
    const me = this.userSide;
    if (rnd() < 0.45 && this.sides[me].xi.length >= 8){
      const p = this.player(me, 'ATT');
      this.counterPlayer = p.name;
      this.pending = { type: 'counter', choices: C.counterChoices() };
      beats.push({ line: C.counterStart(this.nm(p), this.sides[me].club.short), sound: 'turnCue' });
      return { beats, pending: this.pending };
    }
    return { beats, pending: null };
  }

  _counter(action){
    const me = this.userSide, opp = 1 - me;
    const beats = [];
    const att = this.strength(me, 'att'), def = this.strength(opp, 'def'), mid = this.strength(me, 'mid');
    const p = this.sides[me].xi.find(x => x.name === this.counterPlayer) || this.player(me, 'ATT');
    this.counterPlayer = null;
    if (action === 'ct-hold'){
      beats.push({ line: C.counterHold(this.nm(p)) });
      this.zone = 1;
      return { beats, pending: null };
    }
    if (action === 'ct-wide'){
      if (rnd() < clamp(0.5 + (mid - def) / 170, 0.2, 0.8)){
        const header = this.player(me, 'ATT');
        beats.push({ line: C.counterWideOk(this.nm(p), this.nm(header)), sound: 'pass' });
        beats.push({ line: `${this.nm(header)} بيضربها برأسه!`, sound: 'kick' });
        return this._shot(me, header, 0.9, beats, 'header');
      }
      beats.push({ line: C.counterWideBad(this.nm(this.player(opp, 'DEF'))), sound: 'tackle' });
      this._flip(opp, 0);
      return { beats, pending: null };
    }
    if (action === 'ct-through'){
      if (rnd() < clamp(0.42 + (att - def) / 150, 0.15, 0.7)){
        beats.push({ line: C.counterThroughOk(this.nm(p)), sound: 'pass' });
        return this._shot(me, p, 1.3, beats, 'break');
      }
      const off = this._offsideCall(me, opp, p, beats, { base: 0.12 });
      if (off && off.offside){ this._flip(opp, 0); return { beats, pending: null }; }
      if (off && off.overturned){
        beats.push({ line: `${this.nm(p)} كمّل والكورة معاه، والدفاع ورا!`, sound: 'roll' });
        return this._shot(me, p, 1.2, beats, 'break');
      }
      beats.push({ line: 'التمريرة طلعت طويلة، والحارس خدها.', sound: 'glove' });
      this._flip(opp, 0);
      return { beats, pending: null };
    }
    if (rnd() < clamp(0.48 + (att - def) / 160, 0.2, 0.78)){
      beats.push({ line: C.counterRunOk(this.nm(p)), sound: 'roll' });
      if (rnd() < 0.45){
        beats.push({ line: this._vary('intoBox', [
          `${this.nm(p)} دخل المنطقة وبقى قدام المرمى!`,
          `${this.nm(p)} عدّى المدافع ودخل المنطقة!`,
          `${this.nm(p)} بقى جوه المنطقة، والمرمى قدامه!`,
          `الكورة وصلت لـ${this.nm(p)} جوه المنطقة!`
        ]), sound: 'kick' });
        return this._shot(me, p, 1.1, beats, 'break');
      }
      this.zone = 2;
      return { beats, pending: null };
    }
    beats.push({ line: C.counterRunBad(this.nm(this.player(opp, 'DEF'))), sound: 'tackle' });
    this._flip(opp, 0);
    return { beats, pending: null };
  }

  // الدفاع عن ركنية الخصم: رجل لرجل (مخاطرة خطأ)، منطقة (أأمن)، أو الحارس يخرج (يا بخت يا خسارة)
  _defCorner(action){
    const me = this.userSide, opp = 1 - me;
    const beats = [];
    const def = this.strength(me, 'def'), att = this.strength(opp, 'att');
    const keeper = this.sides[me].xi[0];
    const header = this.player(opp, 'ATT');
    const crowded = this.styles[opp] === 'attacking' || this.styles[opp] === 'pressing';
    if (action === 'dc-keeper'){
      if (rnd() < clamp(0.55 + (def - att) / 200, 0.25, 0.8)){
        beats.push({ line: C.defKeeperOk(this.nm(keeper)), sound: 'glove' });
        // الحارس امسكها ويرميها بسرعة = هجمة مرتدة من مكان أحسن
        if (rnd() < 0.5){
          beats.push({ line: `الحارس ${this.nm(keeper)} بيرميها بسرعة ورا، والهجمة بدأت من نص الملعب.`, sound: 'pass' });
          this._flip(me, 1);
        } else {
          this._flip(me, 0);
        }
        return { beats, pending: null };
      }
      beats.push({ line: C.defKeeperBad(this.nm(keeper)), sound: 'ooh' });
      beats.push({ line: `${this.nm(header)} بيضربها برأسه في مرمى فاضي!`, sound: 'kick' });
      return this._shot(opp, header, 1.5, beats, 'header');
    }
    if (action === 'dc-zone'){
      const bonus = crowded ? -0.05 : 0.05;
      if (rnd() < clamp(0.66 + (def - att) / 180 + bonus, 0.35, 0.88)){
        beats.push({ line: C.defZoneOk(), sound: 'tackle' });
        this._flip(me, 0);
        return { beats, pending: null };
      }
      beats.push({ line: C.defZoneBad(), sound: 'ooh' });
      return this._shot(opp, header, 1.15, beats, 'header');
    }
    const bonus = crowded ? 0.05 : -0.05;
    if (rnd() < clamp(0.56 + (def - att) / 170 + bonus, 0.25, 0.82)){
      beats.push({ line: C.defManOk(this.nm(this.player(me, 'DEF'))), sound: 'tackle' });
      this._flip(me, 0);
      return { beats, pending: null };
    }
    if (rnd() < 0.18){
      // الرجل لرجل بيجيب خطأ وبيبينالتي
      beats.push({ line: C.foul(this.nm(this.player(me, 'DEF')), this.nm(header)), sound: 'whistle' });
      beats.push({ line: C.penalty(this.sides[opp].club.short), sound: 'whistle' });
      this.stats.fouls[me]++;
      const scored = rnd() < 0.75;
      if (scored){
        this.score[opp]++;
        this.sides[opp].goals.push({ minute: this.minute, scorer: header.name });
        this._log(`${this.minute}′ هدف عليك من بينالتي: ${header.name}`);
        beats.push({ line: `${this.nm(header)} سددها ودخلت. هدف للخصم من البينالتي.`, sound: 'goal', tone: 'goal' });
      } else {
        beats.push({ line: `الحارس ${this.nm(keeper)} صد البينالتي!`, sound: 'save' });
      }
      this._flip(me, 0);
      return { beats, pending: null };
    }
    beats.push({ line: C.defManBad(this.nm(header)), sound: 'ooh' });
    return this._shot(opp, header, 1.0, beats, 'header');
  }

  _penalty(action){
    const me = this.userSide, opp = 1 - me;
    const keeper = this.sides[opp].xi[0];
    const shooter = this.sides[me].xi.find(p => p.name === this.pendingPlayer) || this.player(me, 'ATT');
    this.pendingPlayer = null;
    const beats = [];
    const keeperGuess = ['left', 'center', 'right'][Math.floor(rnd() * 3)];
    const mySide = action.replace('pen-', '');
    const onTarget = rnd() < 0.88;
    if (!onTarget){ beats.push({ line: C.penOut(), sound: 'ooh' }); this._flip(opp, 0); return { beats, pending: null }; }
    if (keeperGuess === mySide && rnd() < 0.8){
      beats.push({ line: C.penMiss(this.nm(keeper)), sound: 'save' });
      this._flip(opp, 0);
      return { beats, pending: null };
    }
    this.score[me]++;
    this.sides[me].goals.push({ minute: this.minute, scorer: shooter.name });
    this.goalCount[shooter.name] = (this.goalCount[shooter.name] || 0) + 1;
    this._log(`${this.minute}′ هدف من بينالتي: ${shooter.name}`);
    beats.push({ line: C.penGoal(this.nm(shooter)), sound: 'goal', tone: 'goal', scorer: shooter.name, mine: true });
    this._flip(opp, 0);
    return { beats, pending: null };
  }

  substitute(outName, inName){
    const s = this.sides[this.userSide];
    if (s.subs >= 3) return { ok: false, msg: 'خلصت التبديلات التلاتة.' };
    const outP = s.xi.find(p => p.name === outName);
    const inIdx = s.bench.findIndex(p => p.name === inName);
    if (!outP || inIdx < 0) return { ok: false, msg: 'مش لاقي اللاعبين دول.' };
    const inP = s.bench.splice(inIdx, 1)[0];
    s.xi = s.xi.filter(p => p.name !== outName);
    s.xi.push(inP);
    s.subs++;
    this._log(`${this.minute}′ تبديل: ${inP.name} دخل مكان ${outP.name}`);
    return { ok: true, msg: C.sub(outP.name, inP.name) };
  }

  toJSON(){
    return {
      v: 1, difficulty: this.difficulty, needsWinner: this.needsWinner, levelAfterET: this.levelAfterET,
      minute: this.minute, score: this.score, phase: this.phase,
      possession: this.possession, zone: this.zone, done: this.done,
      stats: this.stats, styles: this.styles,
      added1: this.added1, added2: this.added2,
      said1: this._saidAdded1, said2: this._saidAdded2,
      landmarks: this._landmarks, goalCount: this.goalCount,
      talk: this.talk, talkId: this.talkId, captain: this.captain, captainId: this.captainId,
      captainDone: this._captainDone, captainChecked: this._captainChecked, halfScore: this.halfScore,
      halfShots: this.halfShots, talkChecked: this._talkChecked, coachDone: this._coachDone,
      events: this.events, userSide: this.userSide,
      pending: this.pending, pendingPlayer: this.pendingPlayer,
      injuryPending: this.injuryPending,
      sides: this.sides.map(s => ({
        clubId: s.club.id, isHome: s.isHome, subs: s.subs,
        xi: s.xi.map(p => ({ id: p.id, name: p.name, role: p.role, roleLabel: p.roleLabel, number: p.number, rating: p.rating, stamina: p.stamina })),
        bench: s.bench.map(p => ({ id: p.id, name: p.name, role: p.role, roleLabel: p.roleLabel, number: p.number, rating: p.rating, stamina: p.stamina })),
        goals: s.goals, yellows: s.yellows, reds: s.reds
      }))
    };
  }

  static fromJSON(data){
    if (!data || data.v !== 1) return null;
    const home = data.sides[0], away = data.sides[1];
    const m = new Match({ homeId: home.clubId, awayId: away.clubId, userSide: data.userSide });
    m.difficulty = data.difficulty || 'normal';
    m.needsWinner = !!data.needsWinner; m.levelAfterET = !!data.levelAfterET;
    m.minute = data.minute; m.score = data.score.slice(); m.phase = data.phase;
    m.possession = data.possession; m.zone = data.zone; m.done = data.done;
    m.stats = data.stats; m.styles = data.styles;
    m.added1 = data.added1; m.added2 = data.added2;
    m._saidAdded1 = data.said1; m._saidAdded2 = data.said2;
    m._landmarks = data.landmarks || {}; m.goalCount = data.goalCount || {};
    m.talk = data.talk || null; m.talkId = data.talkId || null;
    m.captain = data.captain || null; m.captainId = data.captainId || null;
    m._captainDone = !!data.captainDone; m._captainChecked = !!data.captainChecked;
    m.halfScore = data.halfScore || [0, 0]; m.halfShots = data.halfShots || [0, 0];
    m._talkChecked = !!data.talkChecked; m._coachDone = !!data.coachDone;
    m.events = data.events || []; m.pending = data.pending || null;
    m.pendingPlayer = data.pendingPlayer || null; m.injuryPending = data.injuryPending || null;
    m.sides = data.sides.map((s, i) => ({
      club: CLUB_BY_ID[s.clubId], xi: s.xi.slice(), bench: s.bench.slice(),
      subs: s.subs, goals: s.goals || [], yellows: s.yellows || [], reds: s.reds || [], isHome: s.isHome
    }));
    return m;
  }

  // (النسخة القديمة من manOfTheMatch اتشالت — النسخة الكاملة فوق)

  topScorer(){
    let name = null, n = 0;
    for (const k of Object.keys(this.goalCount)){
      if (this.goalCount[k] > n){ n = this.goalCount[k]; name = k; }
    }
    return name ? { name, goals: n } : null;
  }
}

function pickOwnBallLine(short, vary){
  const lines = [
    'الكورة وصلتلك في النص. خد بالك.',
    `${short} خد الكورة تاني، واللعب بيكمل.`,
    'الكورة بقت في رجلك، والفرصة قدامك.',
    'الكورة معاك دلوقتي، واللعب في إيدك.',
    `${short} استلم الكورة تاني، والفريق بيطلع.`,
    'الكورة رجعتلك، واللعب في إيدك تاني.',
    `${short} مسك الكورة من جديد، وفرصتك جاية.`,
    'الكورة بقت معاك في النص، ولسه فيه وقت.'
  ];
  if (typeof vary === 'function') return vary('ownBall', lines);
  return lines[Math.floor(Math.random() * lines.length)];
}

const AR = { left: 'الشمال', center: 'النص', right: 'اليمين' };

// ركلات الترجيح: خمس ركلات لكل فريق، ولو اتعدلوا، ركلة بركلة.
export class Shootout {
  constructor(match, userSide){
    this.m = match;
    this.userSide = userSide;
    this.my = [];
    this.opp = [];
    this.done = false;
    this.winner = null;
    this.sudden = false;
    this.pendingPlayer = null;
  }

  get myGoals(){ return this.my.filter(Boolean).length; }
  get oppGoals(){ return this.opp.filter(Boolean).length; }
  get kickNo(){ return Math.floor((this.my.length + this.opp.length) / 2) + 1; }
  get myTurn(){ return this.my.length === this.opp.length; }
  get myName(){ return this.m.sides[this.userSide].club.short; }
  get oppName(){ return this.m.sides[1 - this.userSide].club.short; }

  next(){
    if (this.done) return { beats: [], pending: null, done: true };
    const beats = [{ line: C.shootoutScore(this.myName, this.myGoals, this.oppName, this.oppGoals, this.kickNo, this.myTurn) }];
    if (this.myTurn){
      const p = this.m.player(this.userSide, 'ATT');
      this.pendingPlayer = p.name;
      // الحارس بيميل لناحية، والتعليق بيقولك عليها
      this.keeperLean = ['left', 'center', 'right'][Math.floor(rnd() * 3)];
      const hint = `الحارس بيتحرك على ${AR[this.keeperLean]} بدري.`;
      return { beats: beats.concat([{ line: C.shootoutMyTurn(this.m.nm(p), hint), sound: 'kick' }]),
               pending: { type: 'shootout', kind: 'kick', choices: C.shootoutKickChoices() } };
    }
    const p = this.m.player(1 - this.userSide, 'ATT');
    this.pendingPlayer = p.name;
    const keeper = this.m.sides[this.userSide].xi[0];
    this.shooterLean = ['left', 'center', 'right'][Math.floor(rnd() * 3)];
    const hint = `الحارس بيقولك إن ${this.m.nm(p)} بيسدد على ${AR[this.shooterLean]} أكتر.`;
    return { beats: beats.concat([{ line: C.shootoutTheirTurn(this.m.nm(p), this.m.nm(keeper), hint) }]),
             pending: { type: 'shootout', kind: 'dive', choices: C.shootoutDiveChoices() } };
  }

  choose(id){
    const dir = String(id).replace('so-', '');
    const beats = [];
    const mine = this.myTurn;
    if (mine){
      const keeper = this.m.sides[1 - this.userSide].xi[0];
      const keeperDir = rnd() < 0.62 ? (this.keeperLean || 'center') : ['left', 'center', 'right'][Math.floor(rnd() * 3)];
      let scored;
      if (rnd() < 0.06) scored = false;
      else if (keeperDir === dir) scored = rnd() < 0.22;
      else scored = rnd() < 0.96;
      this.my.push(scored);
      beats.push(scored
        ? { line: C.shootoutMyGoal(), sound: 'goal', tone: 'goal' }
        : { line: C.shootoutMyMiss(this.m.nm(keeper)), sound: 'save' });
    } else {
      const shooter = this.m.player(1 - this.userSide, 'ATT');
      const shooterDir = rnd() < 0.62 ? (this.shooterLean || 'center') : ['left', 'center', 'right'][Math.floor(rnd() * 3)];
      let scored;
      if (rnd() < 0.06) scored = false;
      else if (shooterDir === dir) scored = rnd() < 0.2;
      else scored = rnd() < 0.95;
      this.opp.push(scored);
      beats.push(scored
        ? { line: C.shootoutTheirGoal(this.m.nm(shooter)), sound: 'goal', tone: 'goal' }
        : { line: C.shootoutTheirMiss(this.m.nm(shooter)), sound: 'save' });
    }
    const w = this._decide();
    if (w !== null){
      this.done = true;
      this.winner = w;
      const club = this.m.sides[w].club.short;
      beats.push({ line: w === this.userSide ? C.shootoutWin(club, this.myGoals, this.oppGoals) : C.shootoutLose(club, this.myGoals, this.oppGoals), sound: 'fullTime' });
    }
    return { beats, pending: null, done: this.done };
  }

  _decide(){
    const myG = this.myGoals, opG = this.oppGoals;
    if (!this.sudden){
      const myLeft = Math.max(0, 5 - this.my.length);
      const opLeft = Math.max(0, 5 - this.opp.length);
      if (myG > opG + opLeft) return this.userSide;
      if (opG > myG + myLeft) return 1 - this.userSide;
      if (this.my.length >= 5 && this.opp.length >= 5){
        if (myG !== opG) return myG > opG ? this.userSide : 1 - this.userSide;
        this.sudden = true;
      }
      return null;
    }
    if (this.my.length === this.opp.length && this.my.length > 5 && myG !== opG){
      return myG > opG ? this.userSide : 1 - this.userSide;
    }
    return null;
  }
}

export function quickSim(homeId, awayId){
  const h = CLUB_BY_ID[homeId], a = CLUB_BY_ID[awayId];
  const hPow = (h.att + h.mid) / 2 + 4, aPow = (a.att + a.mid) / 2;
  const hExp = 1.35 * Math.pow(hPow / a.def, 1.9);
  const aExp = 1.1 * Math.pow(aPow / h.def, 1.9);
  const pois = (lam) => { let L = Math.exp(-lam), k = 0, p = 1; do { k++; p *= rnd(); } while (p > L); return k - 1; };
  return { home: Math.min(6, pois(hExp)), away: Math.min(6, pois(aExp)) };
}
