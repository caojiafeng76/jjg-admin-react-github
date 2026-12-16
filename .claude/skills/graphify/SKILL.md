---
name: graphify
description: 使用已有 Graphify 符号索引定位陌生模块、跨文件调用和依赖。适合结构探索或显式 /graphify 请求，普通文本搜索可直接用 rg。
allowed-tools: Bash(graphify:*)
---

# Graphify 代码导航

在仓库根目录执行。检查 `graphify-out/graph.json` 和 CLI 是否可用，必要时用 `bun run ai:doctor` 查看索引时间。已有索引也可能过时。

- 查询符号用 `graphify query graphify-out/graph.json useMutationWithInvalidation`，替换末尾的符号名。调用边可能来自推断，须回到源码和调用方确认。
- 查文案、SQL、路径、最新改动或索引无结果时，直接用 `rg`、文件搜索或语言服务。CLI 缺失无需全局安装。
- 只读任务不写索引。需要更新时，`bun run graphify:update` 根据 Git 差异增量更新，或用 `graphify update graphify-out/graph.json <files...>` 指定文件。索引缺失或已落后多个提交时，按需用 `bun run graphify:build` 全量重建。
- 索引属于本地生成物。避免多会话同时重建，不把刷新索引作为搜索、改动或交付的前置条件。
