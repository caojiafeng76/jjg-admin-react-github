---
name: graphify
description: 用已有 Graphify 索引查跨模块符号和依赖，或响应显式 /graphify 请求。
allowed-tools: Bash(graphify:*)
---

# Graphify

- 仓库根目录有 CLI 和索引时可用 `graphify query graphify-out/graph.json useMutationWithInvalidation`，将末尾替换为目标符号。推断的调用边和过期结果须回源码确认。查文本、SQL、近期改动或索引缺失时直接用 `rg` 或语言服务。
- 只读任务不写索引。按需用 `bun run graphify:update` 增量更新，或 `bun run graphify:build` 重建。避免并发重建，无需为常规任务安装工具或生成索引。
