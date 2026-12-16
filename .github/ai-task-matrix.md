# AI 任务矩阵

[AGENTS.md](../AGENTS.md) 规定通用流程、格式化、数据库保护、部署和日志。按实际改动选行，合并重复检查。只读评审、分析和方案只查相关证据，不触发下表中的写入、修复或部署。

## 验证命令

- **前端基础检查**用 `bun run check:changed`，依次运行 `bun run lint:changed`、`bun run typecheck`（增量的全库类型检查）和 `bun run test:changed`。
- **全量检查**运行 `bun run lint`、`bun run typecheck:full`、`bun run test`（含 Node 和 Vitest）。[lint 分流](../scripts/lint-changed.mjs)与[测试分流](../scripts/test-changed.mjs)独立判断升级条件。单项已运行全量时无需重复，仍需补齐其余项。
- 增量命令默认对比 HEAD，含已暂存、未暂存和未跟踪文件。可分别用 `bun run test:changed -- --dry-run` 查看计划、`bun run test:changed -- <paths...>` 限定路径，或 `bun run test:changed -- --base <ref>` 覆盖已提交改动。显式路径替代默认范围，不能漏掉同批受影响文件。脚本跳过或未命中时直接运行相关测试，说明仍有的缺口。
- [CI](workflows/ci.yml) 对 main 的推送及目标为 main 的 PR 另做全量检查，包括根日志、密钥扫描、Deno、生产依赖审计、lint、类型、Node、Vitest 覆盖率、构建、包体预算和 Ant Design 检查。本地按下表选择。

| 任务 | 先查的入口或 skill | 最低验证 |
| --- | --- | --- |
| 文档、指令、任务模板、skill | 源文件、实际加载入口和镜像 | 本地链接、配置入口、`git diff --check`。改通用 skill 后执行 `bun run skills:sync`。改规则或 skill 时用 `bun run test:changed` 检查命中的工程守卫，核对实际触发场景。可单跑 `bun scripts/check-skills.mjs` 核对元数据和本地文档链接 |
| 普通前端 / TypeScript 应用 | 调用方、服务与测试。性能问题按需查 [React 性能](../.agents/skills/vercel-react-best-practices/SKILL.md) | 前端基础检查 |
| 页面、列表、表单、详情 | [改页面前查询](../.agents/skills/query-before-page-edit/SKILL.md)、[功能域地图](instructions/project-feature-map.instructions.md)。改 antd 用法查 [Ant Design](../.agents/skills/ant-design/SKILL.md) | 前端基础检查。改 antd 用法加 `bun run antd:lint:changed` 或 `bun run antd:lint -- <path>`。涉及用户流程加 `bun run build` 和浏览器流程验证 |
| 查询、写入和缓存联动 | [TanStack Query](../.agents/skills/tanstack-query/SKILL.md)、Query Key 工厂、服务 | 前端基础检查，核对成功后列表、详情、汇总刷新和失败反馈 |
| 路由、菜单、权限 | 功能域地图、权限注册和服务端鉴权，涉及 RLS 查 [RLS](skills/supabase-rls-patterns/SKILL.md) | 前端变更加前端基础检查及 `bun run build`，验证入口、直接访问、允许与拒绝路径 |
| 手机、H5、扫码 | [移动端](skills/mobile-responsive-patterns/SKILL.md)、页面入口及权限 | 前端基础检查，移动视口和涉及的桌面回归。用户流程加 `bun run build` 和浏览器验证 |
| 业务计算、状态流转 | [业务规则](skills/business-rules-engine/SKILL.md)、写入、展示和汇总 | 规则单测，核对相邻入口、边界值和汇总口径 |
| Excel 导入、批量写入、数据修复 | [批量操作](skills/supabase-bulk-operations/SKILL.md)、导入入口及冲突键 | 规则单测、样例或只读预览，核对重复、部分失败及重试。数据库操作遵守根规则 |
| PDF / Excel 导出 | 导出工具、字段链路、中文字体 | 相关单测，涉及用户流程时用样例验证生成结果 |
| 数据库、SQL、迁移 | [Supabase](../.agents/skills/supabase/SKILL.md)、[Postgres](../.agents/skills/supabase-postgres-best-practices/SKILL.md)、[RLS](skills/supabase-rls-patterns/SKILL.md) | migration 相关静态测试。按授权做只读核验或迁移预演，实际执行后验证结果，schema 变更后生成类型。分别记录环境和未实测项 |
| Supabase Edge Functions | [Supabase](../.agents/skills/supabase/SKILL.md)、`supabase/functions/` 及共享依赖 | `bun run lint:changed`、`deno check --frozen supabase/functions/*/index.ts` 和相关用例，验证鉴权及错误路径。仅改函数代码无需数据库迁移 |
| 阿里云函数计算 | [FC 部署流程](../docs/阿里云函数部署.md)、打包脚本与实际依赖 | 脚本检查、相关测试和打包核验。运行代码变化按根规则部署受影响函数并复核线上结果 |
| 单测、测试工具 | [Vitest](../.agents/skills/vitest/SKILL.md)，Node 测试看 [package.json](../package.json) | `bun run lint:changed`、`bun run test:changed`，确认目标用例实际执行。应用 TS 同时做类型检查 |
| 公共运行时、全局配置、构建或依赖 | [Vite](../.agents/skills/vite/SKILL.md)、构建配置、锁文件和 CI | 全量检查。构建配置、依赖或影响用户流程时加 `bun run build`，涉及产物再运行 `bun run check:bundle` |
| 脚本、CLI、MCP、CI | 相关脚本、配置和工程守卫 | `bun run lint:changed`、`bun run test:changed`、配置解析，按影响直接验证 help、dry-run 或隔离环境运行 |
| 代码评审 | diff、调用链及测试 | 只读，按严重程度报告可定位的发现、影响和验证缺口 |

定位跨模块符号时可用 [Graphify](../.agents/skills/graphify/SKILL.md)。OpenCode 的 [Ponytail](../.opencode/ponytail/skills/ponytail/SKILL.md) 提供简化建议，普通评审仍按用户指定范围检查正确性和风险。
