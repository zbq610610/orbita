# 移植到微信 / 抖音小游戏

游戏是零依赖的 Canvas 2D + Web Audio 实现，移植工作量主要在平台适配层。

## 1. 工程

1. 用微信开发者工具新建「小游戏」项目，把 `src/` 拷入。
2. 引入官方 `weapp-adapter`（或自写最小适配），提供 `document`、`window`、`localStorage` 等对象。
3. `game.js` 入口改为 `import './src/main.js'`；`index.html` 中的 DOM 界面需改写为 Canvas 绘制，或使用平台的开放数据域 / UI 组件库。建议把 `ui.js` 的各弹层改为 Canvas 内的卡片组件，样式沿用 `css/style.css` 的设计数值。

## 2. 平台能力替换

| 网页实现 | 小游戏替换 |
| --- | --- |
| `watchAd()` 演示广告 | `wx.createRewardedVideoAd({ adUnitId })`，在 `onClose(res)` 中判断 `res.isEnded` 后发放奖励 |
| `navigator.clipboard` | `wx.setClipboardData` |
| 分享卡 dataURL | `canvas.toTempFilePathSync` + `wx.shareAppMessage({ imageUrl, query: 'c=' + code })` |
| 挑战链接 `#c1-…` | 启动参数 `wx.getLaunchOptionsSync().query.c` |
| `localStorage` | `wx.setStorageSync` / `wx.getStorageSync` |
| `navigator.vibrate` | `wx.vibrateShort({ type: 'light' })` |
| Web Audio | `wx.createWebAudioContext()`（接口基本一致） |
| 排行榜 | 开放数据域 + `wx.setUserCloudStorage` |

抖音小游戏对应 `tt.*` 同名接口。

## 3. 激励视频接入示例

```js
const ad = wx.createRewardedVideoAd({ adUnitId: 'adunit-xxxx' });
export function watchAd(label, onReward, onCancel) {
  ad.show().catch(() => ad.load().then(() => ad.show()));
  ad.offClose(); ad.onClose(res => { if (res && res.isEnded) onReward(); else onCancel && onCancel(); });
}
```

`src/ui.js` 中的 `watchAd` 保持同一签名，替换实现即可，AI 变现调度逻辑无需改动。

## 4. 合规清单

- 激励视频必须由玩家主动点击触发，奖励说明清晰（本作已满足）。
- 不在对局中途弹出广告（本作已满足）。
- 提供不看广告的替代路径（光尘复活、普通签到）。
- 隐私协议：说明本地存储与匿名统计的范围。
