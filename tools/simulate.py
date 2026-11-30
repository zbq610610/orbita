#!/usr/bin/env python3
"""仿真实验：用游戏的真实引擎，让三种水平的模拟玩家各玩 N 局，对比「AI 导演（动态难度）」与「传统线性难度」。
另做一项广告策略推演：同样连续 30 局，对比「每次失败都推广告复活」与「AI 变现调度」的实际弹出次数。

模拟玩家模型（假设，非真人）：
  - 看到当前轨道前方光障进入「计划窗口」后，经过一段反应时间（正态分布）再切轨；
  - 有一定概率走神漏看（lapse）；目标轨道近处有光障时会等一下再切；
  - 有一定概率主动切轨去收集另一条轨道上的光尘（greed）。
用法：python3 -m http.server 8765 &   python3 tools/simulate.py   → docs/data/sim.json
"""
import asyncio, json, pathlib, statistics as st, os, sys
from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = os.environ.get('ORBITA_URL', 'http://localhost:8765/') + '#sim'
PLAYERS = int(os.environ.get('SIM_PLAYERS', '8'))   # 每种水平的模拟玩家数
GAMES = int(os.environ.get('SIM_GAMES', '10'))       # 每位玩家连续玩的局数（AI 导演跨局学习）
SKILLS = {
    'novice': {'name': '新手', 'lead': .38, 'sd': .13, 'lapse': .06, 'greed': .2, 'min': .18},
    'mid':    {'name': '普通', 'lead': .28, 'sd': .08, 'lapse': .03, 'greed': .4, 'min': .15},
    'expert': {'name': '高手', 'lead': .20, 'sd': .045, 'lapse': .012, 'greed': .6, 'min': .12},
}
CAP = 180  # 单局上限 180 秒（视为「长时间没有挑战」）

# 模拟玩家：看到前方 2 秒内的光障后，计划在「距光障 lead 秒」时切轨，时机有正态误差 sd；
# 有 lapse 概率走神漏看；切轨时目标轨道近处有光障会稍等；有 greed 概率去追另一轨的光尘。
JS_RUN = r'''async ([P, dda, players, games, cap]) => {
  const { G, D, S, start, update, switchRing, learnSkill } = __o;
  S.tut = true; S.diff = 'normal';
  const gauss = () => { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  const out = [];
  for (let pl = 0; pl < players; pl++) {
    S.skill = .35;
    for (let gi = 0; gi < games; gi++) {
      start('classic'); G.sim = true; G.ddaOff = !dda;
      const dt = 1 / 60, handled = new Set(); let sched = null, waits = 0;
      const danger = (ring, a0, a1) => G.objs.some(o => o.k === 'bar' && !o.hit && o.ring === ring && o.a1 + .03 > a0 && o.a0 - .03 < a1);
      while (G.mode === 'play' && G.t < cap) {
        const th = G.theta, om = G.omega;
        if (sched !== null && G.t >= sched) {
          if (danger(1 - G.to, th - .03, th + om * .15) && waits < 5) { sched = G.t + .06; waits++; }
          else { switchRing(); sched = null; waits = 0; }
        }
        if (sched === null) {
          let b = null;
          for (const o of G.objs) if (o.k === 'bar' && !o.hit && o.ring === G.to && o.a1 > th && (!b || o.a0 < b.a0)) b = o;
          const tti = b ? (b.a0 - th) / om : 99;
          if (b && tti < 2 && !handled.has(b)) {
            handled.add(b);
            if (Math.random() > P.lapse) sched = G.t + Math.max(P.min, tti - P.lead + gauss() * P.sd);
          } else if (tti > 1.2) {
            let m = null;
            for (const o of G.objs) if (o.k === 'mote' && !o.got && o.ring !== G.to && o.a > th && (o.a - th) / om < .8 && (!m || o.a < m.a)) m = o;
            if (m && !handled.has(m)) { handled.add(m); if (Math.random() < P.greed && !danger(1 - G.to, th, th + om * 1.4)) sched = G.t + Math.max(P.min, (m.a - th) / om - P.lead + gauss() * P.sd); }
          }
        }
        update(dt);
      }
      const ser = G.series.length ? G.series : [D.T];
      out.push({ player: pl, game: gi, t: +G.t.toFixed(2), score: G.score, capped: G.t >= cap, meanT: ser.reduce((a, b) => a + b, 0) / ser.length, skill: S.skill });
      learnSkill();
      G.mode = 'idle'; G.sim = false;
    }
  }
  return out;
}'''

