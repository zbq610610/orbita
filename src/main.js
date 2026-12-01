// 入口：主循环、输入、主页绑定、启动流程
import { $, G, D, S, save, applySkin } from './core.js';
import { audio, setMuted, setMusic } from './audio.js';
import { update, switchRing, dyingTick, fx, start, startTut } from './game.js';
import { resize, draw } from './render.js';
import { refreshHome, hudTick, pause, resume, goHome, dailySign, recall, dailyUI, challengeUI, passUI, taskUI, collectUI, menuUI, maybeTour } from './ui.js';
import { decode } from './ghost.js';
import { learnSkill } from './ai/director.js';
import { sessionStart, track } from './metrics.js';

applySkin();
addEventListener('resize', resize); resize();

let last = performance.now(), uiT = 0;
function loop(t) {
  const rdt = Math.min(.05, (t - last) / 1000); last = t;
  if (G.mode === 'dying' && !G.sim) dyingTick(rdt);
  if (G.mode === 'play' && !G.sim) {
    const tgt = G.bullet ? .05 : G.slw > 0 ? .55 : 1;
    G.ts += (tgt - G.ts) * Math.min(1, rdt * (G.bullet ? 10 : 4));
    update(rdt * G.ts);
  }
  fx.shake *= .88; if (fx.shake < .3 || !S.shake) fx.shake = 0;
  draw(G.mode === 'dying' ? rdt * .2 : rdt, document.body.classList.contains('playing'));
  uiT -= rdt; if (uiT <= 0 && G.mode === 'play') { uiT = .2; hudTick(); }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

// 输入
const stage = $('#c');
stage.addEventListener('pointerdown', e => { e.preventDefault(); if (G.mode === 'play') switchRing(); });
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT' || document.getElementById('tour')) return;
  if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'ArrowDown') { e.preventDefault(); if (G.mode === 'play') switchRing(); else if (G.mode === 'paused') resume(); }
  if (e.code === 'Escape' && G.mode === 'play') pause();
});
document.addEventListener('visibilitychange', () => { if (document.hidden && G.mode === 'play' && !G.auto) pause(); });

// 主页
const ICON_ON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>';
const ICON_OFF = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/><path d="M17 9l5 6M22 9l-5 6"/></svg>';
const muteUI = () => { $('#muteBtn').innerHTML = S.muted ? ICON_OFF : ICON_ON; };
$('#muteBtn').onclick = () => { audio(); setMuted(!S.muted); save(); muteUI(); }; muteUI();
document.addEventListener('orbita:settings', muteUI);
// 浏览器要求用户交互后才能出声：首次点击或按键时启动音频与主页音乐
const wake = () => { audio(); if (G.mode === 'idle' || G.mode === 'over') setMusic('home'); };
addEventListener('pointerdown', wake, { once: true, capture: true }); addEventListener('keydown', wake, { once: true, capture: true });
document.querySelectorAll('#seg button').forEach(b => b.onclick = () => { S.sel = b.dataset.m; save(); refreshHome(); });
$('#playBtn').onclick = () => { audio(); start(S.sel); };
$('#dailyBtn').onclick = () => { audio(); dailyUI(); };
$('#passBtn').onclick = passUI;
$('#taskBtn').onclick = taskUI;
$('#colBtn').onclick = () => collectUI();
$('#menuBtn').onclick = menuUI;
$('#pauseBtn').onclick = pause;
$('#skipBtn').onclick = () => { track('tut_skip', { step: G.tutI }); S.tut = true; save(); start(S.sel); };

refreshHome();

// 启动：挑战链接 > 签到 > 召回
const h = location.hash;
if (/debug|demo|sim/.test(h)) window.__o = { G, D, S, start, startTut, goHome, update, switchRing, learnSkill };
const ch = /^#c1-/.test(h) ? decode(h) : null;
sessionStart(ch ? 'challenge' : 'direct');
addEventListener('hashchange', () => { const c = /^#c1-/.test(location.hash) ? decode(location.hash) : null; if (c && (G.mode === 'idle' || G.mode === 'over')) challengeUI(c); });
setTimeout(() => {
  if (ch) { challengeUI(ch); return; }
  if (/demo/.test(h)) { S.tut = true; audio(); start('classic', { auto: true }); return; }
  if (!dailySign()) { recall(); maybeTour(900); }
}, 500);
