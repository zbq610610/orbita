// 渲染：星盘、轨道、光障、道具、幽灵、拖尾、粒子、子弹时间聚光
import { G, D, S, TAU, SEASON, view, theme, hexA } from './core.js';
import { fx, lethal } from './game.js';

const cv = document.getElementById('c'), ctx = cv.getContext('2d');
const stars = Array.from({ length: 150 }, () => ({ a: Math.random() * TAU, r: Math.sqrt(Math.random()), s: Math.random() * 1.2 + .3, p: Math.random() * 6 }));
let zoom = 1, btA = 0, ghostIdle = [], shiftX = 0;
let MIR = !!SEASON.mirror;
let LOW = false;

export function resize() {
  const v = view; v.DPR = Math.min(2, devicePixelRatio || 1); v.W = innerWidth; v.H = innerHeight;
  cv.width = v.W * v.DPR; cv.height = v.H * v.DPR; ctx.setTransform(v.DPR, 0, 0, v.DPR, 0, 0);
  v.cx = v.W / 2; v.cy = v.H * .47; v.base = Math.min(v.W * .5, v.H * .34); v.R = [v.base * .56, v.base * .8]; v.gap = v.R[1] - v.R[0];
}
const mx = x => MIR ? 2 * view.cx - x : x;
function visA(a) { const d = a - G.theta; return d > 0 ? Math.min(1, Math.max(0, (5.3 - d) / .8)) : Math.max(0, 1 + d / .8); }

