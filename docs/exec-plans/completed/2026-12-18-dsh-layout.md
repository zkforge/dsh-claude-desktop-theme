# DSH 0.3 定时任务和侧栏显示

在 DSH `0.3.0-rc.4` 的隔离桌面中复现并验证两处布局修复。

- 定时任务页的滚动容器铺满窗口，网格按内容高度靠上排列。切换「我的」和「模板」时，标题与工具栏之间只保留管理页行距。
- 侧栏面板图标可能位于宿主新增的 `sidebar.panel.icon` 包装层内。只在已装饰的图标区域隐藏原图，卸载恢复原图和按钮。

[定时任务回归](../../../tests/host-rc22-browser.test.mjs) 和[侧栏导航回归](../../../tests/sidebar-navigation-browser.test.mjs) 覆盖两种结构。[实机验收](../../host-compatibility.md) 检查模板页布局与主题图标数量。
