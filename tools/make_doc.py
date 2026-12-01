#!/usr/bin/env python3
"""生成《作品说明书》HTML，并用 Chrome 打印为 PDF。
用法：python3 tools/make_doc.py        （需要 playwright；若 docs/data/playtest.json 存在，会自动写入内测数据）"""
import json, pathlib, datetime, html, asyncio, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'docs' / 'submission'; OUT.mkdir(parents=True, exist_ok=True)
qa = json.loads((ROOT / 'docs/data/qa.json').read_text(encoding='utf-8'))
pt_path = ROOT / 'docs/data/playtest.json'
pt = json.loads(pt_path.read_text(encoding='utf-8')) if pt_path.exists() else None
sim_path = ROOT / 'docs/data/sim.json'
sim = json.loads(sim_path.read_text(encoding='utf-8')) if sim_path.exists() else None
E = html.escape
today = datetime.date.today().isoformat()
import os
AUTHOR = os.environ.get('AUTHOR', 'Youyang Shang')  # 作者署名，打包时可覆盖

def pct(v): return '—' if v is None else f'{v * 100:.1f}%'

# ---------- 内测数据 ----------
if pt:
    a = pt['ads']
    rows = ''.join(f'<tr><td>{n}</td><td class="r">{a["per"][k]["offer"]}</td><td class="r">{a["per"][k]["click"]}</td><td class="r">{a["per"][k]["done"]}</td></tr>'
                   for k, n in [('revive', '失败复活'), ('double', '结算翻倍'), ('sign', '签到翻倍'), ('pass', '通行证经验'), ('skin', '鎏金星核')])
    playtest = f'''<p class="tag real">实测 · 来源：{E(pt["source"])} · 周期 {E(pt["period"])}</p>
<table><tbody>
<tr><td>测试人数 / 活跃人日</td><td class="r">{pt["testers"]} / {pt["deviceDays"]}</td></tr>
<tr><td>次日留存（基数）</td><td class="r">{pct(pt["d1Retention"])}（{pt["d1Base"]}）</td></tr>
<tr><td>7 日内回访（基数）</td><td class="r">{pct(pt["within7Return"])}（{pt["w7Base"]}）</td></tr>
<tr><td>人均每日局数 / 游玩分钟</td><td class="r">{pt["gamesPerDay"]:.1f} / {pt["playMinPerDay"]:.1f}</td></tr>
<tr><td>平均单局时长</td><td class="r">{pt["avgGameSec"]:.0f} 秒</td></tr>
<tr><td>教程完成率</td><td class="r">{pct(pt["tutorialCompletion"])}</td></tr>
<tr><td>激励广告参与率 / 完成率</td><td class="r">{pct(a["participation"])} / {pct(a["completion"])}</td></tr>
<tr><td>人均每日完整观看</td><td class="r">{a["completedPerDay"]:.2f} 次</td></tr>
<tr><td>人均每日分享 / 挑战链接新增</td><td class="r">{pt["sharesPerDay"]:.2f} / {pt["fromChallenge"]}</td></tr>
</tbody></table>
<table><thead><tr><th>点位</th><th class="r">机会</th><th class="r">点击观看</th><th class="r">完整看完</th></tr></thead><tbody>{rows}</tbody></table>
<p class="note">样本量较小，结论仅用于验证设计方向，不代表上线后的大盘表现。</p>'''
else:
    playtest = '''<p class="tag real">实测 · 真人内测</p>
<p><b>截至本说明书生成时，尚未开展真人内测，因此这里不填写任何用户数据。</b>数据采集链路已经就绪：</p>
<ol><li>测试者正常游玩，游戏在本机记录行为事件（不上传、不含个人信息）；</li>
<li>测试结束后在「菜单 → 内测数据」中导出 JSON；</li>
<li>用 <code>tools/aggregate.html</code> 汇总所有导出文件，得到留存、时长、广告参与率与完成率、人均观看、分享与挑战新增；</li>
<li>把汇总结果保存为 <code>docs/data/playtest.json</code> 并重新生成本说明书，实测数据会自动写入本节。</li></ol>'''

qa_rows = ''.join(f'<tr><td>{E(a)}</td><td class="r ok">{E(b)}</td></tr>' for a, b in qa['items'])

# ---------- 收益测算 ----------
views = [2, 3, 4]; ecpms = [30, 50, 80]; dau = 10000
sens = ''.join('<tr><td>人均每日 {} 次</td>{}</tr>'.format(v, ''.join(f'<td class="r">¥{dau * v * e / 1000:,.0f}</td>' for e in ecpms)) for v in views)


