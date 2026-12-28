// نقطة البداية
import { Sound } from './audio.js';
import { Narrator } from './speak.js';
import { Game } from './ui.js';
import { installMatchUI } from './matchui.js';
import { syncTime } from './clock.js';

installMatchUI(Game);

const sound = new Sound();
const narrator = new Narrator(document.getElementById('live'));
const game = new Game(sound, narrator);

window.koora = { game, sound, narrator };   // للتجربة من الكونسول

// أول لمسة على الصفحة بتفتح الصوت في iOS
document.addEventListener('pointerdown', () => { narrator.warmup(); sound.unlock(); }, { once: true, passive: true });
document.addEventListener('keydown', () => { narrator.warmup(); sound.unlock(); }, { once: true });

// تسجيل السيرفس وركر: اللعبة تفتح بسرعة وتشتغل من غير نت
try {
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')){
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    });
  }
} catch(e){}

// أول حاجة: نضمن إن أول شاشة بتتكلم، وإن أي مشكلة تبان بالصوت مش بس في الكونسول
function announceFallback(text){
  try {
    const live = document.getElementById('live');
    if (live){ live.setAttribute('aria-live', 'polite'); live.textContent = text; }
  } catch(e){}
}

async function start(){
  // وقت السيرفر الأول، عشان البطولات تمشي بوقت واحد مهما كانت ساعة الجهاز
  try {
    await Promise.race([syncTime(), new Promise(r => setTimeout(r, 1500))]);
  } catch(e){}
  try {
    game.boot();
    window.__kooraReady = true;
  } catch (err) {
    window.__kooraError = String(err && err.message || err);
    announceFallback('حصلت مشكلة في تشغيل كورة صوت. جرّب تحدّث الصفحة. لو المشكلة كملت، قول لي.');
    try { console.error(err); } catch(e){}
  }
}
start();
