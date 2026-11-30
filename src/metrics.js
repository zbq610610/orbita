// 内测数据采集：只记录游戏内行为，保存在本机；内测时由测试者导出，再用 tools/aggregate.html 汇总。
// 覆盖命题要求的验证指标：新增来源、留存（回访天数）、游玩时长、激励广告参与率与完成率、人均广告观看、分享。
import { LS, TODAY } from './core.js';

const KEY = 'metrics', CAP = 4000;
export const ECPM_ASSUMED = 50; // 收益测算假设：激励视频 eCPM ¥50（元/千次），仅用于测算，以平台结算为准
const MT = LS.get(KEY, null) || { v: 1, id: Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4), first: TODAY, from: null, days: [], ev: [] };
let timer = 0;
const persist = () => { clearTimeout(timer); timer = setTimeout(() => LS.set(KEY, MT), 800); };
addEventListener('pagehide', () => LS.set(KEY, MT));
document.addEventListener('visibilitychange', () => { if (document.hidden) LS.set(KEY, MT); });

export function track(type, p = {}) {
  MT.ev.push([Date.now(), type, p]);
  if (MT.ev.length > CAP) MT.ev.splice(0, MT.ev.length - CAP);
  persist();
}
export function sessionStart(from) {
  if (!MT.from) MT.from = from;
  if (!MT.days.includes(TODAY)) MT.days.push(TODAY);
  track('session', { from });
}
const sessOnce = new Set();
// 激励广告「展示机会」：玩家看到了可选的广告按钮。商店类入口每次会话只记一次，避免反复打开面板虚高
export function adOffer(pl, oncePerSession) {
  if (oncePerSession) { if (sessOnce.has(pl)) return; sessOnce.add(pl); }
  track('ad_offer', { pl });
}

export const PLACEMENTS = { revive: '失败复活', double: '结算翻倍', sign: '签到翻倍', pass: '通行证经验', skin: '鎏金星核' };
const addDays = (d, n) => { const t = new Date(d + 'T00:00:00'); t.setDate(t.getDate() + n); return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0'); };

// 单台设备的指标
export function summary(m = MT) {
  const ev = m.ev, by = t => ev.filter(e => e[1] === t);
  const ends = by('end'), offers = by('ad_offer'), clicks = by('ad_click'), done = by('ad_done');
  const per = {};
  for (const k in PLACEMENTS) per[k] = { offer: offers.filter(e => e[2].pl === k).length, click: clicks.filter(e => e[2].pl === k).length, done: done.filter(e => e[2].pl === k).length };
  const playSec = ends.reduce((s, e) => s + (e[2].t || 0), 0), activeDays = m.days.length || 1;
  return {
    id: m.id, first: m.first, from: m.from || 'direct', activeDays,
    d1: m.days.includes(addDays(m.first, 1)), within7: m.days.some(d => d > m.first && d <= addDays(m.first, 7)),
    sessions: by('session').length, games: ends.length, playMin: playSec / 60, avgGameSec: ends.length ? playSec / ends.length : 0,
    tutStart: by('tut_start').length > 0, tutDone: by('tut_done').length > 0, tutSkip: by('tut_skip').length > 0,
    offers: offers.length, clicks: clicks.length, done: done.length, quits: by('ad_quit').length, per,
    shares: by('share').length, challengeOpens: by('challenge_open').length, challengeAccepts: by('challenge_accept').length
  };
}
export const raw = () => MT;
export const exportJSON = () => JSON.stringify(Object.assign({ app: 'orbita', ver: '1.1', exportedAt: new Date().toISOString() }, MT));
export function clearMetrics() { MT.ev = []; MT.days = [TODAY]; MT.first = TODAY; MT.from = null; LS.set(KEY, MT); }
export { addDays };
