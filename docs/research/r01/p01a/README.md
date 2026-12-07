# R01-P01A · 瞄准一致性

基准为冻结提交 b96a5646bb394e056c0d875f3818812613cae02f。候选分支仅变更 PC 指针如何进入公共模拟及当前玩家相机、准星和视野的采样。每步先完成移动，再以该角色位置和步前朝向计算相机，随后由同一画框反投影指针。准星、玩家可见性、朝向、射线使用该次提交；靠中心的原死区沿保留朝向画标记。相机偏移在下一步跟随新朝向，输入在当前步消费。角色速度、枪械和 FOV 数值未调整。

[原始对照](measurements.json) 为 6 个场景各 1、2、6 个固定步批次，合计 18 行。Node 24.22.3，种子 120，临界命中验证在隔离夹具清零随机散布。冻结公式和实际旧模拟在最大场景存在 15.14° 的已呈现准星角差。夹持视图下的横移擦边试验，旧射线脱出目标轮廓，候选命中。候选角差在这些试验为零；墙角动作仍被障碍阻断。批次验证复现 60 Hz、30 Hz 和六步追帧机制，不代表真机 120 Hz 时延。联合候选用实际浏览器另测 PC 输入和多刷新间隔。

```sh
mkdir -p /tmp/t120-aim-baseline
git archive v0.1-baseline src package.json | tar -x -C /tmp/t120-aim-baseline
node docs/research/r01/p01a/measure.mjs /tmp/t120-aim-baseline
npm test
```

变更文件为 src/input.js、src/game.js、src/intel.js、src/render.js、src/app.js 与本目录。 [既有测试日志](tests.log)

复验建议是急转时核对权威射线与交火画面，重点关注靠鼠标中心死区和地图夹持的切换感。本卡仍待独立审查及用户体验。

联合构建在 PC Chromium 录制了四次快速点击转向。测试在射击发出时同时采集权威照准快照，后来一帧样本另存，便于区分两次不同的时刻。 [画面](../../r05/p01/evidence/pc-aim.png) · [录屏](../../r05/p01/evidence/pc-aim.webm) · [逐枪数据](../../r05/p01/evidence/combat-browser.json)
