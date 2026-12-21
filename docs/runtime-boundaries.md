# 运行时边界

这里保留修改功能时不能仅从界面猜到的状态和操作约束。层间依赖与通用清理规则见 [架构](../ARCHITECTURE.md)，外观取舍见 [设计规范](../DESIGN.md)。

## 会话维护与工作树

### 清空上下文

[clear.ts](../src/host/clear.ts) 在 Agent 的 `runMaintenance` 中读取权威 surface，保留 system、developer 工具配置及 `agent-instructions`／`skill-catalog`。替换前写 `compaction/prune`，使上下文计数扣除旧内容；末尾使用自有 `ccd-clear` 来源的 `user/message` 标记并等待 `sessions.flush`。该消息允许处在轮次之间，不能换成要求开放步骤的 developer 消息，也不能虚构轮次。

原始日志、会话身份和目录保留。`ccdClear` 投影随日志重放发布边界；[clear-history.ts](../src/client/compat/clear-history.ts) 按边界、`anchorSeq` 与轮次隐藏旧行，历史展开只影响显示，不恢复模型上下文。关闭插件恢复原始历史展示，清空本身仍然有效。修改事件时运行 [clear.test.ts](../tests/clear.test.ts)，它经过真实 V4 编解码及轮次关系校验。

### 工作树与基准分支

[git.ts](../src/host/git.ts) 只列出注册工作区的本地分支。客户端的 [workspace-branch.ts](../src/client/compat/workspace-branch.ts) 只暂存新工作树基准分支；原目录不执行 `git switch`，未提交文件留在原目录。

[workspace-worktree.ts](../src/client/compat/workspace-worktree.ts) 保存当前新会话选择，直到首次普通消息发送前才创建工作树。宿主没有 before-send 注册入口，因此挂载期间包装 `conversation.sendSession`；成功后原样转交文本、附件和发送模式，失败返回宿主 `SubmitOutcome` 让原生流程恢复草稿。释放恢复原方法，命令仲裁仍归宿主。

[worktree.ts](../src/host/worktree.ts) 核对注册工作区的会话成员、Agent 和原始目录，在 `runMaintenance` 中通过 `agent.session.readEvents()` 检查用户消息和回合开始事件。仅调整模型或 Agent 预设的会话仍可创建工作树。通过检查后调用可选 `worktrees.create`。名称和目录由运行时生成。客户端合并同会话并发创建，Host 在当前挂载内保留成功结果，避免响应丢失后重试重复创建。失败允许显式重试，可能残留的目录与分支由宿主错误说明，插件不自动删除。

## 用量、上下文与环境

- 全局统计用 `ccdUsage` 日志投影聚合；整日志会话用量直接读宿主 `tokenUsage` / `sessionStats`。两者不能混用。会话 TPS 是结算后的 decodeTokens / decodeMs，缺失分母显示不可用；`ccdSessionInfo` 只补人类提示次数，包含分叉继承前缀。
- `ccdContext` 补充宿主三类 token 数缺少的逐项明细，按 token meter 的启发式重新计价并严格应用 `surfaceOp`。压缩是范围替换，不是追加；状态版本变化需考虑宿主投影缓存重建。
- 上下文头部读宿主 `contextPressure`，明细读 `contextBreakdown` 和插件投影；两种采样口径可能不同，不补造“估算差额”条目。自动压缩余量只来自实际启用的 compaction 配置，没有配置时不展示。
- [session-info.ts](../src/host/session-info.ts) 从会话 observation 取得 workingDirectory，释放 observation 后执行只读 Git 查询，不恢复 Agent、不读取客户端任意路径。环境卡只在可见时轮询，旧会话的延迟响应不能覆盖新会话。
- 技能路径优先由宿主 skills 目录取得；缺少路径的内置技能通过 Host 注册表查找，只返回已注册技能的文件。文件地址由 [sidebar-view.ts](../src/client/compat/sidebar-view.ts) 统一组成，与原生文件树同址以复用预览。
- 余额读取器由侧栏与账号菜单共享。失败清除旧明细；`balance-ledger` 只记录本机观测到的每日余额下降，不是完整账单。峰谷日历未覆盖的年份不外推。

对应回归入口为 [统计服务](../tests/stats-service.test.ts)、[上下文投影](../tests/context-projection.test.ts)、[会话信息](../tests/session-info.test.ts) 与 [余额](../tests/deepseek-balance.test.ts)。

## Composer 与菜单

[共享菜单样式](../src/client/theme/menus.css) 覆盖宿主 MenuSurface、独立菜单、模型和设置选择器。带搜索的 MenuSurface 将 `role="menu"` 放在内部结果列表上，只有外层绘制面板。定位、焦点、事件和数据由各自入口管理。右栏「＋」从宿主工具目录与快捷键表读取内容，传入触发按钮所在的分栏，在切换会话时关闭。

[ModelControls](../src/client/features/model-controls/ModelControls.tsx) 通过官方 ModelDirectory 提交选择。常用模型存在本机 localStorage，不写 profile；当前提交未完成时拦截重复选择，保留控件显示。

