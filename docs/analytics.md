# 数据埋点方案

目标：验证「玩法 → 留存 → 广告 → 传播」闭环，并为 AI 变现调度提供离线评估数据。

## 核心指标

| 指标 | 定义 | 目标（上线首月参考） |
| --- | --- | --- |
| 次日留存 | D0 新增中 D1 打开的比例 | ≥ 35% |
| 7 日留存 | D0 新增中 D7 打开的比例 | ≥ 12% |
| 人均局数 | 每 DAU 每日完成局数 | ≥ 8 |
| 人均激励视频 | 每 DAU 每日完整观看次数 | 2.5 – 4 |
| 复活接受率 | 接受广告复活 / 展示广告复活 | ≥ 40% |
| 广告后流失率 | 看完广告后 60 秒内退出的比例 | ≤ 8% |
| 分享率 | 分享次数 / DAU | ≥ 6% |
| 分享回流 | 通过挑战链接打开的新用户 / 分享次数 | ≥ 0.3 |
| ARPDAU | 广告收入 / DAU | 按平台 eCPM 计算 |

## 事件表

| 事件 | 触发时机 | 关键参数 |
| --- | --- | --- |
| `app_open` | 启动 | `from`（直接 / 挑战链接 / 分享卡）、`season`、`streak` |
| `tutorial_step` | 教程每步完成 / 重试 | `step`、`retry`、`duration` |
| `tutorial_done` / `tutorial_skip` | 完成或跳过 | `step` |
| `game_start` | 开局 | `mode`、`diff`、`season`、`ghost`（有无幽灵） |
| `game_end` | 结算 | `mode`、`diff`、`score`、`t`、`max_combo`、`near`、`smash`、`fevers`、`cause`、`revived`、`peak_T` |
| `director_shift` | 张力档位变化 | `from`、`to`、`c` |
| `event_show` | 星象事件出现 | `id` |
| `revive_decision` | AI 调度决策 | `action`、`p`、`reason_code`、`imp_today`、`session_ads` |
| `ad_show` / `ad_complete` / `ad_close_early` | 激励视频生命周期 | `placement`（revive / double / sign / pass / skin） |
| `dust_revive` | 光尘复活 | `cost` |
| `share_click` | 分享 | `mode`、`has_code` |
| `challenge_open` / `challenge_accept` / `challenge_result` | 挑战链路 | `opponent_score`、`score`、`beat_ghost` |
| `pass_level` | 通行证升级 | `level`、`reward` |
| `ach_unlock` | 成就解锁 | `id` |
| `purchase_skin` | 星核购买 | `id`、`cost` |

## AI 变现调度的评估

1. 每次 `revive_decision` 上报特征向量与预测概率 `p`，与后续 `ad_complete` 关联，离线计算 AUC 与校准曲线。
2. A/B：对照组固定每次展示广告复活；实验组使用 AI 调度。比较 ARPDAU、复活接受率、7 日留存与广告后流失率。
3. 护栏参数（疲劳上限、冷却时间）作为可远程配置项，通过实验调优。

## 数据保护

- 只上报匿名设备 ID 与游戏内行为，不采集通讯录、位置等个人信息。
- 挑战码只包含游戏种子与操作，不包含任何身份信息。
