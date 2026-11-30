// 音频引擎：总线（总 / 音乐 / 音效）、程序化背景音乐、音效
// 背景音乐为原创程序化编曲：A 小调 8 小节循环 Am7–Fmaj7–C–G–Am7–Fmaj7–Dm7–Esus4，
// 层次：和声铺底 / 低音 / 分解和弦 / 钟琴旋律 / 镲片，按场景与 AI 导演张力增减。
import { S, G, D } from './core.js';

let ac = null, master, musicBus, sfxBus, sfxEcho, verb, verbSend, noise;
let mode = 'off', iv = null, nextT = 0, step = 0, duck = 1, padVoices = [];

export function audio() {
  if (ac) { if (ac.state === 'suspended') ac.resume().catch(() => {}); return; }
  try {
    build(new (window.AudioContext || window.webkitAudioContext)());
    applyVolume();
    iv = setInterval(sched, 25);
  } catch (e) { ac = null; }
}
function build(ctx) {
  {
    ac = ctx;
    master = ac.createGain(); master.connect(ac.destination);
    musicBus = ac.createGain(); musicBus.connect(master);
    sfxBus = ac.createGain(); sfxBus.connect(master);
    // 音效回声
    sfxEcho = ac.createGain(); sfxEcho.connect(sfxBus);
    const dl = ac.createDelay(), fb = ac.createGain(), lp = ac.createBiquadFilter();
    dl.delayTime.value = .27; fb.gain.value = .33; lp.frequency.value = 2200;
    sfxEcho.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(sfxBus);
    // 音乐混响（程序生成脉冲响应）
    verb = ac.createConvolver(); verb.buffer = impulse(2.6, 2.2); verbSend = ac.createGain(); verbSend.gain.value = .55;
    verbSend.connect(verb); verb.connect(musicBus);
    const len = ac.sampleRate * .2; noise = ac.createBuffer(1, len, ac.sampleRate);
    const ch = noise.getChannelData(0); for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
  }
}
function impulse(sec, decay) {
  const n = ac.sampleRate * sec, b = ac.createBuffer(2, n, ac.sampleRate);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** decay; }
  return b;
}
const ramp = (p, v, t = .25) => { if (!ac) return; p.cancelScheduledValues(ac.currentTime); p.setTargetAtTime(v, ac.currentTime, t / 3); };
export function applyVolume() {
  if (!ac) return;
  const v = S.vol;
  ramp(master.gain, S.muted ? 0 : v.master * .9);
  ramp(musicBus.gain, v.music * 1.6 * duck);
  ramp(sfxBus.gain, v.sfx);
}
export function setMuted(m) { S.muted = m; applyVolume(); }
export function setDuck(on) { duck = on ? 0 : 1; applyVolume(); }

/* ---------- 音效 ---------- */
export function tone(f, d = .4, type = 'sine', v = .15, w = 0, dry) {
  if (!ac) return;
  const t = ac.currentTime + w, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.value = f;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .012); g.gain.exponentialRampToValueAtTime(1e-4, t + d);
  o.connect(g); g.connect(dry ? sfxBus : sfxEcho); o.start(t); o.stop(t + d + .05);
}
const PEN = [0, 2, 4, 7, 9];
export const note = i => 261.6 * 2 ** ((PEN[i % 5] + 12 * Math.floor(i / 5)) / 12);
export const arp = (b = 5) => [0, 1, 2, 3, 4].forEach(i => tone(note(b + i), .6, 'sine', .09, i * .07));
export function sweep() {
  if (!ac) return;
  const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
  o.type = 'triangle'; o.frequency.setValueAtTime(320, t); o.frequency.exponentialRampToValueAtTime(48, t + .9);
  g.gain.setValueAtTime(.2, t); g.gain.exponentialRampToValueAtTime(1e-4, t + 1);
  o.connect(g); g.connect(sfxEcho); o.start(t); o.stop(t + 1.05);
}
export function preview() { tone(note(7), .5, 'sine', .14); tone(note(9), .5, 'sine', .1, .09); }
export function vib(p) { if (S.vib && navigator.vibrate) try { navigator.vibrate(p); } catch (e) { /* 不支持震动 */ } }

/* ---------- 背景音乐 ---------- */
const mf = m => 440 * 2 ** ((m - 69) / 12);
const BARS = [ // [低音, 和声音]
  [45, [57, 60, 64, 67]], [41, [53, 57, 60, 64]], [48, [55, 60, 64, 67]], [43, [55, 59, 62, 67]],
  [45, [57, 60, 64, 67]], [41, [53, 57, 60, 64]], [50, [60, 62, 65, 69]], [40, [52, 57, 59, 64]]
];
const MEL = [ // [小节, 十六分位置, 音高, 时值(十六分)]
  [0, 0, 76, 6], [0, 6, 74, 2], [0, 8, 72, 8], [1, 0, 69, 6], [1, 8, 72, 4], [1, 12, 74, 4],
  [2, 0, 76, 8], [2, 8, 79, 4], [2, 12, 76, 4], [3, 0, 74, 12], [3, 12, 72, 4],
  [4, 0, 76, 6], [4, 6, 79, 2], [4, 8, 81, 8], [5, 0, 79, 6], [5, 8, 76, 4], [5, 12, 74, 4],
  [6, 0, 72, 6], [6, 8, 74, 4], [6, 12, 77, 4], [7, 0, 76, 10], [7, 12, 71, 4]
];
const MELMAP = new Map(MEL.map(n => [n[0] * 16 + n[1], n]));

