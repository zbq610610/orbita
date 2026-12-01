// 界面：主页、弹层、结算、分享、通行证、收藏、成就、AI 变现日志
import { $, G, D, S, save, TODAY, dayKey, MODES, DIFFS, diffOf, SKINS, TRAILS, TASKS, SIGN, ACH, SEASON, PASS_XP, PASS_MAX, passReward, theme, view, fmt, hexA, esc, applySkin, TAU } from './core.js';
import { audio, tone, note, setMuted, applyVolume, setDuck, preview } from './audio.js';
import { start, startTut, revive, TUT, EVENTS, musicOff } from './game.js';
import { decideRevive, decideDouble, feedback, impression, stats } from './ai/monetizer.js';
import { onRevive, learnSkill, nextStartT } from './ai/director.js';
import { dailyTitle, review, llmReview, usingLLM } from './ai/writer.js';
import { encode, decode, linkFor } from './ghost.js';
import { track, adOffer, summary, exportJSON, clearMetrics, PLACEMENTS, ECPM_ASSUMED } from './metrics.js';

const layer = $('#layer');
export const show = s => $(s).classList.remove('hide');
export const hide = s => $(s).classList.add('hide');
export const closeAll = () => { layer.innerHTML = ''; };
function modal(html) { layer.innerHTML = `<div class="ov"><div class="card">${html}</div></div>`; return layer.firstChild; }
let tT, bT;
export function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('show'); clearTimeout(tT); tT = setTimeout(() => el.classList.remove('show'), 2400); }
export function banner(s, b) { $('#banS').textContent = s; $('#banB').textContent = b; $('#ban').classList.add('show'); clearTimeout(bT); bT = setTimeout(() => $('#ban').classList.remove('show'), 1800); }
const owned = s => S.owned.includes(s.id) || (s.ad && S.adSkin >= s.ad);
const DT = dailyTitle();

/* ---------- 激励视频（演示占位） ---------- */
export function watchAd(label, onReward, onCancel, pl = 'other') {
  track('ad_click', { pl });
  const el = document.createElement('div'); el.id = 'ad';
  el.innerHTML = `<div class="adtop"><span>赞助内容 · 演示广告</span><button class="pill" id="adX">关闭 · 放弃奖励</button></div><div class="blob"></div><h4>激励视频广告位</h4><p>正式版接入 微信 / 抖音小游戏激励视频 SDK<br>完整观看即可获得：${esc(label)}</p><div class="ring" id="adRing" style="margin-top:22px"><svg width="64" height="64"><circle cx="32" cy="32" r="28" stroke="rgba(232,240,236,.12)" stroke-width="3" fill="none"/><circle id="adArc" cx="32" cy="32" r="28" stroke="var(--acc)" stroke-width="3" fill="none" stroke-dasharray="176" stroke-dashoffset="176" stroke-linecap="round" style="transition:stroke-dashoffset 1s linear"/></svg><span id="adN" class="num">5</span></div><button class="btn pri hide" id="adOk" style="margin-top:14px">领取奖励</button>`;
  document.body.appendChild(el); let n = 5; setDuck(true);
  requestAnimationFrame(() => requestAnimationFrame(() => { const a = $('#adArc'); if (a) a.style.strokeDashoffset = 176 * 4 / 5; }));
  const iv = setInterval(() => { n--; $('#adN').textContent = Math.max(n, 0); $('#adArc').style.strokeDashoffset = 176 * Math.max(0, n - 1) / 5; if (n <= 0) { clearInterval(iv); hide('#adRing'); show('#adOk'); $('#adX').textContent = '关闭'; } }, 1000);
  const done = ok => { clearInterval(iv); el.remove(); setDuck(false); if (ok) { track('ad_done', { pl }); S.ads++; S.adSkin++; impression(); save(); onReward(); refreshHome(); } else { track('ad_quit', { pl }); if (onCancel) onCancel(); } };
  $('#adX').onclick = () => done(n <= 0); $('#adOk').onclick = () => done(true);
}

/* ---------- 主页 ---------- */
export function refreshHome() {
  $('#hDust').textContent = fmt(S.dust); $('#hStreak').textContent = `连签 ${S.streak} 天`;
  $('#season').textContent = `第 ${SEASON.no} 季 · ${SEASON.n} · 剩 ${SEASON.left} 天`;
  document.querySelectorAll('#seg button').forEach(b => b.classList.toggle('on', b.dataset.m === S.sel));
  $('#diffs').innerHTML = DIFFS.map(d => { const lk = d.lock && !d.lock(); return `<button data-d="${d.id}" class="${S.diff === d.id ? 'on' : ''} ${lk ? 'lk' : ''}" aria-label="${d.n}${lk ? '（未解锁）' : ''}">${d.n}</button>`; }).join('');
  document.querySelectorAll('#diffs button').forEach(b => b.onclick = () => { const d = diffOf(b.dataset.d); if (d.lock && !d.lock()) { toast(`「${d.n}」难度：${d.how}`); return; } S.diff = d.id; save(); refreshHome(); tone(note(6 + DIFFS.indexOf(d)), .2, 'sine', .05); });
  const dd = diffOf(S.diff), b = S.bests[S.sel] || 0;
  $('#mdesc').textContent = `${MODES[S.sel].d} · 速度 ×${dd.spd} · 得分 ×${dd.mul}${b ? ' · 最佳 ' + fmt(b) : ''}`;
  $('#playBtn').textContent = S.tut ? `开始 · ${MODES[S.sel].n}` : '开始 · 先用 1 分钟入轨';
  const db = S.daily[TODAY]; $('#dailyBest').textContent = db != null ? '最佳 ' + db : DT.name.split(' · ')[0];
  const lv = Math.min(PASS_MAX, Math.floor(S.pass.xp / PASS_XP)); $('#passSub').textContent = `Lv ${lv}`;
  const done = TASKS.filter(t => S.tasks[t.id] >= t.goal).length, claimable = TASKS.some(t => S.tasks[t.id] >= t.goal && !S.tasks.claimed.includes(t.id));
  $('#taskSum').textContent = `${done}/3`; $('#taskDot').classList.toggle('hide', !claimable);
  $('#colSub').textContent = `${Object.keys(S.ach).length}/${ACH.length} 成就`;
}
export function enterGame(kind) {
  closeAll(); show('#hud'); hide('#home'); hide('#cap');
  document.body.classList.add('playing'); document.body.classList.toggle('tut', kind === 'tut');
  $('#skipBtn').classList.toggle('hide', kind !== 'tut');
  $('#dir').classList.toggle('hide', kind === 'tut' || kind === 'zen'); $('#dir').classList.remove('glow');
  $('#dirLbl').innerHTML = G.det ? `AI 导演 · 标准曲线 <b class="num" id="tVal">0.20</b>` : `AI 导演 · 张力 <b class="num" id="tVal">0.30</b>`;
  $('#pw').innerHTML = '';
}
export function goHome() {
  document.body.classList.remove('playing', 'tut'); closeAll(); hide('#hud'); hide('#cap'); show('#home');
  G.mode = 'idle'; G.bullet = false; musicOff(); refreshHome();
  maybeTour();
}
// 主页导览：完成教程、至少打完一局、还没看过时，在主页空闲（无弹层）时出现。打开网站、领完签到、回到主页时都会检查
export function maybeTour(delay = 600) {
  if (!(S.tut && !S.tour && S.games >= 1)) return;
  setTimeout(() => { if ((G.mode === 'idle' || G.mode === 'over') && !document.body.classList.contains('playing') && !layer.firstChild && !$('#tour') && !$('#ad')) tourUI(0); }, delay);
}
export function hudTick() {
  const tv = $('#tVal'); if (tv) tv.textContent = D.T.toFixed(2);
  $('#tBar').style.width = (D.T * 100).toFixed(0) + '%';
  const pw = [];
  if (G.fever > 0) pw.push('流光 ' + G.fever.toFixed(0) + 's'); if (G.shield) pw.push('护盾');
  if (G.mag > 0) pw.push('磁吸 ' + G.mag.toFixed(0) + 's'); if (G.slw > 0) pw.push('凝时 ' + G.slw.toFixed(0) + 's');
  if (G.ev && G.theta >= G.ev.a0 && G.theta < G.ev.a1) pw.push(EVENTS.find(e => e.id === G.ev.id).n);
  if (G.ghost) pw.push(G.gs && !G.gs.alive ? '已超越幽灵' : `幽灵 ${G.ghost.score}`);
  $('#pw').innerHTML = pw.map(p => `<span>${esc(p)}</span>`).join('');
}

