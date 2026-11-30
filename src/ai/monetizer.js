// AI 变现调度：决定「何时、向谁、提供哪种」激励广告
// 1) 在线逻辑回归预测玩家接受激励视频的概率 p（每次结果回传后自我校准）
// 2) 体验护栏：新手保护期、短局不打扰、每日/单次会话疲劳上限、冷却时间
// 3) 每次决策附带可读理由，写入决策日志，供评审与运营查看
import { S, TODAY, save } from '../core.js';

const W0 = [-0.3, 2.0, 0.8, -1.6, -1.2, -0.9, 0.3];
const NAMES = ['偏置', '接近纪录', '本局时长', '今日疲劳', '近期拒绝', '会话广告', '同图挑战'];
const CAP_DAY = 10, CAP_SESSION = 4, COOLDOWN = 75e3, ECPM = 50; // eCPM 为估算假设（元/千次）
let session = 0;

function M() {
  if (!S.mon) S.mon = { w: W0.slice(), day: TODAY, imp: 0, total: 0, accepts: 0, racc: 0, offers: 0, decl: 0, lastAt: 0, log: [] };
  if (S.mon.day !== TODAY) { S.mon.day = TODAY; S.mon.imp = 0; }
  return S.mon;
}
const sig = z => 1 / (1 + Math.exp(-z));
function feats(c) {
  const m = M();
  const near = c.best > 0 ? c.score / c.best : .5;
  return [1, Math.min(1.5, near), Math.min(2, c.t / 60), m.imp / CAP_DAY, Math.min(1, m.decl / 3), session / CAP_SESSION, c.det ? 1 : 0];
}
const predict = x => sig(M().w.reduce((s, w, i) => s + w * x[i], 0));
function log(e) { const m = M(); m.log.unshift(Object.assign({ at: Date.now() }, e)); m.log.length = Math.min(m.log.length, 30); save(); }

// 复活决策 c = {score, best, t, det, dust}
export function decideRevive(c) {
  const m = M(), x = feats(c), p = predict(x), gap = Math.max(0, c.best - c.score);
  const canPay = c.dust >= 120;
  let action, reason;
  if (S.games < 2) { action = canPay ? 'dust' : 'none'; reason = '新手保护期：前 2 局不展示广告'; }
  else if ((m.cool || 0) > 0) { m.cool--; action = canPay ? 'dust' : 'none'; reason = `玩家近期连续拒绝广告 → 暂停推荐（还剩 ${m.cool} 局）`; }
  else if (c.t < 10 && c.score < 20) { action = 'none'; reason = `本局仅 ${c.t.toFixed(0)} 秒，复活价值低 → 不打扰，直接结算`; }
  else if (m.imp >= CAP_DAY || session >= CAP_SESSION) { action = canPay ? 'dust' : 'none'; reason = `${m.imp >= CAP_DAY ? '今日已观看 ' + m.imp + ' 次' : '本次已观看 ' + session + ' 次'} → 疲劳保护，暂停广告`; }
  else if (Date.now() - m.lastAt < COOLDOWN) { action = canPay ? 'both' : 'ad'; reason = '距上次广告不足 75 秒 → 广告降为次要选项'; }
  else if (p >= .5) { action = canPay ? 'both' : 'ad'; reason = gap > 0 && gap < c.best * .25 ? `距最佳仅差 ${gap} 分，预测接受率 ${(p * 100).toFixed(0)}% → 推荐广告复活` : `预测接受率 ${(p * 100).toFixed(0)}% → 推荐广告复活`; }
  else if (p >= .18) { action = canPay ? 'both' : 'ad'; reason = `预测接受率 ${(p * 100).toFixed(0)}% → 提供广告与光尘两种选择`; }
  else { action = canPay ? 'dust' : 'none'; reason = `预测接受率仅 ${(p * 100).toFixed(0)}% → 不推广告，${canPay ? '仅提供光尘复活' : '直接结算'}`; }
  const d = { kind: '复活', p, action, reason, x };
  if (action !== 'none' && action !== 'dust') m.offers++;
  log({ kind: '复活', p: +p.toFixed(3), action, reason });
  return d;
}
// 结算翻倍是否展示
export function decideDouble(earned) {
  const m = M();
  if (S.games < 2) return { show: false, reason: '新手保护期' };
  if (earned < 12) return { show: false, reason: `本局光尘 ${earned} 颗，翻倍价值低` };
  if (m.imp >= CAP_DAY) return { show: false, reason: '今日广告疲劳上限' };
  return { show: true, reason: `本局 ${earned} 颗光尘，提供翻倍` };
}
// 回传结果，在线更新模型
export function feedback(d, accepted) {
  const m = M();
  if (d && d.x && (d.action === 'ad' || d.action === 'both')) {
    const p = predict(d.x), lr = .15;
    m.w = m.w.map((w, i) => w + lr * ((accepted ? 1 : 0) - p) * d.x[i]);
    m.decl = accepted ? 0 : m.decl + 1;
    if (m.decl >= 3) { m.pauses = (m.pauses || 0) + 1; m.cool = [5, 8, 12][Math.min(2, m.pauses - 1)]; m.decl = 2; } // 退避：暂停越来越久，暂停后只再试一次
    if (accepted) m.racc = (m.racc || 0) + 1;
    if (m.log[0]) m.log[0].outcome = accepted ? '接受' : '拒绝';
  }
  save();
}
export function impression() { const m = M(); m.imp++; m.total++; m.accepts++; m.lastAt = Date.now(); session++; save(); }
export function resetSession() { session = 0; } // 仿真用：开始新的会话
export function stats() {
  const m = M();
  return { total: m.total, today: m.imp, offers: m.offers, accepts: m.accepts, rate: m.offers ? (m.racc || 0) / m.offers : 0, revenue: m.total * ECPM / 1000, w: m.w.map((w, i) => ({ n: NAMES[i], w })), log: m.log };
}