function env(g, t, a, peak, d) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(1e-4, t + d); }
function voice(f, t, d, v, type = 'sine', a = .008, wet = .3) {
  const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f; env(g, t, a, v, d);
  o.connect(g); g.connect(musicBus); if (wet) { const s = ac.createGain(); s.gain.value = wet; g.connect(s); s.connect(verbSend); }
  o.start(t); o.stop(t + d + .05);
}
function bell(f, t, d, v) { // 钟琴：基音 + 非整数泛音
  voice(f, t, d, v, 'sine', .005, .6); voice(f * 2.76, t, d * .4, v * .25, 'sine', .003, .6); voice(f * 5.4, t, d * .18, v * .08, 'sine', .002, .6);
}
function hat(t, v) {
  const s = ac.createBufferSource(), hp = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noise; hp.type = 'highpass'; hp.frequency.value = 7000;
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(1e-4, t + .05);
  s.connect(hp); hp.connect(g); g.connect(musicBus); s.start(t); s.stop(t + .06);
}
function pad(notes, t, dur, v) { // 和声铺底：每音两个失谐锯齿波，经低通滤波
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.Q.value = .4;
  const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 1.1); g.gain.setValueAtTime(v, t + dur - .2); g.gain.linearRampToValueAtTime(0, t + dur + 1.4);
  lp.connect(g); g.connect(musicBus); const s = ac.createGain(); s.gain.value = .7; g.connect(s); s.connect(verbSend);
  for (const m of notes) for (const det of [-7, 6]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mf(m); o.detune.value = det; o.connect(lp); o.start(t); o.stop(t + dur + 1.5); }
}
function bpmNow() { return mode === 'home' ? 76 : mode === 'zen' ? 64 : 72 + 48 * D.T; }
// 各场景、各张力下启用的层
function layers() {
  const T = D.T, fever = G.fever > 0;
  if (mode === 'home') return { pad: .028, bass: .07, arp: .016, arpRate: 4, mel: .05 };
  if (mode === 'zen') return { pad: .03, bass: 0, arp: .014, arpRate: 4, mel: .04, sparse: 1 };
  if (mode === 'game') return { pad: .022, bass: T > .28 ? .085 : 0, arp: T > .42 ? .02 : 0, arpRate: T > .7 ? 1 : 2, hat: T > .6 ? .012 + .012 * T : 0, kick: T > .75, mel: fever || T > .55 ? .045 : 0, fever };
  return null;
}
function play(s, t) {
  const L = layers(); if (!L) return;
  const pos = s % 128, bar = pos >> 4, b = pos & 15, [root, ch] = BARS[bar], len = 60 / bpmNow() / 4;
  if (b === 0 && L.pad) pad(ch, t, len * 16, L.pad);
  if (L.bass && (b === 0 || b === 8 || (L.kick && (b === 4 || b === 12)))) voice(mf(root), t, len * 6, L.bass, 'sine', .01, 0);
  if (L.arp && b % L.arpRate === 0) { const k = (b / L.arpRate) | 0; voice(mf(ch[[0, 1, 2, 3, 2, 1, 3, 2][k % 8]] + 12), t, len * 3, L.arp, 'triangle', .005, .35); }
  if (L.hat && b % 2 === 1) hat(t, L.hat);
  if (L.mel) { const n = MELMAP.get(pos); if (n && (!L.sparse || n[1] % 8 === 0)) bell(mf(n[2]), t, len * n[3] * 1.4 + .4, L.mel); }
  if (L.fever && b % 2 === 0) voice(mf(ch[(b / 2) % 4] + 24), t, .2, .03, 'sine', .004, .5);
}
function sched() {
  if (!ac || mode === 'off' || S.muted || S.vol.music <= 0 || duck === 0) { if (ac) nextT = ac.currentTime + .05; return; }
  if (nextT < ac.currentTime) nextT = ac.currentTime + .05;
  while (nextT < ac.currentTime + .15) { play(step, nextT); nextT += 60 / bpmNow() / 4; step++; }
}
// 切换场景：home / game / zen / off。切换时从下一小节开始，避免突兀
export function setMusic(m) {
  if (m === mode) return;
  const prev = mode; mode = m;
  if (prev === 'off' || m === 'off') step = 0; else step = Math.ceil(step / 16) * 16;
}
export function musicOn() { setMusic(G.kind === 'zen' ? 'zen' : 'game'); }
export function musicOff() { setMusic('home'); }

// 离线渲染一段背景音乐（用于导出试听与测试）：renderOffline('home', 30)
export async function renderOffline(m = 'home', sec = 30, T = .3) {
  const sr = 44100, oac = new OfflineAudioContext(2, sr * sec, sr);
  build(oac); mode = m; D.T = T;
  master.gain.value = .9 * S.vol.master; musicBus.gain.value = 1.6 * S.vol.music; sfxBus.gain.value = S.vol.sfx;
  let t = .05, s = 0; while (t < sec - 2.5) { play(s, t); t += 60 / bpmNow() / 4; s++; }
  master.gain.setValueAtTime(master.gain.value, sec - 2.5); master.gain.linearRampToValueAtTime(0, sec);
  return oac.startRendering();
}