/* ---------- 教程字幕 ---------- */
export function cap(i, t, s, btn) {
  const c = $('#cap'); show('#cap');
  $('#capSteps').innerHTML = TUT.map((_, k) => `<i class="${k < i ? 'd' : k === i ? 'c' : ''}"></i>`).join('');
  $('#capT').textContent = t; $('#capS').textContent = s;
  c.classList.remove('in'); void c.offsetWidth; c.classList.add('in');
  $('#capBtn').innerHTML = btn ? `<button class="btn pri" id="tutGo" style="min-width:200px">${esc(btn[0])}</button>` : '';
  if (btn) $('#tutGo').onclick = btn[1];
}
export function glowDirector() { show('#dir'); $('#dir').classList.add('glow'); }
export function hideSkip() { hide('#skipBtn'); }
export function finishTut() {
  const first = !S.tut; S.tut = true; track('tut_done'); if (first) { S.dust += 100; save(); }
  const nx = G.next; if (nx) start(nx[0], nx[1]); else start(S.sel === 'zen' ? 'classic' : S.sel); if (first) setTimeout(() => toast('教程完成 · 奖励 100 光尘'), 2600);
}

/* ---------- 暂停 ---------- */
export function pause() {
  if (G.mode !== 'play') return; G.mode = 'paused';
  const m = modal(`<h2>已暂停</h2><p class="sub">${G.tut ? '教程进度会保留' : G.kind === 'zen' ? '禅境没有终点，随时可以结算' : G.det ? '同图挑战进行中' : 'AI 导演会保留当前张力 ' + D.T.toFixed(2)}</p><div class="acts"><button class="btn pri" id="rs">继续</button><button class="btn gho" id="st">设置</button><button class="lnk" id="qt">${G.tut ? '退出教程' : '结束并结算'}</button></div>`);
  m.querySelector('#rs').onclick = resume;
  m.querySelector('#st').onclick = () => settingsUI(() => { G.mode = 'play'; pause(); });
  m.querySelector('#qt').onclick = () => { if (G.tut) { goHome(); return; } G.revived = true; finish(); };
}
export function resume() { closeAll(); G.mode = 'play'; G.inv = Math.max(G.inv, .8); }

/* ---------- 复活（由 AI 变现调度决定选项） ---------- */
function ring(id) { return `<div class="ring"><svg width="64" height="64"><circle cx="32" cy="32" r="28" stroke="rgba(232,240,236,.12)" stroke-width="3" fill="none"/><circle id="${id}Arc" cx="32" cy="32" r="28" stroke="var(--acc)" stroke-width="3" fill="none" stroke-dasharray="176" stroke-dashoffset="0" stroke-linecap="round" style="transition:stroke-dashoffset 1s linear"/></svg><span class="num" id="${id}N">6</span></div>`; }
function countdown(id, onEnd) { let n = 6; const iv = setInterval(() => { n--; const el = $('#' + id + 'N'); if (!el) { clearInterval(iv); return; } el.textContent = n; $('#' + id + 'Arc').style.strokeDashoffset = 176 * (1 - n / 6); if (n <= 0) { clearInterval(iv); onEnd(); } }, 1000); return iv; }
export function reviveFlow() {
  if (G.revived || !(G.kind === 'classic' || G.det)) { finish(); return; }
  const best = G.daily ? (S.daily[TODAY] || 0) : G.kind === 'challenge' ? (G.ghost ? G.ghost.score : 0) : S.bests.classic;
  const d = decideRevive({ score: G.score, best, t: G.t, det: G.det, dust: S.dust });
  track('revive_dec', { action: d.action, p: +d.p.toFixed(3) });
  if (d.action === 'none') { finish(); return; }
  const ad = d.action === 'ad' || d.action === 'both', pay = d.action === 'dust' || d.action === 'both';
  const m = modal(`<h2 style="text-align:center">再续一轨？</h2><p class="sub" style="text-align:center">当前 ${G.score} 分${best > G.score ? ` · 距${G.kind === 'challenge' ? '对手' : '最佳'} ${best - G.score} 分` : ''}</p>${ring('rv')}
  <div class="acts">${ad ? '<button class="btn pri ad" id="rvAd">看广告 · 免费复活</button>' : ''}${pay ? `<button class="btn ${ad ? 'gho' : 'pri'}" id="rvPay">花费 120 光尘复活</button>` : ''}<button class="lnk" id="rvNo">放弃，查看结算</button></div>`);
  if (ad) adOffer('revive');
  const iv = countdown('rv', () => { feedback(d, false); finish(); });
  m.querySelector('#rvNo').onclick = () => { clearInterval(iv); feedback(d, false); finish(); };
  if (ad) m.querySelector('#rvAd').onclick = () => { clearInterval(iv); watchAd('立即复活 + 2 秒无敌', () => { feedback(d, true); doRevive(); }, () => { feedback(d, false); finish(); }, 'revive'); };
  if (pay) m.querySelector('#rvPay').onclick = () => { clearInterval(iv); feedback(d, false); S.dust -= 120; save(); doRevive(); };
}
function doRevive() { closeAll(); revive(); onRevive(); toast(G.det ? '已复活 · 同图挑战继续' : 'AI 导演：已为你降低张力，重新找回节奏'); }
export function rushDone() { finish(); }

