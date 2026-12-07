# PROJECT T120 V0.1 · 测试与交付报告

交付范围为 PC Web 试玩原型。《物流枢纽》支持一局 5v5、攻防交换、回合与整局结算。实验场、三预设、指挥和调试入口与正式地图使用同一套战斗及可见性逻辑。

## 自动化覆盖

| 层次 | 检查内容 | 证据 |
| --- | --- | --- |
| 单元 / 集成 | 15 项，涵盖视野角度和镜头边界、多个遮挡、滑移、盲射、空仓换弹中断、实际 TTK、墙后交互约束、装置截止、AI 非全知与指挥、导航及换边 | [Node 日志](../evidence/unit.log) |
| 浏览器 | Chromium 156，使用实际键鼠事件测试选阵营、选枪、挡弹、移动、准星、左右键组合、短按射击、战术指令、Tab 和暂停；自动走完八回合、换边、计分、完赛、重开 | [浏览器结果](../evidence/browser.json) |
| 批量对局 | 271 预设回合与 235 控制变量回合，固定种子含阵营与关键事件。主样本采样未发现越界重叠、非有限位置或达到阈值的持续重算链 | [模拟汇总](../evidence/simulation-summary.json) [逐回合](../evidence/simulation-rounds.ndjson) [事件](../evidence/simulation-events.ndjson) |
| 地图尺度 | 两侧相同入口最短路、CT 部署时序、点间移转、出生遮挡 | [实测与分析](map-analysis.md) |
| 恢复与长运行 | 66 局完整模拟比赛共 1,270,722 固定模拟步，按 60 Hz 折算约 5.88 小时模拟时间。运行时间与每局数据见模拟汇总 | [模拟汇总](../evidence/simulation-summary.json) |

浏览器帧率采样取实际时间推进时的 3.8 秒窗口，受机器负载及浏览器计时影响。小地图上的标记按情报快照渲染。测试通过证明这些条件在记录的环境成功，体验与平衡由独立试玩判断。

## 录屏和截图

- [T 方完整回合](../evidence/round-T.webm) · 预设 B，种子 131，2× 模拟速度。A 点安装并取胜。
- [CT 方完整回合](../evidence/round-CT.webm) · 预设 B，种子 122，2× 模拟速度。B 点回防并拆除。
- [视野、实验枪械、预设和战术指令](../evidence/range-and-command.webm) · 1×，由浏览器键鼠脚本操作。录屏为真实浏览器画面，输出无音轨。游戏内的 Web Audio 由首次操作启用。
- [主菜单](../evidence/01-menu.png)、[阵营与武器](../evidence/02-setup.png)、[回合准备](../evidence/03-preparation.png)、[遮挡](../evidence/04-range-occlusion.png)、[战术指令](../evidence/05-commands.png)、[攻防交换](../evidence/06-side-swap.png)、[结算](../evidence/07-match.png)。

[录制参数与回合结果](../evidence/recordings.json) [已知问题与后续建议](known.md)

## 构建与发布验证

干净目录执行 `npm ci` 和 `npm run build`，构建文件与交付目录逐字节一致。Cloud Chromium 策略限制 `file://`，同一内联 HTML 已通过 HTTP 验证且无独立资产请求。

最终浏览器样本在 3.8 秒内记录 227 帧、229 个模拟步，超过 34 ms 的帧为 0。指标只对应本次桌面浏览器的采样窗口。 [浏览器采样](../evidence/browser.json)

公开站点已设置任何持链接者可访问。未附带登录凭据的 HTTP 请求取得首页和资源，HTML、JS 和 CSS 与本地构建逐字节匹配。 [公开试玩](https://project-t120-logistics.rongchang606.chatgpt.site) [发布证据](../evidence/deployment.json)