# ---------- 仿真实验 ----------
if sim:
    names = {'novice': '新手', 'mid': '普通', 'expert': '高手'}
    def cellrow(sk):
        a = sim['cells'][f'{sk}_dda']['adapted']; b = sim['cells'][f'{sk}_fixed']['adapted']
        f = lambda x: f"{x:.0f}s"; p = lambda x: f"{x*100:.0f}%"
        return (f'<tr><td>{names[sk]}</td><td class="r">{f(a["median_t"])} / {f(b["median_t"])}</td><td class="r">{p(a["early_death"])} / {p(b["early_death"])}</td>'
                f'<td class="r">{p(a["capped"])} / {p(b["capped"])}</td><td class="r">{p(a["in_band"])} / {p(b["in_band"])}</td></tr>')
    m = sim['monetizer']
    mrow = lambda k, n: f'<tr><td>{n}</td><td class="r">30</td><td class="r">{m[k]["offers"]}</td><td><code>{"".join(map(str, m[k]["shown"]))}</code></td></tr>'
    model = sim['model']
    simhtml = f'''<p class="tag est">仿真 · 模拟玩家（行为模型为假设），非真人数据</p>
<p><b>方法：</b>用游戏真实引擎逐帧运行，三种水平的模拟玩家各 {sim["players"]} 人、每人连续玩 {sim["games"]} 局（AI 导演可跨局学习），统计第 5 局起的表现；对照组为「传统线性难度」（难度只随时间上升）。单局上限 {sim["cap"]} 秒。模拟玩家会提前规划切轨时机，时机误差与走神概率按水平设定：新手 误差 {model["novice"]["sd"]*1000:.0f}ms / 走神 {model["novice"]["lapse"]*100:.0f}%，普通 {model["mid"]["sd"]*1000:.0f}ms / {model["mid"]["lapse"]*100:.0f}%，高手 {model["expert"]["sd"]*1000:.0f}ms / {model["expert"]["lapse"]*100:.1f}%。脚本：<code>tools/simulate.py</code>，原始结果：<code>docs/data/sim.json</code>。</p>
<table><thead><tr><th>玩家水平</th><th class="r">单局时长中位数<br>AI / 线性</th><th class="r">20 秒内阵亡<br>AI / 线性</th><th class="r">撑满 {sim["cap"]} 秒（缺乏挑战）<br>AI / 线性</th><th class="r">落在 30–150 秒区间<br>AI / 线性</th></tr></thead><tbody>{cellrow("novice")}{cellrow("mid")}{cellrow("expert")}</tbody></table>
<h3>广告策略推演</h3>
<p>两类脚本化玩家各连续 30 局：「爱看」每次都接受广告复活，「不爱看」每次都拒绝。对照「每次失败都推广告」，AI 变现调度实际弹出的广告复活次数（1 = 弹出，0 = 未弹出）：</p>
<table><thead><tr><th>玩家</th><th class="r">常规策略</th><th class="r">AI 调度</th><th>逐局</th></tr></thead><tbody>{mrow("likes", "爱看广告")}{mrow("dislikes", "不爱看广告")}</tbody></table>
<p class="note">前 2 局为新手保护；「爱看」玩家在单次会话看满 4 次后进入疲劳保护；「不爱看」玩家连续拒绝 3 次后暂停推荐，暂停时长逐次加长（5 / 8 / 12 局）。</p>
<h3>仿真发现的问题与迭代</h3>
<ol>
<li><b>AI 导演 v1 会把慢而稳的玩家误判为游刃有余。</b>v1 用「切轨提前量」估计舒适度，而模拟显示：玩家看得到前方光障、会提前规划，所以无论水平高低提前量都差不多，难度因此一路上升。v1 中新手的单局时长反而不如线性难度。→ v2 改为用历次存活时长估计玩家技能（目标约 70 秒），技能决定起点、爬升速度与上限；局内险情时短暂降压。</li>
<li><b>新手早亡主要来自走神与时机误差，单靠降低难度无效。</b>v2 初版中新手张力明显更低，但 20 秒内阵亡率并未下降。→ 增加「新手辅助」：技能偏低时开局赠送一枚护盾，并放宽连续切轨的间隔。加入后，新手单局时长中位数和早亡率都明显好于线性难度（见上表）。</li>
<li><b>最高难度对熟练玩家缺乏挑战。</b>→ 高张力段额外加速、收窄连续切轨窗口、提高熟练玩家的张力上限。<b>改进后普通与高手模拟玩家仍有大量对局撑满上限，这是目前已知的不足</b>，下一步是引入更复杂的高阶图案（如三连切、交错脉冲），而不只是加速。</li>
<li><b>不爱看广告的玩家反而被推送更多。</b>拒绝不计入疲劳，导致一直被推送。→ 增加连续拒绝退避规则。</li>
</ol>
<p><b>结论：</b>AI 导演 v2 对新手效果最明显（更少早亡、更长单局）；对熟练玩家，两种方案都还不够有挑战。AI 变现调度在两类玩家身上都把广告复活的弹出次数控制在常规策略的六分之一以内（30 局中 4 次和 5 次）。</p>
<p class="note">局限：模拟玩家不能代表真实玩家的情绪、学习曲线与审美偏好；本节用于验证机制方向、发现设计缺陷，结论需以真人内测与上线数据校准。</p>'''
else:
    simhtml = '<p>（尚未运行仿真）</p>'

