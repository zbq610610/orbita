// 游戏引擎：关卡生成、碰撞、道具、流光、星象事件、教程、自动驾驶（演示用）
import { G, D, S, TAU, RM, TODAY, SEASON, seasonAt, view, theme, rng, hash, pick, diffOf } from './core.js';
import { audio, tone, note, arp, sweep, vib, musicOn, musicOff } from './audio.js';
import { initDirector, feel, nearMiss, tensionAt, omegaFor, directorTick, assist } from './ai/director.js';
import { recSwitch, ghostAt } from './ghost.js';
import { toast, banner, enterGame, cap, reviveFlow, rushDone, finishTut, hideSkip, glowDirector } from './ui.js';
import { track } from './metrics.js';

export const EVENTS = [
  { id: 'dust', n: '光尘潮', d: '光尘大量涌现' },
  { id: 'pulse', n: '脉冲区', d: '光障开始呼吸' },
  { id: 'drift', n: '漂移带', d: '光障随轨道漂移' },
  { id: 'dark', n: '暗潮', d: '险阻密集 · 金色光尘 ×4' }
];
export const fx = { parts: [], floats: [], trail: [], shake: 0, dyingT: 0 };

export function reset(kind, opt = {}) {
  audio(); musicOn();
  const det = kind === 'daily' || kind === 'challenge';
  const dd = kind === 'tut' || kind === 'daily' ? diffOf('normal') : kind === 'challenge' ? diffOf(opt.diff) : diffOf(S.diff);
  const seed = kind === 'daily' ? hash('orbita' + TODAY) : kind === 'challenge' ? opt.seed : (Math.random() * 1e9) | 0;
  const th0 = -Math.PI / 2;
  Object.assign(G, {
    mode: 'play', kind, det, dd, seed, date: kind === 'challenge' ? opt.date : TODAY, tut: kind === 'tut',
    theta: th0, theta0: th0, omega: 1.8, from: 0, to: 0, rt: 1, objs: [], raw: 0, score: 0, dust: 0, combo: 0, maxCombo: 0,
    near: 0, switches: 0, margins: [], t: 0, lapAt: th0 + TAU, inv: 1, shield: false, mag: 0, slw: 0, fever: 0, fevers: 0, smash: 0,
    revived: false, series: [], sAt: 0, cause: '', ts: 1, bullet: false, ev: null, evA: th0 + TAU * (kind === 'rush' ? 2 : 3.2), evQ: [],
    timeLeft: 60, tg: 0, tp: 0, stMax: 0, tutI: 0, tutWait: 0, st: null, retry: false, rec: [], end: 0, beatGhost: false, passScore: false,
    coach: !S.tut && kind === 'challenge' ? 3 : 0,
    ghost: opt.ghost ? Object.assign({}, opt.ghost, { i: 0, self: !!opt.self }) : null, gs: null, gtrail: [], auto: !!opt.auto || G.autoAll, lastAuto: 0
  });
  G.season = det ? seasonAt(G.date) : SEASON;
  G.rand = rng(seed); G.erand = rng(seed ^ 0x9e3779b9);
  G.spawnAt = G.theta + 1.8;
  initDirector();
  if (assist() > .05) G.shield = true;
  G.omega = omegaFor(tensionAt(G.theta));
  fx.parts = []; fx.floats = []; fx.trail = [];
  enterGame(kind);
}

export function start(kind, opt = {}) {
  if (!S.tut && kind !== 'tut' && kind !== 'challenge' && !opt.auto) { startTut([kind, opt]); return; }
  reset(kind, opt);
  track('start', { mode: kind, diff: G.dd.id });
  if (kind === 'zen') toast('禅境：没有光障，跟着旋律收集光尘');
  else if (kind === 'rush') toast(`疾光 · ${G.dd.n}：60 秒内尽可能多地收集光尘`);
  else if (G.coach) toast('轻触屏幕切换轨道，避开骨白色光障');
  else if (G.det) toast(G.ghost ? `幽灵已就位 · ${G.ghost.self ? '今日最佳' : '对手'} ${G.ghost.score} 分` : 'AI 导演已锁定标准曲线 · 全服同图');
  else toast(G.shield ? 'AI 导演：为你准备了一枚护盾，放轻松' : `AI 导演已读取你的水平 · 起始张力 ${D.T.toFixed(2)}`);
  const lbl = { daily: '今日星图', challenge: '好友挑战', rush: '疾光', zen: '禅境', classic: '经典' }[kind];
  banner(kind === 'daily' || kind === 'challenge' ? G.date : `${G.dd.n} 难度`, lbl);
}