export function draw(dt, playing) {
  const { W, H, cx, cy, base, R, gap } = view, A = theme.acc;
  LOW = S.fx === 'low'; MIR = !!(playing && G.season ? G.season : SEASON).mirror;
  ctx.save();
  const sh = fx.shake; if (sh) ctx.translate((Math.random() - .5) * sh, (Math.random() - .5) * sh);
  const land = !playing && W > H && H <= 560, zt = playing ? 1 : land ? .72 : (W > H ? .64 : .78); zoom += (zt - zoom) * Math.min(1, dt * 5);
  const st = land ? (W - 380 - 28) / 2 + 18 - cx : 0; shiftX += (st - shiftX) * Math.min(1, dt * 5);
  const bg = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(W, H) * .75);
  bg.addColorStop(0, '#0e211d'); bg.addColorStop(.55, '#07120f'); bg.addColorStop(1, '#030807');
  ctx.fillStyle = bg; ctx.fillRect(-20, -20, W + 40, H + 40);
  const now = performance.now() / 1000, live = G.mode === 'play' || G.mode === 'dying' || G.mode === 'paused';
  if (live && G.fever > 0) { ctx.fillStyle = hexA(A, .07 + .04 * Math.sin(now * 8)); ctx.fillRect(-20, -20, W + 40, H + 40); }
  if (live && G.slw > 0) { ctx.fillStyle = 'rgba(140,200,255,.06)'; ctx.fillRect(-20, -20, W + 40, H + 40); }
  const rot = G.theta * .04 * (MIR ? -1 : 1);
  for (let si = 0; si < stars.length; si += LOW ? 3 : 1) { const s = stars[si]; const a = s.a + rot * (G.fever > 0 ? 3 : 1), rr = s.r * Math.max(W, H) * .86; ctx.globalAlpha = .25 + .25 * Math.sin(now * s.s + s.p); ctx.fillStyle = '#cfe3dc'; ctx.fillRect(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, s.s, s.s); }
  ctx.globalAlpha = 1;
  ctx.save(); ctx.translate(cx + shiftX, cy); ctx.scale(zoom, zoom); ctx.translate(-cx, -cy);
  // 星盘刻度
  const RD = base * 1.02; ctx.strokeStyle = 'rgba(232,240,236,.16)'; ctx.lineWidth = 1;
  for (let i = 0; i < 120; i++) { const a = i / 120 * TAU - rot * 2, l = i % 10 === 0 ? 10 : i % 5 === 0 ? 6 : 3; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * RD, cy + Math.sin(a) * RD); ctx.lineTo(cx + Math.cos(a) * (RD + l), cy + Math.sin(a) * (RD + l)); ctx.stroke(); }
  ctx.beginPath(); ctx.arc(cx, cy, RD - 6, 0, TAU); ctx.strokeStyle = 'rgba(232,240,236,.06)'; ctx.stroke();
  for (let i = 0; i < 2; i++) { ctx.beginPath(); ctx.arc(cx, cy, R[i], 0, TAU); ctx.strokeStyle = live && G.fever > 0 ? hexA(A, .45) : live && G.to === i ? hexA(A, .28) : 'rgba(232,240,236,.12)'; ctx.lineWidth = G.fever > 0 ? 1.5 : 1; ctx.stroke(); }
  // 星核
  const cr = base * .38, cg = ctx.createRadialGradient(cx, cy - cr * .3, 0, cx, cy, cr);
  cg.addColorStop(0, hexA(A, G.fever > 0 ? .3 : .16)); cg.addColorStop(1, hexA(A, .02));
  ctx.beginPath(); ctx.arc(cx, cy, cr, 0, TAU); ctx.fillStyle = cg; ctx.fill(); ctx.strokeStyle = hexA(A, .3); ctx.stroke();
  if (live) {
    ctx.lineCap = 'round'; ctx.lineWidth = 2;
    if (G.kind === 'rush') { ctx.beginPath(); ctx.arc(cx, cy, cr + 7, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, G.timeLeft / 60)); ctx.strokeStyle = G.timeLeft < 10 ? '#ff7a55' : hexA(A, .6); ctx.stroke(); }
    else if (!G.tut && G.kind !== 'zen') { ctx.beginPath(); ctx.arc(cx, cy, cr + 7, -Math.PI / 2, -Math.PI / 2 + TAU * D.T); ctx.strokeStyle = hexA(A, .55); ctx.stroke(); }
    ctx.fillStyle = '#eef5f1'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `200 ${Math.round(cr * .62)}px Sora,system-ui`; ctx.fillText(G.score, cx, cy - cr * .06);
    ctx.font = `400 ${Math.max(11, Math.round(cr * .13))}px Sora,system-ui`;
    let sub, hl = false;
    if (G.fever > 0) { sub = `流光 ${G.fever.toFixed(1)}s`; hl = true; }
    else if (G.kind === 'rush') { sub = `${G.timeLeft.toFixed(1)} 秒`; hl = G.timeLeft < 10; }
    else if (G.combo >= 5) { sub = `共鸣 ×${1 + Math.min(4, G.combo / 5 | 0)} · ${G.combo}`; hl = true; }
    else if (G.ghost && G.ghost.score) sub = `对手 ${G.ghost.score}`;
    else sub = `◆ ${G.dust}`;
    ctx.fillStyle = hl ? A : 'rgba(232,240,236,.45)'; ctx.fillText(sub, cx, cy + cr * .42);
    // 世界层（逆行季整体镜像）
    ctx.save(); if (MIR) { ctx.translate(2 * cx, 0); ctx.scale(-1, 1); }
    drawObjs(now); drawGhost(now); drawPlayer(now);
    ctx.globalCompositeOperation = 'lighter';
    for (const p of fx.parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= .96; p.vy *= .96; p.life -= dt / p.d; ctx.globalAlpha = Math.max(0, p.life); ctx.fillStyle = p.col; ctx.beginPath(); ctx.arc(p.x, p.y, p.s, 0, TAU); ctx.fill(); }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    ctx.restore();
    fx.parts = fx.parts.filter(p => p.life > 0);
    for (const f of fx.floats) { f.life -= dt * .9; f.y -= dt * 22; ctx.globalAlpha = Math.max(0, f.life); ctx.fillStyle = A; ctx.font = '500 13px Sora,system-ui'; ctx.textAlign = 'center'; ctx.fillText(f.t, mx(f.x), f.y); }
    fx.floats = fx.floats.filter(f => f.life > 0); ctx.globalAlpha = 1;
    if (G.ghost) drawGhostMark();
  } else {
    const a = now * .9 - 1.57, tr = R[0] + (R[1] - R[0]) * (.5 + .5 * Math.tanh(Math.sin(now * .7) * 6));
    ghostIdle.push({ x: mx(cx + Math.cos(a) * tr), y: cy + Math.sin(a) * tr, a }); if (ghostIdle.length > 30) ghostIdle.shift();
    drawTrail(ghostIdle, 1, now);
    fx.parts = [];
  }
  ctx.restore();
  const vg = ctx.createRadialGradient(cx, cy, Math.min(W, H) * .35, cx, cy, Math.max(W, H) * .8);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.55)'); ctx.fillStyle = vg; ctx.fillRect(-20, -20, W + 40, H + 40);
  // 子弹时间聚光（教程）
  btA += ((G.bullet && G.mode === 'play' ? 1 : 0) - btA) * Math.min(1, dt * 7);
  if (btA > .01 && fx.trail.length) {
    const h = fx.trail[fx.trail.length - 1], hx = mx(h.x);
    ctx.fillStyle = `rgba(2,6,5,${.62 * btA})`; ctx.beginPath(); ctx.rect(-20, -20, W + 40, H + 40); ctx.arc(hx, h.y, gap * 1.7, 0, TAU, true); ctx.fill();
    for (let i = 0; i < 2; i++) { const k = (now * .9 + i * .5) % 1; ctx.strokeStyle = hexA(A, (1 - k) * .8 * btA); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(hx, h.y, 12 + k * gap * 1.2, 0, TAU); ctx.stroke(); }
    const ox = hx + Math.cos(G.theta) * gap * 1.15 * (MIR ? -1 : 1), oy = h.y + Math.sin(G.theta) * gap * 1.15;
    ctx.globalAlpha = btA; ctx.fillStyle = '#eef5f1'; ctx.font = '300 15px Sora,"PingFang SC",system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('轻触', ox, oy); ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function glyph(k, x, y, now) {
  ctx.save(); ctx.translate(x, y); ctx.lineWidth = 1.6; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.shadowColor = theme.acc; ctx.shadowBlur = LOW ? 0 : 14;
  ctx.strokeStyle = hexA(theme.acc, .55); ctx.beginPath(); ctx.arc(0, 0, 12 + Math.sin(now * 4) * 1.2, 0, TAU); ctx.stroke();
  if (MIR) ctx.scale(-1, 1);
  ctx.rotate(Math.sin(now * 2) * .15); ctx.strokeStyle = '#fff'; ctx.beginPath();
  if (k === 'shd') { ctx.moveTo(0, -6); ctx.lineTo(5, -3.5); ctx.lineTo(4, 3); ctx.lineTo(0, 6); ctx.lineTo(-4, 3); ctx.lineTo(-5, -3.5); ctx.closePath(); }
  else if (k === 'mag') { ctx.arc(0, 0, 4.5, Math.PI, 0); ctx.moveTo(-4.5, 0); ctx.lineTo(-4.5, 5.5); ctx.moveTo(4.5, 0); ctx.lineTo(4.5, 5.5); }
  else { ctx.moveTo(-4, -6); ctx.lineTo(4, -6); ctx.lineTo(-4, 6); ctx.lineTo(4, 6); ctx.closePath(); }
  ctx.stroke(); ctx.restore();
}
function drawObjs(now) {
  const { cx, cy, R, gap } = view, A = theme.acc;
  for (const o of G.objs) {
    if (o.k === 'bar') {
      const al = Math.min(visA(o.a0), visA(o.a1)); if (al <= 0) continue;
      const lw = gap * .2; ctx.lineCap = 'round';
      if (o.per && !o.hit && !lethal(o)) {
        const ph = ((G.t + o.ph) % o.per) / o.per, warn = ph > .82;
        ctx.globalAlpha = al * (warn ? (.35 + .5 * (Math.sin(now * 40) > 0)) : .35); ctx.setLineDash([3, 7]); ctx.lineWidth = 2; ctx.strokeStyle = '#f3ede2';
        ctx.beginPath(); ctx.arc(cx, cy, R[o.ring], o.a0, o.a1); ctx.stroke(); ctx.setLineDash([]); continue;
      }
      if (o.v) { ctx.globalCompositeOperation = 'lighter'; for (let i = 1; i < 6; i++) { ctx.globalAlpha = al * .08 * (6 - i); ctx.lineWidth = lw * .5; ctx.strokeStyle = '#f3ede2'; ctx.beginPath(); ctx.arc(cx, cy, R[o.ring], o.a0 - i * .05, o.a0 - i * .05 + .04); ctx.stroke(); } ctx.globalCompositeOperation = 'source-over'; }
      ctx.globalAlpha = al * (o.hit ? .2 : 1); ctx.beginPath(); ctx.arc(cx, cy, R[o.ring], o.a0, o.a1); ctx.lineWidth = lw; ctx.strokeStyle = '#f3ede2'; ctx.shadowColor = 'rgba(243,237,226,.55)'; ctx.shadowBlur = LOW ? 0 : 12; ctx.stroke(); ctx.shadowBlur = 0;
      ctx.lineWidth = lw - 5; ctx.strokeStyle = o.per ? '#e8c9b0' : o.v ? '#c9d4e6' : '#cfc5b4'; ctx.stroke();
    } else if (!o.got) {
      const al = visA(o.a); if (al <= 0) continue; ctx.globalAlpha = al;
      const x = cx + Math.cos(o.a) * R[o.ring], y = cy + Math.sin(o.a) * R[o.ring];
      if (o.k !== 'mote') glyph(o.k, x, y, now);
      else { const s = (o.gold ? 7 : 4) + Math.sin(now * 3 + o.ph) * .8; ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 4 + (o.gold ? now : 0)); ctx.fillStyle = o.gold ? '#fff' : A; ctx.shadowColor = A; ctx.shadowBlur = LOW ? 0 : o.gold ? 18 : 10; ctx.fillRect(-s / 2, -s / 2, s, s); ctx.restore(); }
    }
  }
  ctx.globalAlpha = 1; ctx.shadowBlur = 0;
}
function drawTrail(tr, alpha, now, style = S.trail) {
  if (tr.length < 2) return;
  const A = theme.acc; ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
  const wide = style === 'comet' ? 2.4 : 1;
  if (style === 'helix') {
    for (const sg of [1, -1]) for (let i = 1; i < tr.length; i++) { const k = i / tr.length, o1 = Math.sin(i * .7 + now * 10) * 5 * k * sg, o0 = Math.sin((i - 1) * .7 + now * 10) * 5 * k * sg; ctx.strokeStyle = hexA(A, k * .7 * alpha); ctx.lineWidth = k * 2; ctx.beginPath(); ctx.moveTo(tr[i - 1].x, tr[i - 1].y + o0); ctx.lineTo(tr[i].x, tr[i].y + o1); ctx.stroke(); }
  } else {
    for (let i = 1; i < tr.length; i++) { const k = i / tr.length; ctx.strokeStyle = hexA(A, k * .6 * alpha); ctx.lineWidth = k * 5 * wide; ctx.beginPath(); ctx.moveTo(tr[i - 1].x, tr[i - 1].y); ctx.lineTo(tr[i].x, tr[i].y); ctx.stroke(); }
  }
  if (style === 'spark') for (let i = 0; i < tr.length; i += 3) { const p = tr[i], k = i / tr.length; ctx.fillStyle = hexA('#ffffff', k * .8 * alpha * (Math.sin(now * 20 + i) > 0 ? 1 : .3)); ctx.fillRect(p.x + Math.sin(i * 12.9) * 6, p.y + Math.cos(i * 7.3) * 6, 1.6, 1.6); }
  const h = tr[tr.length - 1], rg = 22 * (style === 'comet' ? 1.4 : 1), g = ctx.createRadialGradient(h.x, h.y, 0, h.x, h.y, rg);
  g.addColorStop(0, hexA(A, .9 * alpha)); g.addColorStop(.25, hexA(A, .35 * alpha)); g.addColorStop(1, hexA(A, 0));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(h.x, h.y, rg, 0, TAU); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(h.x, h.y, 3.6, 0, TAU); ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
}
function drawPlayer(now) {
  const tr = fx.trail; if (G.mode === 'dying' || !tr.length) return;
  const blink = G.inv > 0 && G.fever <= 0 && Math.floor(G.inv * 12) % 2; drawTrail(tr, blink ? .3 : 1, now);
  const h = tr[tr.length - 1], A = theme.acc;
  if (G.shield) { ctx.strokeStyle = hexA(A, .7); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(h.x, h.y, 12, 0, TAU); ctx.stroke(); }
  if (G.mag > 0) { ctx.save(); ctx.setLineDash([2, 6]); ctx.lineDashOffset = -now * 20; ctx.strokeStyle = hexA(A, .45 * Math.min(1, G.mag)); ctx.beginPath(); ctx.arc(h.x, h.y, view.gap * .9, 0, TAU); ctx.stroke(); ctx.restore(); }
  if (G.fever > 0) { ctx.globalCompositeOperation = 'lighter'; const g = ctx.createRadialGradient(h.x, h.y, 0, h.x, h.y, 46); g.addColorStop(0, hexA(A, .5)); g.addColorStop(1, hexA(A, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(h.x, h.y, 46, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; }
}
function drawGhost() {
  if (!G.ghost || !G.gs || !G.gs.alive || G.gtrail.length < 2) return;
  const tr = G.gtrail; ctx.lineCap = 'round';
  for (let i = 1; i < tr.length; i++) { const k = i / tr.length; ctx.strokeStyle = `rgba(232,240,236,${k * .28})`; ctx.lineWidth = k * 3; ctx.beginPath(); ctx.moveTo(tr[i - 1][0], tr[i - 1][1]); ctx.lineTo(tr[i][0], tr[i][1]); ctx.stroke(); }
  const h = tr[tr.length - 1], now = performance.now() / 1000, same = G.gs.ring === G.to && G.gs.tw >= 1;
  // 与玩家同轨时，幽灵以一圈缓慢旋转的虚线光环出现，避免与玩家重叠看不见
  ctx.save(); ctx.setLineDash([3, 4]); ctx.lineDashOffset = now * 12; ctx.strokeStyle = `rgba(232,240,236,${same ? .55 : .35})`; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(h[0], h[1], same ? 15 : 9, 0, TAU); ctx.stroke(); ctx.restore();
  if (!same) { ctx.fillStyle = 'rgba(232,240,236,.7)'; ctx.beginPath(); ctx.arc(h[0], h[1], 3.4, 0, TAU); ctx.fill(); }
}
function drawGhostMark() {
  // 对手倒下处：在其轨道上留下一枚刻印，随世界后退淡出
  const gh = G.ghost, a = G.theta0 + gh.end * .005, al = visA(a); if (al <= 0) return;
  const ring = gh.sw.filter(v => v <= gh.end).length % 2, { cx, cy, R } = view;
  const x = mx(cx + Math.cos(a) * R[ring]), y = cy + Math.sin(a) * R[ring];
  ctx.globalAlpha = al * .8; ctx.strokeStyle = '#eef5f1'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(x - 5, y - 5); ctx.lineTo(x + 5, y + 5); ctx.moveTo(x + 5, y - 5); ctx.lineTo(x - 5, y + 5); ctx.stroke();
  ctx.font = '400 11px Sora,"PingFang SC",system-ui'; ctx.fillStyle = 'rgba(232,240,236,.7)'; ctx.textAlign = 'center'; ctx.fillText(gh.self ? '今日最佳止步于此' : '对手止步于此', x, y - 14); ctx.globalAlpha = 1;
}
