# 技术架构与基准复现

客户端采用 JavaScript ES modules、原生 Canvas 2D、Web Audio 和 Vite。完整战斗在 60 Hz 固定步长的纯 JS 模拟中推进，浏览器层转换键鼠输入、显示战局并播放效果。固定随机种子供脚本重演，静态公开版由浏览器本地运行。

```mermaid
flowchart LR
  Input["键鼠 input.js"] --> App["浏览器帧循环 app.js"]
  App --> Game["固定步长 game.js"]
  Cfg["配置 config.js 和地图 map.js"] --> Game
  Game --> AI["战术和个体控制 ai.js"]
  Game --> Combat["命中与枪械 combat.js"]
  Game --> Objective["爆破规则 objective.js"]
  AI --> Nav["A* nav.js"]
  AI --> Intel["感知与情报 intel.js"]
  Nav --> Geo["碰撞、射线和镜头 geometry.js"]
  Intel --> Geo
  Combat --> Geo
  Objective --> Geo
  App --> Render["地图、角色与雷达 render.js / art.js"]
  Render --> Geo
  App --> Sound["声音 audio.js"]
  Sound --> Intel
  Tests["Node tests + 模拟脚本"] --> Game
  Browser["Playwright 浏览器测试"] --> App
```

## 模块责任和复验

配置、几何和地图点位是可复验的输入。对局引擎依序更新动作与位移、处理交火、推进装置交互并裁决回合。渲染和听觉读取角色及事件。准备、结算、换边和比分由固定队伍身份推进。 [原始架构](../../architecture.md) [引擎](../../../src/game.js) [装置状态机](../../../src/objective.js)

| 路径 | 内容 |
| --- | --- |
| `src/`、`index.html` | 运行代码、界面、程序化素材定义和配置 |
| `dist/` | 原始静态构建，以及可通过 HTTP 直接运行的 `T120.html` 单文件 |
| `scripts/`、`tests/` | 构建封装、测试、地图测量、模拟和录屏脚本 |
| `evidence/` | 原始运行日志和媒体；同构建追加采集置于 `review-v0.1/` |
| `docs/review/v0.1/` | 独立审查说明、完整性清单和额外采集脚本 |

从标签导出到临时目录再执行 `npm ci`、`npm run build` 和 `npm test`，可保持留档原件便于比较。`npm run map`、`npm run simulate` 和浏览器测试会写证据路径，建议同样在临时副本复跑。 [运行与复验命令](../../../README.md)

旧公开站点的部署源提交为 `110d163b6fadb003213080e9059bfc3bff13a5d0`，属于发布用仓库。GitHub 的基准提交包含完整工程与本次审查材料，通过首页、JS 和 CSS 的 SHA-256 与该部署对应。 [原部署及校验值](../../../evidence/deployment.json)
