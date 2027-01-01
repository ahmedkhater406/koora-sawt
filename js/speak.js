// قراءة التعليق: إما صوت اللعبة (speechSynthesis) أو قارئ الشاشة (aria-live).

export class Narrator {
  constructor(liveEl){
    this.live = liveEl;
    this.mode = 'tts';          // 'tts' | 'sr'
    this.rate = 1.0;
    this.volume = 0.8;
    this.queue = [];
    this.busy = false;
    this.lastLines = [];
    this.voice = null;
    this.supported = typeof window !== 'undefined' && 'speechSynthesis' in window;
    if (this.supported){
      this._pickVoice();
      window.speechSynthesis.addEventListener?.('voiceschanged', () => this._pickVoice());
      window.speechSynthesis.onvoiceschanged = () => this._pickVoice();
      // iOS بيعلّق الصوت وهو في الخلفية أو بعد قفل الشاشة: بنفكّه أول ما يرجع
      try {
        document.addEventListener('visibilitychange', () => {
          if (document.hidden) return;
          try { if (window.speechSynthesis.paused) window.speechSynthesis.resume(); } catch(e){}
        });
      } catch(e){}
    }
  }

  _pickVoice(){
    if (!this.supported) return;
    const voices = window.speechSynthesis.getVoices() || [];
    if (!voices.length) return;
    const eg = voices.find(v => /ar[-_]EG/i.test(v.lang));
    const ar = voices.find(v => /^ar/i.test(v.lang));
    this.voice = eg || ar || null;
  }

  // لازم أول كلام يحصل جوه لمسة المستخدم نفسها (شرط iOS)
  warmup(){
    if (!this.supported || this._warm) return;
    this._warm = true;
    try {
      const u = new SpeechSynthesisUtterance('.');
      u.lang = 'ar-EG';
      if (this.voice) u.voice = this.voice;
      u.volume = 0.01;
      window.speechSynthesis.speak(u);
    } catch(e){}
  }

  setMode(mode){
    this.mode = mode === 'sr' ? 'sr' : 'tts';
    if (this.mode === 'sr' && this.supported){
      try { window.speechSynthesis.cancel(); } catch(e){}
    }
    this.live.setAttribute('aria-live', this.mode === 'sr' ? 'polite' : 'off');
  }

  setRate(r){ this.rate = Math.max(0.6, Math.min(1.5, r)); }
  setVolume(v){ this.volume = Math.max(0.1, Math.min(1, v)); }

  stop(){
    // لازم نرجّع أي وعد مستني، وإلا اللي بينتظر الكلام يفضل معلّق للأبد
    try { for (const job of this.queue){ try { job.resolve(); } catch(e){} } } catch(e){}
    if (this._currentJob){ try { this._currentJob.resolve(); } catch(e){} this._currentJob = null; }
    this.queue = [];
    this.busy = false;
    try { if (this.live) this.live.textContent = ''; } catch(e){}
    if (this.supported){ try { window.speechSynthesis.cancel(); } catch(e){} }
  }

  repeat(){
    if (!this.lastLines.length) return;
    this.say(this.lastLines.slice(), { remember: false });
  }

  // تقسيم السطور الطويلة: السطر الطويل بيتقسم لجمل قصيرة،
  // عشان أول جملة تتسمع فورًا وماتستناش دقيقة كاملة.
  _chunks(line){
    const text = String(line || '').trim();
    if (text.length <= 170) return [text];
    // تقسيم من غير RegExp lookbehind: سفاري القديم (آيفون iOS 15) بيفشل في تحليلها
    // وبيوقف الملف كله، فبنقسم يدوي على علامات الوقف.
    const parts = [];
    let buf = '';
    for (const ch of text){
      buf += ch;
      if (ch === '.' || ch === '؟' || ch === '!' || ch === '،'){ if (buf.trim()) parts.push(buf.trim()); buf = ''; }
    }
    if (buf.trim()) parts.push(buf.trim());
    const out = []; let acc = '';
    for (const part of parts){
      if (!part) continue;
      if ((acc + ' ' + part).trim().length > 170 && acc){ out.push(acc.trim()); acc = part; }
      else acc = (acc ? acc + ' ' : '') + part;
    }
    if (acc.trim()) out.push(acc.trim());
    return out.length ? out : [text];
  }