/* ---------- 结算 ---------- */
function grantPass(xp) {
  const P = S.pass; P.xp += xp; const got = [];
  while (P.got < PASS_MAX && P.xp >= (P.got + 1) * PASS_XP) {
    P.got++; const r = passReward(P.got);
    if (r.dust) S.dust += r.dust;
    if (r.skin && !S.owned.includes(r.skin)) S.owned.push(r.skin);
    if (r.trail && !S.trails.includes(r.trail)) S.trails.push(r.trail);
    got.push(`Lv ${P.got} ${rewardName(r)}`);
  }
  return got;
}
function rewardName(r) { return r.dust ? `${r.dust} 光尘` : r.skin ? `星核「${SKINS.find(s => s.id === r.skin).name}」` : `拖尾「${TRAILS.find(t => t.id === r.trail).name}」`; }
function checkAch(r, only) {
  const out = [];
  for (const a of ACH) if (!S.ach[a.id] && (!only || only.includes(a.id)) && a.f(r)) { S.ach[a.id] = TODAY; S.dust += a.rw; out.push(a); }
  return out;
}
export function finish() {
  closeAll(); G.mode = 'over'; musicOff(); document.body.classList.remove('tut');
  clearTimeout(tT); clearTimeout(bT); $('#toast').classList.remove('show'); $('#ban').classList.remove('show');
  const earned = G.kind === 'zen' ? Math.round(G.dust * .5) : G.dust, rv = review();
  let prev, isBest;
  if (G.daily) { prev = S.daily[TODAY] || 0; isBest = G.score > prev; S.daily[TODAY] = Math.max(prev, G.score); if (!S.dailyDays.includes(TODAY)) S.dailyDays.push(TODAY); }
  else if (G.kind === 'challenge') { prev = G.ghost ? G.ghost.score : 0; isBest = G.score > prev; if (isBest) S.wins++; }
  else { prev = S.bests[G.kind] || 0; isBest = G.score > prev; S.bests[G.kind] = Math.max(prev, G.score); }
  isBest = isBest && G.score > 0;
  let code = '';
  if (G.det) { code = encode({ seed: G.seed, diff: G.dd.id, score: G.score, end: G.end || Math.round((G.theta - G.theta0) / .005), sw: G.rec, date: G.date }); if (G.daily && isBest) S.dailyGhost[TODAY] = code; }
  S.games++; S.dust += earned;
  S.tasks.play++; S.tasks.dust += earned; S.tasks.combo = Math.max(S.tasks.combo, G.maxCombo);
  learnSkill();
  const xp = Math.round(Math.min(80, 10 + G.score / 4) * (G.kind === 'zen' ? .5 : 1));
  const passGot = grantPass(xp);
  const achGot = checkAch({ kind: G.kind, score: G.score, fevers: G.fevers, near: G.near, maxCombo: G.maxCombo, smash: G.smash, t: G.t, diff: G.dd.id, beatGhost: G.beatGhost });
  S.lastRun = { day: TODAY, score: G.score, best: G.kind === 'classic' ? S.bests.classic : 0 };
  save();
  track('end', { mode: G.kind, diff: G.dd.id, score: G.score, t: +G.t.toFixed(1), dust: earned, revived: G.revived, cause: G.cause || '' });
  G.review = rv; G.code = code; let doubled = false;
  const label = G.kind === 'challenge' ? (isBest ? '挑战成功' : '挑战失败') : MODES[G.kind].n;
  const dbl = decideDouble(earned);
  const third = G.kind === 'zen' ? [G.dust, '音符'] : G.smash ? [G.smash, '碎裂光障'] : [G.near, '极限闪避'];
  const extra = [...achGot.map(a => `成就「${a.n}」+${a.rw}`), ...passGot.map(p => '通行证 ' + p)];
  const m = modal(`<div style="text-align:center">${isBest ? `<span class="badge">${G.kind === 'challenge' ? '胜' : '新纪录'}</span> ` : ''}<span style="font-size:12px;color:var(--mute)">${label} · ${G.dd.n}${G.kind === 'challenge' && G.ghost ? ' · 对手 ' + G.ghost.score : !isBest && prev ? ' · 最佳 ' + fmt(prev) : ''}</span><div class="big num" style="margin-top:8px">${G.score}</div></div>
  <div class="stats"><div><b class="num" id="eDust">+${earned}</b><span>光尘</span></div><div><b class="num">${G.maxCombo}</b><span>最高共鸣</span></div><div><b class="num">${third[0]}</b><span>${third[1]}</span></div><div><b class="num">+${xp}</b><span>通行证经验</span></div></div>
  ${extra.length ? `<div class="gain">${extra.map(e => `<span>${esc(e)}</span>`).join('')}</div>` : ''}
  <div class="ai"><h3><span>AI 复盘</span><em>「${esc(rv.title)}」</em></h3><p id="rvDesc">${esc(rv.desc)}</p><p id="rvTip">${esc(rv.tip)}</p>${G.kind === 'zen' ? '' : `<div class="chart"><canvas id="tc"></canvas></div><p class="foot" style="text-align:left">本局张力曲线 · ${G.det ? '同图标准曲线' : '下局起始张力 ' + nextStartT().toFixed(2)}</p>`}</div>
  <div class="acts"><button class="btn pri" id="again">再来一局</button><div class="acts2">${dbl.show ? '<button class="btn gho ad" id="dbl">光尘 ×2</button>' : ''}<button class="btn gho" id="shr" ${dbl.show ? '' : 'style="grid-column:1/-1"'}>${G.det ? '分享挑战' : '分享卡'}</button></div><button class="lnk" id="hm">返回主页</button></div>`);
  if (dbl.show) adOffer('double');
  requestAnimationFrame(() => drawChart(m.querySelector('#tc')));
  m.querySelector('#again').onclick = () => start(G.kind, G.kind === 'challenge' ? { seed: G.seed, diff: G.dd.id, date: G.date, ghost: G.ghost } : G.daily ? dailyOpts() : {});
  m.querySelector('#hm').onclick = goHome;
  if (dbl.show) m.querySelector('#dbl').onclick = e => { if (doubled) { toast('本局已翻倍'); return; } watchAd(`再得 ${earned} 光尘`, () => { doubled = true; S.dust += earned; save(); $('#eDust').textContent = '+' + earned * 2; e.target.style.opacity = .45; toast(`光尘翻倍 +${earned}`); }, null, 'double'); };
  m.querySelector('#shr').onclick = shareUI;
  if (usingLLM()) llmReview(rv).then(t => { const el = $('#rvTip'); if (t && el) { el.textContent = t; $('#rvDesc').insertAdjacentHTML('beforebegin', '<p class="foot" style="text-align:left;margin:0">由大模型生成</p>'); } });
}
function drawChart(c) {
  if (!c) return; const w = c.clientWidth, h = c.clientHeight, x = c.getContext('2d'), A = theme.acc; c.width = w * view.DPR; c.height = h * view.DPR; x.scale(view.DPR, view.DPR);
  const s = G.series.length > 1 ? G.series : [D.T, D.T], px = i => i / (s.length - 1) * w, py = v => h - 6 - v * (h - 14);
  x.strokeStyle = 'rgba(232,240,236,.08)'; [.25, .5, .75].forEach(v => { x.beginPath(); x.moveTo(0, py(v)); x.lineTo(w, py(v)); x.stroke(); });
  const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, hexA(A, .35)); g.addColorStop(1, hexA(A, 0));
  x.beginPath(); x.moveTo(0, h); s.forEach((v, i) => x.lineTo(px(i), py(v))); x.lineTo(w, h); x.fillStyle = g; x.fill();
  x.beginPath(); s.forEach((v, i) => i ? x.lineTo(px(i), py(v)) : x.moveTo(0, py(v))); x.strokeStyle = A; x.lineWidth = 1.6; x.stroke();
  x.fillStyle = 'rgba(232,240,236,.5)'; x.font = '10px Sora,system-ui'; x.fillText('0s', 2, h - 2); x.textAlign = 'right'; x.fillText(G.t.toFixed(0) + 's', w - 2, h - 2);
}