def summarize(runs):
    ts = [r['t'] for r in runs]
    q = st.quantiles(ts, n=4) if len(ts) > 3 else [min(ts), st.median(ts), max(ts)]
    return {'n': len(ts), 'median_t': st.median(ts), 'p25_t': q[0], 'p75_t': q[2], 'early_death': sum(t < 20 for t in ts) / len(ts),
            'capped': sum(r['capped'] for r in runs) / len(ts), 'in_band': sum(30 <= t <= 150 for t in ts) / len(ts),
            'median_score': st.median([r['score'] for r in runs]), 'meanT': st.mean([r['meanT'] for r in runs])}

JS_MON = r'''async ([persona]) => {
  const m = await import('./src/ai/monetizer.js');
  const { S } = __o;
  S.mon = null; S.games = 0; S.dust = 0; m.resetSession();
  let offers = 0, shown = [];
  for (let i = 0; i < 30; i++) {
    const score = 40 + Math.round(Math.random() * 120), t = 15 + Math.random() * 70, best = 160;
    const d = m.decideRevive({ score, best, t, det: false, dust: S.dust });
    const ad = d.action === 'ad' || d.action === 'both';
    if (ad) { offers++; const acc = persona === 'likes' ? true : false; m.feedback(d, acc); if (acc) m.impression(); }
    else m.feedback(d, false);
    shown.push(ad ? 1 : 0); S.games++;
  }
  return { offers, shown, log: S.mon.log.slice(0, 6).map(l => l.reason) };
}'''

async def main():
    res = {'model': SKILLS, 'players': PLAYERS, 'games': GAMES, 'cap': CAP, 'cells': {}, 'note': '模拟玩家为行为模型（假设），非真人数据；用于验证机制方向与发现设计问题'}
    async with async_playwright() as p:
        kw = {'executable_path': '/usr/bin/google-chrome'} if pathlib.Path('/usr/bin/google-chrome').exists() else {}
        b = await p.chromium.launch(args=['--no-sandbox'], **kw)
        async def page():
            pg = await b.new_page(viewport={'width': 390, 'height': 844})
            await pg.goto(URL); await pg.wait_for_timeout(800)
            await pg.evaluate("document.querySelector('#layer').innerHTML=''")
            return pg
        async def cell(sk, P, dda):
            pg = await page()
            runs = await pg.evaluate(JS_RUN, [P, dda, PLAYERS, GAMES, CAP])
            await pg.close()
            key = f'{sk}_{"dda" if dda else "fixed"}'
            res['cells'][key] = {'all': summarize(runs), 'adapted': summarize([r for r in runs if r['game'] >= 4]),
                                 'final_skill': st.mean([r['skill'] for r in runs if r['game'] == GAMES - 1])}
            c = res['cells'][key]['adapted']
            print(P['name'], 'AI导演' if dda else '线性难度', '第5局起', {k: round(v, 3) for k, v in c.items()}, 'skill', round(res['cells'][key]['final_skill'], 2), flush=True)
        await asyncio.gather(*[cell(sk, P, dda) for sk, P in SKILLS.items() for dda in (True, False)])
        pg = await page()
        res['monetizer'] = {}
        for persona in ('likes', 'dislikes'):
            r = await pg.evaluate(JS_MON, [persona])
            res['monetizer'][persona] = r
            print('广告推演', persona, r['offers'], ''.join(map(str, r['shown'])))
        await b.close()
    out = ROOT / 'docs/data/sim.json'; out.write_text(json.dumps(res, ensure_ascii=False, indent=1), encoding='utf-8')
    print('已写入', out.relative_to(ROOT))

asyncio.run(main())
