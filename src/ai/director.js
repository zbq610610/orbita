// AI 导演 v2：基于玩家模型的动态难度 (DDA)
// 玩家模型：技能值 skill ∈ [0.05, 0.95]，由历次经典模式的存活时长在线估计（目标单局约 70 秒）。
// 局内：起点 = 0.1 + 0.45·skill；爬升速度 = 0.002 + 0.006·skill /秒；上限 = 0.45 + 0.5·skill。
// 局内连续出现极限闪避（险情）或复活时，施加「降压」，随后缓慢恢复。
// v1 用「切轨提前量」估计舒适度，仿真发现它会把慢而稳的玩家误判为游刃有余并持续加压，已替换（见 docs/data/sim.json）。
// 今日星图 / 好友挑战：锁定为按进度推进的标准曲线，保证同图公平、可复现。
import { G, D, S, TAU } from '../core.js';
import { toast } from '../ui.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const curveT = p => Math.min(.85, .2 + p / (TAU * 14));
const startOf = s => .1 + .45 * s;

export function initDirector() {
  D.c = S.skill; D.press = 0;
  D.T = D.tgt = clamp(startOf(S.skill) + G.dd.tens, .05, 1);
  D.lastBand = Math.floor(D.T * 5);
}
// 保留舒适度信号用于复盘与日志（不再直接驱动难度）
export function feel(p, k = .1) { D.c += (p - D.c) * k; }
export function nearMiss() { D.press = Math.min(.25, (D.press || 0) + .04); }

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
  const hi = Math.max(0, T - .6) * 2.4; // 高张力段额外加速（仿真发现原上限对熟练玩家缺乏挑战）
  return (1.75 + 1.35 * T + hi) * s;
}

export function directorTick(dt) {
  if (G.tut || G.kind === 'zen') { D.T = tensionAt(G.theta); return; }
  if (G.det) { D.T = tensionAt(G.theta); return; }
  if (G.ddaOff) { D.T = clamp(.25 + .0055 * G.t + G.dd.tens, .05, 1); return; } // 对照组：传统线性难度
  const s = S.skill, cap = Math.min(1, .5 + .55 * s + G.dd.tens);
  D.press = Math.max(0, (D.press || 0) - dt * .02);
  D.tgt = clamp(startOf(s) + (.002 + .006 * s) * G.t - D.press + G.dd.tens, .05, cap);
  D.T += (D.tgt - D.T) * Math.min(1, dt * .5);
  const band = Math.floor(D.T * 5);
  if (band > D.lastBand && band >= 2) toast(`AI 导演：你已适应当前节奏，张力升至 ${D.T.toFixed(2)}`);
  else if (band < D.lastBand) toast('AI 导演：检测到险情，短暂放缓节奏');
  D.lastBand = band;
}
// 新手辅助：技能偏低时，开局赠送一枚护盾，并放宽连续切轨的间隔（仿真发现新手早亡主要来自走神与时机误差，单靠降张力无效）
export const assist = () => G.kind === 'classic' && !G.ddaOff && !G.tut ? Math.max(0, .45 - S.skill) : 0;
export function onRevive() { D.press = Math.min(.3, (D.press || 0) + .12); D.lastBand = Math.floor(D.T * 5); }
// 每局结束：按存活时长更新技能估计（目标约 70 秒）
export function learnSkill() { if (G.kind === 'classic' && !G.ddaOff) S.skill = clamp(S.skill + .1 * clamp(Math.log(Math.max(1, G.t) / 70), -1.2, 1.2), .05, .95); }
export const nextStartT = () => clamp(startOf(S.skill) + G.dd.tens, .05, 1);