/* ---------- 关卡片段 ---------- */
function addBar(ring, a0, a1, x) { const o = Object.assign({ k: 'bar', ring, a0, a1 }, x); G.objs.push(o); return o; }
function addMotes(ring, a0, a1, n) { for (let i = 0; i < n; i++) G.objs.push({ k: 'mote', ring, a: a0 + (a1 - a0) * (n < 2 ? .5 : i / (n - 1)), ph: (i * 1.7) % 6 }); }
export const lethal = o => !o.per || ((G.t + o.ph) % o.per) < o.per * .5;

function pattern() {
  const r = G.rand; let a = G.spawnAt;
  const T = tensionAt(a), om = omegaFor(T) + .35, sw = om * (.34 - .13 * T) * (1 + 1.2 * assist());
  if (G.kind !== 'zen' && a >= G.evA) {
    const e = EVENTS[G.erand() * EVENTS.length | 0];
    G.ev = { id: e.id, a0: a, a1: a + TAU * 1.4 }; G.evQ.push({ a, e });
    G.evA = a + TAU * (3 + G.erand() * 1.5);
  }
  const ws = { single: 3, zig: 3, motes: 2.4, gold: .6, pulse: T > .22 ? 1.6 : 0, drift: T > .32 ? 1.3 : 0, power: .6, chime: .4 };
  if (G.kind === 'rush') { ws.motes *= 2.2; ws.gold *= 2.5; ws.chime *= 3; }
  if (G.kind === 'zen') Object.assign(ws, { single: 0, zig: 0, pulse: 0, drift: 0, motes: 3, gold: 1, power: .7, chime: 2.5 });
  const ev = G.ev && a < G.ev.a1 ? G.ev.id : null;
  if (ev === 'dust') { ws.motes *= 3; ws.chime *= 4; ws.power *= 2; }
  if (ev === 'pulse') ws.pulse = 8;
  if (ev === 'drift') ws.drift = 8;
  if (ev === 'dark') { ws.zig *= 3; ws.single *= 2; ws.gold *= 4; ws.motes *= .3; }
  const SW = G.season.w;
  for (const k in SW) if (ws[k] > 0 || (G.kind !== 'zen' && (k === 'pulse' || k === 'drift') && T > .2)) ws[k] = Math.max(ws[k], .8) * SW[k];
  const ring = r() < .5 ? 0 : 1;
  switch (pick(ws, r)) {
    case 'single': { const w = .32 + .4 * T * r(); addBar(ring, a, a + w); addMotes(1 - ring, a + .04, a + w - .04, Math.max(2, Math.round(w / .13))); a += w; break; }
    case 'zig': { let rg = ring; const n = 2 + Math.floor(T * 3.2 * r()); for (let i = 0; i < n; i++) { const w = .26 + .22 * r(); addBar(rg, a, a + w); addMotes(1 - rg, a + .05, a + w - .05, 2); a += w; if (i < n - 1) a += sw * (1.05 + .5 * (1 - T) * r()); rg = 1 - rg; } break; }
    case 'motes': { const len = .6 + .5 * r(); addMotes(ring, a, a + len, Math.round(len / .11)); a += len; break; }
    case 'gold': { const w = .7 + .5 * T; if (G.kind !== 'zen') addBar(ring, a, a + w); G.objs.push({ k: 'mote', ring: 1 - ring, a: a + w / 2, ph: 0, gold: 1 }); a += w; break; }
    case 'pulse': { const w = .45 + .25 * r(); addBar(ring, a, a + w, { per: 1.5 - .4 * T, ph: r() * 2 }); addMotes(1 - ring, a + .04, a + w - .04, 3); a += w; break; }
    case 'drift': { addBar(ring, a, a + .28 + .1 * r(), { v: .15 + .2 * T }); addMotes(1 - ring, a + .35, a + 1.3, 7); a += 1.35; break; }
    case 'power': {
      const all = ['shd', 'mag', 'slo'], ts = G.det ? all : all.filter(t => !(t === 'shd' && (G.shield || G.kind === 'zen')) && !(t === 'mag' && G.mag > 0));
      const t = ts[r() * ts.length | 0] || 'mag';
      G.objs.push({ k: G.kind === 'zen' && t === 'shd' ? 'mag' : t, ring, a: a + .15 }); addMotes(ring, a + .45, a + .95, 5); addMotes(1 - ring, a + .6, a + .95, 3); a += .95; break;
    }
    case 'chime': { for (let i = 0; i < 8; i++) G.objs.push({ k: 'mote', ring: (ring + i) % 2, a: a + i * .16, ph: i }); a += 1.2; break; }
  }
  G.spawnAt = a + sw + (.75 - .55 * T) * (.6 + .8 * r());
}