/* ---------- 分享 ---------- */
function shareCard() {
  const c = document.createElement('canvas'), w = 1080, h = 1440; c.width = w; c.height = h; const x = c.getContext('2d'), A = theme.acc;
  const bg = x.createRadialGradient(w / 2, 560, 0, w / 2, 560, 1000); bg.addColorStop(0, '#123029'); bg.addColorStop(.6, '#07120f'); bg.addColorStop(1, '#030807'); x.fillStyle = bg; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 160; i++) { x.fillStyle = `rgba(207,227,220,${Math.random() * .5})`; x.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
  const cx = w / 2, cy = 560; x.strokeStyle = 'rgba(232,240,236,.16)'; x.lineWidth = 2;
  for (let i = 0; i < 120; i++) { const a = i / 120 * TAU, l = i % 10 ? 8 : 20; x.beginPath(); x.moveTo(cx + Math.cos(a) * 400, cy + Math.sin(a) * 400); x.lineTo(cx + Math.cos(a) * (400 + l), cy + Math.sin(a) * (400 + l)); x.stroke(); }
  [230, 330].forEach(r => { x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.strokeStyle = 'rgba(232,240,236,.14)'; x.stroke(); });
  x.globalCompositeOperation = 'lighter'; for (let i = 0; i < 60; i++) { const a = -1.2 + i * .02; x.strokeStyle = hexA(A, i / 60 * .7); x.lineWidth = i / 60 * 12; x.beginPath(); x.arc(cx, cy, 330, a, a + .025); x.stroke(); }
  const gg = x.createRadialGradient(cx + 330, cy, 0, cx + 330, cy, 60); gg.addColorStop(0, hexA(A, 1)); gg.addColorStop(1, hexA(A, 0)); x.fillStyle = gg; x.beginPath(); x.arc(cx + 330, cy, 60, 0, TAU); x.fill(); x.globalCompositeOperation = 'source-over';
  x.beginPath(); x.arc(cx, cy, 170, 0, TAU); x.fillStyle = hexA(A, .08); x.fill(); x.strokeStyle = hexA(A, .4); x.stroke();
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#eef5f1'; x.font = '200 120px Sora,system-ui'; x.fillText(G.score, cx, cy);
  x.font = '300 64px Sora,"PingFang SC",system-ui'; x.fillText('光  轨', cx, 130); x.font = '400 26px Sora,"PingFang SC",system-ui'; x.fillStyle = 'rgba(232,240,236,.5)';
  x.fillText(G.det ? `${dailyTitle(G.date).name} · ${G.date}` : `ORBITA · ${MODES[G.kind].n} · ${G.dd.n}`, cx, 190);
  x.fillStyle = A; x.font = '500 30px "PingFang SC",system-ui'; x.fillText('AI 授予称号', cx, 1060); x.fillStyle = '#eef5f1'; x.font = '300 78px "PingFang SC",system-ui'; x.fillText(`「${G.review.title}」`, cx, 1140);
  x.font = '400 30px "PingFang SC",system-ui'; x.fillStyle = 'rgba(232,240,236,.6)'; x.fillText(`最高共鸣 ${G.maxCombo}  ·  光尘 ${G.dust}  ·  ${G.t.toFixed(0)} 秒`, cx, 1230);
  x.fillStyle = 'rgba(232,240,236,.08)'; x.fillRect(80, 1300, 920, 1); x.fillStyle = 'rgba(232,240,236,.75)'; x.font = '400 30px "PingFang SC",system-ui';
  x.fillText(G.det ? '同一张星图 · 我的幽灵在等你' : '一指入轨 · 你能超过我吗？', cx, 1365);
  return c.toDataURL('image/png');
}
function shareUI() {
  const link = G.code ? linkFor(G.code) : '';
  const txt = G.det
    ? `我在《光轨》${dailyTitle(G.date).name}拿到 ${G.score} 分，AI 称号「${G.review.title}」。同一张星图，我的幽灵在等你：${link || '挑战码 ' + G.code}`
    : `我在《光轨》${MODES[G.kind].n}模式（${G.dd.n}）拿到 ${G.score} 分，AI 给我的称号是「${G.review.title}」。来超过我 →`;
  const m = modal(`<h2>${G.det ? '分享挑战' : '分享卡'}</h2><p class="sub">${G.det ? '好友打开链接或输入挑战码，就会和你的幽灵在同一张星图上同场' : '长按或右键保存图片'} · 每日首次分享 +50 光尘</p><img id="shareImg" alt="分享卡" src="${shareCard()}">${G.det ? `<div class="code">${esc(G.code.slice(0, 64))}${G.code.length > 64 ? '…' : ''}</div>` : ''}<div class="acts"><button class="btn pri" id="cp">${G.det ? (link ? '复制挑战链接' : '复制挑战码') : '复制挑战文案'}</button><button class="lnk" id="bk">返回主页</button></div>`);
  m.querySelector('#bk').onclick = goHome;
  m.querySelector('#cp').onclick = async () => {
    track('share', { mode: G.kind, code: !!G.det });
    try { await navigator.clipboard.writeText(txt); toast('已复制，去粘贴给好友吧'); } catch (e) { toast('复制被浏览器拦截，可长按图片分享'); }
    S.shares++; if (S.shareDay !== TODAY) { S.shareDay = TODAY; S.dust += 50; const g = grantPass(30); setTimeout(() => toast('分享奖励 +50 光尘 · 通行证 +30 经验' + (g.length ? ' · ' + g.join('、') : '')), 1400); } save();
  };
}

/* ---------- 今日星图 / 挑战 ---------- */
export function dailyOpts() { const g = S.dailyGhost[TODAY] && decode(S.dailyGhost[TODAY]); return g ? { ghost: g, self: true } : {}; }
export function dailyUI() {
  const best = S.daily[TODAY], hasG = !!S.dailyGhost[TODAY];
  const m = modal(`<h2>今日星图</h2><p class="sub">${TODAY} · 标准难度 · AI 导演锁定标准曲线，全服同图</p>
  <div class="poem"><b>${esc(DT.name)}</b><span>${esc(DT.line)}</span></div>
  <div class="kv"><div><b>${best ?? '—'}</b><span>今日最佳</span></div><div><b>${S.dailyDays.length}</b><span>累计挑战天数</span></div><div><b>${S.wins}</b><span>挑战胜场</span></div></div>
  <p class="foot" style="text-align:left;margin-top:10px">${hasG ? '你今日最佳的幽灵会与你同场，跑过它倒下的位置就算超越。' : '打出今日成绩后，你的路线会生成幽灵与挑战码。'}</p>
  <div class="acts"><button class="btn pri" id="go">开始挑战</button></div>
  <label class="field"><span>好友挑战码</span><div><input id="codeIn" placeholder="粘贴挑战码或链接" autocomplete="off"><button class="btn gho" id="codeGo">接受</button></div></label>
  <div class="acts"><button class="lnk" id="cl">返回</button></div>`);
  m.querySelector('#go').onclick = () => start('daily', dailyOpts());
  m.querySelector('#cl').onclick = () => { closeAll(); refreshHome(); };
  m.querySelector('#codeGo').onclick = () => { const c = decode(m.querySelector('#codeIn').value); if (!c) { toast('挑战码无法识别，请检查是否完整'); return; } challengeUI(c); };
}
export function challengeUI(c) {
  track('challenge_open', { score: c.score });
  const t = dailyTitle(c.date);
  const m = modal(`<h2>好友挑战</h2><p class="sub">${esc(c.date)} · ${esc(t.name)} · ${diffOf(c.diff).n}难度</p>
  <div class="big num" style="margin:6px 0 4px">${c.score}</div><p class="sub" style="text-align:center">对手的分数 · 对手的幽灵会和你同场</p>
  <div class="acts"><button class="btn pri" id="acc">接受挑战</button><button class="lnk" id="no">稍后再说</button></div>`);
  const clr = () => { try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* 沙箱环境 */ } };
  m.querySelector('#acc').onclick = () => { clr(); track('challenge_accept'); start('challenge', { seed: c.seed, diff: c.diff, date: c.date, ghost: c }); };
  m.querySelector('#no').onclick = () => { clr(); closeAll(); };
}

