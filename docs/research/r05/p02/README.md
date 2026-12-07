# R05-P02 · 移动操作与相机联合实验

**待独立审查及用户真机对照。** 本轮交付一个独立实验场。对照四种触控、三种相机与两种松手策略，由用户判断哪组更易上手。 [手机横屏直接打开，无需登录](https://project-t120-mobile-study.rongchang606.chatgpt.site/)

| 记录 | 提交或来源 |
| --- | --- |
| 上轮 M0 来源 | `integration/r05-p01-mobile-candidate`，证据提交 `6b83a33519b7ecfff9987b94adf501fa66deb033`，上轮部署运行代码 `c621522407f0ffb037a98796f68ccca197756044)。[上一轮档案](../p01/VALIDATION.md) |
| 真机体验 | 保存委托中的反馈原文。R05-P01 已有初试反馈，体验验收待定。 [反馈档案](feedback.md) |
| P02 实验分支 | `research/r05-p02-mobile-control-study`，运行代码提交 `84daa948755b48ade3f7711a0947a674c61b9c50`。 [交付分支](https://github.com/rongchang606-a11y/PROJECT-T120/tree/research/r05-p02-mobile-control-study) |
| 部署 | Sites 源提交 `c48287d00dcb235c04adfa90df0628f27d44e913`，静态产物与匿名 HTTP 响应逐字节一致。匿名 Chromium 可选择 M3-B／K1、进入全屏并用摇杆开火。 [构建哈希](evidence/build.sha256) · [公开页面实测](evidence/public-smoke.png) · [新旧站校验](evidence/public-http.log) |
| 冻结保护 | `main` 仍为 `a54b5771d8f79a0770b3777d7df04c28e33adc02`。标签对象 `391db3351ce396e67154086c9f7bcc3761a0631c`，其目标提交 `b96a5646bb394e056c0d875f3818812613cae02f`。64 项冻结文件校验通过。 |

## 怎样对照

横屏后，在右上角选择「对照设置」。分别选择操作、相机、场景，点「返回实验场」。右上角「重置」会恢复相同位置、武器和种子。屏幕底部弹药栏可点按换弹。默认入口是 M0 / K0 的自由移动，用于复习基准操作。设置面板中的参数仅作用于实验场。 [设置画面](evidence/compare-options.png)

| 操作 | 左手 | 右手与开火 |
| --- | --- | --- |
| M0 | 原相对瞄准方案中的左摇杆，仅移动 | 空白区横拖转向。独立射击键按下开火，拖动时同时转向和射击。沿用 P01 的相对增益和初始死区。 [M0 画面](evidence/attack-m0.png) |
| M1 | 只移动 | 右摇杆直接映射 360° 世界朝向。内圈观察、外圈开火。回到内圈立即停火，松手保留最后朝向。 [M1 画面](evidence/attack-m1.png) |
| M3-A | 探索时朝向随摇杆，松手保持 | 超过有效区直接接管朝向并开火。反向或侧向移动时，右手继续独立控制射线。 [M3-A 画面](evidence/attack-m3-a.png) |
| M3-B | 同 M3-A | 内圈先观察，外圈开火。可在原地转向观察，回内圈仍保持观察，松手按设置恢复行走朝向。 [M3-B 画面](evidence/attack-m3-b.png) |

M0 增益默认 1，初始死区 2 CSS px。左摇杆默认 41 CSS px 半径和 0.14 径向死区。方向组的右摇杆默认 47 CSS px 半径、0.15 死区。M3-A 有效半径默认 0.28，M1／M3-B 开火阈值 0.77，退回阈值默认比进入阈值低 0.09。开火阈值下限与死区联动。方向组可用半径与阈值调整所需拖量，世界角度仍和摇杆角度一致。M3 松手可选立即恢复或保持 180 ms，静止时保留最后方向。

| 相机 | 行为 |
| --- | --- |
| K0 | 保留 P01 的 3 m 朝向偏移、角色跟随及地图边缘夹持。三组共用新视口计算。 |
| K1 | 相机以位置为中心，静止转身时地图画面稳定，视野随角色朝向更新。 |
| K2 | 默认朝向持续稳定约 0.28 s 后开始柔和偏移，最大 1.5 m，指数响应时间常数 0.24 s。转身时旧偏移先衰减，延迟后向新朝向过渡。 |

相机覆盖、角色朝向、射线与目标是否显示各有独立条件。渲染复用角色中心的 120° 扇形和墙体射线检查。闭合区域只显示降亮后的地图；隐藏靶标及其描绘、命中反馈和音效不会标出其位置。实验里没有队友共享情报。旧爆破模式的情报规则沿用。轻量明暗与实验场变化只作用于新页面。

## 全屏及场景

Canvas 铺满当前可用视口，摇杆与 HUD 使用安全区内边距。场景保持纵向 22.5 m，横向按实际宽高比扩大，相同世界单位始终等比显示。视口由动态视口单位提供初值，再按 `visualViewport` 尺寸更新。竖屏暂停并进入横屏提示。战场禁止浏览器滚动、双击缩放及触摸手势争夺，设置面板可垂直滚动。主动点「全屏」尝试原生 Fullscreen API，缺少 API 或请求被拒均保留铺满的布局并提示。 [Fullscreen API](https://developer.mozilla.org/en-US/docs/Web/API/Element/requestFullscreen) · [VisualViewport](https://developer.mozilla.org/en-US/docs/Web/API/VisualViewport) · [动态视口单位](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Values/length) · [安全区](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Values/env) · [触摸手势](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/touch-action)

桌面 Chromium 移动模拟验证了 640×360、844×390、800×360、740×310、740×385 五种可用尺寸，Canvas 与视口等大，各轴等比。验证了进入和退出原生全屏、API 缺失或拒绝时的提示，以及竖屏暂停恢复。安全区检查采用人工注入的边距；模拟视口变化用于复验地址栏引起的尺寸变化，实际 iOS Safari／Android 浏览器的系统界面及刘海需实体设备验证。 [原生全屏](evidence/native-fullscreen.png) · [竖屏暂停](evidence/portrait-paused.png) · [尺寸及控件边界](evidence/browser.json)

九个场景共用同一座实验场和碰撞数据。自由移动、拐角遮挡、静止靶、移动靶、多向延时靶、快速回身、侧身交火、后撤交火、连续交火均可单独重置。静止靶与移动靶复用射线和伤害系统；移动靶速度 1.8 m/s，固定直线往返。多向靶按照固定模拟时间出现。靶标击倒后沿用练习场重生。各组使用种子 120、B 预设、AR-34、4.5 m/s 最大基础移动速度、相同角色尺寸与同一时间步长。使用定向测试靶，没有敌方战术 AI，实验选项仅由独立实验场使用。 [九个场景定义](../../../../study/scenarios.js)

## 自动化与测量

- **同相机比较操作。** 固定 K1 和背后 6 m 靶标，M0 分开转向与射击时使用 2 次接触，M1／M3-A／M3-B 各 1 次。三组方向摇杆都能在目标首次可见的模拟步打中。M0 也可一次接触拖射，但本次过程在转到目标前先消耗 1 发。摇杆四组中性起手均未意外开火。目标角、权威射击方向、受扩散影响的实际首条弹道角均归档。输入代理从浏览器处理拖动事件计至朝向写入一次模拟步，含浏览器调度，没有物理触延或呈现扫描。该实验各组仅一次正式脚本样本，首次可见至命中的差值受脚本操作节奏影响。 [逐事件数据](evidence/browser.json)
- **同操作比较相机。** 固定 M1、角色静止，右摇杆拨 180°，比较视图中心首次发生转向的步。K0 首步 6.00 m、K1 为 0、K2 为约 0.08 m。K2 约 0.94 s 后累计约 2.87 m，偏移跨了转身前后的两个方向。844×390 的 K1 自由移动站位横纵理论观察距离约 24.35 m 和 11.25 m；东向实际遇墙于 23 m，拐角站位东向遇墙于 3 m。 [相机帧与遮挡证据](evidence/browser.json) · [108 条视线几何扫描](evidence/view-reach.json)
- **同时移动与开火。** 两种 M3 在后撤中对向前方开火成功，射击期间未观察到非预期换向。松右手且左手继续后撤时，即时档在约 16.7 ms 的下一有效模拟步交还朝向，180 ms 档实测约 183.3 ms。两档在松手后均停火。M1/M3-B 分段阈值测试涵盖重复跨界、回内圈保留观察；也验证了触控取消后停止开火与移动。 [两指侧射](evidence/strafe-two-thumbs.png) · [后撤截图](evidence/retreat-m3-a-hold.png) · [拐角截图](evidence/corner-visibility.png) · [录屏](evidence/study-run.webm)
- **性能。** 在 844×390、DPR 2、Canvas 1688×780 测量，每份样本 180 个帧间隔。无录屏样本采用固定移动靶轨迹、双手无输入。六次无录屏样本平均 58.70–60.00 FPS，P95 为 16.7–16.8 ms，各有 0–1 个超过 34 ms 的帧。完整多指实验另含录屏帧样本。桌面 Chromium 模拟的 FPS 不用于推断手机帧率、触控时延或耗电。录屏无音轨。 [无录屏帧间隔](evidence/performance.json) · [录屏场次帧数据](evidence/browser.json)
- **回归。** 31 项 Node 测试及旧版 PC 浏览器流程通过，覆盖原有键鼠、视野与阻挡、装置与完整比赛。共享 Renderer 与 Sound 只新增可选呈现参数，爆破默认调用保持原行为。 [Node 日志](unit.log) · [PC 日志](evidence/pc-regression.log)

## 真机对照步骤及待审查事项

1. 分别用 iOS Safari 或 Android Chrome 匿名打开。横屏试全屏与退出，全屏不可用时查看铺满范围。收起及展开地址栏，检查刘海附近控件，切到后台或转竖屏后返回。
2. 固定 K1，依次用 M0、M1、M3-A、M3-B 各做几次自由移动、快速回身、拐角观察和后撤交火。记录哪种更容易察觉目标、第一次开火，以及内圈是否常误触。
3. 固定最熟悉的一种操作方式，比较 K0、K1、K2。分别急转与持续看向一边，留意地图移动量、敌人从视野消失的时机和信息可读性。
4. 交替比较 M3 两档松手。在后撤时松开右手，记录是否容易丢失敌人，以及恢复探索是否迟缓。若有改动，同时记下摇杆半径、死区和射击阈值。
5. 审查重点为 K1/K2 是否损失前方观察余量、M3-A 的误开火风险、M3-B 能否自然完成内外圈切换，以及短暂保持是否值得引入。八方向视觉样例、辅助瞄准和 5v5 集成留给独立决策。

## 复验

在仓库根目录执行。

~~~sh
npm ci
npm test
npx vite build --config study/vite.config.js
python3 -m http.server 3012 --bind 127.0.0.1 --directory study/dist
~~~

另开终端测试。默认本机页面查询参数 `?qa` 开启采样接口。公开站无此接口。现有环境使用 Node 24.22.3、Playwright 1.65.2、Chromium 156.0.8078.79。可用 `CHROMIUM_PATH` 指定本地 Chromium。

~~~sh
node docs/research/r05/p02/browser.mjs
node docs/research/r05/p02/perf.mjs
node docs/research/r05/p02/view-reach.mjs
~~~
