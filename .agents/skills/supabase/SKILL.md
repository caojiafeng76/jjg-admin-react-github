---
name: supabase
description: JJG 的 Supabase 客户端、Auth、Storage、Edge Functions、迁移与数据库排错。
metadata:
  author: supabase
  version: "0.1.2"
---

# Supabase

## 连接或执行 SQL 时

仅用[仓库 CLI](../../../docs/Supabase数据库脚本执行说明.md)，遵守[根规则](../../../AGENTS.md)的目标、授权和确认边界。文档和离线测试不连接数据库。

- 核对绑定项目、显式目标与环境变量。查询默认用绑定项目，迁移默认用 Session Pooler。显式目标优先于 `SUPABASE_DB_URL`。连接失败先运行 `bun run db:doctor`，它会真实连接并预演。本地 Docker 不可用仍可走获准的远程路径。
- `bun run db:query -- --file <sql-file>` 默认只读。失败不能自动升级写入。一次性修复由用户本人执行 `bun run db:query -- --write --file <sql-file>`。
- 迁移先 `bun run db:push:dry-run`。目标或文件变化时重新核对。仅明确执行时才对同一授权目标 `bun run db:push`。预演不证明 SQL 已执行。
- 正式推送和远程写入须用户本人在 CLI 交互确认。危险 SQL 或动态执行还须对目标与 SQL 指纹连续确认三次。禁止代填或通过裸命令、数据库 MCP、API 绕过保护。被拦截则说明待确认步骤，继续独立验证。
- 实际变更 schema 后复查结构和权限。`bun run db:types` 会覆盖生成文件，先确认远程来源，检查退出码和差异。对照真实 RPC 签名、可空性和服务测试。

## 应用接入与权限

- 区分[登录客户端](../../../src/services/supabase.ts)与[公开页](../../../src/services/publicSupabase.ts)。从 `src/services/api*.ts` 追到具体表、视图或 RPC。核对[网络重试](../../../src/services/supabaseFetch.ts)。排错只用脱敏错误码和请求条件，空结果查筛选、分页与权限。
- 核实 schema 暴露、对象授权、RLS 和实际执行身份。暴露表启用 RLS。视图优先核实 `security_invoker`，函数检查所有者、`search_path` 和 `EXECUTE`。Storage 覆盖上传分别检查 INSERT、SELECT、UPDATE。
- 特权调用先校验身份和业务范围。禁止用可编辑的 `user_metadata` 授权。检查 JWT 权限刷新、停用和会话失效。Edge Functions 同时核对入口、共享依赖和鉴权。

按需查 [SQL 调优](../supabase-postgres-best-practices/SKILL.md)、[RLS](../../../.github/skills/supabase-rls-patterns/SKILL.md) 或[批量写入](../../../.github/skills/supabase-bulk-operations/SKILL.md)。仅用户要求向上游反馈时用[反馈模板](references/skill-feedback.md)，提交前确认授权。
