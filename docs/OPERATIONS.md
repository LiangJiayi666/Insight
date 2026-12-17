# 发送、用量与维护

新闻制作之外的任务都有独立用途，不获取或重新生成新闻。

| 入口 | 调用方 | 用途 |
| --- | --- | --- |
| `scripts/operations.mjs --notify` | Windows任务 `Insight-Daily-Operations`，08:30 | 汇总用量、上传日报到飞书空间、备份清理、Git同步 |
| `src/operations.mjs` 的 `deliverDailyReport` | 飞书桥接收到绑定用户的“日报” | 发送同样的台账与附件 |
| `scripts/bridge-evening-check.ps1` | Windows任务 `Insight-Bridge-Evening` | 检查并重试早间云空间上传；不调用模型、不发消息 |
| `scripts/git-sync.mjs` | 手工维护 | 单独重试Git同步 |

早间巡检每天北京时间 08:30 通过 `scripts/bridge-evening-hidden.vbs` 隐藏启动，每 10 分钟检查并重试上一刊期上传，最晚检查到 11:30。上传结果不确定时停止重试，需先检查空间避免重复。

## 投递

定时上传前一北京日期的刊期，以 `Insight-Daily-日期.html` 保存在飞书“我的空间”根目录；需下载后使用浏览器打开。飞书“日报”指令仍通过聊天发送过去 24 小时内发布的最新刊期和用量台账。旧刊缺少发布时间时，使用已记录的补刊时间或采集截止时间作为近似值。

自动上传按刊期去重；聊天指令中的台账和日报分别去重，按消息ID去重，发送新的一条“日报”可重新获取。

`data/delivery-ledger/`保存发送状态、uuid、file_key与message_id。网络中断记为uncertain并复用uuid；供应商去重有时间边界，接口成功也不代表已读。`status=sent`可能只是缺刊提示或昨日附件，需同时检查 `kind` 与 `editionDate`。

维护结束后保存 `data/runtime/health.json`，对已到制作截止时间仍缺刊、窗口遗漏、发布文件不一致等情况返回非零退出码。不会再仅因台账和缺刊提示发送成功就将整次维护标为正常。手动只读诊断使用 `npm run doctor`；联网依赖另用 `npm run pi:probe` 和 `npm run pi:smoke` 验证。

飞书应用凭证由 `~/.pi/feishu-bridge/` 提供；上传复用毕设脚本和其 Windows 加密保存的个人授权。首次或授权过期时运行 `scripts/飞书空间授权.cmd`。外部桥接仍使用 `src/operations.mjs` 的 `deliverDailyReport` 接口。

定时维护在北京时间 08:30 起上传上一刊期。需要电脑开机、用户登录并联网。

## 用量与存储

- `data/costs/YYYY/MM/DD.json`按运行文件键保存Pi已返回的用量，按事件实际北京时间归属，跨日补刊计入实际执行日；无时间戳的旧日志才回退刊期。快照副本不重复计入，缓存命中和本地拦截不算联网请求，真实失败调用计入。SDK错误中的全零usage视为计量不完整，不等于免费。不包含普通飞书聊天，没有金额或token硬熔断。
- `data/source-results/`保存原样工具结束事件，与模型整理的证据区分。工具文本可能截断，不等于原始网页快照。
- 正式私有日志保留30天，测试文件及打包附件保留7天；稿件、证据和台账长期保留。
- 每次清理前在 `backups/YYYY-MM-DD/`备份配置、稿件、证据、工具返回、台账、投递记录与发布状态，并逐文件核对SHA256；备份保留7天。
- 同盘备份不能防磁盘损坏；未配置异盘备份或公网托管。

手动执行 `node scripts/operations.mjs` 会统计、备份、清理及同步Git；追加 `--notify`才启用定时上传。测试使用临时目录与模拟请求，不发送真实消息。

## Git与历史文件

制作完成和日常维护会同步允许公开的代码、稿件与页面。私有运行目录、凭证、日志、备份和投递记录始终排除。仅允许main分支和配置中的固定远端，不强推、不自动合并。

历史刊期各自保存HTML、CSS和JavaScript，目的是让每期可以独立打开和打包；它们是发布产物，不是另一套前端实现。唯一维护的前端源码是根目录 `styles.css`、`app.js`和 `src/render.mjs`。

## 手工补发指定刊期

用户明确要求补发历史日报时执行，例如：

```powershell
node scripts/resend-daily.mjs 2026-11-20 2026-11-21 2026-11-22 2026-11-23
```

该入口只向现有绑定会话发送指定刊期的日报附件，不重发用量通知。发送前确认整批刊期均已发布且可打包；沿用原刊期投递键，已确认成功的同刊附件直接跳过。原缺刊提示或昨日附件的记录保存到私有`data/delivery-ledger/history/`后再更新；网络中断继续保留原有uuid及不确定状态以便重试。