/* ---------- 交互 ---------- */
const Rr = i => view.R[i];
export const pr = () => { const e = G.rt < 1 ? 1 - (1 - G.rt) ** 3 : 1; return Rr(G.from) + (Rr(G.to) - Rr(G.from)) * e; };
export const pos = (a, r) => [view.cx + Math.cos(a) * r, view.cy + Math.sin(a) * r];
function addScore(v) { G.raw += v * G.dd.mul; G.score = Math.round(G.raw); }
export function floatTxt(t, ring, a = G.theta) {
  let [x, y] = pos(a, Rr(ring) + view.gap * .5);
  for (const f of fx.floats) if (f.life > .5 && Math.abs(f.x - x) < 70 && Math.abs(f.y - y) < 18) y = f.y - 20;
  fx.floats.push({ t, x, y, life: 1 });
}
export function burst(x, y, n, col, sp = 120) { if (S.fx === 'low') n = Math.ceil(n / 3); for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = sp * (.3 + Math.random()); fx.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, d: .6 + Math.random() * .7, col, s: 1 + Math.random() * 2 }); } }

export function switchRing() {
  if (G.mode !== 'play') return;
  G.bullet = false;
  const old = G.to; G.from = G.to; G.to = 1 - old; G.rt = 0; G.switches++;
  recSwitch();
  tone(old ? 330 : 440, .09, 'triangle', .05); vib(6);
  let b = null;
  for (const o of G.objs) if (o.k === 'bar' && !o.per && o.ring === old && o.a0 > G.theta && o.a0 - G.theta < 1.6 && o.m == null && (!b || o.a0 < b.a0)) b = o;
  if (b && !G.tut) {
    const m = (b.a0 - G.theta) / G.omega; b.m = m; G.margins.push(m); feel(Math.min(1, Math.max(0, (m - .08) / .45)));
    if (m < .16) { nearMiss(); G.near++; addScore(3); floatTxt('极限 +3', b.ring); tone(note(12), .3, 'sine', .08); }
  }
}
function feverOn() { G.fever = 5; G.fevers++; banner('共鸣 ' + G.combo, '流光'); arp(8); fx.shake = RM ? 2 : 6; vib([15, 30, 15]); }
function collect(o) {
  o.got = 1; G.tg++; const [x, y] = pos(o.a, Rr(o.ring)), A = theme.acc;
  if (o.k === 'shd') { G.shield = true; G.tp++; banner('道具', '护盾'); tone(523, .6, 'sine', .1); tone(784, .6, 'sine', .07, .08); burst(x, y, 16, A, 120); return; }
  if (o.k === 'mag') { G.mag = 6; G.tp++; banner('道具', '磁吸'); arp(3); burst(x, y, 16, A, 120); return; }
  if (o.k === 'slo') { G.slw = 4; G.tp++; banner('道具', '凝时'); tone(196, 1.2, 'sine', .12); tone(294, 1.2, 'sine', .08, .1); burst(x, y, 16, '#8cc8ff', 120); return; }
  G.combo++; G.maxCombo = Math.max(G.maxCombo, G.combo); G.stMax = Math.max(G.stMax, G.combo);
  const mul = 1 + Math.min(4, Math.floor(G.combo / 5)), f = G.fever > 0 ? 2 : 1;
  addScore((o.gold ? 5 : 1) * mul * f); G.dust += (o.gold ? 5 : 1) * (G.kind === 'rush' ? 2 : 1);
  tone(note(Math.min(G.combo, 19)), .55, 'sine', .13); if (o.gold) tone(note(Math.min(G.combo, 19) + 5), .7, 'sine', .08, .06);
  burst(x, y, o.gold ? 18 : 7, A, o.gold ? 150 : 80); feel(.7, .03);
  if (G.combo % 15 === 0 && G.kind !== 'zen') feverOn(); else if (G.combo % 10 === 0) floatTxt('共鸣 ×' + mul, o.ring, o.a);
}
function hit(o, px, py) {
  if (G.fever > 0) { o.hit = 1; G.smash++; addScore(5); floatTxt('碎裂 +5', o.ring); burst(px, py, 26, '#f3ede2', 200); tone(note(15), .4, 'triangle', .08); fx.shake = RM ? 1 : 4; vib(10); return false; }
  if (G.inv > 0) return false;
  if (G.shield) { G.shield = false; G.inv = .9; o.hit = 1; burst(px, py, 30, theme.acc, 180); toast('护盾抵消了一次撞击'); tone(660, .5, 'sine', .1); vib(20); return false; }
  if (G.tut) { tutHit(px, py); return true; }
  if (G.kind === 'rush') { o.hit = 1; G.timeLeft -= 6; G.inv = 1; G.combo = 0; fx.shake = RM ? 2 : 9; floatTxt('-6 秒', o.ring); burst(px, py, 30, '#f3ede2', 160); tone(110, .5, 'triangle', .15); vib(40); return false; }
  die('bar'); return true;
}
function die(cause) {
  G.cause = cause; G.mode = 'dying'; fx.dyingT = 0; fx.shake = RM ? 3 : 14;
  const [x, y] = pos(G.theta, pr()); burst(x, y, 60, theme.acc, 220); burst(x, y, 24, '#f3ede2', 140);
  sweep(); musicOff(); vib([40, 30, 60]); G.lastMargins = G.margins.slice(-3);
  G.end = Math.round((G.theta - G.theta0) / .005);
}
export function dyingTick(rdt) { fx.dyingT += rdt; if (fx.dyingT > .9) { G.mode = 'over'; reviveFlow(); } }

