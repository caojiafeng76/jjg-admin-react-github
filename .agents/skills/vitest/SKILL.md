---
name: vitest
description: 编写、调试或选择 JJG 的 Vitest 组件、Hook、服务、脚本守卫测试，以及调整 jsdom、mock、覆盖率和测试配置时使用。
metadata:
  author: Anthony Fu
  version: "2026.10.23"
  source: Generated from https://github.com/vitest-dev/vitest, scripts located at https://github.com/antfu/skills
---

# Vitest

## 选择运行入口

- 以 [vitest.config.ts](../../../vitest.config.ts)、[测试初始化](../../../src/test/setup.ts)和 [package.json](../../../package.json) 为准。参考文档来自 5.1 预发布版，具体参数用 `bunx --no-install vitest --help` 核对。项目已配置 React、jsdom、Testing Library 和 V8 覆盖率。
- Vitest 收集 `src/**/*.{test,spec,vitest}.{ts,tsx}` 和 `scripts/**/*.vitest.{ts,tsx}`。单独调试用 `bunx --no-install vitest run <path>`。Node 脚本和代理的 `.test.mjs` / `.test.js` 由 `bun run test:node` 显式列出，新增时核对该清单与[增量脚本](../../../scripts/test-changed.mjs)。
- 按[任务矩阵](../../../.github/ai-task-matrix.md)使用 `bun run test:changed` 或完整的 `bun run test`。后者依次运行 Node 和 Vitest。覆盖率用 `bun run test:coverage`。直接运行 `bun test` 使用的是 Bun 自己的测试器。
- 增量检查还会按文件名选择静态守卫。单文件调试通过后仍需重新运行适用范围。遇到超时先定位异步等待、清理和资源争用，可分开运行构建与测试。保留全局超时和覆盖率门槛。

## Core

| Topic | Description | Reference |
|-------|-------------|-----------|
| Configuration | Vitest and Vite config integration, defineConfig usage | [core-config](references/core-config.md) |
| CLI | Command line interface, commands and options | [core-cli](references/core-cli.md) |
| Test API | test/it function, modifiers like skip, only, concurrent | [core-test-api](references/core-test-api.md) |
| Describe API | describe/suite for grouping tests and nested suites | [core-describe](references/core-describe.md) |
| Expect API | Assertions with toBe, toEqual, matchers and asymmetric matchers | [core-expect](references/core-expect.md) |
| Hooks | beforeEach, afterEach, beforeAll, afterAll, aroundEach | [core-hooks](references/core-hooks.md) |

## Features

| Topic | Description | Reference |
|-------|-------------|-----------|
| Mocking | Mock functions, modules, timers, dates with vi utilities | [features-mocking](references/features-mocking.md) |
| Snapshots | Snapshot testing with toMatchSnapshot and inline snapshots | [features-snapshots](references/features-snapshots.md) |
| Coverage | Code coverage with V8 or Istanbul providers | [features-coverage](references/features-coverage.md) |
| Test Context | Test fixtures, context.expect, test.extend for custom fixtures | [features-context](references/features-context.md) |
| Concurrency | Concurrent tests, parallel execution, sharding | [features-concurrency](references/features-concurrency.md) |
| Filtering | Filter tests by name, file patterns, tags | [features-filtering](references/features-filtering.md) |
| Test Tags | Label tests with tags to filter runs and apply shared options | [features-test-tags](references/features-test-tags.md) |
| Reporters | Built-in reporters, default selection, CI/output config | [features-reporters](references/features-reporters.md) |
| Benchmarking | Write benchmarks with the bench fixture (Tinybench) | [features-benchmarking](references/features-benchmarking.md) |

## Advanced

| Topic | Description | Reference |
|-------|-------------|-----------|
| Vi Utilities | vi helper: mock, spyOn, fake timers, hoisted, waitFor | [advanced-vi](references/advanced-vi.md) |
| Environments | Test environments: node, jsdom, happy-dom, custom | [advanced-environments](references/advanced-environments.md) |
| Type Testing | Type-level testing with expectTypeOf and assertType | [advanced-type-testing](references/advanced-type-testing.md) |
| Projects | Multi-project workspaces, different configs per project | [advanced-projects](references/advanced-projects.md) |