/* ---------- 签到 / 召回 ---------- */
export function dailySign() {
  if (S.lastDay === TODAY) return false;
  const streak = S.lastDay === dayKey(-1) ? S.streak + 1 : 1, idx = (streak - 1) % 7, rw = SIGN[idx];
  const m = modal(`<h2>每日签到</h2><p class="sub">连续第 ${streak} 天 · 第 7 天领取 200 光尘${streak < 3 ? ' · 连签 3 天解锁「紫曜」星核' : ''}</p>
  <div class="days">${SIGN.map((v, i) => `<div class="${i < idx ? 'done' : i === idx ? 'now' : ''}">第${i + 1}天<b>${v}</b></div>`).join('')}</div>
  <div class="acts"><button class="btn pri ad" id="sx">看广告 · 领取 ${rw * 2}</button><button class="btn gho" id="s1">领取 ${rw}</button></div>`);
  const claim = v => { S.streak = streak; S.lastDay = TODAY; S.dust += v; if (streak >= 3 && !S.owned.includes('iris')) S.owned.push('iris'); checkAch({}, ['streak7']); save(); closeAll(); refreshHome(); toast(`签到成功 +${v} 光尘`); setTimeout(recall, 2600); maybeTour(900); };
  adOffer('sign');
  m.querySelector('#s1').onclick = () => claim(rw); m.querySelector('#sx').onclick = () => watchAd(`${rw * 2} 光尘`, () => claim(rw * 2), null, 'sign');
  return true;
}
export function recall() {
  const r = S.lastRun; if (!r || r.day === TODAY || !r.best) return;
  const gap = r.best - r.score; if (gap > 0 && gap <= 40) toast(`上次你距最佳只差 ${gap} 分，今天再试试？`);
}

/* ---------- 通行证 ---------- */
export function passUI() {
  const P = S.pass, lv = Math.min(PASS_MAX, Math.floor(P.xp / PASS_XP)), cur = P.xp - lv * PASS_XP;
  const rows = Array.from({ length: PASS_MAX }, (_, i) => i + 1).map(i => { const r = passReward(i), done = i <= P.got, big = !r.dust || i % 10 === 0; return `<div class="tier ${done ? 'ok' : ''} ${big ? 'big' : ''}"><b>${i}</b><span>${esc(rewardName(r))}</span><i>${done ? '已领取' : ''}</i></div>`; }).join('');
  const adOk = S.passAdDay !== TODAY;
  const m = modal(`<h2>星图通行证</h2><p class="sub">第 ${SEASON.no} 季 · ${SEASON.n} · ${esc(SEASON.d)} · 剩 ${SEASON.left} 天</p>
  <div class="lv"><b>Lv ${lv}</b><div class="prog"><i style="width:${lv >= PASS_MAX ? 100 : cur / PASS_XP * 100}%"></i></div><span>${lv >= PASS_MAX ? '已满级' : cur + ' / ' + PASS_XP + ' XP'}</span></div>
  <p class="foot" style="text-align:left">每局获得经验（最高 80）· 领取任务 +40 · 每日首次分享 +30</p>
  <div class="tiers">${rows}</div>
  <div class="acts">${adOk ? '<button class="btn gho ad" id="pAd">看广告 · 经验 +80（每日 1 次）</button>' : ''}<button class="btn gho" id="cl">完成</button></div>`);
  m.querySelector('#cl').onclick = () => { closeAll(); refreshHome(); };
  if (adOk) { adOffer('pass', true); m.querySelector('#pAd').onclick = () => watchAd('通行证经验 +80', () => { S.passAdDay = TODAY; const g = grantPass(80); save(); toast('经验 +80' + (g.length ? ' · ' + g.join('、') : '')); passUI(); }, null, 'pass'); }
  const ok = m.querySelectorAll('.tier.ok'); if (ok.length) ok[ok.length - 1].scrollIntoView({ block: 'center' });
}

/* ---------- 任务 ---------- */
export function taskUI() {
  const rows = TASKS.map(t => { const v = Math.min(S.tasks[t.id], t.goal), ok = v >= t.goal, cl = S.tasks.claimed.includes(t.id);
    return `<div class="item"><div class="tx">${t.name}<small>奖励 ${t.rw} 光尘 · 40 经验</small><div class="prog"><i style="width:${v / t.goal * 100}%"></i></div></div>${cl ? '<span class="mut">已领取</span>' : `<button class="btn ${ok ? 'pri' : 'gho'}" data-t="${t.id}" ${ok ? '' : 'disabled style="opacity:.5"'}>${ok ? '领取' : v + '/' + t.goal}</button>`}</div>`; }).join('');
  const m = modal(`<h2>今日任务</h2><p class="sub">每日 0 点刷新 · 所有模式均计入</p><div class="list">${rows}</div><div class="acts"><button class="btn gho" id="cl">完成</button></div>`);
  m.querySelector('#cl').onclick = () => { closeAll(); refreshHome(); };
  m.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { const t = TASKS.find(x => x.id === b.dataset.t); S.tasks.claimed.push(t.id); S.dust += t.rw; const g = grantPass(40); save(); toast(`+${t.rw} 光尘 · +40 经验` + (g.length ? ' · ' + g.join('、') : '')); taskUI(); });
}