function autopilot() {
  if (G.rt < 1 || G.t - G.lastAuto < .12) return;
  const th = G.theta, L = G.omega * .34;
  const danger = (ring, a0, a1) => G.fever <= 0 && G.objs.some(o => o.k === 'bar' && !o.hit && o.ring === ring && o.a1 + .05 > a0 && o.a0 - .05 < a1);
  const cur = G.to, oth = 1 - cur;
  if (danger(cur, th, th + L)) { if (!danger(oth, th - .05, th + L + .45)) { switchRing(); G.lastAuto = G.t; } return; }
  const next = ring => { let m = null; for (const o of G.objs) if (o.k !== 'bar' && !o.got && o.ring === ring && o.a > th + .05 && o.a < th + .7 && (m == null || o.a < m)) m = o.a; return m; };
  const mc = next(cur), mo = next(oth);
  if (mo != null && (mc == null || mo < mc - .2) && !danger(oth, th - .05, th + .9)) { switchRing(); G.lastAuto = G.t; }
}

export function update(dt) {
  G.t += dt;
  directorTick(dt);
  G.omega = omegaFor(D.T);
  G.theta += G.omega * dt; if (G.rt < 1) G.rt = Math.min(1, G.rt + dt / .12);
  for (const k of ['inv', 'mag', 'slw']) if (G[k] > 0) G[k] -= dt;
  if (G.fever > 0) { G.fever -= dt; if (G.fever <= 0) toast('流光结束'); }
  if (G.kind === 'rush') { G.timeLeft -= dt; if (G.timeLeft <= 0) { G.timeLeft = 0; G.mode = 'over'; musicOff(); rushDone(); return; } }
  if (G.evQ.length && G.theta >= G.evQ[0].a - 1) { const q = G.evQ.shift(); banner('AI 导演 · 星象事件', q.e.n); toast(q.e.d); }
  if (!G.tut) { G.sAt -= dt; if (G.sAt <= 0) { G.sAt = .5; G.series.push(D.T); } }
  if (G.theta > G.lapAt) { G.lapAt += TAU; if (!G.tut) { addScore(5); floatTxt('一周 +5', G.to); } }
  if (!G.tut) while (G.spawnAt < G.theta + 5.1) pattern();
  const r = pr(), [px, py] = pos(G.theta, r);
  fx.trail.push({ x: px, y: py, a: G.theta }); if (fx.trail.length > 26) fx.trail.shift();
  if (G.ghost) {
    const gs = G.gs = ghostAt(G.ghost, G.theta - G.theta0);
    if (gs.alive) { const gr = view.R[gs.from] + (view.R[gs.ring] - view.R[gs.from]) * (1 - (1 - gs.tw) ** 3); G.gtrail.push(pos(G.theta, gr)); if (G.gtrail.length > 18) G.gtrail.shift(); }
    else if (!G.beatGhost) { G.beatGhost = true; banner(G.ghost.self ? '超越今日最佳的自己' : '超越对手', '幽灵已倒下'); arp(10); vib([20, 40, 20]); }
    if (!G.passScore && G.ghost.score > 0 && G.score > G.ghost.score) { G.passScore = true; toast(`分数反超${G.ghost.self ? '今日最佳' : '对手'} ${G.ghost.score}`); }
  }
  if (G.auto) autopilot();
  if (G.coach > 0 && !G.bullet) coachHint();
  const gap = view.gap;
  for (const o of G.objs) {
    if (o.v) { o.a0 += o.v * dt; o.a1 += o.v * dt; }
    const near = Math.abs(r - Rr(o.ring)) < gap * .34;
    if (o.k === 'bar') {
      if (!o.hit && near && G.theta > o.a0 - .035 && G.theta < o.a1 + .035 && lethal(o)) { if (hit(o, px, py)) return; }
      if (!o.ps && G.theta > o.a1) { o.ps = 1; if (o.m == null && !o.hit) feel(.62, .05); }
    } else if (!o.got) {
      if (near && Math.abs(G.theta - o.a) < .07) collect(o);
      else if (G.mag > 0 && o.k === 'mote' && o.a > G.theta - .05 && o.a - G.theta < .5) { collect(o); const [mx, my] = pos(o.a, Rr(o.ring)); fx.parts.push({ x: mx, y: my, vx: (px - mx) * 4, vy: (py - my) * 4, life: 1, d: .25, col: theme.acc, s: 2 }); }
      else if (G.theta - o.a > .1 && !o.ms) { o.ms = 1; if (o.k === 'mote' && G.combo) { G.combo = 0; feel(.35, .04); } }
    }
  }
  G.objs = G.objs.filter(o => (o.a1 ?? o.a) > G.theta - .9);
  if (G.tut) tutTick(dt);
}

