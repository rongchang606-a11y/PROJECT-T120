# 冻结版本技术地图

适用于 [V0.1 基准](00_PROJECT_INDEX.md)。模块按调用边界整理，详细构建说明与原始图示保留在 [冻结架构](../review/v0.1/architecture.md)。

| 责任域 | 主要入口 | 依赖与影响 |
| --- | --- | --- |
| 浏览器入口 | [index.html](../../index.html) [app.js](../../src/app.js) [input.js](../../src/input.js) | `app.js` 采集键鼠动作、推进固定步长、更新界面、调度渲染和声音。QA 读取接口限定回环主机及显式查询参数 |
| 回合和队伍 | [game.js](../../src/game.js) [objective.js](../../src/objective.js) | `Game.step` 每步依序决定动作、移动、结算射击、推进装置和回合结果。阵营互换与固定队伍积分在 `game.js` |
| 射击 | [combat.js](../../src/combat.js) [config.js](../../src/config.js) | 配置提供预设、基础值和限制；即时命中查询共同几何。`fire` 可在同一模拟步立即改变生命状态，渲染消费射击事件 |
| 地图、碰撞、相机和视野 | [map.js](../../src/map.js) [geometry.js](../../src/geometry.js) [nav.js](../../src/nav.js) | 同源墙体用于圆形角色移动、墙体射线、可见性和网格导航。`camera` 提供屏幕范围，`visible` 叠加角度和墙体测试 |
| AI、感知和阵营信息 | [ai.js](../../src/ai.js) [intel.js](../../src/intel.js) | `teamTick` 管理队伍，`botAction` 生成与玩家同类的行动输入。`observe` 写入队伍快照。AI 也能访问当前 `game` 状态，权限边界需继续审查 |
| 画面与声音 | [render.js](../../src/render.js) [art.js](../../src/art.js) [audio.js](../../src/audio.js) | 绘图读取状态、事件和视线；程序化素材和 Web Audio 合成就地生成。声音方位使用 `intel.js` 的听声判断 |
| 构建、复现、运行证据 | [package.json](../../package.json) [Node 测试](../../tests/game.test.mjs) [浏览器测试](../../scripts/browser.mjs) [对局模拟](../../scripts/simulate.mjs) | Vite 构建静态站点；测试与浏览器共享纯模拟。证据脚本会写文件，隔离复验可保护基准原件 |

## 交接中的耦合点

- **枪械与观察**　武器最大射程、相机几何、瞄准方向、遮挡和反馈构成同一条信息链。对局中实际获得的有效观察距离需在场景内核对。
- **地图与队伍**　建筑定义同时影响路线、视线、压制、转点和小队聚集。AI 调整应带同地图和人机双方的对照。
- **时间与事件**　60 Hz 固定步长、随机种子和射击迭代顺序会影响事件复现。脚本运行需声明种子、预设、阵营和回合阶段。

对应的证据和待复现问题以 [问题登记](08_KNOWN_ISSUES.md) 为准。 [现有运行说明](../../README.md)