loop_svg = '''<svg viewBox="0 0 720 230" role="img" aria-label="商业化闭环">
<defs><marker id="ar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="#1f8f72"/></marker></defs>
<g font-family="PingFang SC,Noto Sans CJK SC,sans-serif" font-size="13" text-anchor="middle">
''' + ''.join(f'<rect x="{x}" y="{y}" width="150" height="58" rx="14" fill="#eef6f2" stroke="#1f8f72"/><text x="{x+75}" y="{y+25}" fill="#10201c" font-weight="600">{t}</text><text x="{x+75}" y="{y+44}" fill="#4d635b" font-size="11">{s}</text>'
              for x, y, t, s in [(10, 20, '进入游戏', '挑战链接 / 直接打开'), (195, 20, '体验玩法', '教程 · AI 导演'), (380, 20, '持续游玩与回访', '签到 · 任务 · 通行证 · 赛季'),
                                 (565, 20, '观看激励广告', 'AI 变现调度 · 玩家自选'), (380, 150, '获得奖励', '完整看完才发放'), (195, 150, '继续游玩', '复活 · 翻倍 · 经验'), (10, 150, '分享传播', '分享卡 · 挑战链接 · 幽灵')]) + '''
<g stroke="#1f8f72" stroke-width="1.6" fill="none" marker-end="url(#ar)">
<path d="M160 49H190"/><path d="M345 49H375"/><path d="M530 49H560"/><path d="M640 78V179H535"/><path d="M380 179H350"/><path d="M195 179H165"/><path d="M85 150V82"/></g></g></svg>'''