export function revive() {
  G.revived = true; G.mode = 'play'; G.inv = 2; G.rt = 1; G.from = G.to;
  G.objs = G.objs.filter(o => o.k !== 'bar' || o.a0 > G.theta + 1.5 || o.a1 < G.theta - .2);
  fx.trail = []; audio(); musicOn();
}

/* ---------- 新手教程 ---------- */
export const TUT = [
  { t: '切换轨道', s: '光障横在前方。轻触屏幕，跃迁到另一条轨道。', setup() { const a = G.theta + 2.4; addBar(G.to, a, a + .5); return { end: a + .5, need: () => true }; } },
  { t: '收集光尘', s: '光尘是这里的货币，也是音符。经过即可收集。', setup() { const a = G.theta + 2.2; addMotes(1 - G.to, a, a + .85, 7); return { end: a + .85, need: () => G.tg >= 5 }; } },
  { t: '共鸣', s: '连续收集不中断，形成共鸣——每 5 颗，倍率 +1。', setup() { const rg = 1 - G.to, a = G.theta + 2.2; addMotes(rg, a, a + .7, 6); addMotes(1 - rg, a + 1.15, a + 1.85, 6); return { end: a + 1.85, need: () => G.stMax >= 10 }; } },
  { t: '脉冲光障', s: '它在呼吸：亮起时致命，熄灭时可以穿过。等待时机，或者绕开。', setup() { const a = G.theta + 2.6; addBar(G.to, a, a + .55, { per: 1.6, ph: 0 }); return { end: a + .55, need: () => true }; } },
  { t: '漂移光障', s: '有些光障也在移动。看清它的速度，再决定何时跃迁。', setup() { const a = G.theta + 2.3, b = addBar(G.to, a, a + .3, { v: .3 }); addMotes(1 - G.to, a + .4, a + 1.3, 7); return { endF: () => b.a1, need: () => true }; } },
  { t: '道具', s: '护盾抵挡一次撞击 · 磁吸聚拢两轨光尘 · 凝时放慢一切。', setup() { const r0 = G.to, a = G.theta + 2.2; G.objs.push({ k: 'shd', ring: 1 - r0, a }); G.objs.push({ k: 'mag', ring: r0, a: a + .8 }); addMotes(0, a + 1.05, a + 1.6, 5); addMotes(1, a + 1.1, a + 1.6, 4); G.objs.push({ k: 'slo', ring: 1 - r0, a: a + 2.1 }); return { end: a + 2.1, need: () => G.tp >= 2 }; } },
  { t: '流光', s: '共鸣达到 15，进入「流光」：无敌，撞碎光障还能得分。已为你积攒 11 共鸣。', setup() { G.shield = false; G.mag = 0; G.slw = 0; G.combo = 11; const rg = 1 - G.to, a = G.theta + 2.3; addMotes(rg, a, a + .4, 4); addBar(0, a + .75, a + 1.35, { nohint: 1 }); addBar(1, a + .75, a + 1.35, { nohint: 1 }); return { end: a + 1.35, need: () => G.smash >= 1 }; } },
  { t: 'AI 导演', s: '从现在起，它会读取你的每一次闪避，实时调整节奏、编排星象事件。它不想让你输，只想让你一直留在心流里。打完第一局，我们再带你认识主页。', btn: '进入光轨', setup() { glowDirector(); hideSkip(); return { final: true }; } }
];
export function startTut(next) { reset('tut'); G.next = next || null; track('tut_start'); G.tutWait = 1.2; cap(-1, '入轨须知', '一根手指，两条轨道。八个片刻，学会全部。'); tone(note(5), 1, 'sine', .08); }
function tutSetup() {
  G.objs = []; G.tg = 0; G.tp = 0; G.smash = 0; G.stMax = 0; G.bullet = false; G.fever = 0; G.combo = 0;
  const s = TUT[G.tutI]; G.st = s.setup();
  cap(G.tutI, s.t, (G.retry ? '再试一次 · ' : '') + s.s, s.btn ? [s.btn, finishTut] : null); G.retry = false;
}
function coachHint() {
  let b = null;
  for (const o of G.objs) if (o.k === 'bar' && !o.per && !o.hit && o.a0 > G.theta + .12 && (!b || o.a0 < b.a0)) b = o;
  if (b && !b.hinted && b.a0 - G.theta < .7) { b.hinted = 1; if (b.ring === G.to) { G.bullet = true; G.coach--; } }
}
function tutTick(dt) {
  if (G.tutWait > 0) { G.tutWait -= dt; if (G.tutWait <= 0) tutSetup(); return; }
  const st = G.st; if (!st || st.final) return;
  if (!G.bullet) {
    let b = null;
    for (const o of G.objs) { const a = o.a ?? o.a0, d = a - G.theta; if (d > .12 && !o.got && !o.hit && (!b || a < (b.a ?? b.a0))) b = o; }
    if (b && !b.hinted && (b.a ?? b.a0) - G.theta < .7) { b.hinted = 1; const need = b.k === 'bar' ? (!b.nohint && !b.per && b.ring === G.to) : b.ring !== G.to; if (need) G.bullet = true; }
  }
  const end = st.endF ? st.endF() : st.end;
  if (G.theta > end + .2) { if (st.need()) tutNext(); else { G.retry = true; G.objs = []; G.st = null; G.tutWait = .5; } }
}
function tutHit(px, py) {
  fx.shake = RM ? 2 : 7; burst(px, py, 30, '#f3ede2', 150); tone(110, .4, 'triangle', .12); vib(30);
  G.objs = []; G.st = null; G.retry = true; G.tutWait = .9; G.inv = 1.2; G.combo = 0;
  cap(G.tutI, '差一点', '光障是骨白色的。别着急，再来一次。');
}
function tutNext() { G.st = null; G.tutI++; track('tut_step', { step: G.tutI }); arp(5); cap(G.tutI - 1, '很好', ''); G.tutWait = 1.1; }
export { musicOff };
