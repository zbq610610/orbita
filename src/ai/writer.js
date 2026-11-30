// 生成式文案：今日星图命名与短诗、AI 复盘（称号 / 分析 / 建议）
// 默认使用本地生成器；若在 config.js 配置了大模型接口，复盘文字会由大模型改写。
import { G, D, S, TODAY, MODES } from '../core.js';
import { LLM } from '../config.js';

const TERMS = [
  [1, 5, '小寒', ['冷光贴着轨道走', '寒夜里，光不肯停']], [1, 20, '大寒', ['最冷的夜，最亮的弦', '冰封之下，仍有回响']],
  [2, 4, '立春', ['一粒光，先于花开', '春从轨道的缝隙里醒来']], [2, 18, '雨水', ['雨丝落进星盘', '每一滴都是一个音']],
  [3, 5, '惊蛰', ['雷声叩响内轨', '沉睡的光障开始呼吸']], [3, 20, '春分', ['昼与夜各占一条轨', '平分的光，平分的路']],
  [4, 5, '清明', ['风很轻，光很远', '记得来时的那一圈']], [4, 20, '谷雨', ['光尘如谷，落满双轨', '收集，是这个季节的事']],
  [5, 5, '立夏', ['夏天的光跑得更快', '轨道开始发烫']], [5, 21, '小满', ['将满未满，正好入轨', '共鸣还差一颗']],
  [6, 5, '芒种', ['把光种进轨道里', '忙着收集，忙着闪躲']], [6, 21, '夏至', ['最长的白昼，最长的旋律', '光在顶点停了一瞬']],
  [7, 7, '小暑', ['热风绕着星核转', '慢一点，也是一种快']], [7, 22, '大暑', ['盛夏的流光不熄', '整片星盘都在发光']],
  [8, 7, '立秋', ['第一缕凉意掠过外轨', '光开始变得清醒']], [8, 23, '处暑', ['暑气退去，节奏回来', '听，轨道在调音']],
  [9, 7, '白露', ['露水挂在光障边缘', '贴边掠过，不留痕迹']], [9, 23, '秋分', ['一半光明，一半回响', '两条轨，一样长']],
  [10, 8, '寒露', ['光比露水更凉', '夜深了，弦还在响']], [10, 23, '霜降', ['霜落在内轨', '光走过的地方会化开']],
  [11, 7, '立冬', ['冬天从外轨开始', '光把自己裹紧']], [11, 22, '小雪', ['雪落无声，光在轨上写字', '第一场雪，第一段旋律']],
  [12, 7, '大雪', ['大雪封住了一条轨', '另一条，留给你']], [12, 21, '冬至', ['最长的夜，最长的轨', '光在等一个回音']]
];
const CN = '〇一二三四五六七八九十';
const cnNum = n => n <= 10 ? CN[n] : n < 20 ? '十' + CN[n - 10] : CN[Math.floor(n / 10)] + '十' + (n % 10 ? CN[n % 10] : '');

export function dailyTitle(date = TODAY) {
  const [y, m, d] = date.split('-').map(Number), t = new Date(y, m - 1, d);
  let cur = TERMS[TERMS.length - 1], start = new Date(y - 1, 11, 21);
  for (const tm of TERMS) { const s = new Date(y, tm[0] - 1, tm[1]); if (s <= t) { cur = tm; start = s; } }
  const n = Math.round((t - start) / 864e5) + 1;
  return { name: `${cur[2]} · 第${cnNum(n)}夜`, line: cur[3][n % 2] };
}