权限与计划是不同的宿主事实。[permission-plan-port.ts](../src/client/compat/permission-plan-port.ts) 优先订阅活动会话 `projections.faceOf("plan")`，包含 pending 目标；只有没有活动绑定时才回退列表投影。实时值缺失不能用旧列表覆盖。缺少 `remote.commands` 时隐藏计划入口。切换计划通过宿主 `/plan` 命令，切回权限前先退出计划。输入 `/plan` 草稿不等于计划已经开启，模型回复也不决定计划状态。

Agent 预设的标题和说明保留宿主原文，插件只附加样式标记和数字快捷键；语言切换先撤回旧语言适配再重新匹配。数字快捷键只在菜单打开且不处于输入、组合输入或重复按键时生效。

[上下文入口](../src/client/compat/composer-status-order.ts) 的圆环显示宿主用量读数，按下时取消悬停提示。[面板驱动](../src/client/compat/context-panel.ts) 在捕获阶段处理点击，独立控制开合，避免宿主将面板内的点击判为外部点击。打开时展示分类明细，自动压缩阈值取自生效的宿主策略，箭头控制说明文字的显示。会话切换、锚点消失和页面切换关闭面板。

[view-options.ts](../src/client/compat/view-options.ts) 读取并点击隐藏的宿主菜单，因为公开 UiWorkspace 服务不发布那三项视图设置。读取失败时交回原生菜单；完成后等待 React 提交关闭再清理隐藏标记，避免旧 DOM 导致重复切换。`showEmptyGroups` 与 `groupByStatus` 则是插件配置。

## 导航、列表与右栏

侧栏搜索行打开自有模态面板；宿主搜索输入框仍留在原父节点并可接收快捷键焦点，捕获 focusin 后先失焦再打开面板，避免关闭时将焦点还给隐藏输入框。面板读取宿主会话、工作区和定时任务目录；标题搜索之外的正文搜索走宿主服务，过期结果不覆盖新查询。

空分组的展开态读渲染行；折叠态读权威会话和工作区成员。源未就绪时保留未知分组，临时空白会话不计作历史；树模式保留有历史的祖先。按状态分组保留原生行及其操作，置顶成员来自宿主集合。0.3 通过独立的 `uiSession.sessionStatus` 服务提供状态，缺失时从原生状态标记和会话目录读取。导航历史仅存当前挂载的有限访问记录，不改浏览器 history。

右栏的当前装配是 [mount.ts](../src/client/features/right-panel/mount.ts) 与 [right-single-pane.ts](../src/client/compat/right-single-pane.ts)：将恢复的浮窗停靠回原生标签布局。旧 `right-panes` / `pane-tiles` 文件和回归仍存在，不能据此把它们写成当前启用的布局。

Files 过滤只检索已加载行，保留匹配祖先。新版 preview 自带 navigator 时复用它；树关闭会卸载 navigator，重新搜索须等待树和过滤框挂载。查询和树折叠状态在同次挂载的节点替换后恢复，不另读未展开目录。

[会话信息](../src/client/features/session-info/mount.ts) 优先注入宿主的会话面板分区和环境行，沿用宿主的开关、折叠与排序。两列放得下时，[会话栏样式](../src/client/features/session-info/session-info.css) 让原生宽度探针报告可停靠，并为输入框和正文留出空间。仅用边距把浮层排成两列会保留宿主的外部点击关闭行为。窄到无法并排时保留原生浮层。停靠栏和浮层均按会话视口的全高布局，输入框高度不影响分隔线。仅当前会话的可见面板显示读数。没有该插槽时才绘制独立按钮和分区，开关、折叠与顺序保存在 localStorage。

## 转录、动效与宿主代次

正文流式淡入使用 CSS Custom Highlight Range，只处理新增可见正文，保留 React 文本。代码、链接和 compact 思考内容跳过；历史文本不重播，等价节点替换可重绑范围但不重置年龄。CSSOM 更新避免逐帧 DOM 通知，缺少 Highlight API 时沿用原生输出。

工具摘要只汇总宿主提供的操作和增删统计。缺失数字不当作零，不从 diff 猜是否新建；运行、失败和审批不改写为完成。路径、行号和工具结果只展示宿主返回的内容，不另读磁盘补齐。技能文件内容仅作文本展示，不执行其中指令。详情展开转发宿主已有控件，释放恢复原生折叠状态。

宠物及背景是装饰，不读取对话内容；隐藏页面、零尺寸、减少动态效果和卸载时停动画。声纹读取宿主录音 SVG 的真实幅度，以独立展示层绘制，不修改宿主音频采集节点快照。

可选服务按完整的 Cordis 名称读取。插件目录使用 `remote.pluginManager` 的 `listBundles({})` 查询全部插件，任务菜单和详情随 `remote.schedule` 挂载与释放。新版定时任务保留原生详情、编辑、暂停和运行，旧代次才使用插件全页详情。识别依据是已核对结构，不调用旧接口去猜新版动作。Windows 新自定义页的滚动 body 和原生 header-scroll 测量必须保留，不能将 root 改成 `display: contents`。这些代次差异的证据见 [Windows 审计记录](research/dsh-0.2.2-rc.1-windows-audit.md)，当前原生验收缺口见 [已知限制](limitations.md)。
