# AI 任务矩阵

[根规则](../AGENTS.md)规定操作授权、部署和日志。按实际影响选行，合并重复检查。只读任务用对应入口查证，不运行修复、写入或部署。

| 任务 | 按需查阅 | 最低验证 |
| --- | --- | --- |
| 规则、文档、模板、skill | 加载入口、引用与镜像，维护方法见下文 | 链接、配置解析、`git diff --check`。规则或 skill 改动跑 `bun run test:changed`，确认工程守卫与实际触发场景 |
| 前端、TypeScript | 调用方、服务、测试。仅性能问题查 [React 性能](../.agents/skills/vercel-react-best-practices/SKILL.md) | 前端基础检查 |
| 页面、列表、表单、详情 | [页面影响范围](../.agents/skills/query-before-page-edit/SKILL.md)。改 antd 用法查 [Ant Design](../.agents/skills/ant-design/SKILL.md) | 前端基础检查。改 antd 用法加 `bun run antd:lint:changed` 或 `bun run antd:lint -- <path>`。改用户流程加构建和浏览器验证 |
| 查询、写入、缓存 | [TanStack Query](../.agents/skills/tanstack-query/SKILL.md)、模块键工厂和服务 | 前端基础检查，验证成功刷新及失败反馈 |
| 路由、菜单、权限 | [功能域地图](instructions/project-feature-map.instructions.md)、注册和服务端鉴权，数据权限查 [RLS](skills/supabase-rls-patterns/SKILL.md) | 前端改动加基础检查和构建，验证入口、直接访问、允许和拒绝 |
| 手机、H5、扫码 | [移动端](skills/mobile-responsive-patterns/SKILL.md)、入口和权限 | 前端基础检查、移动视口与相关桌面回归，改流程加构建和浏览器验证 |
| 业务计算、状态流转 | [业务规则](skills/business-rules-engine/SKILL.md)、写入、展示与汇总 | 规则单测、相邻入口、边界值与汇总口径 |
| Excel 导入、批量写入、修复 | [批量操作](skills/supabase-bulk-operations/SKILL.md)、冲突键 | 规则单测、样例或只读预览，覆盖重复、部分失败与重试 |
| PDF / Excel 导出 | 导出工具、字段链路、中文字体 | 相关单测，改流程时用样例验证文件 |
| 数据库、迁移 | [Supabase](../.agents/skills/supabase/SKILL.md)，SQL 设计或调优查 [Postgres](../.agents/skills/supabase-postgres-best-practices/SKILL.md)，权限查 [RLS](skills/supabase-rls-patterns/SKILL.md) | 迁移静态测试，按授权只读核验或预演，正式执行遵循根规则 |
| Supabase Edge Functions | [Supabase](../.agents/skills/supabase/SKILL.md)、函数入口和共享依赖 | `bun run lint:changed`、`deno check --frozen supabase/functions/*/index.ts` 和鉴权、错误路径用例 |
| 阿里云 FC | [部署流程](../docs/阿里云函数部署.md)、打包脚本及依赖 | 脚本检查、相关测试、打包核验，运行代码变化按根规则部署并复核 |
| 单测、测试工具 | [Vitest](../.agents/skills/vitest/SKILL.md)，Node 测试看 [package.json](../package.json) | 增量 lint 和测试，确认用例执行，应用 TS 加类型检查 |
| 公共运行时、构建、全局配置或依赖 | [Vite](../.agents/skills/vite/SKILL.md)、锁文件和 CI | 全量检查，构建配置、依赖或用户流程变化加构建，改产物加 `bun run check:bundle` |
| 脚本、CLI、MCP、CI | 配置、脚本和工程守卫 | 增量 lint 和测试、配置解析，按影响验证帮助、预演或隔离运行 |
| 评审 | 差异、调用链和测试 | 只读，优先报告有证据的缺陷、风险和缺口 |

## 验证命令

- 前端基础检查 `bun run check:changed` 包含 `bun run lint:changed`、`bun run typecheck` 和 `bun run test:changed`。全量检查用 `bun run lint`、`bun run typecheck:full` 和 `bun run test`。构建用 `bun run build`。
- ESLint 管理的文件先定向 `bunx --no-install eslint --fix <files>`，再增量 lint 确认零错误。`eslint.config.js`、`src/index.css`、`package.json`、`bun.lock` 会触发全库 lint，先用 `bun run lint:changed -- --dry-run` 核对范围。仅全部属于本次且不扩范围时用 `lint:changed:fix`。沿用 `@antfu/eslint-config`，禁止 Prettier、关闭规则和无关格式化。
- 增量默认含相对 HEAD 的已暂存、未暂存和未跟踪文件。[lint](../scripts/lint-changed.mjs) 与[测试](../scripts/test-changed.mjs)独立升级。`bun run test:changed -- --dry-run` 查看计划，漏测则定向补跑。`bun run changelog:check --base <ref> --head <ref>` 只检查提交之间的变化。
- 页面流程首选内置浏览器，必要时依次用 Chrome DevTools MCP、隔离 Playwright。写入限获准环境、账号和数据，报告工具与覆盖范围。外部设计稿优先官方 Figma MCP，不可用时依据截图或描述。

## 工具维护

- 跨模块定位可用 [Graphify](../.agents/skills/graphify/SKILL.md)。工具状态有疑问时用 `bun run ai:doctor`。OpenCode 的 [Ponytail](../.opencode/ponytail/skills/ponytail/SKILL.md) 按需开启。
- 通用源在 `.agents/skills/`。改动前检查 `.claude/skills/` 是链接还是独立镜像，先保护镜像独有内容。改源后 `bun run skills:sync` 会覆盖差异并删除镜像多余文件，核对两侧 diff。`.github/skills/` 和 `.opencode/ponytail/skills/` 独立维护。`bun scripts/check-skills.mjs` 校验元数据和本地链接。