M = '../media/'
doc = f'''<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><title>光轨 ORBITA 作品说明书</title>
<style>
@page{{size:A4;margin:16mm 16mm 18mm}}
:root{{--ink:#10201c;--mute:#4d635b;--acc:#1f8f72;--pale:#eef6f2;--line:#d6e3dd}}
*{{box-sizing:border-box}}
body{{margin:0;color:var(--ink);font:10.5pt/1.7 "PingFang SC","Noto Sans CJK SC","Noto Sans SC","Microsoft YaHei",sans-serif}}
.cover{{width:210mm;height:296mm;overflow:hidden;background:#06100e;color:#e8f0ec;padding:28mm 22mm;display:flex;flex-direction:column;justify-content:space-between}}
.cover h1{{font-weight:200;font-size:56pt;letter-spacing:.3em;margin:0}}
.cover .en{{letter-spacing:.4em;color:#7fe3c4;font-size:11pt}}
.cover .t{{font-size:15pt;font-weight:300;margin-top:10mm;line-height:1.6}}
.cover .shots{{display:flex;gap:6mm}}.cover .shots img{{width:52mm;border-radius:4mm;border:1px solid #1f3a33}}
.cover .meta{{font-size:9.5pt;color:#8fa59d;line-height:1.9}}
h2{{font-size:17pt;font-weight:600;margin:0 0 4mm;padding-top:2mm;border-top:2.5pt solid var(--acc);page-break-after:avoid}}
h2 small{{font-size:10pt;font-weight:400;color:var(--mute);margin-left:3mm}}
h3{{font-size:12pt;margin:6mm 0 2mm;color:var(--acc);page-break-after:avoid}}
section{{margin-top:9mm}}section.nb{{page-break-before:always;margin-top:0}}
p{{margin:1.6mm 0}}ul,ol{{margin:1.6mm 0;padding-left:6mm}}li{{margin:.8mm 0}}
table{{width:100%;border-collapse:collapse;margin:3mm 0;font-size:9.5pt;page-break-inside:avoid}}
th{{text-align:left;font-weight:600;background:var(--pale);padding:2mm 2.5mm;border-bottom:1px solid var(--line)}}
td{{padding:2mm 2.5mm;border-bottom:1px solid var(--line);vertical-align:top}}
.r{{text-align:right;white-space:nowrap}}.ok{{color:var(--acc);font-weight:600}}
.tag{{display:inline-block;font-size:9pt;font-weight:600;padding:.8mm 3mm;border-radius:99px;margin:2mm 0}}
.real{{background:#e3f4ec;color:#146b55}}.est{{background:#fdf0e1;color:#8a5212}}
.note{{font-size:9pt;color:var(--mute)}}
.box{{background:var(--pale);border-radius:3mm;padding:4mm 5mm;margin:3mm 0;page-break-inside:avoid}}
.grid2{{display:grid;grid-template-columns:1fr 1fr;gap:5mm}}
.fig{{display:flex;gap:4mm;margin:3mm 0}}.fig figure{{margin:0}}.fig img{{width:40mm;height:71mm;object-fit:cover;object-position:top;border-radius:3mm;border:1px solid var(--line)}}
.fig figcaption{{font-size:8.5pt;color:var(--mute);text-align:center}}
code{{font-family:ui-monospace,Menlo,monospace;font-size:9pt;background:var(--pale);padding:0 1mm;border-radius:1mm}}
.src{{font-size:8.5pt;color:var(--mute);word-break:break-all}}
</style></head><body>



<section style="margin-top:0">
<h2>1 作品概览</h2>
<p>《光轨》是一款单指操作的休闲小游戏：一粒光在两条同心轨道间跃迁，玩家轻触屏幕切换轨道，避开光障、收集光尘。每颗光尘都是五声音阶上的一个音，连续收集形成「共鸣」，旋律随之升高。</p>
<p>它以广告收益为首要商业目标：用好上手、有节奏感的核心玩法留住用户，用签到、任务、赛季通行证与每日星图提供回访理由，用复活、翻倍、经验加速等<b>玩家主动选择</b>的激励广告变现，用挑战链接与「幽灵对手」驱动分享与新增。</p>
<div class="box"><b>两个 AI，各管一件事</b><ul>
<li><b>AI 导演</b>（体验侧）：根据玩家历次表现估计其水平，决定难度起点、上升速度与上限，局内遇险时短暂降压，让不同水平的玩家都有合适的挑战。</li>
<li><b>AI 变现调度</b>（收益侧）：在线学习预测玩家是否愿意看广告复活，结合新手保护、疲劳上限与冷却时间，决定是否、以何种方式提供广告，并记录可解释的决策理由。</li></ul></div>
<h3>本次提交内容</h3>
<table><tbody>
<tr><td>光轨-ORBITA.html</td><td>单文件游戏，双击即可离线游玩（推荐 Chrome / Edge / Safari）</td></tr>
<tr><td>作品说明书.pdf</td><td>本文件</td></tr>
<tr><td>演示视频.mp4 · 背景音乐试听.mp3</td><td>55 秒玩法演示；原创程序化背景音乐</td></tr>
<tr><td>截图/ · 源码/ · 内测数据汇总工具.html</td><td>界面截图；完整源码与文档；内测数据汇总工具</td></tr>
</tbody></table>
</section>

<section>
<h2>2 需求与用户洞察</h2>
<h3>市场与用户</h3>
<ul>
<li>微信小游戏月活跃用户已超过 5 亿，平均用户时长超过 60 分钟；24–40 岁用户约占一半。<span class="src">（2026 微信小游戏开发者大会，36氪 / DataEye、竞核报道）</span></li>
<li>IAA（广告变现）小游戏月活约 4 亿，是规模最大的小游戏商业模式之一。<span class="src">（虎嗅，2026-04）</span></li>
<li>休闲游戏平均次日留存约 17%。<span class="src">（Mintegral 报告，games.gg 转述）</span></li>
</ul>
<h3>目标用户与使用场景</h3>
<table><thead><tr><th>人群</th><th>场景</th><th>他们要什么</th><th>我们怎么回应</th></tr></thead><tbody>
<tr><td>18–35 岁碎片时间玩家（主）</td><td>通勤、排队、课间、睡前，单手、30 秒到 3 分钟</td><td>马上能玩、随时能停、玩完有收获</td><td>单指操作、单局节奏短、随时暂停；每局都有光尘与经验</td></tr>
<tr><td>喜欢音乐与极简美学的轻度玩家</td><td>放松、解压</td><td>好看、好听、不吵</td><td>夜色星盘美术；收集即演奏；禅境模式无失败</td></tr>
<tr><td>爱比拼的社交玩家</td><td>群聊、好友之间</td><td>能证明自己、能约战</td><td>今日星图全服同图；挑战链接让好友与自己的幽灵同场</td></tr>
</tbody></table>
<h3>我们看到的问题</h3>
<ol>
<li><b>玩法同质化</b>：大量 IAA 产品换皮同一套玩法，用户新鲜感短。→ 一指 × 节奏 × 星盘的组合，加上每 14 天轮换规则的赛季（如整个星盘逆时针运行的「逆行季」）。</li>
<li><b>广告体验粗暴</b>：中途弹窗、强制观看、误触，短期有收益却伤害留存。→ 所有广告由玩家主动点击；任何广告都不在对局中途出现；AI 变现调度在玩家疲劳时主动停推。</li>
<li><b>难度一刀切</b>：新手被劝退、高手觉得无聊，两头流失。→ AI 导演按玩家水平动态调节 + 四档手动难度。</li>
<li><b>分享没有理由</b>：「炫分截图」转化低。→ 分享的是一场可以接着玩的挑战：好友打开链接，在同一张星图上与你的幽灵同场。</li>
</ol>
</section>

<section class="nb">
<h2>3 核心玩法与体验</h2>
<div class="fig"><figure><img src="{M}tutorial.png"><figcaption>教程：子弹时间聚光</figcaption></figure><figure><img src="{M}play.png"><figcaption>对局：流光与星象事件</figcaption></figure><figure><img src="{M}ghost.png"><figcaption>挑战：与幽灵同场</figcaption></figure><figure><img src="{M}result.png"><figcaption>结算：AI 复盘</figcaption></figure></div>
<table><tbody>
<tr><td>操作</td><td>轻触屏幕（或空格 / 方向键）在内外两条轨道间切换</td></tr>
<tr><td>目标</td><td>避开骨白色光障、收集光尘；坚持越久、连击越高，分数越高</td></tr>
<tr><td>挑战</td><td>静止 / 脉冲（亮灭交替）/ 漂移（随轨移动）三种光障；AI 导演编排的星象事件：光尘潮、脉冲区、漂移带、暗潮</td></tr>
<tr><td>反馈</td><td>每颗光尘一个音符；共鸣每 5 颗倍率 +1（最高 ×5）；满 15 进入 5 秒「流光」无敌、撞碎光障得分；0.16 秒内闪避记「极限」</td></tr>
<tr><td>道具</td><td>护盾（抵挡一次撞击）、磁吸（吸附两轨光尘）、凝时（放慢时间）</td></tr>
<tr><td>模式</td><td>经典（无尽）· 疾光（60 秒）· 禅境（无光障）· 今日星图（全服同图）· 好友挑战</td></tr>
<tr><td>难度</td><td>轻松 / 标准 / 困难 / 极限：速度 ×0.82–×1.4，得分 ×0.8–×1.7；极限在经典 200 分后解锁</td></tr>
<tr><td>新手引导</td><td>两段式。① 玩法教程：8 个片刻，全部在真实对局中进行，需要操作时进入子弹时间、聚光提示「轻触」，失败即时重来，完成奖励 100 光尘。② 主页导览：第一局结束回到主页时，逐项聚光介绍光尘、签到、三种模式的区别、难度、今日星图、通行证、任务、星核购买、赛季与菜单，可跳过、可在菜单重温。</td></tr>
<tr><td>声音</td><td>原创程序化背景音乐，对局中随张力分层加入乐器；三路音量可调</td></tr>
</tbody></table>
</section>

<section>
<h2>4 激励广告设计</h2>
<p><b>原则：</b>玩家自主选择；奖励在按钮上写清楚；<b>完整看完才发放</b>，中途关闭不发放；绝不在对局中途弹出；每个广告点位都有不看广告的替代路径。不使用误触、强制点击或强制转发。</p>
<table><thead><tr><th>点位</th><th>触发时机</th><th>观看条件</th><th>奖励</th><th>不看广告的替代</th></tr></thead><tbody>
<tr><td>失败复活</td><td>经典 / 今日星图 / 挑战中失败后，由 AI 变现调度决定是否提供</td><td>每局一次；完整观看</td><td>立即复活 + 2 秒无敌</td><td>花 120 光尘复活，或直接结算</td></tr>
<tr><td>结算翻倍</td><td>结算页，本局光尘 ≥ 12 时</td><td>每局一次</td><td>本局光尘 ×2</td><td>正常领取</td></tr>
<tr><td>签到翻倍</td><td>每日首次打开的签到弹层</td><td>每日一次</td><td>签到奖励 ×2</td><td>正常签到</td></tr>
<tr><td>通行证经验</td><td>通行证页面</td><td>每日一次</td><td>+80 经验</td><td>通过游玩、任务、分享获得经验</td></tr>
<tr><td>鎏金星核</td><td>收藏页面</td><td>累计 3 次</td><td>限定星核外观</td><td>其他星核可用光尘购买或成长解锁</td></tr>
</tbody></table>
<h3>AI 变现调度</h3>
<ol>
<li><b>预测</b>：在线逻辑回归估计玩家接受广告复活的概率 p。特征：接近个人纪录的程度、本局时长、今日已看次数、近期拒绝次数、本次会话已看次数、是否同图挑战。每次玩家接受或拒绝都会更新权重。</li>
<li><b>护栏优先</b>：新手前 2 局不展示广告；10 秒内的短局不打扰；每日 10 次、单次会话 4 次上限；两次广告至少间隔 75 秒；连续拒绝 3 次后暂停推荐，暂停时长逐次加长。</li>
<li><b>决策</b>：推荐广告 / 广告与光尘二选一 / 仅光尘 / 不展示。</li>
<li><b>可解释</b>：每次决策记录理由，如「距最佳仅差 12 分，预测接受率 71% → 推荐广告复活」，可在「菜单 → AI 变现调度日志」查看。</li>
</ol>
<p class="note">目的：把广告放在玩家最想要奖励的时刻，同时在玩家疲劳时停下来，用长期留存换取更稳定的总收益。</p>
</section>

<section>
<h2>5 持续留存与回访</h2>
<table><thead><tr><th>周期</th><th>机制</th><th>回访理由</th></tr></thead><tbody>
<tr><td>每局</td><td>AI 复盘（称号、分析、建议）、张力曲线、成就</td><td>知道自己哪里能更好</td></tr>
<tr><td>每日</td><td>7 日连签（第 3 天解锁「紫曜」、第 7 天 200 光尘）、3 项每日任务、今日星图（节气命名 + 短诗）</td><td>今天的奖励、今天的新图</td></tr>
<tr><td>长期</td><td>30 级赛季通行证（光尘、拖尾、星核）、14 项成就、7 款星核、4 种拖尾、四档难度</td><td>收集与成长</td></tr>
<tr><td>每 14 天</td><td>赛季轮换：初弦 / 逆行（逆时针）/ 潮汐 / 星雨，规则与关卡权重随之变化</td><td>新鲜感</td></tr>
<tr><td>召回</td><td>上局距最佳不足 40 分时，次日打开提示「上次你距最佳只差 N 分」</td><td>差一点的遗憾</td></tr>
</tbody></table>
<p class="note">所有机制都服务于核心玩法：通行证经验来自游玩，赛季改变的是关卡规则而不是数值付费，成就记录的是玩法里的高光时刻。</p>
</section>

<section>
<h2>6 分享传播与新增用户</h2>
<ul>
<li><b>挑战链接 + 幽灵对手</b>：今日星图与好友挑战的关卡只由「种子 + 进度角度」决定，因此只需记录玩家每次切轨的位置，就能在好友设备上重放其路线。好友打开链接后，与对方的半透明幽灵在同一张星图上同场；对方倒下的位置会在轨道上留下刻印，跑过它即「超越」。挑战码只含字母、数字与连字符，可直接放进链接。</li>
<li><b>分享卡</b>：1080×1440，含分数、AI 称号、模式与难度。</li>
<li><b>新增引导</b>：通过挑战链接进入的新玩家不必先走完教程，前 3 个光障会自动进入子弹时间提示；结束后再引导完整教程。</li>
<li><b>适度激励</b>：每日首次分享 +50 光尘、+30 通行证经验；不设强制转发，不以分享作为解锁条件。</li>
</ul>
</section>

<section>
<h2>7 商业化验证与迭代</h2>
{loop_svg}
<table><thead><tr><th>环节</th><th>验证指标</th><th>采集方式</th><th>可调杠杆</th></tr></thead><tbody>
<tr><td>进入游戏</td><td>新增用户、挑战链接新增占比</td><td>session.from、challenge_open</td><td>分享卡文案、挑战链接落地引导</td></tr>
<tr><td>体验玩法</td><td>教程完成率、平均单局时长</td><td>tut_start / tut_done、end.t</td><td>教程步骤、AI 导演起始张力</td></tr>
<tr><td>持续游玩与回访</td><td>次日留存、7 日内回访、人均每日局数与时长</td><td>活跃日期、end 事件</td><td>签到奖励、任务、通行证节奏、赛季规则</td></tr>
<tr><td>观看激励广告</td><td>参与率（观看 / 机会）、完成率（看完 / 观看）、人均每日完整观看</td><td>ad_offer / ad_click / ad_done / ad_quit，按点位</td><td>AI 调度阈值、疲劳上限、冷却、奖励力度</td></tr>
<tr><td>获得奖励、继续游玩</td><td>复活后继续时长、看广告后 60 秒内流失</td><td>revive_dec + 后续事件</td><td>复活无敌时长、复活后张力回落</td></tr>
<tr><td>分享</td><td>人均每日分享、接受挑战数</td><td>share、challenge_accept</td><td>分享奖励、挑战展示</td></tr>
</tbody></table>
<p><b>迭代方法：</b>以 AI 变现调度为实验组、「每次失败都推广告复活」为对照组做 A/B，比较人均广告收益、复活接受率、7 日留存与广告后流失。护栏参数设计为可远程配置，按实验结果调整。完整事件表见源码 <code>docs/analytics.md</code>。</p>
</section>

<section class="nb">
<h2>8 测试数据与收益测算 <small>实测与测算分开标注</small></h2>
<h3>8.1 已取得的测试数据</h3>
<p class="tag real">实测 · 功能与可靠性 · 来源：{E(qa["source"])} · {E(qa["date"])}</p>
<p class="note">覆盖屏幕：{E("、".join(qa["viewports"]))}</p>
<table><thead><tr><th>测试项</th><th class="r">结果</th></tr></thead><tbody>{qa_rows}</tbody></table>
<h3>8.2 内测用户数据</h3>
{playtest}
<h3>8.3 仿真验证与迭代</h3>
{simhtml}
<h3>8.4 收益测算</h3>
<p class="tag est">测算 · 基于假设，非实测</p>
<p><b>公式：</b>日收益 = DAU × 人均每日完整观看次数 × eCPM ÷ 1000</p>
<table><thead><tr><th>假设</th><th>取值</th><th>说明</th></tr></thead><tbody>
<tr><td>DAU</td><td>1 万</td><td>测算口径，便于按比例换算</td></tr>
<tr><td>人均每日完整观看</td><td>2 / 3 / 4 次</td><td>设计目标区间；上线后以实测替换</td></tr>
<tr><td>激励视频 eCPM</td><td>¥30 / ¥50 / ¥80</td><td>假设区间。未找到可引用的公开权威数据，实际以广告平台结算为准</td></tr>
<tr><td>平台分成</td><td>未扣除</td><td>按平台当期政策另行计算</td></tr>
</tbody></table>
<table><thead><tr><th>1 万 DAU 日收益</th><th class="r">eCPM ¥30</th><th class="r">eCPM ¥50</th><th class="r">eCPM ¥80</th></tr></thead><tbody>{sens}</tbody></table>
<p class="note">对应人均广告收益（ARPDAU）区间为 ¥0.06 – ¥0.32。实测得到「人均每日完整观看」后，只需替换该项即可更新测算。</p>
</section>

<section>
<h2>9 AI 创新与技术实现</h2>
<table><tbody>
<tr><td>AI 导演（v2）</td><td>玩家模型：用历次经典模式存活时长在线估计技能值（目标单局约 70 秒）。技能决定张力的起点（0.1 + 0.45·技能）、爬升速度与上限；局内出现极限闪避或复活时短暂降压。张力决定速度、光障宽度、切轨窗口与关卡权重。v1 的问题由仿真发现，见 8.3。同图模式锁定标准曲线以保证公平与可复现。</td></tr>
<tr><td>AI 变现调度</td><td>见第 4 节；在线逻辑回归 + 规则护栏 + 决策日志。</td></tr>
<tr><td>幽灵对手</td><td>确定性关卡生成（种子 + 角度域）；挑战码编码切轨角度增量；跨赛季按星图日期取规则，保证复现。</td></tr>
<tr><td>生成式内容</td><td>二十四节气星图命名与短诗；AI 复盘按本局数据生成称号、分析与建议；预留 OpenAI 兼容大模型接口（经自建代理），失败自动回退本地生成。</td></tr>
<tr><td>自适应配乐</td><td>Web Audio 实时合成：A 小调 8 小节循环 + 钟琴旋律 + 程序化混响；对局中 72–120 BPM 随张力变化，层次逐级加入。</td></tr>
<tr><td>工程</td><td>零依赖、无构建：Canvas 2D + Web Audio + ES Modules；代码与样式约 140 KB；单文件离线版可双击运行；数据仅存本机。</td></tr>
</tbody></table>
<h3>体验与可靠性</h3>
<ul><li>手机竖屏优先，适配小屏、横屏、平板与桌面；触控、鼠标、键盘均可操作。</li>
<li>设置：总音量 / 音乐 / 音效、静音、震动、屏幕震动、省电画质；尊重系统「减少动态效果」。</li>
<li>存储不可用时静默降级；广告与分享均有失败兜底提示。</li></ul>
<h3>移植路径</h3>
<p>平台适配层替换即可上线微信 / 抖音小游戏：激励视频 <code>wx.createRewardedVideoAd</code>（在 <code>onClose</code> 中判断 <code>isEnded</code> 再发奖），分享 <code>wx.shareAppMessage</code> 携带挑战码，存储 <code>wx.setStorageSync</code>。详见 <code>docs/wechat-port.md</code>。</p>
<h3>引用来源</h3>
<p class="src">36氪 / DataEye《微信小游戏开发者大会：首发新游最高 5000 万不分成…》https://www.36kr.com/p/3827142657888902<br>
36氪 / 竞核《微信小游戏 5000 万流水不分成，放弃用户高增长开始拼 AI》https://www.36kr.com/p/3827371744678535<br>
虎嗅《微信小游戏 2026 年 IAP 激励计划升级》https://www.huxiu.com/article/4848132.html<br>
games.gg《超休闲游戏主导应用内广告》（引用 Mintegral 报告）https://games.gg/zh-CN/news/超休闲游戏主导应用内广告/</p>
</section>
</body></html>'''

