# DSH Claude Desktop Theme

本项目为 DSH Desktop 用户提供 CCD 风格主题与界面增强。插件依附真实宿主运行；使用说明见 [README.md](README.md)。

## 命令

- 安装开发依赖：`npm ci --cache .cache/npm`。
- 合并门禁：`npm run check`。类型、架构与文档检查、全部测试、构建、包检查均须通过。
- 定向浏览器回归：`node --test tests/model-menu-browser.test.mjs`。所有浏览器测试要求 Chrome；路径选择和安装步骤见 [install.md](install.md)。
- 本地运行：按 [源码安装流程](install.md#从源码安装) 打包安装到 DSH，再按该文档重载或重启应用。

## 不可放宽的边界

修改 Host/Client 数据归属、宿主 React 节点所有权、凭据边界或宿主兼容范围前，先读 [架构约束](ARCHITECTURE.md)。这些边界保护宿主交互、用户数据和插件卸载后的恢复能力；放宽它们需用户明确同意。

## 按任务阅读

- 改模块边界、生命周期或数据源前读 [ARCHITECTURE.md](ARCHITECTURE.md)。
- 改布局、颜色、字体或交互外观前读 [DESIGN.md](DESIGN.md)；更新演示资源前读 [展示资源流程](docs/presentation-assets.md)。
- 改会话、工作树、统计或 DOM 适配前读 [运行时边界](docs/runtime-boundaries.md)。
- 适配新宿主或判断支持范围前读 [真实宿主兼容性验收](docs/host-compatibility.md) 和 [已知限制](docs/limitations.md)。
- 查历史调查、计划状态或未解决问题时从 [文档索引](docs/index.md) 进入；研究记录不替代当前规则。
- 发布版本前读 [发版流程](docs/release.md)。

## 工作流程

所有组件应保持视觉统一，复用已有样式、组件和逻辑。行和控件的悬停、聚焦、按下、选中及展开高亮统一使用 `var(--ccd-radius-row)`，背景和覆盖层共用同一轮廓。弹出菜单和子菜单统一使用[菜单样式](src/client/theme/menus.css)的圆角、边框与阴影，尺寸和颜色取自[主题变量](src/client/theme/tokens.css)。各入口只处理内容、定位和必要的交互差异。自有图标复用[线条图标库](src/client/compat/icons.ts)，同一操作在各处使用同一图形。

跨会话或包含多个依赖步骤的工作先在 `docs/exec-plans/active/` 写执行计划，并从 [索引](docs/index.md) 链接；完成后移入 `completed/`，未完成事项进入 [待处理事项](docs/exec-plans/tech-debt.md)。

行为变化时同步更新所属文档，直接替换旧规则。架构文档保留边界与理由，视觉文档保留设计取舍；数值与默认配置以代码为准。提交前通过合并门禁，并核对修改涉及的文档语义与当前行为一致。

每次改动完成后，主动按 [install.md](install.md) 的源码安装流程打包并安装到本地 DSH 的 `desktop` profile，使用唯一 tarball 路径并保留安装目录，无需再次询问确认。

## 易踩的坑

- 文档检查验证链接与可达性，无法判断一段文字是否过时；更新行为时检查重复描述。
- 新宿主的 CSS Module 前缀须从实际 `app.asar` 提取；操作前读 [前缀提取脚本说明](scripts/host-prefixes.mjs)，按它的顺序更新并验证各平台表。
- Chrome fixture 通过不等于真实宿主通过，也不等于 Windows 原生验收；验收范围见上面的宿主文档。
