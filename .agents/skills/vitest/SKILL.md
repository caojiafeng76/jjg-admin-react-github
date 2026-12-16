---
name: vitest
description: 编写、调试或选择 JJG 的 Vitest 用例，排查 jsdom、mock 和覆盖率。
metadata:
  author: Anthony Fu
  version: "2026.10.23"
  source: Generated from https://github.com/vitest-dev/vitest, scripts located at https://github.com/antfu/skills
---

# Vitest

- [Vitest 配置](../../../vitest.config.ts) 与[初始化](../../../src/test/setup.ts)控制 React、jsdom、Testing Library 和 V8 覆盖率。收集 `src/**/*.{test,spec,vitest}.{ts,tsx}` 和 `scripts/**/*.vitest.{ts,tsx}`，定向运行 `bunx --no-install vitest run <path>`。
- Node 的 `.test.mjs` / `.test.js` 由 [test:node](../../../package.json) 显式列出，新增时同步检查[增量分流](../../../scripts/test-changed.mjs)。`bun run test` 跑 Node 和 Vitest，`bun test` 使用另一套测试器。
- 增量还会选静态守卫。超时先查异步等待、清理和并发争用，保留全局超时与覆盖率门槛。覆盖率用 `bun run test:coverage`。
- [参考资料](references/) 来自 5.1 预发布版，按需选 [mock](references/features-mocking.md)、[环境](references/advanced-environments.md) 或 [CLI](references/core-cli.md)，参数以 `bunx --no-install vitest --help` 为准。
