// 音效与自适应配乐：五声音阶收集音 + 随张力分层的伴奏
import { S, G, D } from './core.js';

let ac = null, bus = null, master = null, dry = null, pad = [], iv = null, nextT = 0, step = 0, noise = null;

export function audio() {
  if (ac) { if (ac.state === 'suspended') ac.resume().catch(() => {}); return; }
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    master = ac.createGain(); master.gain.value = S.muted ? 0 : .55; master.connect(ac.destination);
    dry = ac.createGain(); dry.connect(master);
    bus = ac.createGain(); bus.connect(master);
    const dl = ac.createDelay(), fb = ac.createGain(), lp = ac.createBiquadFilter();
    dl.delayTime.value = .27; fb.gain.value = .33; lp.frequency.value = 2200;
    bus.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(master);
    const len = ac.sampleRate * .2, buf = ac.createBuffer(1, len, ac.sampleRate), ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
    noise = buf;
  } catch (e) { ac = null; }
}
export function setMuted(m) { S.muted = m; if (master) master.gain.value = m ? 0 : .55; }

export function tone(f, d = .4, type = 'sine', v = .15, w = 0, out) {
  if (!ac) return;
  const t = ac.currentTime + w, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.value = f;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .012); g.gain.exponentialRampToValueAtTime(1e-4, t + d);
  o.connect(g); g.connect(out || bus); o.start(t); o.stop(t + d + .05);
}
const PEN = [0, 2, 4, 7, 9];
export const note = i => 261.6 * 2 ** ((PEN[i % 5] + 12 * Math.floor(i / 5)) / 12);
export const arp = (b = 5) => [0, 1, 2, 3, 4].forEach(i => tone(note(b + i), .6, 'sine', .09, i * .07));
export function sweep() {
  if (!ac) return;
  const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
  o.type = 'triangle'; o.frequency.setValueAtTime(320, t); o.frequency.exponentialRampToValueAtTime(48, t + .9);
  g.gain.setValueAtTime(.2, t); g.gain.exponentialRampToValueAtTime(1e-4, t + 1);
  o.connect(g); g.connect(bus); o.start(t); o.stop(t + 1.05);
}
export function vib(p) { if (S.vib && navigator.vibrate) try { navigator.vibrate(p); } catch (e) { /* 不支持震动 */ } }

// ---- 自适应配乐 ----
const mf = m => 440 * 2 ** ((m - 69) / 12);
const CH = [[45, 57, 60, 64], [41, 53, 57, 60], [48, 55, 60, 64], [43, 55, 59, 62]]; // Am F C G
function pluck(f, t, d, v, type = 'sine', out = dry) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.value = f;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(1e-4, t + d);
  o.connect(g); g.connect(out); o.start(t); o.stop(t + d + .05);
}
function hat(t, v) {
  const s = ac.createBufferSource(), hp = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noise; hp.type = 'highpass'; hp.frequency.value = 7000;
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(1e-4, t + .05);
  s.connect(hp); hp.connect(g); g.connect(dry); s.start(t); s.stop(t + .06);
}
function play(s, t) {
  if (G.mode !== 'play') return;
  const bar = Math.floor(s / 16), ch = CH[Math.floor(bar / 2) % 4], b = s % 16, T = D.T;
  if (G.kind === 'zen') { if (b % 4 === 0) pluck(mf(ch[(s / 4) % 4 | 0] + 12), t, 1.2, .03, 'sine', bus); return; }
  if (T > .28 && (b === 0 || b === 8)) pluck(mf(ch[0]), t, .55, .09);
  if (T > .45 && b % 4 === 2) pluck(mf(ch[1] + 12), t, .25, .022, 'triangle');
  if (T > .62 && b % 2 === 1) hat(t, .012 + .01 * T);
  if (T > .75 && (b === 4 || b === 12)) hat(t, .03);
  if (G.fever > 0) pluck(mf(ch[s % 4] + 24), t, .18, .035, 'sine', bus);
}
function sched() {
  if (!ac) return;
  while (nextT < ac.currentTime + .12) {
    play(step, nextT);
    const bpm = 72 + 48 * D.T;
    nextT += 60 / bpm / 4; step++;
  }
}
export function musicOn() {
  if (!ac) return;
  if (!pad.length) [110, 164.8, 220.5].forEach((f, i) => {
    const o = ac.createOscillator(), g = ac.createGain();
    o.frequency.value = f; g.gain.value = 0; g.gain.linearRampToValueAtTime(.022 / (i + 1), ac.currentTime + 2);
    o.connect(g); g.connect(master); o.start(); pad.push([o, g]);
  });
  if (!iv) { nextT = ac.currentTime + .1; step = 0; iv = setInterval(sched, 25); }
}
export function musicOff() {
  clearInterval(iv); iv = null;
  if (!ac) return;
  pad.forEach(([o, g]) => { g.gain.linearRampToValueAtTime(0, ac.currentTime + .6); o.stop(ac.currentTime + .7); });
  pad = [];
}
