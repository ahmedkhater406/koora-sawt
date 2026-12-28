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
    this.queue = [];
    this.busy = false;
    if (this.supported){ try { window.speechSynthesis.cancel(); } catch(e){} }
  }

  repeat(){
    if (!this.lastLines.length) return;
    this.say(this.lastLines.slice(), { remember: false });
  }

  say(lines, opts = {}){
    const list = Array.isArray(lines) ? lines : [lines];
    const clean = list.filter(Boolean).map(s => String(s).trim()).filter(Boolean);
    if (!clean.length) return Promise.resolve();
    if (opts.remember !== false) this.lastLines = clean.slice(-3);
    return new Promise(resolve => {
      this.queue.push({ lines: clean, resolve, pitch: opts.pitch, rate: opts.rate });
      if (!this.busy) this._next();
    });
  }

  async _next(){
    if (this.busy) return;
    const job = this.queue.shift();
    if (!job){ this.busy = false; return; }
    this.busy = true;
    for (const line of job.lines){
      await this._utter(line, job);
    }
    this.busy = false;
    job.resolve();
    if (this.queue.length) this._next();
  }

  _utter(line, job){
    return new Promise(resolve => {
      if (this.mode === 'sr'){
        this.live.textContent = '';
        const delay = Math.max(900, line.length * 62);
        setTimeout(() => { this.live.textContent = line; }, 60);
        setTimeout(resolve, delay);
        return;
      }
      if (!this.supported){ resolve(); return; }
      let done = false;
      const finish = () => { if (!done){ done = true; resolve(); } };
      const u = new SpeechSynthesisUtterance(line);
      u.lang = 'ar-EG';
      if (this.voice) u.voice = this.voice;
      u.rate = (job && job.rate) || this.rate;
      u.pitch = (job && job.pitch) || 1;
      u.volume = this.volume;
      u.onend = finish;
      u.onerror = finish;
      // شبكة أمان لو onend ما اتنفذش (بيحصل في iOS أحيانًا)
      const guard = Math.max(2500, line.length * 190);
      setTimeout(finish, guard);
      try { window.speechSynthesis.speak(u); } catch(e){ finish(); }
    });
  }
}
