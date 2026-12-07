# PROJECT T120 · 项目总入口

最近更新于 **2026-12-07**。

PROJECT T120 是移动 Web 优先的 2D 横屏俯视角轻战术竞技射击项目。V0.1 冻结版首要平台为 PC Web。玩家和九名 AI 在《物流枢纽》进行 CT/T 双点爆破。主体验由朝向视野、建筑遮挡、即时命中和视觉弹道共同构成。V0.1 核心玩法原型据用户转达获阶段性独立审查有条件通过，项目进入长期研发管理阶段。

| 项 | 当前记录 |
| --- | --- |
| 有效可玩版本 | V0.1 |
| 冻结标签 | `v0.1-baseline` |
| 标签指向的基准提交 | `b96a5646bb394e056c0d875f3818812613cae02f` |
| R00 范围 | 知识体系、研发规范和交接验证，独立审查通过。交付分支 `research/r00-project-foundation` |
| 当前移动对照 | 用户暂定认可的双摇杆版，提交 `01d58164185504fbcd1fe610120c86057d3f8122`。 [公开对照](https://project-t120-mobile-dual-stick.rongchang606.chatgpt.site/) |
| 当前联合候选 | P0–P3 / G01 独立研发分支，待独立审查与实体手机验收。 [交接](../research/t120-p0-p3/README.md) [公开 HTML 审查](https://project-t120-combat-candidate.rongchang606.chatgpt.site/review/) |

关键约束为单人加九名 AI 的 5v5、120° 角色朝向视野、建筑遮挡、移动 Web 优先。当前产品范围排除主动技能、经济、真实联网、局外成长及商业化功能。原生 Canvas 2D、JavaScript ES Modules、Vite、Web Audio 为本阶段技术基线。 [产品基线](01_PRODUCT_BASELINE.md) [公开试玩](https://project-t120-logistics.rongchang606.chatgpt.site)

## 知识体系导航

| 文档 | 职责 |
| --- | --- |
| [01 产品基线](01_PRODUCT_BASELINE.md) | 用户确认的产品要求、当前范围和排除项 |
| [02 当前工程状态](02_CURRENT_STATE.md) | 从基准代码及运行证据核对实际实现 |
| [03 项目历程](03_PROJECT_HISTORY.md) | 阶段、来源、历史缺口 |
| [04 决策日志](04_DECISION_LOG.md) | 稳定编号和可追溯的决策沿革 |
| [05 技术地图](05_TECHNICAL_MAP.md) | 模块职责、调用关系、关键交接点 |
| [06 研究索引](06_RESEARCH_INDEX.md) | 已归档实验、证据等级和候选研究 |
| [07 用户反馈](07_USER_FEEDBACK.md) | 十条体验整理陈述与分栏登记 |
| [08 问题与假设](08_KNOWN_ISSUES.md) | 可证事实、样本观察、待复现风险 |
| [09 研发工作流](09_PRODUCTION_WORKFLOW.md) | 角色分工、研究至生产各环节 |
| [10 独立审查规范](10_ACCEPTANCE_PROTOCOL.md) | 材料清单、状态和验收边界 |
| [11 后续路线](11_NEXT_STEPS.md) | R01–R04、G01、S01 的依赖与待确认项 |

## 推荐阅读路径

- **接管规划**　产品基线 → 工程状态 → 项目历程 → 决策日志 → 用户反馈 → 后续路线。
- **工程执行**　工程状态 → 技术地图 → 问题与假设 → 研究索引 → 工作流。 [Git 与版本规范](../standards/git-and-versioning.md)
- **独立审查**　[早期结论登记](../review/v0.1-independent-receipt.md) → [V0.1 原证据与复验](../review/v0.1/README.md) → [独立审查规范](10_ACCEPTANCE_PROTOCOL.md) → [R00 交付与内部交接检查](../review/r00/README.md)。

## 原始证据与缺口

已留档源码及校验、地图与参数、脚本测试、逐回合数据和实机录像。独立审查结论来自用户在 R00 的转达，完整原始报告和条件明细待补。十条用户实机反馈整理稿已登记，逐字原话、试玩会话参数和原始录制待补。部分技术风险尚待专门对照复现。 [V0.1 冻结校验](../review/v0.1/frozen.sha256) [源码及证据标签](https://github.com/rongchang606-a11y/PROJECT-T120/tree/v0.1-baseline) [录像与截图](../review/v0.1/evidence.md) [历史缺口](03_PROJECT_HISTORY.md#历史证据缺口)