export function review() {
  const dur = G.t, ms = G.margins, avg = ms.length ? ms.reduce((a, b) => a + b, 0) / ms.length : 0;
  const lm = G.lastMargins || [], lavg = lm.length ? lm.reduce((a, b) => a + b, 0) / lm.length : 0;
  const peak = Math.max(D.T, ...G.series), rate = G.switches / Math.max(1, dur);
  let title, desc, tip;
  if (G.kind === 'zen') {
    title = G.maxCombo >= 20 ? '和弦织者' : '禅定者';
    desc = `${dur.toFixed(0)} 秒里收集了 ${G.dust} 颗光尘，最长一段旋律有 ${G.maxCombo} 个音。`;
    tip = '禅境同样计入每日任务与通行证经验。想要更高收益，试试疾光模式。';
    return { title, desc, tip, peak };
  }
  if (G.beatGhost) { title = '超越者'; desc = `你跑过了${G.ghost.self ? '自己' : '对手'}倒下的位置，并多走了 ${Math.max(0, (G.theta - G.theta0 - G.ghost.end * .005) / (Math.PI * 2)).toFixed(1)} 圈。`; }
  else if (G.smash >= 6) { title = '破晓者'; desc = `流光中撞碎了 ${G.smash} 道光障。你懂得把共鸣转化为火力。`; }
  else if (G.near >= 5) { title = '刀锋舞者'; desc = `本局 ${G.near} 次在 0.16 秒内完成闪避，反应极快，但入轨偏晚。`; }
  else if (G.maxCombo >= 20) { title = '共鸣收藏家'; desc = `最高连击 ${G.maxCombo}，你更在意旋律而不是躲避，这是高分路线。`; }
  else if (dur > 60 && avg > .35) { title = '静观者'; desc = `平均提前 ${avg.toFixed(2)} 秒切轨，节奏稳健，适合挑战更高难度。`; }
  else if (rate > 1.3) { title = '疾行之弦'; desc = `每秒切轨 ${rate.toFixed(1)} 次，操作密集，部分切换并非必要。`; }
  else if (dur < 15) { title = '初入轨道'; desc = '前 15 秒是熟悉期，AI 导演会给你更宽的窗口。'; }
  else { title = '稳态行者'; desc = `坚持 ${dur.toFixed(0)} 秒，张力峰值 ${peak.toFixed(2)}，发挥平稳。`; }
  if (G.kind === 'rush') tip = G.maxCombo < 15 ? '疾光里光尘翻倍掉落：把共鸣攒到 15 触发流光，5 秒内无敌且得分翻倍。' : '被撞一次扣 6 秒，约等于 15 颗光尘。宁可放弃一段光尘也别硬闯。';
  else if (G.cause === 'bar' && lm.length && lavg < avg * .85) tip = `倒下前 3 次闪避平均余量 ${lavg.toFixed(2)}s，低于本局平均 ${avg.toFixed(2)}s——张力 ${peak.toFixed(2)} 时试着提前半拍切轨。`;
  else if (G.maxCombo < 15) tip = '共鸣满 15 会进入「流光」：无敌 5 秒，还能撞碎光障。主动切轨追光尘弧。';
  else tip = '脉冲光障熄灭时可以直接穿过——不必每次都切轨，省下的操作留给漂移光障。';
  if (G.dd.id === 'easy' && dur > 60) tip += ' 你已经可以尝试「标准」难度了。';
  return { title, desc, tip, peak };
}

// 可选：大模型改写复盘
export async function llmReview(r) {
  if (!LLM.endpoint) return null;
  const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), LLM.timeoutMs);
  const facts = { 模式: MODES[G.kind].n, 难度: G.dd.n, 分数: G.score, 时长秒: Math.round(G.t), 最高共鸣: G.maxCombo, 极限闪避: G.near, 碎裂光障: G.smash, 张力峰值: +r.peak.toFixed(2), 本地称号: r.title };
  try {
    const res = await fetch(LLM.endpoint, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: ctl.signal,
      body: JSON.stringify({ model: LLM.model, temperature: .8, max_tokens: 160, messages: [
        { role: 'system', content: '你是小游戏《光轨》的 AI 教练。用中文，语气克制温暖。输出两句话：第一句点评本局亮点，第二句给一条具体可执行的建议。不超过 70 字，不要使用表情符号。' },
        { role: 'user', content: JSON.stringify(facts) }] })
    });
    const j = await res.json();
    return (j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content || '').trim().slice(0, 120) || null;
  } catch (e) { return null; } finally { clearTimeout(to); }
}
export const usingLLM = () => !!LLM.endpoint;
export { S };
