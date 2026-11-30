// AI 导演：动态难度 (DDA)
// 经典/疾光：读取闪避余量、收集与失误，估算舒适度 c，把张力 T 维持在心流区间。
// 今日星图/好友挑战：锁定为按进度推进的标准曲线，保证同图公平、可复现。
import { G, D, S, TAU } from '../core.js';
import { toast } from '../ui.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const curveT = p => Math.min(.85, .2 + p / (TAU * 14));

export function initDirector() {
  D.c = S.skill;
  D.T = D.tgt = clamp(.15 + .45 * S.skill + G.dd.tens, .05, 1);
  D.lastBand = Math.floor(D.T * 5);
}
export function feel(p, k = .1) { D.c += (p - D.c) * k; }

// 某个角度位置上的张力（关卡生成用）
export function tensionAt(angle) {
  if (G.tut) return .2;
  if (G.kind === 'zen') return .25;
  if (G.det) return clamp(curveT(angle - G.theta0) + G.dd.tens, .05, 1);
  return D.T;
}
export function omegaFor(T) {
  if (G.tut) return 1.55;
  const s = G.dd.spd;
  if (G.kind === 'zen') return 1.7 * s;
  if (G.kind === 'rush') return (2 + 1.2 * T) * s;
  if (G.det) return (1.75 + 1.35 * T) * s;
  return (1.75 + 1.35 * T + Math.min(.5, G.t * .004)) * s;
}

export function directorTick(dt) {
  if (G.tut || G.kind === 'zen') { D.T = tensionAt(G.theta); return; }
  if (G.det) { D.T = tensionAt(G.theta); return; }
  D.tgt = clamp(.12 + .72 * D.c + .003 * G.t + G.dd.tens, .08, 1);
  D.T += (D.tgt - D.T) * Math.min(1, dt * .35);
  const band = Math.floor(D.T * 5);
  if (band > D.lastBand && band >= 2) toast(`AI 导演：你已适应当前节奏，张力升至 ${D.T.toFixed(2)}`);
  else if (band < D.lastBand) toast('AI 导演：检测到吃力，已放缓节奏');
  D.lastBand = band;
}
export function onRevive() { D.c *= .6; D.T = Math.max(.1, D.T - .15); D.lastBand = Math.floor(D.T * 5); }
export function learnSkill() { if (G.kind === 'classic') S.skill = clamp(S.skill * .65 + D.c * .35, .1, .95); }
export const nextStartT = () => clamp(.15 + .45 * S.skill + G.dd.tens, .05, 1);