/* ---------- 收藏：星核 / 拖尾 / 成就 ---------- */
export function collectUI(tab = 'skin') {
  let body = '';
  if (tab === 'skin') body = `<div class="list">${SKINS.map(s => { const own = owned(s); let act;
      if (own) act = S.skin === s.id ? '<span class="mut acc">使用中</span>' : `<button class="btn gho" data-use="${s.id}">使用</button>`;
      else if (s.cost) act = `<button class="btn ${S.dust >= s.cost ? 'pri' : 'gho'}" data-buy="${s.id}">${s.cost}</button>`;
      else if (s.ad) act = `<button class="btn gho ad" data-ad="${s.id}">${Math.min(S.adSkin, s.ad)}/${s.ad}</button>`;
      else act = `<span class="mut">${s.streak ? `连签 ${S.streak}/3` : `Lv ${S.pass.got}/${s.pass}`}</span>`;
      return `<div class="item ${S.skin === s.id ? 'on' : ''}"><i class="sw" style="color:${s.c}"></i><div class="tx">${s.name}<small>${s.how}</small></div>${act}</div>`; }).join('')}</div>`;
  if (tab === 'trail') body = `<div class="list">${TRAILS.map(t => { const own = S.trails.includes(t.id);
      return `<div class="item ${S.trail === t.id ? 'on' : ''}"><i class="tr tr-${t.id}"></i><div class="tx">${t.name}<small>${t.how}</small></div>${own ? (S.trail === t.id ? '<span class="mut acc">使用中</span>' : `<button class="btn gho" data-tr="${t.id}">使用</button>`) : '<span class="mut">未解锁</span>'}</div>`; }).join('')}</div>`;
  if (tab === 'ach') body = `<div class="badges">${ACH.map(a => `<div class="bdg ${S.ach[a.id] ? 'ok' : ''}"><i></i><b>${a.n}</b><span>${a.d}</span><em>${S.ach[a.id] ? '已获得' : '+' + a.rw}</em></div>`).join('')}</div>`;
  const m = modal(`<h2>收藏</h2><div class="tabs" role="tablist">${[['skin', '星核'], ['trail', '拖尾'], ['ach', `成就 ${Object.keys(S.ach).length}/${ACH.length}`]].map(([k, n]) => `<button role="tab" aria-selected="${tab === k}" class="${tab === k ? 'on' : ''}" data-tab="${k}">${n}</button>`).join('')}</div>${body}<div class="acts"><button class="btn gho" id="cl">完成</button></div>`);
  m.querySelector('#cl').onclick = () => { closeAll(); refreshHome(); };
  m.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => collectUI(b.dataset.tab));
  m.querySelectorAll('[data-use]').forEach(b => b.onclick = () => { S.skin = b.dataset.use; save(); applySkin(); collectUI('skin'); });
  m.querySelectorAll('[data-tr]').forEach(b => b.onclick = () => { S.trail = b.dataset.tr; save(); collectUI('trail'); });
  m.querySelectorAll('[data-buy]').forEach(b => b.onclick = () => { const s = SKINS.find(k => k.id === b.dataset.buy); if (S.dust < s.cost) { toast(`还差 ${s.cost - S.dust} 光尘`); return; } S.dust -= s.cost; S.owned.push(s.id); S.skin = s.id; save(); applySkin(); collectUI('skin'); toast(`已解锁「${s.name}」`); });
  if (m.querySelector('[data-ad]')) adOffer('skin', true);
  m.querySelectorAll('[data-ad]').forEach(b => b.onclick = () => watchAd('鎏金星核进度 +1', () => { if (S.adSkin >= 3) toast('已解锁「鎏金」'); save(); collectUI('skin'); }, null, 'skin'));
}

/* ---------- 菜单 / 说明 / AI 日志 ---------- */
export function menuUI() {
  const m = modal(`<h2>菜单</h2><div class="list">
  <button class="item mi" id="mTut"><div class="tx">重温新手教程<small>8 个片刻的交互式教程</small></div></button>
  <button class="item mi" id="mTour"><div class="tx">主页导览<small>模式区别、难度、星核购买、通行证等功能介绍</small></div></button>
  <button class="item mi" id="mData"><div class="tx">内测数据<small>留存 · 时长 · 广告参与与完成 · 分享，可导出汇总</small></div></button>
  <button class="item mi" id="mMon"><div class="tx">AI 变现调度日志<small>每一次广告决策与理由</small></div></button>
  <button class="item mi" id="mInfo"><div class="tx">设计说明<small>玩法 · AI · 商业化 · 留存 · 传播</small></div></button>
  <button class="item mi" id="mSet"><div class="tx">设置<small>音量 · 震动 · 画面</small></div></button>
  </div><p class="foot">光轨 ORBITA · v1.1 · 作者 Youyang Shang · 数据仅保存在本机</p><div class="acts"><button class="btn gho" id="cl">返回</button></div>`);
  m.querySelector('#cl').onclick = closeAll;
  m.querySelector('#mTut').onclick = () => { audio(); startTut(); };
  m.querySelector('#mTour').onclick = () => { closeAll(); tourUI(0); };
  m.querySelector('#mMon').onclick = monUI; m.querySelector('#mData').onclick = dataUI; m.querySelector('#mInfo').onclick = infoUI;
  m.querySelector('#mSet').onclick = () => settingsUI(menuUI);
}
export function monUI() {
  const s = stats(), mx = Math.max(...s.w.map(w => Math.abs(w.w)), 1);
  const ACT = { ad: '推荐广告', both: '广告 + 光尘', dust: '仅光尘', none: '不展示' };
  const m = modal(`<h2>AI 变现调度</h2><p class="sub">在线学习的接受率模型 + 体验护栏：新手保护、短局不打扰、疲劳上限、冷却</p>
  <div class="kv"><div><b>${s.total}</b><span>激励视频</span></div><div><b>${(s.rate * 100).toFixed(0)}%</b><span>复活接受率</span></div><div><b>¥${s.revenue.toFixed(2)}</b><span>估算收益*</span></div></div>
  <h4 class="h4">模型权重（随玩家选择实时更新）</h4><div class="wts">${s.w.map(w => `<div><span>${w.n}</span><i><em style="${w.w >= 0 ? 'left:50%' : 'right:50%'};width:${Math.abs(w.w) / mx * 50}%;background:${w.w >= 0 ? 'var(--acc)' : '#ff7a55'}"></em></i><b class="num">${w.w.toFixed(2)}</b></div>`).join('')}</div>
  <h4 class="h4">最近决策</h4><div class="logs">${s.log.length ? s.log.map(l => `<div><b>${ACT[l.action] || l.action}</b><span class="num">p=${(l.p * 100).toFixed(0)}%${l.outcome ? ' · ' + l.outcome : ''}</span><p>${esc(l.reason)}</p></div>`).join('') : '<p class="foot">还没有决策记录。打一局经典模式试试。</p>'}</div>
  <p class="foot">* 按 eCPM ¥50 的假设估算，仅用于演示；正式数据以广告平台后台为准。</p><div class="acts"><button class="btn gho" id="cl">返回</button></div>`);
  m.querySelector('#cl').onclick = menuUI;
}
export function infoUI() {
  const m = modal(`<div class="info"><h2>设计说明</h2><p class="sub">命题 01 · 商业化小游戏 × AI 创新</p>
  <div class="kv"><div><b>${S.games}</b><span>累计局数</span></div><div><b>${S.ads}</b><span>激励视频</span></div><div><b>${S.shares}</b><span>分享次数</span></div></div>
  <h4>核心玩法</h4><p>一指操作：轻触切换内外轨，避开骨白色光障，收集光尘形成「共鸣」。每颗光尘是五声音阶上的一个音，连击越高旋律越高。</p>
  <ul><li>三种光障（静止 / 脉冲 / 漂移）、三种道具（护盾 / 磁吸 / 凝时）、「流光」无敌爆发</li><li>三种模式（经典 / 疾光 60 秒 / 禅境）+ 今日星图 + 好友挑战，四档难度（速度 ×0.82 – ×1.4）</li><li>每 14 天轮换赛季：初弦 / 逆行（逆时针）/ 潮汐 / 星雨</li></ul>
  <h4>AI 创新</h4><ul><li><b>AI 导演</b>：读取闪避余量、收集率与失误，实时调节张力并编排关卡与星象事件；今日星图锁定标准曲线保证公平</li><li><b>AI 变现调度</b>：在线学习预测玩家接受激励视频的概率，结合疲劳与新手保护决定是否、以何种方式提供复活</li><li><b>幽灵对手</b>：同图世界可由「种子 + 切轨角度」完整复现，挑战码即可还原对手路线</li><li><b>生成式内容</b>：星图命名与短诗、AI 复盘；可在 config.js 接入大模型改写</li><li><b>自适应配乐</b>：伴奏随张力分层加入，流光时进入高潮</li></ul>
  <h4>商业化（全部由玩家主动触发，绝不中途打断）</h4><ul><li>失败复活（AI 调度）· 结算翻倍 · 签到翻倍 · 通行证每日经验 · 鎏金星核</li><li>光尘复活给不看广告的玩家出口；疾光模式时间到直接结算，不弹广告</li></ul>
  <h4>留存与传播</h4><ul><li>7 日连签、每日任务、30 级赛季通行证、14 项成就、星核与拖尾收集、召回提示</li><li>分享卡 + 挑战链接：好友与你的幽灵同场竞技</li></ul>
  <p class="foot" style="text-align:left">广告为演示占位，正式版替换为平台激励视频 SDK。</p></div><div class="acts"><button class="btn gho" id="cl">返回</button></div>`);
  m.querySelector('#cl').onclick = menuUI;
}
export { setMuted };

