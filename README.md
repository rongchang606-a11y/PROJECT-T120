# PROJECT T120 · V0.1

《物流枢纽》是 PC Web 单人俯视角战术射击原型。选择 CT 或 T、主武器和战斗预设，即可进入一局由玩家与九名 AI 组成的双爆破点对抗。默认预设为 B 均衡。

## 项目知识体系

长期研发的产品基线、工程现状、用户原始反馈、研究路线与审查规范由项目总入口集中导航。 [项目总入口](docs/project-memory/00_PROJECT_INDEX.md)

## 运行游戏

公开试玩入口，使用桌面浏览器。 [启动 PROJECT T120](https://project-t120-logistics.rongchang606.chatgpt.site)

- `dist/T120.html` 是内联构建，可用支持本地 HTML 的现代桌面浏览器打开。管理策略限制本地文件时，可通过下面的 HTTP 方式运行。
- `dist/` 是构建好的静态站点。运行 `python3 -m http.server 3000 --directory dist`，打开 `http://localhost:3000/`。
- 从源代码重建需 Node.js 20.19+ 或 22.12+。本次验证使用 Node.js 24.22.3。

```sh
npm ci
npm run build
npm run preview
```

开发模式运行 `npm run dev`。生产预览使用端口 3000。对局、声音与图像在浏览器中生成。

## 操作

| 输入 | 行动 |
| --- | --- |
| WASD | 移动 |
| 鼠标 | 瞄准和转向 |
| 左键 / 右键 | 射击 / 精确瞄准，可同时按下 |
| Shift / R | 静步 / 换弹 |
| 1 / 2 | 主武器 / P12 手枪 |
| E | 拾取装置，按住安装或拆除 |
| Q | 战术指令 |
| Tab / Esc | 战绩 / 暂停 |
| ← / → | 阵亡后切换观战队友 |
| F2 | 调试与实验参数 |

战斗实验场提供固定靶和复位。比赛期间可在准备回合换枪。F2 的设置通过「应用设置并重置」生效，视野和导航调试由对应选项开启。

## 复验

```sh
npm test
npm run map
npm run simulate
# 保持生产预览在另一个终端运行
npm run test:browser
npm run record
```

浏览器脚本默认使用 `/usr/bin/chromium` 或 Playwright 已装 Chromium。可以通过 `CHROMIUM_PATH` 指定浏览器，或运行 `npx playwright install chromium`。录屏另需 `npx playwright install ffmpeg`。验证入口 `/?qa=1` 仅在本机回环主机名上启用，提供状态采样及加速供脚本使用。

## 交付索引

- [设计文档](docs/design.md)、[技术架构](docs/architecture.md)、[AI 行为](docs/ai.md)
- [地图与攻防分析](docs/map-analysis.md)、[地图平面图](evidence/map.png)、[导航测量](evidence/map-metrics.json)
- [参数与实验](docs/experiments.md)、[模拟汇总](evidence/simulation-summary.json)、[逐回合数据](evidence/simulation-rounds.ndjson)、[关键事件流](evidence/simulation-events.ndjson)
- [测试与交付报告](docs/report.md)、[阶段记录](docs/progress.md)、[已知问题与后续建议](docs/known.md)
- [第三方依赖与资产许可](docs/licenses.md)

## V0.1 冻结与独立审查

Git 标签 `v0.1-baseline` 包含原始运行代码、构建与测试证据。完整审查矩阵、校验清单、录屏及截图入口集中在审查目录。 [独立审查材料](docs/review/v0.1/README.md)
