---
name: vite
description: 修改 JJG 的 Vite 配置、别名、插件、开发服务、环境变量或分包。
metadata:
  author: Anthony Fu
  version: "2026.11.5"
  source: Generated from https://github.com/vitejs/vite, scripts at https://github.com/antfu/skills
---

# Vite 8

以 [vite.config.ts](../../../vite.config.ts) 和 [package.json](../../../package.json) 锁定的实际版本为准。`bun run dev` 启动，`bun run build` 包含 `tsc -b`，`bun run preview` 预览产物。

- 别名同步核对 [tsconfig.app.json](../../../tsconfig.app.json) 和 [Vitest](../../../vitest.config.ts)。保留已有去重、HTTPS、预连接与压缩。客户端环境变量不能含服务端凭据。
- 分包核对 `build.rolldownOptions.output.codeSplitting.groups` 和[路由懒加载](../../../src/routes/lazyPages.ts)。构建后按[矩阵](../../../.github/ai-task-matrix.md)检查包体。
- [参考资料](references/) 基于 8.3.5，按需查 [配置](references/core-config.md)、[插件](references/core-plugin-api.md) 或 [Rolldown](references/rolldown-migration.md)。有差异时查本地声明和 `bunx --no-install vite --version`。