/* ---------- 设置 ---------- */
export function settingsUI(back = closeAll) {
  audio();
  const sl = (k, n) => `<label class="sl"><span>${n}</span><input type="range" min="0" max="100" step="1" value="${Math.round(S.vol[k] * 100)}" style="--p:${Math.round(S.vol[k] * 100)}%" data-v="${k}" aria-label="${n}"><b class="num" id="v_${k}">${Math.round(S.vol[k] * 100)}</b></label>`;
  const sw = (k, n, d) => `<button class="item mi sw2" data-s="${k}" role="switch" aria-checked="${!!S[k]}"><div class="tx">${n}<small>${d}</small></div><i class="tg ${S[k] ? 'on' : ''}"></i></button>`;
  const m = modal(`<h2>设置</h2><p class="sub">调整即时生效，自动保存</p>
  <div class="sls">${sl('master', '总音量')}${sl('music', '背景音乐')}${sl('sfx', '音效')}</div>
  <div class="list" style="margin-top:14px">
    ${sw('muted', '静音', '一键关闭所有声音')}
    ${sw('vib', '震动反馈', '切轨、撞击、流光时轻微震动（支持的设备）')}
    ${sw('shake', '屏幕震动', '撞击与流光时画面抖动')}
  </div>
  <div class="opt"><span>画面</span><div class="seg seg2">${[['high', '高画质'], ['low', '省电']].map(([k, n]) => `<button data-fx="${k}" class="${S.fx === k ? 'on' : ''}">${n}</button>`).join('')}</div></div>
  <div class="acts"><button class="btn gho" id="cl">完成</button></div>`);
  let pv = 0;
  m.querySelectorAll('[data-v]').forEach(r => r.oninput = () => {
    const k = r.dataset.v; S.vol[k] = r.value / 100; r.style.setProperty('--p', r.value + '%'); m.querySelector('#v_' + k).textContent = r.value; applyVolume(); save();
    if (k !== 'music' && Date.now() - pv > 180) { pv = Date.now(); preview(); }
  });
  m.querySelectorAll('[data-s]').forEach(b => b.onclick = () => {
    const k = b.dataset.s; S[k] = !S[k]; save();
    if (k === 'muted') setMuted(S.muted);
    if (k === 'vib' && S.vib && navigator.vibrate) try { navigator.vibrate(12); } catch (e) { /* 忽略 */ }
    b.setAttribute('aria-checked', S[k]); b.querySelector('.tg').classList.toggle('on', S[k]);
    document.dispatchEvent(new Event('orbita:settings'));
  });
  m.querySelectorAll('[data-fx]').forEach(b => b.onclick = () => { S.fx = b.dataset.fx; save(); m.querySelectorAll('[data-fx]').forEach(x => x.classList.toggle('on', x === b)); });
  m.querySelector('#cl').onclick = back;
}

/* ---------- 内测数据面板 ---------- */
const pct = (a, b) => b ? (a / b * 100).toFixed(0) + '%' : '—';
export function dataUI() {
  const d = summary();
  const rows = Object.entries(PLACEMENTS).map(([k, n]) => { const p = d.per[k]; return `<tr><td>${n}</td><td class="r">${p.offer}</td><td class="r">${p.click}</td><td class="r">${p.done}</td><td class="r">${pct(p.click, p.offer)}</td><td class="r">${pct(p.done, p.click)}</td></tr>`; }).join('');
  const m = modal(`<h2>内测数据</h2><p class="sub">本机实测数据 · 设备 ${esc(d.id)} · 首次打开 ${esc(d.first)} · 来源 ${d.from === 'challenge' ? '挑战链接' : '直接打开'}</p>
  <div class="kv kv4"><div><b>${d.activeDays}</b><span>活跃天数</span></div><div><b>${d.sessions}</b><span>打开次数</span></div><div><b>${d.games}</b><span>局数</span></div><div><b>${d.playMin.toFixed(1)}</b><span>游玩分钟</span></div></div>
  <div class="kv kv4" style="margin-top:6px"><div><b>${d.avgGameSec.toFixed(0)}s</b><span>平均单局</span></div><div><b>${d.d1 ? '是' : '否'}</b><span>次日回访</span></div><div><b>${d.shares}</b><span>分享</span></div><div><b>${d.tutDone ? '完成' : d.tutSkip ? '跳过' : '—'}</b><span>教程</span></div></div>
  <h4 class="h4">激励广告（机会 → 点击观看 → 完整看完）</h4>
  <div class="scroll"><table class="tb"><thead><tr><th>点位</th><th class="r">机会</th><th class="r">观看</th><th class="r">完成</th><th class="r">参与率</th><th class="r">完成率</th></tr></thead><tbody>${rows}
  <tr class="sum"><td>合计</td><td class="r">${d.offers}</td><td class="r">${d.clicks}</td><td class="r">${d.done}</td><td class="r">${pct(d.clicks, d.offers)}</td><td class="r">${pct(d.done, d.clicks)}</td></tr></tbody></table></div>
  <p class="foot" style="text-align:left">收益测算（假设）：按激励视频 eCPM ¥${ECPM_ASSUMED} 计，本机累计约 ¥${(d.done * ECPM_ASSUMED / 1000).toFixed(2)}。仅为测算，实际以广告平台结算为准。</p>
  <p class="foot" style="text-align:left">内测方法：请每位测试者在这里导出数据，用仓库中的 tools/aggregate.html 汇总成留存、时长、广告参与率与完成率等指标。</p>
  <div class="acts"><div class="acts2"><button class="btn pri" id="dCopy">复制数据</button><button class="btn gho" id="dDl">下载 JSON</button></div><button class="lnk" id="dClr">清空本机数据</button><button class="btn gho" id="cl">返回</button></div>`);
  m.querySelector('#cl').onclick = menuUI;
  m.querySelector('#dCopy').onclick = async () => { try { await navigator.clipboard.writeText(exportJSON()); toast('已复制，粘贴发给统计负责人即可'); } catch (e) { toast('浏览器不允许复制，请改用下载'); } };
  m.querySelector('#dDl').onclick = () => { try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([exportJSON()], { type: 'application/json' })); a.download = `orbita-${d.id}-${TODAY}.json`; document.body.appendChild(a); a.click(); a.remove(); toast('已开始下载'); } catch (e) { toast('当前环境不支持下载，请改用复制'); } };
  m.querySelector('#dClr').onclick = e => { if (e.target.dataset.ok) { clearMetrics(); toast('已清空'); dataUI(); } else { e.target.dataset.ok = 1; e.target.textContent = '再点一次确认清空（不可恢复）'; } };
}

