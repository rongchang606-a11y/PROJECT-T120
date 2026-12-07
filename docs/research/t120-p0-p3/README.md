# PROJECT T120 · P0–P3 / G01 交接

**当前状态：待独立审查及用户实体手机验收。** 项目运行约束为移动 Web 优先、5v5 单人人机、CT/T 双点爆破、120° 朝向视野与建筑遮挡。PC 键鼠及原有实验场仍可用。

[统一 HTML 审查](https://project-t120-combat-candidate.rongchang606.chatgpt.site/review/) · [综合候选](https://project-t120-combat-candidate.rongchang606.chatgpt.site/) · [公开双摇杆基准](https://project-t120-mobile-dual-stick.rongchang606.chatgpt.site/) · [项目知识体系](../../project-memory/00_PROJECT_INDEX.md)

## 基准与检查点

| 基准或阶段 | 提交 | 证据与职责 |
| --- | --- | --- |
| 用户暂定认可的公开移动版 | `01d58164185504fbcd1fe610120c86057d3f8122` | [部署字节校验](data/baseline-verification.log) |
| 指定战斗空间采样及分支起点 | `0980933abe93079241bb965c82ba8c869abccfd2` | [输入材料](../r05/p04/p00/README.md)，运行文件与公开基准一致 |
| P0 | `6d5c489f9f31e30b9b6b3e33b94e224495ca09a0` | [空间对照](P0.md)，三套地图及临时基线 |
| P1 | `1d3f140129315a1a5b8731db07ad8af09ab20647` | [操作](P1.md)，触控及横屏 HUD |
| P2 | `0862eec1ce47e567a21fabdbeb86c17e58d0ddac` | [反馈](P2.md)，等事件声画对照、同帧伤害回归 |
| P3 初选 | `519ce089dbc0b96320f790e96948a1e2e9d87ec5` | [武器与战术](P3.md)，保留失败选项及更正记录 |
| G01 | `a2eeca5e12c946f748721fc4eaf5f62c7193f5c6` | [联合回归与复审事项](G01.md)，生产构建、逐局模拟、录屏 |

分支为 `research/t120-p0-p3-autonomous`。每个检查点可独立检出并构建。原始样本与测试脚本随分支归档，当前公开站部署来自最终运行提交。

## 直接对照

- P0 地图入口继承同一基准射击、AI 设置与操作。 [A 原图近景](https://project-t120-combat-candidate.rongchang606.chatgpt.site/?p0=A) · [B 紧凑双庭](https://project-t120-combat-candidate.rongchang606.chatgpt.site/?p0=B) · [C 室内穿行](https://project-t120-combat-candidate.rongchang606.chatgpt.site/?p0=C)
- 综合候选可在同图关闭新增反馈或对照原 AI／观察机制。 [基础反馈](https://project-t120-combat-candidate.rongchang606.chatgpt.site/?feedback=base) · [原 AI 与普通观察](https://project-t120-combat-candidate.rongchang606.chatgpt.site/?tactics=base)
- 两版使用同类遭遇夹具与模拟双指，游戏音轨未采集。 [并排对照](media/g01-comparison.mp4) · [录制过程](data/media-g01.json) · [两版独立合成枪声](P2.md) · [双阵营完整自动对局](media/g01-full-matches.webm)

## 复现

使用 Node 24.22、`npm ci` 后运行对应命令。Chromium 156 浏览器样本使用 Playwright 1.65.2，DPR 2 的横屏移动模拟；`?qa=1` 仅用于测量入口，正常试玩默认无调试对象。生成平面图需要 Python Pillow 与 Noto Sans CJK。视频转码需要 ffmpeg。

```bash
npm ci
npm test
npm run build
npm run preview
node docs/research/t120-p0-p3/tools/measure.mjs p0
node docs/research/t120-p0-p3/tools/measure.mjs g01
node docs/research/t120-p0-p3/tools/measure.mjs heldout
node docs/research/t120-p0-p3/tools/weapons.mjs
python3 docs/research/t120-p0-p3/tools/plan.py
```

从 `01d58164185504fbcd1fe610120c86057d3f8122` 另行构建公开基准。以 `T120_CANDIDATE`、`T120_REFERENCE` 给脚本传入候选与旧构建服务的根地址。P1 原缺陷重放使用原 P0 检查点。P2 的合成音轨需要 Vite 开发地址供离线声学测量导入模块。

```bash
T120_CANDIDATE=http://127.0.0.1:3020/ T120_REFERENCE=http://127.0.0.1:3017/ node docs/research/t120-p0-p3/tools/g01.mjs
T120_CANDIDATE=http://127.0.0.1:3020/ T120_REFERENCE=http://127.0.0.1:3017/ node docs/research/t120-p0-p3/tools/media.mjs g01
T120_URL='http://127.0.0.1:3020/?qa=1' T120_EVIDENCE=/tmp/t120-matches node docs/research/r05/p01/browser.mjs --matches
```

`data/` 保存带种子、阵营、回合事件和对照数据；`media/` 保存实际画面、视频和 P2 合成音轨。统一 HTML 可以由任意静态 HTTP 服务浏览，仓库中的入口名为 `review.html`。GitHub 上的 Markdown 页可浏览对应证据。

## 原始证据与审查边界

模拟用于比较特定地图、AI 和种子的行为。手机画幅、触控、显隐与交互测试使用 Linux Chromium；不同设备与实体拇指体验尚待用户验证。同类遭遇分屏两侧因地图不同而使用不同位置。装置引爆由单元场景与所有自动种子共同记录。P3 尚有门洞重叠、植弹后节奏和狙击观察可读性待验收。 [G01 原始结果与审查清单](G01.md)

## 公开发布校验

用无登录 Chromium 打开了综合候选和 A/B/C 的独立入口并进入战斗。核对公开 HTML 的 39 个相对资源并加载了对照视频元数据。公开部署中的入口、独立构建、JS、CSS、报告 HTML、视频及联合模拟数据均与发布归档逐字节一致。远端 main 和冻结标签指向复验通过。 [匿名浏览器记录](data/g01-public-browser.json) · [公开部署与文件校验](data/g01-publication.log)
