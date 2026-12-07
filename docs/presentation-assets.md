# 展示资源

README 里的动图与组件截图由脚本驱动真实组件与演示数据渲染，共用 `scripts/lib/headless-chrome.mjs` 的 Chrome 与 DevTools 连接，用法见各脚本头部；改到对应代码后重跑对应脚本。`check:architecture` 会校验 README 里绝对路径的图片是否还在仓库中。

- 宠物动图（产物在 `assets/pet/`）：改了小鲸鱼 `composer-pet/reactions.ts` 或 Claude 像素宠物 `ClaudeArt`（`composer-pet/ClaudePet.tsx`）的动作、配色后跑 `npm run pet:gifs`；只更新 Claude 动图用 `npm run pet:gifs -- claude`。需要本机 Chrome 与 ffmpeg。
- Effort 像素流光（产物在 `assets/effort/`）：改了 `model-controls/pixels.ts` 的像素场或配色后跑 `npm run effort:gifs`，深浅两套主题各一条。
- 组件局部截图（产物在 `assets/screenshots/`）：模型选择器、上下文圆环与分解面板、DeepSeek 余额、会话信息卡片，分别运行 `scripts/model-picker-screenshots.mjs`、`scripts/context-panel-screenshots.mjs`、`scripts/account-balance-screenshots.mjs`、`scripts/session-info-screenshots.mjs`，渲染真实组件与演示数据导出。模型选择器与上下文面板沿用窗口、Geist 与 @2x 口径，裁剪组件后按原始分辨率以 WebP q82 导出；上下文面板保留宿主圆环的几何与主题样式，展开分类和 MCP 明细，导出深浅两张图。

README 的完整窗口截图（`fullscreen-*`、`chat-*`、`session-info-fullscreen-*`、`settings-*`）是人工拍摄的：源图由用户提供（2784×1864 px 完整窗口截图），保留原始构图、背景和窗口边缘；首页使用 Claude 宠物与问候样式、开启水波纹，README 的完整窗口预览用右侧信息卡片取代模型选单展开，模型选择器仍保留局部特写。改到侧栏、会话页、右栏、设置页这类会被拍到的界面后，受影响的图需要按同一口径重拍，文件名见 README 的图片引用。口径是 macOS、窗口 1392×932 逻辑 px、@2x、默认配色与 Geist、统计卡片开启、状态栏统计读数关闭、演示数据不含真实账号信息；导出 1600px 宽 WebP（`cwebp -resize 1600 0 -q 82`）。

修改视觉规则前读 [设计规范](../DESIGN.md)。这里的 Geist 是截图比较口径，产品默认字体由配置决定。
