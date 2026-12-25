// نقطة البداية
import { Sound } from './audio.js';
import { Narrator } from './speak.js';
import { Game } from './ui.js';
import { installMatchUI } from './matchui.js';

installMatchUI(Game);

const sound = new Sound();
const narrator = new Narrator(document.getElementById('live'));
const game = new Game(sound, narrator);

window.koora = { game, sound, narrator };   // للتجربة من الكونسول

// أول لمسة على الصفحة بتفتح الصوت في iOS
document.addEventListener('pointerdown', () => { narrator.warmup(); sound.unlock(); }, { once: true, passive: true });
document.addEventListener('keydown', () => { narrator.warmup(); sound.unlock(); }, { once: true });

game.boot();
