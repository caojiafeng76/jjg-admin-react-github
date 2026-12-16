---
name: vercel-react-best-practices
description: 定位 JJG 的请求串行、重复渲染、加载或打包瓶颈。仅用于性能任务。
license: MIT
metadata:
  author: vercel
  version: "1.0.0"
---

# React 性能

先确定慢在哪个操作、请求或渲染，用相同数据和环境对比。按症状查 [rules](rules/) 内对应单篇，保留现有权限、错误提示和组件渲染纯度。

- 请求串行查 [async-parallel](rules/async-parallel.md) 和[查询键与缓存](../tanstack-query/SKILL.md)，区分真正依赖和可并行工作。
- 首屏或包体查 [bundle-dynamic-imports](rules/bundle-dynamic-imports.md)、[懒加载路由](../../../src/routes/lazyPages.ts) 和 [Vite 分包](../../../vite.config.ts)。
- 重渲染查 `rerender-*`，例如[派生状态](rules/rerender-derived-state-no-effect.md)。大列表与绘制查 `rendering-*`，纯计算查 `js-*`。

本项目使用 React Router 和 Vite，跳过仅适用 Next.js、RSC、SSR 或 SWR 的示例。