  // لو الطابور علّق (busy واقف من غير تقدّم)، بنفكّه بدل ما الصوت يموت في اللعبة كلها
  _watchdog(){
    try {
      if (!this.busy) return;
      const last = this._lastProgress || 0;
      if (Date.now() - last > 8000){
        if (this._currentJob){ try { this._currentJob.resolve(); } catch(e){} this._currentJob = null; }
        for (const job of this.queue){ try { job.resolve(); } catch(e){} }
        this.queue = [];
        this.busy = false;
        this._lastProgress = Date.now();
      }
    } catch(e){}
  }

  say(lines, opts = {}){
    const list = Array.isArray(lines) ? lines : [lines];
    const flat = [];
    for (const item of list){ if (item) for (const c of this._chunks(item)) if (c) flat.push(c); }
    const clean = flat.map(s => String(s).trim()).filter(Boolean);
    if (!clean.length) return Promise.resolve();
    if (opts.remember !== false) this.lastLines = clean.slice(-3);
    return new Promise(resolve => {
      this.queue.push({ lines: clean, resolve, pitch: opts.pitch, rate: opts.rate });
      if (!this.busy) this._next();
      else {
        this._watchdog();
        setTimeout(() => this._watchdog(), 4000);
      }
    });
  }

  async _next(){
    if (this.busy){ this._watchdog(); return; }
    const job = this.queue.shift();
    if (!job){ this.busy = false; return; }
    this.busy = true;
    this._currentJob = job;
    this._lastProgress = Date.now();
    try {
      for (const line of job.lines){
        this._lastProgress = Date.now();
        try { await this._utter(line, job); } catch(e){}
        this._lastProgress = Date.now();
      }
    } catch(e){
      // أي خطأ في الكلام ما يقفلش الطابور
    } finally {
      this.busy = false;
      this._currentJob = null;
      try { job.resolve(); } catch(e){}
      if (this.queue.length) this._next();
    }
  }

  _utter(line, job){
    return new Promise(resolve => {
      if (this.mode === 'sr'){
        this.live.textContent = '';
        const delay = Math.max(700, Math.min(9000, line.length * 58));
        setTimeout(() => { this.live.textContent = line; }, 60);
        setTimeout(resolve, delay);
        return;
      }
      if (!this.supported){ resolve(); return; }
      const synth = window.speechSynthesis;
      let done = false, started = false, retried = false;
      const timers = [];
      const clearTimers = () => { for (const t of timers) clearTimeout(t); timers.length = 0; };
      const finish = () => { if (done) return; done = true; clearTimers(); resolve(); };
      const build = () => {
        const u = new SpeechSynthesisUtterance(line);
        u.lang = 'ar-EG';
        if (this.voice) u.voice = this.voice;
        u.rate = (job && job.rate) || this.rate;
        u.pitch = (job && job.pitch) || 1;
        u.volume = this.volume;
        u.onstart = () => { started = true; };
        u.onend = finish;
        u.onerror = finish;
        return u;
      };
      const speakOnce = (u) => {
        try {
          if (synth.paused) synth.resume();
          synth.speak(u);
        } catch(e){ finish(); }
      };
      speakOnce(build());
      // لو مفيش أي كلام بدأ ومفيش حاجة في الطابور، يبقى الصوت اتعلّق: بنفكّه ونعيد مرة واحدة
      timers.push(setTimeout(() => {
        if (started || done) return;
        let stuck = false;
        try { stuck = !synth.speaking && !synth.pending; } catch(e){ stuck = true; }
        if (!stuck) return;
        try { synth.cancel(); synth.resume(); } catch(e){}
        if (retried){ finish(); return; }
        retried = true;
        speakOnce(build());
        timers.push(setTimeout(() => { if (!started && !done) finish(); }, 2200));
      }, 1700));
      // شبكة أمان لو onend ما اتنفذش (بيحصل في iOS أحيانًا)
      timers.push(setTimeout(finish, Math.max(2500, line.length * 190)));
    });
  }
}
