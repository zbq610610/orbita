// 共享状态、存档与配置表
export const $ = s => document.querySelector(s);
export const TAU = Math.PI * 2;
export const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;

export const LS = {
  get(k, d) { try { const v = localStorage.getItem('orbita.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('orbita.' + k, JSON.stringify(v)); } catch (e) { /* 存储不可用时静默 */ } }
};
export const dayKey = (o = 0) => { const d = new Date(Date.now() + o * 864e5); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
export const TODAY = dayKey();

const DEF = {
  dust: 0, bests: { classic: 0, rush: 0, zen: 0 }, skin: 'jade', trail: 'line', owned: ['jade'], trails: ['line'],
  lastDay: '', streak: 0, daily: {}, dailyGhost: {}, dailyDays: [], adSkin: 0, games: 0, ads: 0, shares: 0,
  skill: .35, muted: false, vib: true, shareDay: '', tasks: null, tut: false, sel: 'classic', diff: 'normal',
  ach: {}, pass: null, mon: null, lastRun: null, wins: 0, passAdDay: '',
  vol: { master: .8, music: .6, sfx: .5 }, shake: true, fx: 'high'
};
export const S = Object.assign(JSON.parse(JSON.stringify(DEF)), LS.get('save', {}));
S.bests = Object.assign({}, DEF.bests, S.bests);
S.vol = Object.assign({}, DEF.vol, S.vol);
if (!S.volV) { if (S.vol.sfx === .9) S.vol.sfx = .5; S.volV = 2; }
if (S.best && !S.bests.classic) S.bests.classic = S.best;
for (const k of ['owned', 'trails', 'dailyDays']) if (!Array.isArray(S[k])) S[k] = DEF[k].slice();
export const save = () => LS.set('save', S);
if (!S.tasks || S.tasks.day !== TODAY) S.tasks = { day: TODAY, play: 0, dust: 0, combo: 0, claimed: [] };
for (const d in S.dailyGhost) if (d !== TODAY) delete S.dailyGhost[d];

export const MODES = {
  classic: { n: '经典', d: '无尽轨道 · AI 导演实时调律 · 星象事件' },
  rush: { n: '疾光', d: '60 秒冲刺 · 撞击扣 6 秒 · 光尘掉落翻倍' },
  zen: { n: '禅境', d: '没有光障，只有旋律 · 光尘收益 ×0.5' },
  daily: { n: '今日星图' }, challenge: { n: '好友挑战' }, tut: { n: '教程' }
};
export const DIFFS = [
  { id: 'easy', n: '轻松', spd: .82, tens: -.12, mul: .8 },
  { id: 'normal', n: '标准', spd: 1, tens: 0, mul: 1 },
  { id: 'hard', n: '困难', spd: 1.18, tens: .08, mul: 1.3 },
  { id: 'insane', n: '极限', spd: 1.4, tens: .16, mul: 1.7, lock: () => S.bests.classic >= 200, how: '经典模式 200 分解锁' }
];
export const diffOf = id => DIFFS.find(d => d.id === id) || DIFFS[1];

export const SKINS = [
  { id: 'jade', name: '青玉', c: '#7fe3c4', how: '初始星核' },
  { id: 'ember', name: '朱砂', c: '#ff7a55', cost: 300, how: '300 光尘' },
  { id: 'ice', name: '霜蓝', c: '#8cc8ff', cost: 600, how: '600 光尘' },
  { id: 'gold', name: '鎏金', c: '#f2cf7a', ad: 3, how: '观看 3 次激励视频' },
  { id: 'iris', name: '紫曜', c: '#c9a6ff', streak: 3, how: '连续签到 3 天' },
  { id: 'sakura', name: '夜樱', c: '#ff9ec7', pass: 10, how: '通行证 10 级' },
  { id: 'day', name: '白昼', c: '#f4f1e8', pass: 30, how: '通行证 30 级' }
];
export const TRAILS = [
  { id: 'line', name: '光带', how: '初始拖尾' },
  { id: 'spark', name: '星屑', how: '通行证 5 级' },
  { id: 'comet', name: '彗尾', how: '通行证 15 级' },
  { id: 'helix', name: '双螺旋', how: '通行证 25 级' }
];
export const TASKS = [
  { id: 'play', name: '完成 3 局', goal: 3, rw: 30 },
  { id: 'dust', name: '收集 80 光尘', goal: 80, rw: 40 },
  { id: 'combo', name: '单局共鸣 ×12', goal: 12, rw: 50 }
];
export const SIGN = [20, 30, 40, 50, 60, 80, 200];

// 赛季：每 14 天轮换一次规则与星象
export const SEASONS = [
  { id: 'crescent', n: '初弦季', d: '标准星象 · 一切从这里开始', w: {} },
  { id: 'mirror', n: '逆行季', d: '光逆时针运行 · 漂移光障增多', mirror: true, w: { drift: 2 } },
  { id: 'tide', n: '潮汐季', d: '脉冲光障增多 · 金色光尘 ×2', w: { pulse: 2, gold: 2 } },
  { id: 'rain', n: '星雨季', d: '光尘与道具更密集', w: { motes: 1.6, chime: 2, power: 1.8 } }
];
const EPOCH = Date.UTC(2026, 10, 23);
export function season() {
  const forced = (location.hash.match(/season-(\d)/) || [])[1];
  const span = 14 * 864e5, idx = Math.floor((Date.now() - EPOCH) / span);
  const i = forced != null ? +forced : ((idx % 4) + 4) % 4;
  const left = Math.max(1, Math.ceil((EPOCH + (idx + 1) * span - Date.now()) / 864e5));
  return Object.assign({ no: idx + 1, left }, SEASONS[i]);
}
export const SEASON = season();
// 某一日期所在赛季（同图挑战按星图日期取赛季，保证跨赛季也能复现）
export function seasonAt(date) {
  const [y, m, d] = date.split('-').map(Number), idx = Math.floor((Date.UTC(y, m - 1, d) - EPOCH) / (14 * 864e5));
  return Object.assign({ no: idx + 1 }, SEASONS[((idx % 4) + 4) % 4]);
}

// 通行证：每季 30 级，每级 100 XP
export const PASS_XP = 100, PASS_MAX = 30;
export const passReward = i => ({ 5: { trail: 'spark' }, 10: { skin: 'sakura' }, 15: { trail: 'comet' }, 20: { dust: 300 }, 25: { trail: 'helix' }, 30: { skin: 'day' } })[i] || { dust: 20 + Math.floor(i / 5) * 10 };
if (!S.pass || S.pass.season !== SEASON.no) S.pass = { season: SEASON.no, xp: 0, got: 0 };

export const ACH = [
  { id: 'first', n: '初入轨道', d: '完成第一局', rw: 20, f: () => true },
  { id: 's100', n: '百光', d: '经典模式单局 100 分', rw: 30, f: r => r.kind === 'classic' && r.score >= 100 },
  { id: 's300', n: '三百光年', d: '经典模式单局 300 分', rw: 50, f: r => r.kind === 'classic' && r.score >= 300 },
  { id: 's600', n: '光轨之上', d: '经典模式单局 600 分', rw: 100, f: r => r.kind === 'classic' && r.score >= 600 },
  { id: 'fever3', n: '三度流光', d: '单局进入 3 次流光', rw: 50, f: r => r.fevers >= 3 },
  { id: 'near10', n: '刀锋', d: '单局 10 次极限闪避', rw: 40, f: r => r.near >= 10 },
  { id: 'combo30', n: '长歌', d: '单局共鸣达到 30', rw: 40, f: r => r.maxCombo >= 30 },
  { id: 'smash10', n: '破晓', d: '单局撞碎 10 道光障', rw: 40, f: r => r.smash >= 10 },
  { id: 'zen120', n: '入定', d: '禅境中停留 2 分钟', rw: 30, f: r => r.kind === 'zen' && r.t >= 120 },
  { id: 'rush150', n: '疾光', d: '疾光模式 150 分', rw: 40, f: r => r.kind === 'rush' && r.score >= 150 },
  { id: 'hard200', n: '逆风', d: '困难及以上难度，经典 200 分', rw: 60, f: r => r.kind === 'classic' && (r.diff === 'hard' || r.diff === 'insane') && r.score >= 200 },
  { id: 'ghost', n: '超越', d: '在挑战中跑过幽灵倒下的位置', rw: 50, f: r => r.beatGhost },
  { id: 'daily3', n: '观星者', d: '累计 3 天挑战今日星图', rw: 40, f: () => S.dailyDays.length >= 3 },
  { id: 'streak7', n: '七日轨迹', d: '连续签到 7 天', rw: 80, f: () => S.streak >= 7 }
];

// 运行时状态
export const G = { mode: 'idle', theta: -Math.PI / 2, omega: 1.1, t: 0, ts: 1, objs: [], kind: 'classic' };
export const D = { c: .35, T: .3, tgt: .3, lastBand: 1 };
export const theme = { acc: '#7fe3c4' };
export const view = { W: 0, H: 0, DPR: 1, cx: 0, cy: 0, base: 0, R: [0, 0], gap: 0 };

export function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export const hash = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
export function pick(ws, r) { let s = 0; for (const k in ws) s += ws[k]; let x = r() * s; for (const k in ws) { x -= ws[k]; if (x <= 0 && ws[k] > 0) return k; } return 'motes'; }
export const fmt = n => Math.round(n).toLocaleString('zh-CN');
export function hexA(h, a) { const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16},${n >> 8 & 255},${n & 255},${a})`; }
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export function applySkin() { const s = SKINS.find(k => k.id === S.skin) || SKINS[0]; theme.acc = s.c; document.documentElement.style.setProperty('--acc', s.c); }
