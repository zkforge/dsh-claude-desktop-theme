# 文档索引

当前规则从 [AGENTS.md](../AGENTS.md) 开始。下面区分维护规则、待评估方案与有固定基线的研究记录；历史采样不作为当前缺陷清单或新的执行授权。

## 当前维护文档

- 修改模块或数据流前读 [架构](../ARCHITECTURE.md)。
- 修改视觉前读 [设计规范](../DESIGN.md)，更新演示时读 [资源流程](presentation-assets.md)。
- 修改会话、工作树、统计与 DOM 适配前读 [运行时边界](runtime-boundaries.md)。
- 判断支持范围时读 [已知限制](limitations.md)；实机安装与取证读 [宿主兼容验收](host-compatibility.md)。
- 安装读 [安装指南](../install.md)，发布由用户按 [发版流程](release.md) 操作。

## 执行计划与待处理事项

- 已完成：[0.13.3 侧栏固定按钮](exec-plans/completed/2026-12-21-release-0.13.3.md)。

- 已完成：[0.13.2 发布准备](exec-plans/completed/2026-12-21-release-0.13.2.md)。

- 已完成：[上下文圆环与交互高亮](exec-plans/completed/2026-12-21-interaction-radius.md)。
- 已完成：[上下文圆环与明细](exec-plans/completed/2026-12-21-context-meter.md)。
- 已完成：[自定义页按钮与账号子菜单](exec-plans/completed/2026-12-21-customize-actions.md)。
- 已完成：[0.13.1 补丁发布准备](exec-plans/completed/2026-12-19-release-0.13.1.md)。
- 已完成：[会话栏保持展开与单层选择菜单](exec-plans/completed/2026-12-19-session-and-pickers.md)。
- 已完成：[GitHub v0.13.0 发布准备](exec-plans/completed/2026-12-18-github-release.md)。
- 已完成：[会话栏通高分隔线](exec-plans/completed/2026-12-18-session-divider.md)。
- 已完成：[新建页、全局圆角和菜单图标](exec-plans/completed/2026-12-18-shared-chrome.md)。
- 已完成：[右栏与全局弹出菜单](exec-plans/completed/2026-12-18-right-panel.md)。

- 已完成：[DSH 0.3 定时任务和侧栏显示](exec-plans/completed/2026-12-18-dsh-layout.md)。
- 已完成：[文档与验证入口整理](exec-plans/completed/2026-12-07-harness.md)。
- 已完成：[适配 DSH 0.3](exec-plans/completed/2026-12-18-dsh-0.3.md)。
- 后续事项：[待处理事项](exec-plans/tech-debt.md)。
- 待重新评估：[控件自渲染与 Tooltip](plan-selfrendered-controls.md)。它不是已批准的实现计划。

## 研究证据

| 记录 | 使用条件与状态 |
| --- | --- |
| [官方主题扩展面](research/dsh-official-theming.md) | 核查官方接口承诺时参考；固定于文内源码提交，新的宿主仍需核对。 |
| [宿主标记迁移调查](research/stable-host-hooks-migration.md) | 查旧构建同元素对应与迁移风险；表中“现有”指调查时基线，不是当前待改清单。 |
| [Windows 兼容审计](research/dsh-0.2.2-rc.1-windows-audit.md) | 已实施修复的证据记录；新版 Windows 原生验收仍见待处理事项。 |
| [性能审计](research/performance-audit-2026-10-18.md) | 原始失败与修复过程记录；不能将开头的历史问题视为当前仍存在。 |
| [转录性能采样](research/performance-profile-2026-10-26.md) | 复现采样方法与了解夹具边界；数字仅对应文内基线。 |
| [组件响应采样](research/component-response-audit-2026-10-26.md) | 复用性能取证工具；当时绕过重复 prepack 的记录不替代当前安装流程。 |
