# T120-R05-P04-P00 · 战斗空间联合设计资料

采样基准为 `01d58164185504fbcd1fe610120c86057d3f8122`，即已推送的 `fix/mobile-directional-controls`。其中公开游戏运行代码为 `a5715c392dc3d9dfa5d2b5e817e7ab163fdfd72f`。使用基准源码重建，HTML、CSS、JavaScript 和独立 HTML 均与当前公开部署逐字节一致。 [公开基准试玩](https://project-t120-mobile-dual-stick.rongchang606.chatgpt.site/) · [构建核验](data/build-verification.log) · [SHA-256](data/build.sha256)

用户暂定认可当前操作逻辑，并反馈实机画面覆盖偏大、建筑占据较多视觉空间。此档案仅供空间联合设计审查，数字记录碰撞、屋顶和遮挡等可测量事实；建筑用途与战术价值等待总控和用户判断。

**离线审查**　下载 ZIP，解压后打开 `review.html`。地图、成对画面、三段视频和参数表可以在同一页查看。GitHub 在线入口可直接使用本页索引。若本地浏览器限制文件协议，可在解压目录启动本地 HTTP 服务。 [审查页资源完整性检查](data/evidence-check.json)

## 地图

![当前《物流枢纽》完整俯视图](maps/01-art.png)

| 文件 | 内容 |
| --- | --- |
| [高清完整俯视图](maps/01-art.png) | 当前 `bakedMap(depot)` 的 2736 × 2432 px 原始输出，无相机裁剪 |
| [去装饰的碰撞平面](maps/02-collision.svg) | 只显示当前 30 个碰撞矩形。区分建筑屋顶、围墙和结构墙、货柜与箱体 |
| [路线、出生点、爆破点和掩体图](maps/03-tactical.svg) | CT/T 各五个出生位、A/B 站区和入口、CT 初始防守位、T 进攻路线 |
| [标注尺寸的等比图](maps/04-scale.svg) | 外框、网格、比例尺、站区尺寸及九个通道截面 |
| [完整地图上的实际手机镜头](maps/05-camera.svg) | 同一 CT 出生站位的 16:9、19.5:9、20:9 矩形和边缘夹持示例 |
| [空间测量采样图](maps/06-stations.svg) | S01–S12 默认朝向及四个原始可见区示例 |

各矩形坐标、尺寸与类别可直接导入表格。地图坐标以左上为原点，东为 +X、南为 +Y。 [碰撞原始 CSV](data/walls.csv)

## 手机横屏截图

Chromium 移动模拟，858 × 396 CSS px、DPR 2，PNG 为 1716 × 792 px。每对保留完整游戏 HUD 和触控控件。正常图与全知调试图的相机、角色坐标、朝向、血量、模拟 tick 和射击事件一致，仅开关游戏已有的全知视角。部分场景用本机已有 QA 接口复现站位，交火用原核心模拟产生，模板数据与事件均已归档。

| 场景 | 正常玩家视野 | 关闭迷雾对照 |
| --- | --- | --- |
| 出生区 | [正常](stills/01-spawn-normal.png) | [调试](stills/01-spawn-omni.png) |
| 正常移动通道 | [正常](stills/02-lane-normal.png) | [调试](stills/02-lane-omni.png) |
| 建筑转角 | [正常](stills/03-corner-normal.png) | [调试](stills/03-corner-omni.png) |
| 开阔交战区域／北连接道 | [正常](stills/04-open-normal.png) | [调试](stills/04-open-omni.png) |
| A 爆破点 | [正常](stills/05-site-a-normal.png) | [调试](stills/05-site-a-omni.png) |
| B 爆破点 | [正常](stills/06-site-b-normal.png) | [调试](stills/06-site-b-omni.png) |
| 单人交火 | [正常](stills/07-duel-normal.png) | [调试](stills/07-duel-omni.png) |
| 多人交火 | [正常](stills/08-crossfire-normal.png) | [调试](stills/08-crossfire-omni.png) |

[配对校验和逐帧源状态](data/stills.json)

## 录屏

| 视频 | 画面 | 证据 |
| --- | --- | --- |
| [移动、转向和建筑遮挡](video/01-traversal.mp4) | 11.56 s。受控起点，触控绕过联运办公室，目标由隐藏转为可见，随后转身离开视野 | [起点、可见时与转开后状态](data/demos.json) |
| [遭遇、瞄准、射击及移动交火](video/02-moving-contact.mp4) | 9.80 s。受控起点，左摇杆转向发现敌人，再一边后撤一边用右摇杆开火 | [朝向、移动速度与交火事件](data/demos.json) |
| [完整 5v5 爆破回合](video/03-full-round.mp4) | 49.84 s，含准备与结算。默认种子 120／B 预设，T 方玩家槽位由触控脚本操作，阵亡后按游戏规则同阵营观战。B 点安装、CT 拆除，正式回合 42.25 s | [逐阶段运行摘要](data/round.json) |

三段均为 **1× 移动浏览器模拟**，858 × 396 px、25 fps 录屏文件，H.264 MP4。触控采用 Chromium CDP 的多指事件。没有实体手机或人工对战录像。录制链未采集音轨，视频帧率也不代表游戏渲染性能。

## 参数和空间占比

- [实际参数与视口、像素、射程、TTK 表](PARAMETERS.md)
- [完整地图参数与九个通道截面](data/parameters.json)
- [三种比例的实际运行标定及各枪角色像素包围盒](data/viewport-runtime.json)
- [12 站位 × 3 画幅占比原始 CSV](data/space.csv) · [逐格统计与多边形面积](data/space.json)
- [12 站位 × 3 画幅 × 8 朝向的最远观察距离](data/headings.csv)
- [60 条出生位路径与 6 条 A/B 转点的点列、距离及无对手跑时](data/routes.json)

建筑屋顶单独统计，全部碰撞还包括围墙和货柜等。墙后占比只计算在 120° 扇形内、被碰撞遮挡的空地，与建筑实体和视野扇形外的空地分列。百分比使用全相机矩形作分母。数据用于记录几何及视线，未对空间是否有效作判断。

## 采集环境与复验

Chromium 156.0.8078.79、Playwright 1.65.2、Node 24.22.3。使用当前浏览器构建和已存在的 QA 入口，未改游戏源码、地图、镜头、枪械或构建配置。真机系统栏、异形屏安全区、缩放、显示亮度和触控体感未纳入。测量取默认 B 预设、缩放 1；角色像素尺寸是静止朝东的图层包围盒，实际跑步和后坐轮廓会变。无对手路径时间是相同核心模拟的走位基线，实战受绕行、交火、精瞄及队友避让影响。

在工作区复制或签出采样基准，构建到临时目录，保留该临时根下的 `dist/` 与 `src/` 以便画布和源资产导出。默认采集地址是 `http://127.0.0.1:3016/`，也可通过 `T120_SPACE_URL` 指定。以下命令从资料分支仓库根目录运行，使用现有 Playwright、Chromium 和 FFmpeg。录制会写入目录中的同名文件，正式证据可先复制备份或通过 `T120_SPACE_EVIDENCE` 指定空的输出目录并创建 `data/`、`maps/`、`stills/` 与 `video/`。

~~~sh
node docs/research/r05/p04/p00/measure.mjs
node docs/research/r05/p04/p00/stills.mjs
node docs/research/r05/p04/p00/maps.mjs
node docs/research/r05/p04/p00/demos.mjs
node docs/research/r05/p04/p00/round.mjs
node docs/research/r05/p04/p00/report.mjs
~~~

本轮止于资料采集，等待联合设计。
