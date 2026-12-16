---
name: supabase
description: JJG 的 Supabase 客户端、Auth、数据 API、Edge Functions、Storage、Realtime、迁移及连接排错。涉及数据库执行时使用仓库受保护的 Bun 脚本。
metadata:
  author: supabase
  version: "0.1.2"
---

# Supabase

## JJG Admin 数据库操作

先读仓库根目录的 [AGENTS.md](../../../AGENTS.md) 和 [数据库脚本执行说明](../../../docs/Supabase数据库脚本执行说明.md)。数据库执行以仓库规则为准。上游文档中的命令示例需转换为下列仓库入口。

| 任务 | 仓库命令 |
| --- | --- |
| 只读查询 | `bun run db:query -- "select now();"` |
| 只读 SQL 文件 | `bun run db:query -- --file <sql-file>` |
| 一次性数据修复，由用户本人在交互终端执行 | `bun run db:query -- --write --file <sql-file>` |
| 连接故障诊断 | `bun run db:doctor` |
| 迁移预演 | `bun run db:push:dry-run` |
| 对已授权目标正式迁移 | `bun run db:push` |
| 实际变更 schema 后生成类型 | `bun run db:types` |

- **查询默认只读。** 可显式加 `--read-only`。写入必须加 `--write`，两个参数互斥。只读失败时先查原因，禁止自动升级为写入。
- **核对目标。** 先确认绑定项目、显式目标和环境变量是否符合授权。默认查询使用已绑定项目，默认迁移使用 Session Pooler。显式目标优先于 `SUPABASE_DB_URL`。仓库兼容 `--linked`、`--db-url`、`--local` 及 CLI 3.6 的 `--remote`。一次只选一个目标。连接失败先运行 `bun run db:doctor`，本地容器不可用时可继续使用已授权的远程入口。
- **仅使用仓库保护入口。** 禁止绕过脚本使用裸 `supabase db query/push/reset`、`psql`、数据库 MCP 或直接调用 API 执行 SQL。禁止自动重置数据库。凭据不得进入命令示例、项目文件、提交或日志。
- **确认由用户完成。** 远程写入和正式推送由 CLI 请求交互确认。危险 SQL 或动态执行还必须由用户本人在交互终端针对当前目标与 SQL 指纹连续确认三次。非交互被拦截时暂停该操作，说明待执行内容和所需确认，继续独立检查。禁止代填、管道输入、自动传入 `--yes`、通过环境变量跳过确认或复用旧确认。
- **结构变更走 migration。** DDL、RLS、约束、索引、函数和触发器写入 `supabase/migrations/`。先预演并核对待执行文件，只对获授权的目标正式推送。预演失败、目标或文件变化时停止并重新核对。执行后生成类型，禁止手改 `src/services/database.types.ts`。仅编写方案或迁移时，不执行正式推送或类型生成。
- **按任务验证。** 按[任务矩阵](../../../.github/ai-task-matrix.md)选择检查。权限改动验证允许和拒绝路径。交付时区分静态检查、预演和实际执行，说明环境和验证缺口。文档和离线测试无需连接数据库。

## 先看当前调用链

- 服务调用查 [supabase.ts](../../../src/services/supabase.ts)、[公开页客户端](../../../src/services/publicSupabase.ts)、[网络重试](../../../src/services/supabaseFetch.ts) 和对应的 `src/services/api*.ts`。核实服务使用的表、视图、RPC 名称与参数，按项目约定使用 `handleApiError`。公开页与登录态分开检查，避免记录 session、JWT 和完整请求头。
- 本地脚本参数用 `bun run db:query -- --help` 和 `bun run db:push -- --help` 查看。`db:doctor` 会做真实只读查询和迁移预演。`db:types` 从远程生成并覆盖文件，先核对来源与变更目标。生成类型可能未表达 RPC 可空性，同时核对迁移、实际函数签名和服务层测试。
- SQL 设计查 [Postgres 指南](../supabase-postgres-best-practices/SKILL.md)，权限查 [RLS 规则](../../../.github/skills/supabase-rls-patterns/SKILL.md)，导入和修复查[批量操作](../../../.github/skills/supabase-bulk-operations/SKILL.md)。只改 Edge Functions 时查 Deno 入口、共享依赖和鉴权，按矩阵执行检查。
- 排错先看脱敏错误码、目标环境、身份、请求条件和日志。空结果要排查筛选、分页、授权与 RLS。版本行为不明确时对照锁定版本及[官方变更记录](https://supabase.com/changelog)、[排错文档](https://supabase.com/docs/guides/monitoring-and-debugging)。只有用户要求向上游反馈时才用[反馈模板](references/skill-feedback.md)，提交前确认内容和授权。

## 权限与安全

- 数据 API 的 schema 暴露、对象授权和行级策略分别核实。对暴露的表启用 RLS，按角色和操作最小授权。角色认证不能代替业务范围校验。视图需核实执行身份，在支持时优先使用 `security_invoker`。函数检查拥有者、`search_path` 和实际 `EXECUTE` 权限。
- 鉴权使用已验证身份和可信权限来源。禁止依据可由用户编辑的 `user_metadata` 授权。核对 JWT 权限刷新、账号停用和会话失效行为，不能假设删除用户会立即使已发出的令牌失效。
- 浏览器只允许 publishable 或兼容的 anon key。服务端特权调用先核实调用者，再执行授权范围内的操作。排查 Storage 覆盖上传时分别检查 INSERT、SELECT 和 UPDATE 权限。
