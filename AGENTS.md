# AGENTS.md

本项目是 DSH Desktop 的 CCD 风格插件。使用说明见 [README.md](README.md)，安装见 [install.md](install.md)，代码结构见 [ARCHITECTURE.md](ARCHITECTURE.md)。

每次改动完成后，主动按 [install.md](install.md) 的源码安装流程打包并安装到本地 DSH 的 `desktop` profile，使用唯一 tarball 路径并保留安装目录，无需再次询问确认。

## 验证

所有改动以 `npm run check` 通过为完成标准；CI 在每次 push 到 `main` 和每个 PR 上跑同一命令。其中的浏览器测试需要本机装有 Chrome（CI 通过 `CHROME` 指向 `/usr/bin/google-chrome`）；本机没有 Chrome 时这部分用例会静默 skip，绿色只覆盖其余用例。源码安装的 `npm run pack:local --cache .cache/npm` 会自动运行完整检查。

## 发版

发版运行 `npm run release`（[scripts/release.sh](scripts/release.sh)）：要求在 main、工作区干净且与 origin 同步，依次改版本号、`npm run check`、提交 `chore: release X.Y.Z` 并打轻量 tag `vX.Y.Z`、确认后推送、把同一个 tarball 装到本地 DSH，最后确认后 `npm publish`。版本号会编进构建产物，所以必须先改版本号再构建。npm 发布由用户本人在终端完成，不要替用户运行这个脚本。

## 展示资源再生成

README 里的动图与组件截图由脚本驱动真实组件与演示数据渲染，共用 `scripts/lib/headless-chrome.mjs` 的 Chrome 与 DevTools 连接，用法见各脚本头部；改到对应代码后重跑对应脚本。`check:architecture` 会校验 README 里绝对路径的图片是否还在仓库中。

- 宠物动图（产物在 `assets/pet/`）：改了小鲸鱼 `composer-pet/reactions.ts` 或 Claude 像素宠物 `ClaudeArt`（`composer-pet/ClaudePet.tsx`）的动作、配色后跑 `npm run pet:gifs`；只更新 Claude 动图用 `npm run pet:gifs -- claude`。需要本机 Chrome 与 ffmpeg。
- Effort 像素流光（产物在 `assets/effort/`）：改了 `model-controls/pixels.ts` 的像素场或配色后跑 `npm run effort:gifs`，深浅两套主题各一条。
- 组件局部截图（产物在 `assets/screenshots/`）：模型选择器、上下文圆环与分解面板、DeepSeek 余额、会话信息卡片，分别运行 `scripts/model-picker-screenshots.mjs`、`scripts/context-panel-screenshots.mjs`、`scripts/account-balance-screenshots.mjs`、`scripts/session-info-screenshots.mjs`，渲染真实组件与演示数据导出。模型选择器与上下文面板沿用窗口、Geist 与 @2x 口径，裁剪组件后按原始分辨率以 WebP q82 导出；上下文面板保留宿主圆环的几何与主题样式，展开分类和 MCP 明细，导出深浅两张图。

README 的完整窗口截图（`fullscreen-*`、`chat-*`、`session-info-fullscreen-*`、`settings-*`）是人工拍摄的：源图由用户提供（2784×1864 px 完整窗口截图），保留原始构图、背景和窗口边缘；首页使用 Claude 宠物与问候样式、开启水波纹，README 的完整窗口预览用右侧信息卡片取代模型选单展开，模型选择器仍保留局部特写。改到侧栏、会话页、右栏、设置页这类会被拍到的界面后，受影响的图需要按同一口径重拍，文件名见 README 的图片引用。口径是 macOS、窗口 1392×932 逻辑 px、@2x、默认配色与 Geist、统计卡片开启、状态栏统计读数关闭、演示数据不含真实账号信息；导出 1600px 宽 WebP（`cwebp -resize 1600 0 -q 82`）。

## 宿主前缀表

DSH 换了构建后，宿主 CSS Module 类名会重新哈希；用 `scripts/host-prefixes.mjs` 从新构建的 `app.asar` 重解 `src/client/compat/host-builds.ts` 里的各构建前缀表，完整用法与写表后的验证见脚本头部注释。