/* ---------- 主页导览：第一局结束回到主页后，逐项聚光介绍功能 ---------- */
function tourSteps() {
  const cheap = SKINS.filter(k => k.cost && !owned(k)).sort((a, b) => a.cost - b.cost)[0];
  const skinLine = cheap ? (S.dust >= cheap.cost ? `你现在有 ${fmt(S.dust)} 光尘，已经够买「${cheap.name}」（${cheap.cost}）了。` : `你现在有 ${fmt(S.dust)} 光尘，「${cheap.name}」需要 ${cheap.cost}。`) : '可购买的星核你都已拥有。';
  return [
    { sel: '.top .pill.num', t: '光尘', b: '这里的货币。每局收集的光尘都会存进来，用来购买星核（皮肤），或在失败时花 120 光尘复活。' },
    { sel: '#hStreak', t: '每日签到', b: '每天第一次打开领取光尘，连签 7 天领 200；连签 3 天解锁「紫曜」星核。也可以看广告领双倍，完全自愿。' },
    { sel: '#seg', t: '三种模式', b: '<div class="tt"><b>经典</b><span>无尽轨道，AI 导演按你的水平调节难度，还会安排星象事件。冲最高分。</span><b>疾光</b><span>60 秒冲刺。撞到光障不会结束，只扣 6 秒；光尘掉落翻倍，适合刷光尘。</span><b>禅境</b><span>没有光障，只有光尘和旋律，不会失败。适合放松，光尘收益减半。</span></div>' },
    { sel: '#diffs', t: '四档难度', b: '轻松 → 标准 → 困难 → 极限，速度从 ×0.82 到 ×1.4，得分倍率从 ×0.8 到 ×1.7。「极限」在经典模式拿到 200 分后解锁。' },
    { sel: '#dailyBtn', t: '今日星图', b: '全服每天同一张图，固定标准难度。你今日最佳的幽灵会与你同场；打完可以生成挑战链接，好友打开就和你的幽灵比赛。' },
    { sel: '#passBtn', t: '通行证', b: '每局都会获得经验，30 级里有光尘、新拖尾和限定星核。每 14 天一个赛季，赛季结束重新开始。' },
    { sel: '#taskBtn', t: '每日任务', b: '每天 3 个小目标（局数、光尘、共鸣），完成后来这里领取光尘和经验。有红点就说明有奖励没领。' },
    { sel: '#colBtn', t: '收藏：星核、拖尾、成就', b: `星核就是光的颜色，整个界面会跟着变色：可以用光尘购买，也可以通过签到、通行证或观看广告解锁。${skinLine} 拖尾随通行证解锁，另有 14 项成就。` },
    { sel: '#season', t: '赛季', b: `现在是「${esc(SEASON.n)}」：${esc(SEASON.d)}。每 14 天换一次规则，比如「逆行季」整个星盘会逆时针转。` },
    { sel: '#menuBtn', t: '菜单', b: '设置（音乐、音效、震动、画质）、重温教程和本导览、AI 变现调度日志、内测数据都在这里。旁边的按钮是一键静音。' },
    { sel: '#playBtn', t: '准备好了', b: '选好模式和难度，就从这里开始。', last: true }
  ];
}
export function tourUI(i) {
  const steps = tourSteps().filter(s => { const e = $(s.sel); return e && e.getBoundingClientRect().width > 0; });
  if (i >= steps.length) { endTour(true); return; }
  const st = steps[i], r = $(st.sel).getBoundingClientRect(), pad = 8;
  let el = $('#tour');
  if (!el) {
    el = document.createElement('div'); el.id = 'tour'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '主页导览');
    el.innerHTML = '<div class="spot"></div><div class="tcard"><div class="steps2"></div><h3></h3><div class="tb2"></div><div class="tacts"><button class="lnk" id="tSkip">跳过导览</button><button class="btn pri" id="tNext">下一步</button></div></div>';
    document.body.appendChild(el);
    el.addEventListener('pointerdown', e => e.stopPropagation());
    addEventListener('keydown', tourKey);
  }
  const spot = el.querySelector('.spot');
  Object.assign(spot.style, { left: r.left - pad + 'px', top: r.top - pad + 'px', width: r.width + pad * 2 + 'px', height: r.height + pad * 2 + 'px', borderRadius: Math.min(28, (r.height + pad * 2) / 2) + 'px' });
  const card = el.querySelector('.tcard');
  card.querySelector('.steps2').innerHTML = steps.map((_, k) => `<i class="${k < i ? 'd' : k === i ? 'c' : ''}"></i>`).join('');
  card.querySelector('h3').textContent = st.t;
  card.querySelector('.tb2').innerHTML = st.b;
  const nx = card.querySelector('#tNext'); nx.textContent = st.last ? '开始游戏' : `下一步 · ${i + 1}/${steps.length}`;
  card.classList.remove('in'); void card.offsetWidth; card.classList.add('in');
  // 卡片放在目标的上方或下方，水平方向尽量对齐目标并留在屏幕内
  requestAnimationFrame(() => {
    const W = innerWidth, H = innerHeight, cw = card.offsetWidth, ch = card.offsetHeight, below = r.top + r.height / 2 < H / 2;
    let top = below ? r.bottom + pad + 16 : r.top - pad - 16 - ch;
    top = Math.max(12, Math.min(H - ch - 12, top));
    const left = Math.max(12, Math.min(W - cw - 12, r.left + r.width / 2 - cw / 2));
    Object.assign(card.style, { top: top + 'px', left: left + 'px' });
  });
  nx.onclick = () => { tone(note(6 + i % 5), .25, 'sine', .05); st.last ? endTour(true, true) : tourUI(i + 1); };
  el.querySelector('#tSkip').onclick = () => { track('tour_skip', { step: i }); endTour(false); };
  el.dataset.i = i;
}
function tourKey(e) {
  const el = $('#tour'); if (!el) return;
  if (e.code === 'Escape') { endTour(false); e.preventDefault(); }
  else if (e.code === 'Enter' || e.code === 'ArrowRight' || e.code === 'Space') { e.preventDefault(); e.stopPropagation(); el.querySelector('#tNext').click(); }
}
function endTour(done, play) {
  const el = $('#tour'); if (el) el.remove(); removeEventListener('keydown', tourKey);
  if (!S.tour) { S.tour = true; save(); }
  if (done) track('tour_done');
  if (play) { audio(); start(S.sel); }
}
