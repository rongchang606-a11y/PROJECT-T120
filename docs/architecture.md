# 技术架构

## 技术取舍

**原生 Canvas 2D、现代 JavaScript ES modules、Vite 和 Web Audio。** 玩法以米为单位在纯 JS 的确定性循环中运行。浏览器负责绘图、DOM 状态和输入转换。方案可在 Node 中运行同一套逻辑，静态构建无安装和运行时网络依赖。 [Canvas API](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API) [Vite](https://vite.dev/guide/)

**替代方案。** Phaser Arcade 物理原生支持矩形和圆，也能简化精灵管理。自定义几何可以让弹道、视线与导航统一读取静态障碍，并让 Node 模拟直接复用浏览器战斗逻辑。地图扩大、动态物体复杂化后，需要重新评估网格和 Canvas 合成成本。TypeScript 和 Vitest 适合进一步强化类型与 UI 组件测试。当前模块边界小，Node test 可直接执行纯逻辑回归。 [Phaser Arcade Physics](https://docs.phaser.io/phaser/concepts/physics/arcade)

## 模块关系

| 文件 | 职责 |
| --- | --- |
| `config.js` | 预设、枪械基准、回合参数、TTK 计算 |
| `map.js` | 同源碰撞矩形、地图装饰区、爆破区、生成点与导航意图 |
| `geometry.js` | 圆体–矩形碰撞、滑移、射线、镜头、角度、视域多边形 |
| `nav.js` | 带安全余量的网格 A*、路径平滑与测距 |
| `game.js` | 固定步长和种子、角色、回合和比赛、事件缓冲 |
| `combat.js` | 弹药、换弹、枪械扩散、即时命中和衰减 |
| `objective.js` | 装置状态、有效交互、截止及胜负仲裁 |
| `intel.js` | 观测、阵营快照、过期、听觉粗方位 |
| `ai.js` | 团队调度、有限感知行为、寻路脱困、指令 |
| `art.js`、`render.js` | 静态地图烘焙、角色细节、动态可见性、雷达、曳光 |
| `app.js`、`input.js`、`audio.js` | DOM 界面、键鼠适配、帧调度、Web Audio 合成 |

浏览器帧将输入转换成 `{x,y,angle,focus,quiet,fire,interact,slot,reload}`，模拟返回可读取的状态和事件。在这个边界添加未来的输入适配器即可。画面尺寸和性能采样由浏览器管理。游戏以 60 Hz 浮点秒推进，固定随机种子复现行为，武器连续射击按理论节拍推进并允许不超过一 tick 的显示量化。

碰撞采用圆到矩形的最近点和小步滑移。射线采用 slab 交集，优先记录前方最近墙体和角色，队友阻挡弹道且免受友军伤害。AI 网格间距 0.9 m，采用八向 A* 和保守边界，路径平滑后走位。静态寻路图按地图缓存。 [A* 参考](https://www.redblobgames.com/pathfinding/a-star/introduction.html)

敌人的模型门限由镜头边界、扇形和线段遮挡联合决定。画面亮区用视角两边、可视矩形角点及障碍角点前后小角度的最近射线裁切。相同墙体数据也约束动态模型和弹道特效。阵营情报由独立存储提供，雷达按时间采样后用约 2 m 网格显示。 [视野多边形参考](https://www.redblobgames.com/articles/visibility/)

## 回合与装置仲裁

准备阶段装置待分配。开战时交给初始 T 小队的第二名角色。随后可经历携带、掉落、拾取、安装、已安装、拆除、已拆除或引爆。安装和拆除要求操作者为对应阵营、活着且有效接近。离开、移动、松键或阵亡使进度重置。拆除者更换时新进度从零起计。

同一个 tick 完成移动及交火，再推进仍有效的装置交互，最后判定胜负。已植弹时优先结算有效拆除、引爆和 CT 全灭。回合截止时仅认可在截止点内完成的安装。未植弹且双方同 tick 全灭时由防守方获胜。比分跟随队伍身份，HUD 根据当前职责将比分映射到 CT/T。

## 视觉与声音

场景烘焙到高密度离屏画布，雨棚、货柜、格栅、装卸线和地砖层次为原创程序图层。装备模型有不同轮廓、移动摆动、瞄准细节和换弹位移。射击用固定时长的火光、曳光、命中碎屑及短反馈。枪声、脚步和装置提示由 Web Audio 的噪声与振荡器合成，按听觉事件调节音量和声相。 [Web Audio API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API)
