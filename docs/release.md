# 发版

发版由用户本人在终端运行 `npm run release`（[release.sh](../scripts/release.sh)）；Agent 不运行该发布向导。

脚本要求在 main、工作区干净且与 origin 同步，依次改版本号、执行合并门禁、提交 `chore: release X.Y.Z` 并打轻量 tag `vX.Y.Z`、确认后推送、把同一个 tarball 装到本地 DSH，最后确认后 `npm publish`。

版本号编进构建产物，必须先改版本号再构建。日常本地安装使用 [源码安装流程](../install.md#从源码安装)，不需要发版。
