// كل الأصوات مصنوعة بـ Web Audio — مفيش أي ملف صوتي محمّل من برة.

export class Sound {
  constructor(){
    this.ctx = null;
    this.master = null;
    this.sfx = null;
    this.crowdBus = null;
    this.duckNode = null;
    this.crowdLevel = 0.16;
    this.spatial3d = false;   // الصوت المجسم اختياري، والافتراضي ستيريو عادي
    this.enabled = true;
    this.volume = 0.9;
    this._crowdSrcs = [];
  }

  // ---------- حارس الصوت ----------
  // المتصفح (خصوصًا سفاري على الآيفون) بيعلّق الـ AudioContext لوحده، وممكن يقفله.
  // كل صوت بيسأل هنا الأول: لو معلّق بنفكّه، ولو مقفول بنبني الجراف من الأول.
  ready(){
    try {
      if (!this.ctx || this.ctx.state === 'closed'){
        this._rebuild = true;
      } else if (this.ctx.state === 'suspended'){
        try { this.ctx.resume(); } catch(e){}
      }
      if (this._rebuild){
        this._rebuild = false;
        this.ctx = null; this.master = null; this.sfx = null; this.crowdBus = null; this.duckNode = null;
        this._panner = null; this._stereo = null; this._spatialBus = null; this._spatialTried = false;
        this._crowdSrcs = [];
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC){
          this.ctx = new AC();
          this.master = this.ctx.createGain();
          this.master.gain.value = this.volume;
          this.master.connect(this.ctx.destination);
          this.sfx = this.ctx.createGain();
          this.sfx.gain.value = 1.9;
          this.sfx.connect(this.master);
          this.duckNode = this.ctx.createGain();
          this.duckNode.gain.value = 1;
          this.duckNode.connect(this.master);
          this.crowdBus = this.ctx.createGain();
          this.crowdBus.gain.value = this.crowdLevel;
          this.crowdBus.connect(this.duckNode);
          this.noise = this._makeNoise(4);
        }
      }
      if (this.ctx && this.ctx.state === 'suspended'){ try { this.ctx.resume(); } catch(e){} }
      return !!this.ctx && this.enabled !== false;
    } catch(e){ return false; }
  }

  async unlock(){
    if (this.ctx){
      if (this.ctx.state === 'suspended'){ try { await this.ctx.resume(); } catch(e){} }
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC){ this.enabled = false; return; }
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.volume;
    this.master.connect(this.ctx.destination);
    this.sfx = this.ctx.createGain();
    this.sfx.gain.value = 1.9;
    this.sfx.connect(this.master);
    this.duckNode = this.ctx.createGain();
    this.duckNode.gain.value = 1;
    this.duckNode.connect(this.master);
    this.crowdBus = this.ctx.createGain();
    this.crowdBus.gain.value = this.crowdLevel;
    this.crowdBus.connect(this.duckNode);
    this.noise = this._makeNoise(4);
    if (this.ctx.state === 'suspended'){ try { await this.ctx.resume(); } catch(e){} }
  }

  setVolume(v){
    this.volume = Math.max(0, Math.min(1, v));
    if (this.master) this.master.gain.value = this.volume;
  }

  _makeNoise(seconds){
    const len = Math.floor(this.ctx.sampleRate * seconds);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++){
      const white = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + white * 0.0990460;
      b1 = 0.96300 * b1 + white * 0.2965164;
      b2 = 0.57000 * b2 + white * 1.0526913;
      d[i] = (b0 + b1 + b2 + white * 0.1848) * 0.18;
    }
    return buf;
  }

  _noiseBurst({ dur = 0.12, type = 'lowpass', freq = 800, q = 1, gain = 0.6, delay = 0, dest = null } = {}){
    if (!this.ready()) return;
    const t = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise; src.loop = true;
    const f = this.ctx.createBiquadFilter();
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(dest || this.sfx);
    src.start(t); src.stop(t + dur + 0.05);
  }

  _tone({ freq = 440, dur = 0.2, type = 'sine', gain = 0.3, delay = 0, slideTo = null, dest = null, vibrato = 0, attack = 0.01 } = {}){
    if (!this.ready()) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    if (vibrato){
      const lfo = this.ctx.createOscillator();
      const lg = this.ctx.createGain();
      lfo.frequency.value = vibrato; lg.gain.value = freq * 0.025;
      lfo.connect(lg); lg.connect(o.frequency);
      lfo.start(t); lfo.stop(t + dur + 0.05);
    }
    o.connect(g); g.connect(dest || this.sfx);
    o.start(t); o.stop(t + dur + 0.05);
  }

  // جمهور من طبقتين: دمدمة تحت + حفيف فوق
  startCrowd(){
    if (!this.ready() || this._crowdSrcs.length) return;
    const mk = (type, freq, q, gain, lfoHz, lfoAmt) => {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noise; src.loop = true;
      const f = this.ctx.createBiquadFilter();
      f.type = type; f.frequency.value = freq; f.Q.value = q;
      const g = this.ctx.createGain();
      g.gain.value = gain;
      const lfo = this.ctx.createOscillator();
      const lg = this.ctx.createGain();
      lfo.frequency.value = lfoHz; lg.gain.value = lfoAmt;
      lfo.connect(lg); lg.connect(g.gain);
      src.connect(f); f.connect(g); g.connect(this.crowdBus);
      src.start(); lfo.start();
      this._crowdSrcs.push(src, lfo);
    };
    mk('lowpass', 420, 0.7, 0.9, 0.11, 0.25);
    mk('bandpass', 2400, 0.8, 0.16, 0.07, 0.05);
  }

  stopCrowd(){
    for (const s of this._crowdSrcs){ try { s.stop(); } catch(e){} }
    this._crowdSrcs = [];
  }

  // مزاج الجمهور: بيغيّر علو الدمدمة وطبعها على حسب الماتش
  setCrowdMood(mood){
    this.mood = mood;
    if (!this.ctx || !this.crowdBus) return;
    const levels = { calm: 0.16, hype: 0.26, push: 0.3, nervous: 0.09, quiet: 0.06, hostile: 0.28 };
    const target = levels[mood] != null ? levels[mood] : 0.12;
    this.crowdLevel = target;
    const t = this.ctx.currentTime;
    const g = this.crowdBus.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(Math.max(0.001, g.value), t);
    g.linearRampToValueAtTime(target, t + 1.2);
  }

  // ---------- صوت مجسم (3D) ----------
  // بيستخدم PannerNode بـ HRTF لو المتصفح بيدعمه، وإلا StereoPanner، وإلا بيرجع للصوت العادي.
  initSpatial(){
    if (this._spatialTried) return this._spatial;
    this._spatialTried = true;
    this._spatial = false;
    try {
      if (!this.ready()) return false;
      const bus = this.ctx.createGain();
      bus.gain.value = (this.spatialLevel != null ? this.spatialLevel : 0.9);
      bus.connect(this.master || this.ctx.destination);
      this._spatialBus = bus;
      if (this.ctx.createPanner){
        const p = this.ctx.createPanner();
        p.panningModel = 'HRTF';
        p.distanceModel = 'inverse';
        p.refDistance = 1;
        p.maxDistance = 14;
        p.rolloffFactor = 0.7;
        p.connect(bus);
        this._panner = p;
        this._spatial = true;
      } else if (this.ctx.createStereoPanner){
        const sp = this.ctx.createStereoPanner();
        sp.connect(bus);
        this._stereo = sp;
        this._spatial = true;
      }
    } catch(e){ this._spatial = false; }
    return this._spatial;
  }

  setSpatial(pan, depth){
    try {
      const x = Math.max(-4, Math.min(4, (pan || 0) * 3));
      const z = -(depth == null ? 2.5 : depth);
      if (this._panner){
        if (this._panner.positionX){
          this._panner.positionX.value = x;
          this._panner.positionY.value = 0.4;
          this._panner.positionZ.value = z;
        } else if (this._panner.setPosition){
          this._panner.setPosition(x, 0.4, z);
        }
      } else if (this._stereo){
        this._stereo.pan.value = Math.max(-1, Math.min(1, pan || 0));
      }
    } catch(e){}
  }

  // نوع الصوت: shot / whistle / goal / pass، و pan من -1 (شمال) لـ +1 (يمين)
  play3d(kind, pan){
    if (this.enabled === false) return false;
    if (!this.ready()) return false;
    if (this.spatial3d === false) return false;
    if (!this.initSpatial()) return false;
    const now = this.ctx.currentTime;
    try {
      this.setSpatial(pan, kind === 'goal' ? 1.4 : kind === 'whistle' ? 3.2 : 2.4);
      const dest = this._panner || this._stereo || (this.master || this.ctx.destination);
      if (kind === 'whistle'){
        const o = this.ctx.createOscillator(), g = this.ctx.createGain();
        o.type = 'square'; o.frequency.value = 2100;
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(0.16, now + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
        o.connect(g); g.connect(dest); o.start(now); o.stop(now + 0.3);
        return true;
      }
      if (kind === 'goal'){
        const o = this.ctx.createOscillator(), g = this.ctx.createGain();
        o.type = 'sawtooth'; o.frequency.setValueAtTime(180, now);
        o.frequency.exponentialRampToValueAtTime(90, now + 0.5);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(0.3, now + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.6);
        o.connect(g); g.connect(dest); o.start(now); o.stop(now + 0.65);
        return true;
      }
      // تسديدة أو تمريرة: نويز قصير
      const src = this.ctx.createBufferSource();
      src.buffer = this.noise || this._makeNoise(0.4);
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = kind === 'pass' ? 700 : 1400;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(kind === 'pass' ? 0.09 : 0.2, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + (kind === 'pass' ? 0.18 : 0.3));
      src.connect(bp); bp.connect(g); g.connect(dest);
      src.start(now); src.stop(now + 0.35);
      return true;
    } catch(e){ return false; }
  }

  setSpatialLevel(v){
    this.spatialLevel = Math.max(0, Math.min(1, v));
    try { if (this._spatialBus) this._spatialBus.gain.value = this.spatialLevel; } catch(e){}
  }

  crowdSwell(peak = 0.35, dur = 2.2){
    if (!this.ready()) return;
    const t = this.ctx.currentTime;
    const g = this.crowdBus.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(Math.max(0.02, g.value), t);
    g.linearRampToValueAtTime(Math.min(0.9, peak * 1.4), t + 0.22);
    g.linearRampToValueAtTime(this.crowdLevel, t + dur);
  }

  // تهدئة الجمهور شوية وقت الكلام عشان التعليق يبان
  duckStart(){
    if (!this.ready()) return;
    const g = this.duckNode.gain;
    g.cancelScheduledValues(this.ctx.currentTime);
    g.linearRampToValueAtTime(0.85, this.ctx.currentTime + 0.12);
  }
  duckEnd(){
    if (!this.ready()) return;
    const g = this.duckNode.gain;
    g.cancelScheduledValues(this.ctx.currentTime);
    g.linearRampToValueAtTime(1, this.ctx.currentTime + 0.3);
  }

  // قوة الشوت بتغيّر الصوت: قريب من المرمى أعلى وأحدّ، ومن بعيد أهدى وأتقل
  kick(power = 1){
    const p = Math.max(0.5, Math.min(1.6, Number(power) || 1));
    this._noiseBurst({ dur: 0.05 + 0.02 * p, type: 'bandpass', freq: 900 + 320 * p, q: 1.2, gain: 0.4 + 0.18 * p });
    this._tone({ freq: 120 + 22 * p, slideTo: 48, dur: 0.12 + 0.04 * p, gain: 0.3 + 0.12 * p });
    if (p >= 1.25) this._noiseBurst({ dur: 0.04, type: 'highpass', freq: 2600, gain: 0.12 });
  }

  // العارضة: صوت معدني أعلى من القائم
  crossbar(){
    this._tone({ freq: 1560, dur: 0.5, type: 'triangle', gain: 0.28 });
    this._tone({ freq: 2340, dur: 0.35, type: 'sine', gain: 0.14 });
    this._noiseBurst({ dur: 0.04, type: 'highpass', freq: 3000, gain: 0.2 });
    this.crowdSwell(0.3, 1.4);
    this.gasp();
  }

  // شهقة الجمهور: كورة عدّت قريبة
  gasp(){
    this._noiseBurst({ dur: 0.22, type: 'bandpass', freq: 620, q: 1.1, gain: 0.2 });
    this._noiseBurst({ dur: 0.24, type: 'bandpass', freq: 1150, q: 1.4, gain: 0.16, delay: 0.14 });
    this._tone({ freq: 260, slideTo: 340, dur: 0.35, gain: 0.05, type: 'sine' });
  }

  pass(){
    this._noiseBurst({ dur: 0.08, type: 'bandpass', freq: 1600, q: 2, gain: 0.26 });
    this._tone({ freq: 220, slideTo: 180, dur: 0.06, gain: 0.12 });
  }

  roll(){
    this._noiseBurst({ dur: 0.35, type: 'bandpass', freq: 700, q: 3, gain: 0.14 });
  }

  tackle(){
    this._noiseBurst({ dur: 0.18, type: 'lowpass', freq: 480, gain: 0.55 });
    this._tone({ freq: 95, slideTo: 42, dur: 0.22, gain: 0.35 });
  }

  // نقرة قصيرة للعد التنازلي
  tick(){
    try {
      const c = this.ctx; if (!c) return;
      const t0 = c.currentTime;
      const o = c.createOscillator(), g = c.createGain();
      o.type = 'square'; o.frequency.value = 1200;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.12, t0 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.09);
      o.connect(g); g.connect(this.sfx || this.master || c.destination);
      o.start(t0); o.stop(t0 + 0.12);
    } catch(e){}
  }

  // جرس الملعب: نغمتين قصيرين قبل ماتش الكأس
  bell(){
    try {
      const c = this.ctx; if (!c) return;
      const now = c.currentTime;
      [880, 1320].forEach((f, i) => {
        const o = c.createOscillator(), g = c.createGain();
        o.type = 'triangle'; o.frequency.value = f;
        const t0 = now + i * 0.28;
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(0.22, t0 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.55);
        o.connect(g); g.connect(this.sfx || this.master || c.destination);
        o.start(t0); o.stop(t0 + 0.6);
      });
    } catch(e){}
  }

  whistle(long = false){
    const dur = long ? 1.0 : 0.3;
    const base = 2320;
    [1, 1.5, 2].forEach((mult, i) => {
      this._tone({ freq: base * mult, dur, type: 'sine', gain: 0.2 / (i + 1), vibrato: 33, attack: 0.02 });
    });
    if (long){
      [1, 1.5].forEach((mult, i) => {
        this._tone({ freq: base * mult, dur: 0.4, type: 'sine', gain: 0.2 / (i + 1), vibrato: 33, delay: 1.2 });
      });
    }
  }

  // نشيد كأس أبطال القارات: أربع نوتات كبار قبل الماتش
  anthemContinental(){
    const notes = [392, 523, 659, 784];
    notes.forEach((f, i) => {
      this._tone({ freq: f, dur: 0.32, type: 'triangle', gain: 0.16, delay: i * 0.26 });
      this._tone({ freq: f / 2, dur: 0.34, type: 'sine', gain: 0.1, delay: i * 0.26 });
    });
    this._noiseBurst({ dur: 1.4, type: 'lowpass', freq: 420, gain: 0.16, delay: 0.1 });
  }

  // تسلل: صفارة قصيرة وبعدها صفارة تانية خفيفة وجمهور بيفهم اللي حصل
  offsideFlag(){
    this.whistle();
    this._tone({ freq: 2320, dur: 0.22, type: 'sine', gain: 0.15, vibrato: 30, delay: 0.42 });
    this._noiseBurst({ dur: 0.55, type: 'lowpass', freq: 380, gain: 0.2, delay: 0.45 });
  }

  // إصابة: الجمهور بيهدى والملعب بيسكت شوية وبعدها بيرجع
  injuryHush(){
    const before = this.mood || 'calm';
    this._noiseBurst({ dur: 0.9, type: 'lowpass', freq: 300, gain: 0.24 });
    this._tone({ freq: 150, slideTo: 96, dur: 0.85, type: 'sine', gain: 0.12, delay: 0.05 });
    try { this.setCrowdMood('quiet'); } catch(e){}
    setTimeout(() => { try { this.setCrowdMood(before); } catch(e){} }, 4200);
  }

  // مراجعة الفيديو: نغمة توتر واطية لحد ما القرار يطلع
  varDrone(){
    this._tone({ freq: 110, dur: 1.7, type: 'triangle', gain: 0.14, vibrato: 4.5 });
    this._tone({ freq: 220, dur: 1.7, type: 'sine', gain: 0.06, vibrato: 4.5, delay: 0.06 });
    this._noiseBurst({ dur: 1.3, type: 'bandpass', freq: 520, q: 1.2, gain: 0.09 });
  }

  post(){
    this._tone({ freq: 1180, dur: 0.7, type: 'sine', gain: 0.3 });
    this._tone({ freq: 1870, dur: 0.5, type: 'sine', gain: 0.16 });
    this._tone({ freq: 2790, dur: 0.3, type: 'sine', gain: 0.08 });
    this._noiseBurst({ dur: 0.05, type: 'highpass', freq: 2200, gain: 0.25 });
    this.crowdSwell(0.34, 1.8);
  }

  save(kind){
    this._noiseBurst({ dur: 0.11, type: 'lowpass', freq: 650, gain: 0.5 });
    this._tone({ freq: 180, slideTo: 120, dur: 0.09, gain: 0.2 });
    if (kind === 'fingertip') this.glove();
    this.crowdSwell(kind === 'fingertip' ? 0.34 : 0.24, 1.5);
  }

  glove(){ this._noiseBurst({ dur: 0.07, type: 'bandpass', freq: 900, q: 1.6, gain: 0.4 }); }

  ooh(){
    this._noiseBurst({ dur: 0.6, type: 'bandpass', freq: 430, q: 0.9, gain: 0.3 });
    this._tone({ freq: 210, slideTo: 150, dur: 0.5, gain: 0.07, type: 'sine' });
  }

  net(){ this._noiseBurst({ dur: 0.2, type: 'highpass', freq: 1700, gain: 0.25 }); }

  // كورة خرجت بره وخبطت في اللوحات
  ballOut(){
    this._noiseBurst({ dur: 0.12, type: 'lowpass', freq: 420, gain: 0.4 });
    this._tone({ freq: 150, slideTo: 90, dur: 0.18, gain: 0.16, delay: 0.05 });
    this.gasp();
  }

  // تدخل قوي/خطأ
  tackleHard(){
    this._noiseBurst({ dur: 0.22, type: 'lowpass', freq: 380, gain: 0.62 });
    this._tone({ freq: 80, slideTo: 38, dur: 0.26, gain: 0.42 });
    this._noiseBurst({ dur: 0.1, type: 'bandpass', freq: 1200, q: 1.2, gain: 0.18, delay: 0.06 });
  }

  // الجمهور بيسكت بعد هدف في مرماك
  crowdQuiet(){
    if (!this.ready()) return;
    this._noiseBurst({ dur: 1.4, type: 'lowpass', freq: 300, gain: 0.16 });
    this._tone({ freq: 110, slideTo: 70, dur: 0.9, gain: 0.08, type: 'sine' });
  }

  // طبول بتزيد في آخر الدقايق
  drumBuild(count = 10){
    for (let i = 0; i < count; i++){
      const gap = 0.34 - i * 0.018;
      this._tone({ freq: 96, slideTo: 58, dur: 0.12, gain: 0.14 + i * 0.012, delay: i * gap });
    }
    this.crowdSwell(0.34, 3.4);
  }

  card(){
    this._tone({ freq: 210, dur: 0.12, type: 'square', gain: 0.16 });
    this._tone({ freq: 155, dur: 0.15, type: 'square', gain: 0.12, delay: 0.15 });
  }

  boo(){ this._noiseBurst({ dur: 1.0, type: 'lowpass', freq: 300, gain: 0.34 }); }

  tick(){ this._tone({ freq: 1250, dur: 0.035, type: 'square', gain: 0.09 }); }

  sub(){
    this._tone({ freq: 540, dur: 0.09, type: 'triangle', gain: 0.16 });
    this._tone({ freq: 810, dur: 0.09, type: 'triangle', gain: 0.13, delay: 0.11 });
  }

  horn(){
    [180, 227, 270].forEach((f, i) => {
      this._tone({ freq: f, slideTo: f * 1.06, dur: 0.55, type: 'sawtooth', gain: 0.13 / (i + 1) });
    });
  }

  drum(count = 8, gap = 0.16){
    for (let i = 0; i < count; i++){
      this._noiseBurst({ dur: 0.1, type: 'lowpass', freq: 240, gain: 0.32, delay: i * gap });
      this._tone({ freq: 90, slideTo: 60, dur: 0.1, gain: 0.18, delay: i * gap });
    }
  }

  // نوع الهدف بيغيّر طبقات الصوت
  goal(flavor){
    if (!this.ready()) return;
    const kind = typeof flavor === 'string' ? flavor : '';
    const roar = kind === 'header' ? 4.2 : kind === 'long' ? 5.6 : kind === 'freekick' ? 5.2 : kind === 'pen' ? 4.4 : 5;
    this.crowdSwell(kind === 'pen' ? 0.5 : 0.62, roar);
    this._tone({ freq: 2320, dur: 0.22, type: 'sine', gain: 0.18, vibrato: 30 });
    if (kind !== 'header') this.horn();
    this.drum(kind === 'header' ? 18 : kind === 'long' ? 10 : 14, kind === 'header' ? 0.13 : 0.15);
    this.net();
    this._noiseBurst({ dur: 1.2, type: 'bandpass', freq: 1200, q: 0.7, gain: 0.1, delay: 0.3 });
    if (kind === 'freekick' || kind === 'long') this._tone({ freq: 1560, dur: 0.4, type: 'sine', gain: 0.08, delay: 0.15 });
  }

  chant(kind = 'drums'){
    this.crowdSwell(0.42, 3.6);
    if (kind === 'clap'){
      for (let i = 0; i < 10; i++){
        this._noiseBurst({ dur: 0.05, type: 'bandpass', freq: 1800, q: 2, gain: 0.2, delay: i * 0.22 });
      }
      this._tone({ freq: 320, dur: 0.2, type: 'triangle', gain: 0.08, delay: 0.1 });
      return;
    }
    if (kind === 'horns'){
      [150, 190, 226].forEach((f, i) => {
        this._tone({ freq: f, slideTo: f * 1.05, dur: 1.2, type: 'sawtooth', gain: 0.1 / (i + 1), delay: i * 0.06 });
      });
      this.drum(4, 0.45);
      return;
    }
    if (kind === 'whistle'){
      for (let i = 0; i < 4; i++){
        this._tone({ freq: 2100 + i * 60, dur: 0.28, type: 'sine', gain: 0.1, vibrato: 26, delay: i * 0.3 });
      }
      this.crowdSwell(0.36, 3);
      return;
    }
    this.drum(6, 0.33);
    for (let i = 0; i < 5; i++){
      this._noiseBurst({ dur: 0.2, type: 'bandpass', freq: 760, q: 1.6, gain: 0.16, delay: i * 0.36 });
    }
  }

  winStinger(){
    if (!this.ready()) return;
    this.crowdSwell(0.5, 4);
    this.horn();
    this.drum(10, 0.14);
    [523, 659, 784, 1046].forEach((f, i) => {
      this._tone({ freq: f, dur: 0.28, type: 'triangle', gain: 0.16, delay: i * 0.13 });
    });
    this._tone({ freq: 1046, dur: 0.5, type: 'sine', gain: 0.12, delay: 0.6 });
  }

  drawStinger(){
    this._tone({ freq: 440, dur: 0.22, type: 'triangle', gain: 0.12 });
    this._tone({ freq: 415, dur: 0.3, type: 'triangle', gain: 0.1, delay: 0.24 });
  }

  lossStinger(){
    this._tone({ freq: 300, slideTo: 180, dur: 0.5, type: 'sine', gain: 0.14 });
    this._tone({ freq: 220, slideTo: 140, dur: 0.6, type: 'sine', gain: 0.1, delay: 0.3 });
  }

  rewardJingle(){
    [784, 988, 1318].forEach((f, i) => {
      this._tone({ freq: f, dur: 0.16, type: 'triangle', gain: 0.14, delay: i * 0.1 });
    });
  }

  knock(){
    this._noiseBurst({ dur: 0.09, type: 'lowpass', freq: 300, gain: 0.35 });
    this._tone({ freq: 120, slideTo: 80, dur: 0.12, gain: 0.22 });
    this._noiseBurst({ dur: 0.09, type: 'lowpass', freq: 280, gain: 0.3, delay: 0.18 });
    this._tone({ freq: 110, slideTo: 75, dur: 0.12, gain: 0.2, delay: 0.18 });
  }

  tension(){
    this._tone({ freq: 62, dur: 0.5, gain: 0.18, type: 'sine' });
    this._tone({ freq: 58, dur: 0.5, gain: 0.14, type: 'sine', delay: 0.55 });
    this.crowdSwell(0.26, 2.4);
  }

  turnCue(){
    this._tone({ freq: 880, dur: 0.09, type: 'triangle', gain: 0.16 });
    this._tone({ freq: 1180, dur: 0.12, type: 'triangle', gain: 0.14, delay: 0.13 });
  }

  halfTime(){
    this.whistle(true);
    this.crowdSwell(0.2, 2);
  }

  fullTime(){
    this.whistle(true);
    this._tone({ freq: 2320, dur: 0.9, type: 'sine', gain: 0.2, vibrato: 33, delay: 1.4 });
    this._tone({ freq: 3480, dur: 0.9, type: 'sine', gain: 0.1, vibrato: 33, delay: 1.4 });
    this.crowdSwell(0.32, 3.5);
    this.drum(5, 0.4);
  }
}
