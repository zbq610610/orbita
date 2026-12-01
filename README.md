# 光轨 ORBITA

**一指入轨的商业化小游戏 · AI 导演实时调律难度与变现节奏**

作者：Yuxuan Jiao　·　浙商灵珠杯 命题 01 参赛作品

一粒光在两条轨道间跃迁：轻触换轨，避开光障，收集光尘。每颗光尘都是五声音阶上的一个音，连击越高，旋律越高。

▶ **在线试玩**：<https://zbq610610.github.io/orbita/>　·　🎬 [演示视频](docs/media/demo.mp4)　·　🎵 [背景音乐](docs/media/bgm-preview.mp3)　·　📄 [设计文档](docs/design.md)

<p>
<img src="docs/media/home.png" width="200" alt="主页">
<img src="docs/media/play.png" width="200" alt="对局：流光与脉冲区事件">
<img src="docs/media/tutorial.png" width="200" alt="新手教程：子弹时间聚光">
<img src="docs/media/result.png" width="200" alt="结算：AI 复盘与张力曲线">
</p>
<p>
<img src="docs/media/ghost.png" width="200" alt="好友挑战：幽灵同场">
<img src="docs/media/share.png" width="200" alt="分享挑战码">
<img src="docs/media/pass.png" width="200" alt="赛季通行证">
<img src="docs/media/mon.png" width="200" alt="AI 变现调度日志">
</p>

## 亮点

| | |
| --- | --- |
| **玩法** | 一指操作；静止 / 脉冲 / 漂移三种光障；护盾 / 磁吸 / 凝时三种道具；共鸣满 15 进入「流光」无敌爆发；四档难度（速度 ×0.82 – ×1.4） |
| **模式** | 经典 · 疾光 60 秒 · 禅境 · 今日星图 · 好友挑战 |
| **新手教程** | 8 步交互式教程，真实对局中进入子弹时间并聚光提示，失败即时重来 |
| **AI 导演** | 读取反应余量与收集表现，实时调节张力并编排星象事件；同图模式锁定标准曲线保证公平 |
| **AI 变现调度** | 在线学习的广告接受率模型 + 新手保护 / 短局不打扰 / 疲劳上限 / 冷却；每次决策可解释、可查看 |
| **幽灵对手** | 同图世界可由「种子 + 切轨角度」复现，挑战码即可还原对手路线，好友与你的幽灵同场 |
| **生成式内容** | 二十四节气星图命名与短诗、AI 复盘；可接入大模型 |
| **背景音乐** | 原创程序化编曲（[试听](docs/media/bgm-preview.mp3)）：主页主题、对局随张力分层加入、禅境稀疏版，流光时进入高潮 |
| **设置** | 总音量 / 音乐 / 音效三路音量、静音、震动、屏幕震动、高画质 / 省电 |
| **留存** | 7 日签到、每日任务、30 级赛季通行证、14 项成就、7 款星核、4 种拖尾、每 14 天轮换赛季（含逆时针「逆行季」） |
| **商业化** | 5 个激励点位，全部由玩家主动触发，**从不在对局中途弹广告**；光尘复活给不看广告的玩家出口 |

## 本地运行

无需安装依赖，无需构建：

```bash
git clone https://github.com/zbq610610/orbita.git
cd orbita
python3 -m http.server 8765
# 浏览器打开 http://localhost:8765/
```

> 使用 ES Modules，需通过 HTTP 访问，直接双击 `index.html` 无法运行。

调试参数（写在网址 `#` 后）：`#debug` 暴露调试对象，`#demo` 自动驾驶演示，`#season-1` 预览逆行季（0–3）。

## 参赛提交与内测

```bash
python3 tools/build.py      # 生成单文件离线版 dist/orbita.html（双击即玩）
python3 tools/make_doc.py   # 生成 docs/submission/作品说明书.pdf
```

- **内测数据**：游戏内「菜单 → 内测数据」可查看本机的留存、时长、激励广告机会 / 观看 / 完成（按点位）与分享，并导出 JSON。
- **多人汇总**：把所有测试者导出的 JSON 拖进 `tools/aggregate.html`，得到次日留存、7 日内回访、人均局数与时长、广告参与率与完成率、人均观看、分享与挑战新增，以及按 eCPM 假设的收益测算。
- 把汇总结果保存为 `docs/data/playtest.json` 后重新运行 `make_doc.py`，说明书的「内测用户数据」一节会自动写入实测数据。

## 测试

```bash
pip install playwright && playwright install chromium
python3 -m http.server 8765 &
python3 tests/e2e.py
```

覆盖：教程通关、经典自动驾驶、今日星图与挑战码编解码、幽灵、疾光结束不弹广告、禅境、全部弹层、困难难度、逆行季。

## 目录

```
index.html            页面骨架
css/style.css         样式
src/main.js           入口：主循环、输入、启动流程
src/core.js           存档、配置表（模式 / 难度 / 星核 / 赛季 / 成就 / 通行证）
src/game.js           引擎：关卡生成、碰撞、道具、流光、事件、教程、自动驾驶
src/render.js         渲染
src/ui.js             界面与弹层
src/audio.js          音频总线、程序化背景音乐、音效
src/ghost.js          幽灵与挑战码
src/ai/director.js    AI 导演（动态难度）
src/ai/monetizer.js   AI 变现调度
src/ai/writer.js      星图命名、AI 复盘、大模型接口
src/config.js         大模型 / 广告 SDK 配置
src/metrics.js        内测数据采集
tools/                单文件构建、说明书生成、内测数据汇总
docs/                 设计文档、埋点方案、小游戏移植、路演大纲
```

## 文档

- [设计文档](docs/design.md)
- [数据埋点方案](docs/analytics.md)
- [移植到微信 / 抖音小游戏](docs/wechat-port.md)
- [路演大纲](docs/pitch.md)

## 说明

- 激励视频为演示占位，正式版按 [移植文档](docs/wechat-port.md) 接入平台 SDK。
- 所有数据保存在本机浏览器，不上传。
- 大模型接口默认关闭；如需开启，请在 `src/config.js` 填写**自建代理**地址，不要把密钥写进前端。

## 许可

[MIT](LICENSE)