cover_html = f'''<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><style>
@page{{size:A4;margin:0}}*{{box-sizing:border-box}}body{{margin:0;font-family:"PingFang SC","Noto Sans CJK SC","Noto Sans SC",sans-serif}}
.cover{{width:210mm;height:296.5mm;overflow:hidden;background:#06100e;color:#e8f0ec;padding:30mm 22mm 26mm;display:flex;flex-direction:column;justify-content:space-between}}
.en{{letter-spacing:.4em;color:#7fe3c4;font-size:11pt}}h1{{font-weight:200;font-size:60pt;letter-spacing:.3em;margin:4mm 0 0}}
.t{{font-size:15pt;font-weight:300;margin-top:10mm;line-height:1.7}}
.shots{{display:flex;gap:6mm}}.shots img{{width:52mm;border-radius:4mm;border:1px solid #1f3a33}}
.meta{{font-size:9.5pt;color:#8fa59d;line-height:2}}</style></head><body><div class="cover">
 <div><div class="en">ORBITA</div><h1>光轨</h1><div class="t">一指入轨的商业化小游戏<br>AI 导演实时调律难度，AI 变现调度决定广告时机</div></div>
 <div class="shots"><img src="{M}home.png"><img src="{M}play.png"><img src="{M}result.png"></div>
 <div class="meta"><span style="color:#e8f0ec;font-size:12pt">作者：{E(AUTHOR)}</span><br>命题 01 · 以广告收益为核心的商业化小游戏<br>作品说明书 · v1.1 · {today}<br>在线试玩 https://zbq610610.github.io/orbita/<br>源码 https://github.com/zbq610610/orbita<br>离线试玩：解压后双击「光轨-ORBITA.html」</div>
</div></body></html>'''
(OUT / '_cover.html').write_text(cover_html, encoding='utf-8')
html_path = OUT / '作品说明书.html'
html_path.write_text(doc, encoding='utf-8')
print('已生成', html_path.relative_to(ROOT))

async def to_pdf():
    from playwright.async_api import async_playwright
    async with async_playwright() as p:
        kw = {'executable_path': '/usr/bin/google-chrome'} if pathlib.Path('/usr/bin/google-chrome').exists() else {}
        b = await p.chromium.launch(args=['--no-sandbox'], **kw)
        pg = await b.new_page()
        await pg.goto((OUT / '_cover.html').as_uri()); await pg.wait_for_timeout(400)
        await pg.pdf(path=str(OUT / '_cover.pdf'), format='A4', print_background=True, prefer_css_page_size=True)
        await pg.goto(html_path.as_uri()); await pg.wait_for_timeout(500)
        await pg.pdf(path=str(OUT / '_body.pdf'), format='A4', print_background=True, prefer_css_page_size=True)
        await b.close()
    from pypdf import PdfWriter
    w = PdfWriter()
    for f in ['_cover.pdf', '_body.pdf']: w.append(str(OUT / f))
    w.write(str(OUT / '作品说明书.pdf'))
    for f in ['_cover.pdf', '_body.pdf', '_cover.html']: (OUT / f).unlink()
asyncio.run(to_pdf())
print('已生成', (OUT / '作品说明书.pdf').relative_to(ROOT))
