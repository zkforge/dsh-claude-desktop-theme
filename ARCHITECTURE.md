# 项目架构

本文是维护插件的当前架构入口，说明状态归属、依赖边界与扩展约束。视觉取舍见 [DESIGN.md](DESIGN.md)，功能中特别容易破坏的边界见 [运行时边界](docs/runtime-boundaries.md)，旧版本调查由 [文档索引](docs/index.md) 标明适用范围。

## 状态与数据流

DSH 持有工作区、会话、消息日志、编辑器、模型目录和原生面板。插件的输入是宿主服务快照、日志投影、配置和实际 DOM；输出是主题 token、样式、自有组件与通过宿主接口执行的操作。

Host 负责需要日志、文件系统或凭据的工作。Client 通过宿主鉴权 fetch 通道读取可序列化视图，在浏览器中派生展示状态。DOM 用来定位和呈现已有事实；模型、权限、会话身份等业务状态优先从宿主权威服务取得。

插件设置保存于当前 profile，客户端订阅配置投影；同值配置跳过重挂载，变化时释放旧作用域后重建。常用模型、卡片顺序、导航历史等局部状态各有自己的生命周期，见专题文档；它们不替代宿主会话状态。

## API 边界与模块方向

| 边界 | 责任与约束 |
| --- | --- |
| [shared](src/shared/config.ts) | Host 和 Client 共用的数据契约与配置归一化；不依赖任何一侧实现。 |
| [Host 入口](src/host/index.ts) | 注册 schema、日志投影和鉴权路由；客户端传注册的工作区／会话身份，Host 解析路径与权限。 |
| [contracts](src/client/contracts/ports.ts) | 客户端端口与派生视图；可使用 core 的纯类型，避免运行时反向依赖。 |
| [core](src/client/core/cleanup.ts) | 清理作用域和模块装配机制；不知道具体 feature 或宿主 DOM。 |
| [compat](src/client/compat/host-dom.ts) | SDK 接入、宿主 DOM 识别与适配；通过 contracts 返回能力，不依赖 feature 或 theme 实现。 |
| [theme](src/client/theme/tokens.css) | 视觉变量、调色板和共享样式；颜色由 token 统一持有。 |
| [客户端组合入口](src/client/apply.ts) | 组合 feature 与适配层；跨 feature 组合放在这里，feature 之间不互相导入。 |

**架构约束：**浏览器代码不导入 Host 或 Node 运行库；动态 feature SDK 的导入使用纯类型，运行时能力通过宿主注入取得。React 组件接收派生 props、回调和 SDK hooks，Context 留在注册与适配层。这些方向由 [check-architecture.mjs](scripts/check-architecture.mjs) 检查。

## 宿主 DOM 所有权

**架构约束：**宿主 React 保留自己的节点、事件和受控状态。新增展示使用插件持有的兄弟节点、属性或官方 slots；通过原生动作执行操作，释放时恢复仍由插件持有的原属性和内联值。直接搬移 React 子节点会破坏重渲染、焦点及卸载，因此布局优先用 CSS 和量测发布的变量。

业务适配先查公开服务与 slots，再查已核对的语义属性。`data-slot` 包装通常是 `display: contents`，不是可直接套盒子样式的容器。语义属性也不自动构成永久兼容承诺，仍需核对对应元素和宿主代次。

缺少等价语义标记时保留集中兼容映射。各平台可能在同一版本使用不同的 CSS Module 前缀；[host-builds.ts](src/client/compat/host-builds.ts) 与 [host-dom.ts](src/client/compat/host-dom.ts) 共同服务 CSS、查询与生成的菜单类名。新构建按 [提取脚本说明](scripts/host-prefixes.mjs) 从实际归档核对。未知构建提供诊断，不能仅因某个标记仍命中就宣称整个版本兼容。

## 生命周期与性能

注册、样式、订阅、观察器、计时器和异步资源进入 [CleanupScope](src/client/core/cleanup.ts)，按逆序释放。右栏增强先恢复宿主布局、移除自有节点，再撤样式，避免无样式 SVG 和按钮残留。设置入口在主题总开关外注册，关闭主题后仍能重新启用。

**架构约束：**异步结果只能写回发起请求时的有效会话／挂载实例；切换、隐藏或释放时取消适用的请求和定时器。配置切换与重复挂载的清理回归由 [cleanup.test.ts](tests/cleanup.test.ts) 及包级激活夹具覆盖。

观察器按变化子树或所属条目更新；写 DOM 前比较值，避免自身通知形成循环。流式文本不触发全历史所有权扫描；工具分组缓存按 flow seat 失效。真实 MutationObserver 工作量由 [transcript-performance-browser.test.mjs](tests/transcript-performance-browser.test.mjs) 验证，CI 不以机器耗时阈值判断成败。

统计服务复用宿主水位与 durable 检查点，有效用量变化才使聚合失效；展示数据相同则复用快照和节点。历史读取有并发上限，隐藏首页暂停统计轮询。具体数据口径见专题文档。

## IO 与错误边界

Host 路由复用宿主鉴权，不接受任意客户端路径。余额凭据及上游错误正文留在 Host，只向固定官方接口请求；Git 使用无 shell 的调用、超时、禁用凭据提示及 fsmonitor。会话维护动作在宿主 `runMaintenance` 中执行，避免与消息发送并发改写状态。

缺失可选服务时退回宿主能力、隐藏或禁用对应入口；已有真实错误保留错误语义。新增 Host 路由尚未加载造成的 404 可提示重启，不能伪装成空数据。反馈入口只打开预填的 GitHub Issue，由用户在浏览器提交。

## 构建与验证

Client 构建成 DSH module-loader factory，共享 React、Cordis 和 DSH 静态模块由宿主提供；Host 为 ESM，运行依赖外置。CSS 以文本随模块挂载。字体资源只供本机安装，不随 npm 包分发。

唯一合并门禁见 [AGENTS.md](AGENTS.md#命令)。它包含依赖方向、颜色归属、文档检查、行为测试与包级激活清理检查。文档检查覆盖仓库 Markdown 的本地链接、`docs/` 可达性和 Agent 入口；语义是否过时仍需改动时对照代码审阅。

浏览器夹具使用真实 Chrome 验证几何、命中、键盘和 DOM 清理；测试需要可用的 Chrome，不能以跳过浏览器覆盖的结果完成验收。真实 DSH 的安装、启动、配置持久化及诊断另见 [宿主兼容性验收](docs/host-compatibility.md)，不把 fixture 当作 Windows 原生验收。

改性能路径时先读 [性能采样记录](docs/research/performance-profile-2026-10-26.md) 和 [组件响应采样](docs/research/component-response-audit-2026-10-26.md)，按其中的工具和覆盖边界复现；历史数字不代表当前所有场景。

## 新增功能

先确定宿主事实来源、插件状态生命周期和卸载恢复方式，再决定放入哪一层。把 SDK／DOM 接入放在 compat，纯展示放在 feature，跨模块装配放在 apply。选择能覆盖实际失败的定向测试：数据边界用逻辑测试，布局和事件用 Chrome，宿主安装与服务契约用真实宿主验收。
