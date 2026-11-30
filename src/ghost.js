// 幽灵对手与挑战码
// 今日星图 / 好友挑战的世界只由「种子 + 进度角度」决定，所以只需记录每次切轨发生的角度，
// 就能在同一张星图上精确重放对手的路线，并标出对手倒下的位置。
// 编码只用字母、数字与连字符，可直接放进网址 #c-... 或作为挑战码复制。
import { G, DIFFS, TODAY } from './core.js';

const Q = .005; // 角度量化精度（弧度）
const b36 = n => Math.max(0, Math.round(n)).toString(36);

export function recSwitch() { if (G.det && G.rec) G.rec.push(Math.round((G.theta - G.theta0) / Q)); }

export function encode({ seed, diff, score, end, sw, date = TODAY }) {
  const di = Math.max(0, DIFFS.findIndex(d => d.id === diff));
  const deltas = []; let prev = 0;
  for (const v of sw) { deltas.push(b36(v - prev)); prev = v; }
  return ['c1', b36(seed), di, b36(score), b36(end), date.replace(/-/g, '')].concat(deltas).join('-');
}
export function decode(str) {
  try {
    const s = String(str).trim().replace(/^.*#/, '').replace(/^c-/, '');
    const p = s.split('-');
    if (p[0] !== 'c1' || p.length < 6) return null;
    const seed = parseInt(p[1], 36), di = +p[2], score = parseInt(p[3], 36), end = parseInt(p[4], 36), d = p[5];
    if (!(seed >= 0) || !DIFFS[di] || !(score >= 0) || !(end > 0) || !/^\d{8}$/.test(d)) return null;
    const sw = []; let acc = 0;
    for (const x of p.slice(6)) { const v = parseInt(x, 36); if (!(v >= 0)) return null; acc += v; sw.push(acc); }
    if (sw.length > 4000) return null;
    return { seed, diff: DIFFS[di].id, score, end, sw, date: `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6)}` };
  } catch (e) { return null; }
}
export function linkFor(code) {
  const base = /^https?:/.test(location.protocol) && !/claude\.ai|claudeusercontent/.test(location.host) ? location.origin + location.pathname : '';
  return base ? `${base}#${code}` : '';
}

// 当前进度下幽灵的轨道（0 内 / 1 外）与切换插值
export function ghostAt(gh, p) {
  const q = p / Q;
  while (gh.i < gh.sw.length && gh.sw[gh.i] <= q) gh.i++;
  const ring = gh.i % 2, lastSw = gh.i ? gh.sw[gh.i - 1] * Q : -1;
  const tw = Math.min(1, Math.max(0, (p - lastSw) / (G.omega * .12)));
  return { ring, from: 1 - ring, tw: gh.i ? tw : 1, alive: q < gh.end };
}
