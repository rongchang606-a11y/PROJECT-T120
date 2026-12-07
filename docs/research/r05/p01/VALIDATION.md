# 联合候选 · 验证与交付

- **独立公开版**　[手机直接试玩](https://project-t120-mobile-candidate.rongchang606.chatgpt.site/) · [单文件 HTML](https://project-t120-mobile-candidate.rongchang606.chatgpt.site/T120)
- **正式基准**　`v0.1-baseline` 注解对象 `391db3351ce396e67154086c9f7bcc3761a0631c`，目标提交 `b96a5646bb394e056c0d875f3818812613cae02f`。
- **文档集成**　`main` 为 `a54b5771d8f79a0770b3777d7df04c28e33adc02`，已集成 P00 和移动优先决策 T120-D007。对冻结版的生产路径差异为空，`main` 和冻结提交的 64 个文件校验均通过。旧公开站 HTML、JS 和 CSS 与冻结版文件逐字节一致。 [原 V0.1 入口](https://project-t120-logistics.rongchang606.chatgpt.site/)
- **部署来源**　Sites 源提交 `10d07013862f97f9fdf09b9074287811e00a0652` 的运行源码取自联合集成提交 `c621522407f0ffb037a98796f68ccca197756044`。公开响应与部署构建逐字节一致。匿名 Chromium 在公开站选 T／冲锋枪并触控开火，弹量 30→29。 [部署校验](evidence/build.sha256) · [匿名实测画面](evidence/public-smoke.png)
- **审查状态**　待总控独立审查与用户真机体验。

| 研究分支 | 提交 | 证据 |
| --- | --- | --- |
| `research/r01-p01a-aim-consistency` | `a2779f4b334bfa3eacc0228431da1b798f4a3d16` | [对照与复现命令](../../r01/p01a/README.md) |
| `research/r01-p01b-combat-arbitration` | `72d024ba92d3872e1a1eb0a9a36938e55241d934` | [仲裁与原始复验](../../r01/p01b/README.md) |
| `research/r05-p01-mobile-controls` | `4578db610116a84f030e0de6fb0daf6f4a1a605b` | [输入及布局](README.md) |
| `integration/r05-p01-mobile-candidate` | 集成代码 `c621522407f0ffb037a98796f68ccca197756044`，后续提交归档测试与文档 | [联合候选分支](https://github.com/rongchang606-a11y/PROJECT-T120/tree/integration/r05-p01-mobile-candidate) |

## 原始证据

| 范围 | 可复核结果与链接 |
| --- | --- |
| 瞄准与同一步交火回放 | PC Chromium 联合构建采集 4 次转向的同 tick 瞄准与射击样本，并复现同 tick 双死。 [原始数据](evidence/combat-browser.json) · [瞄准录屏](evidence/pc-aim.webm) · [双死录屏](evidence/pc-duel.webm) |
| PC 回归 | 键鼠和实验场、换弹切枪与精确瞄准、建筑阻弹和隐藏敌人、三套预设、调试、Q 指令、记分板、暂停、自动完赛与重开、单文件启动。 [日志](evidence/pc-browser.log) · [原始 JSON](evidence/pc-browser.json) · [遮挡截图](evidence/pc-range-occlusion.png) |
| 触控与装置 | Chromium 156 移动设备模拟。多触点 CDP 输入验证移动转向开火并发、捕获越界、触控取消、显隐事件处理、五种枪、玩家最后一人拾取及安装、CT 独立拆除、取消、互斥、死亡及观战切换。装置场景的站位由 localhost 测试夹具安排，玩家装置动作由触控 UI 发起。 [原始 JSON](evidence/mobile.json) · [1× 录屏](evidence/touch-and-device.webm) · [安装画面](evidence/t-install.png) · [拆除画面](evidence/ct-defuse.png) |
| T / CT 完整对局 | 通过移动界面进入，后用自动对局在同一模拟中跑完。T 开局种子 131 共 9 回合，4:5。CT 开局种子 120 共 7 回合，2:5。各自验证换边、总比分、植弹、拆除与重开。 [逐回合数据](evidence/matches.json) · [8× 双场录屏，T 在前](evidence/full-matches.webm) · [T 结算](evidence/match-t-result.png) · [CT 结算](evidence/match-ct-result.png) |
| 触控布局 | [640×360](evidence/layout-640x360.png) · [844×390](evidence/layout-844x390.png) · [800×360](evidence/layout-800x360.png)。检查画布实际 16:9、主要触控区 ≥44 CSS px、按钮间无重叠。另模拟竖屏暂停和横屏恢复。 |
| 规则回归 | 25 项 Node 测试全过。含同一步互杀、装置竞争由唯一操作员推进、弹丸汇总、120°与遮挡、AI 感知、B 预设移动和 PC 速度、三种参数预设、比分及换边。 [原始日志](integration-unit.log) |

录屏未采集音轨。失焦、捕获强制释放及触控取消已覆盖，系统切后台采用派发 `visibilitychange` 检查输入复位，并另外以浏览器横竖屏变更检查模拟暂停。桌面模拟缺少真实异形屏安全区、系统电话中断与设备降频数据。两场完整对局由 AI 驱动，触摸操作者的常规完整对局仍须真机验收。

## 运行和复验

~~~sh
npm ci
npm test
npm run build
python3 -m http.server 3010 --bind 127.0.0.1 --directory dist
~~~

保持服务器启动后另开终端。已有环境使用 Node 24、Playwright 1.65.2、Chromium 156。可通过 `CHROMIUM_PATH` 指定浏览器。浏览器运行证据建议在临时检出中采集，现有 `npm run test:browser` 会写入当前目录的 `evidence/`。

~~~sh
T120_URL=http://127.0.0.1:3010/?qa=1 npm run test:browser
node docs/research/r05/p01/browser.mjs
node docs/research/r05/p01/browser.mjs --matches
node docs/research/r05/p01/perf.mjs
node docs/research/r05/p01/combat.mjs
~~~

### 性能与测量边界

桌面 Chromium 的 844×390、DPR 2 移动模拟。每组 180 个帧间隔，CT 起始种子 120。未录屏对照在交火阶段开始采样，以 100%、65%、65%、100% 的次序执行。体感、发热、耗电、物理触摸延迟与真实设备帧率待真机实测。 [逐帧及 JS 堆数据](evidence/performance.json)

| 光栅倍率 | 画布像素 | 未录屏两次平均 FPS | 未录屏 P95 / >34 ms 长帧 | 录屏时平均 FPS |
| --- | --- | --- | --- | --- |
| 100% | 1252×704 | 59.34、57.15 | 两次 16.8 ms，0、2 帧 | 40.45 |
| 65% | 814×458 | 57.76、54.27 | 16.8、33.3 ms，1、2 帧 | 44.45 |

两档共用 40×22.5 m 逻辑视口。65% 像素数约为 100% 的 42%，这个短对照未复现稳定帧率收益。录屏从回合开始采样，涉及不同战斗阶段和录屏开销。堆代理跨四次约 6.9–10.3 MB，属于 Chromium 页面 JS 堆。 [录屏原始数据](evidence/mobile.json) · [100% 截图](evidence/raster-100.png) · [65% 截图](evidence/raster-65.png)

输入代理为 CDP 发送拖动前至游戏状态读取到 0.1 rad 变化，在一次 80 CSS px 横拖中为 40.6 ms，角度为 1.307 rad。它包含测试程序与 CDP 开销。

## 手机实机验收清单

1. 在 iOS Safari 或 Android Chrome 使用匿名浏览器打开公开链接。分别选择 CT 和 T，横屏启动。验证安全区、标题与两个拇指的可达性。
2. 用小幅和大幅拖动调整朝向，同时摇杆移动并越界拖着射击。专门感受启停、精瞄保持、垂直拖动和建筑拐角。对比默认与调整后的转向灵敏度。
3. 交替换弹、切枪及精瞄。分别测试松开射击、旋转设备、呼出系统界面后恢复。观察有无粘键、意外开火或失去控制。
4. 进攻接近掉落装置，轻点拾取，试一次因移动中断与一次完整 3 秒安装。防守尝试 5 秒拆除，中途松手再继续，并观察引爆倒计时。
5. 完成一局并重开，检查观战切换、第四回合后换边与比分。记录手机型号、浏览器、画质设置、帧率体感、发热及关键信息能否辨认。
6. 审查完成后再决定继续 P02 固定视听事件对照，或先按真机反馈调整触控。R02 的远距离观察及狙击镜设计仍单独研究。
