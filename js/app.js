// نقطة البداية
import { Sound } from './audio.js';
import { Narrator } from './speak.js';
import { Game } from './ui.js';
import { installMatchUI } from './matchui.js';
import { Listen } from './listen.js';
import { syncTime } from './clock.js';

installMatchUI(Game);

const sound = new Sound();
const narrator = new Narrator(document.getElementById('live'));
const game = new Game(sound, narrator);

window.koora = { game, sound, narrator, listen: Listen };   // للتجربة من الكونسول

// أول لمسة على الصفحة بتفتح الصوت في iOS
document.addEventListener('pointerdown', () => { narrator.warmup(); sound.unlock(); }, { once: true, passive: true });
document.addEventListener('keydown', () => { narrator.warmup(); sound.unlock(); }, { once: true });

// تسجيل السيرفس وركر: اللعبة تفتح بسرعة وتشتغل من غير نت
try {
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')){
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').then((reg) => {
        // كل مرة يرجع للصفحة، بنسأل لو فيه نسخة جديدة، وبنجيبها فورًا
        const check = () => { try { reg.update(); } catch(e){} };
        check();
        document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
        window.addEventListener('focus', check);
        try {
          reg.addEventListener('updatefound', () => {
            const nw = reg.installing;
            if (nw) nw.addEventListener('statechange', () => {
              if (nw.state === 'installed' && navigator.serviceWorker.controller){
                try { window.__kooraUpdateReady = true; } catch(e){}
              }
            });
          });
        } catch(e){}
      }).catch(() => {});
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

// مراقب التعطل: لو حصل خطأ والكلام وقف بعده، يبقى اللعبة فعلًا واقفة،
// ساعتها بنقولها بالصوت وبنطلع زرار تحديث. لو اللعبة كملت كلامها، الخطأ بيعدي بصمت.
let _lastSaidAt = Date.now();
let _problemShown = false;
try {
  const _origSay = narrator.say.bind(narrator);
  narrator.say = function(){ _lastSaidAt = Date.now(); return _origSay.apply(null, arguments); };
} catch(e){}
function watchForFreeze(msg){
  if (_problemShown) return;
  const errAt = Date.now();
  setTimeout(() => {
    if (_problemShown) return;
    if (_lastSaidAt > errAt + 500) return;   // اللعبة لسه بتتكلم، يبقى مكمّلة
    _problemShown = true;
    try { if (window.__kooraBootProblem) { window.__kooraBootProblem(msg); return; } } catch(e){}
    announceFallback('اللعبة وقفت. دوس تحديث الصفحة وجرّب تاني.');
  }, 20000);
}
window.addEventListener('error', (e) => { try { watchForFreeze(e && e.message); } catch(err){} });
window.addEventListener('unhandledrejection', (e) => { try { watchForFreeze((e && e.reason && e.reason.message) || 'promise'); } catch(err){} });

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
