---
name: vite
description: 调整 JJG 的 Vite 8 配置、别名、插件、开发服务器、环境变量、分包和构建产物时使用。
metadata:
  author: Anthony Fu
  version: "2026.11.5"
  source: Generated from https://github.com/vitejs/vite, scripts at https://github.com/antfu/skills
---

# Vite

## 仓库入口

- 以 [vite.config.ts](../../../vite.config.ts)、[package.json](../../../package.json) 和锁文件为准。上游参考基于 Vite 8.3.5，实际版本可运行 `bunx --no-install vite --version`。使用 TypeScript 和 ESM。
- 开发用 `bun run dev`，构建用 `bun run build`（含 `tsc -b`），本地预览用 `bun run preview`。修改构建配置或依赖按[任务矩阵](../../../.github/ai-task-matrix.md)执行全量检查。验证产物先构建，再跑 `bun run check:bundle`。
- 别名改动联查 `tsconfig.app.json` 和 [vitest.config.ts](../../../vitest.config.ts)。保留既有去重、HTTPS、预连接和压缩逻辑。调整分包先查 `build.rolldownOptions.output.codeSplitting.groups` 和路由懒加载。
- 客户端环境变量会进入浏览器。不要暴露服务端凭据。以下库模式、SSR 和旧版本迁移资料仅在对应任务使用。

## Core

| Topic | Description | Reference |
|-------|-------------|-----------|
| Configuration | `vite.config.ts`, `defineConfig`, conditional configs, `loadEnv` | [core-config](references/core-config.md) |
| Features | `import.meta.glob`, asset queries (`?raw`, `?url`), `import.meta.env`, HMR API | [core-features](references/core-features.md) |
| Plugin API | Vite-specific hooks, virtual modules, plugin ordering | [core-plugin-api](references/core-plugin-api.md) |

## Build & SSR

| Topic | Description | Reference |
|-------|-------------|-----------|
| Build & SSR | Library mode, SSR middleware mode, `ssrLoadModule`, JavaScript API | [build-and-ssr](references/build-and-ssr.md) |

## Advanced

| Topic | Description | Reference |
|-------|-------------|-----------|
| Environment API | Vite 6+ multi-environment support, custom runtimes | [environment-api](references/environment-api.md) |
| Rolldown Migration | Vite 8 changes: Rolldown bundler, Oxc transformer, config migration | [rolldown-migration](references/rolldown-migration.md) |
