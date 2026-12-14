---
name: supabase
description: "Use when doing ANY task involving Supabase. Triggers: Supabase products (Database, Auth, Edge Functions, Realtime, Storage, Vectors, Cron, Queues); client libraries and SSR integrations (supabase-js, @supabase/ssr) in Next.js, React, SvelteKit, Astro, Remix; auth issues (login, logout, sessions, JWT, cookies, getSession, getUser, getClaims, RLS); Supabase CLI and JJG repository database scripts; schema changes, migrations, declarative schemas, security audits, Postgres extensions (pg_graphql, pg_cron, pg_vector); debugging and troubleshooting errors or unexpected behavior on Supabase projects (HTTP errors, Postgres errors, RLS surprises, permission denied, schema cache issues, timeouts, Edge Function crashes, Realtime drops, Storage failures) and reading or querying logs (Logs Explorer, ClickHouse)."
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
- **确认由用户完成。** 远程写入和正式推送由 CLI 请求交互确认。危险 SQL 或动态执行还必须由用户本人在交互终端针对当前目标与 SQL 指纹连续确认三次。非交互被拦截时停止，说明待执行内容和所需确认。禁止代填、管道输入、自动传入 `--yes`、通过环境变量跳过确认或复用旧确认。
- **结构变更走 migration。** DDL、RLS、约束、索引、函数和触发器写入 `supabase/migrations/`。先预演并核对待执行文件，只对获授权的目标正式推送。预演失败、目标或文件变化时停止并重新核对。执行后生成类型，禁止手改 `src/services/database.types.ts`。仅编写方案或迁移时，不执行正式推送或类型生成。
- **按任务验证。** 按[任务矩阵](../../../.github/ai-task-matrix.md)选择检查。权限改动验证允许和拒绝路径。交付时区分静态检查、预演和实际执行，说明环境和验证缺口。文档和离线测试无需连接数据库。

## Core Principles

**1. Supabase changes frequently — verify against changelog and current docs before implementing.**
Do not rely on training data for Supabase features. Function signatures, config.toml settings, and API conventions change between versions.

First, fetch `https://supabase.com/changelog.md` (a lightweight summary index — not a heavy pull), scan for `breaking-change` tags relevant to your task, and follow the linked page for any that apply. Then look up the relevant topic using the documentation access methods below.

**2. Verify your work.**
Choose checks from the repository workflow above. Only run database checks within the authorized scope.

**3. Recover from errors, don't loop.**
If an approach fails after 2-3 attempts, stop and reconsider. Try a different method, check documentation, inspect the error more carefully, and review relevant logs when available. Supabase issues are not always solved by retrying the same command, and the answer is not always in the logs, but logs are often worth checking before proceeding.

**4. Exposing tables to the Data API:** Depending on the user's [Data API settings](https://supabase.com/dashboard/project/<ref>/integrations/data_api/settings), newly created tables may not be automatically exposed via the Data (REST) API. If this is the case, `anon` and `authenticated` roles will need to be explicitly granted access.

> Note that this is separate from RLS, which controls which _rows_ are visible once a table is accessible, not whether the table is accessible at all.

When a user reports a SQL-created table is unexpectedly inaccessible, check their Data API settings and whether the roles have been granted access via explicit `GRANT` SQL. When granting public (`anon`/`authenticated`) access, always enable RLS too. See [Exposing a Table to the Data API](https://supabase.com/docs/guides/api/securing-your-api.md) for the full setup workflow.

**5. RLS in exposed schemas.**
Enable RLS on every table in any exposed schema, which includes `public` by default. This is critical in Supabase because tables in exposed schemas can be reachable through the Data API when the `anon`/`authenticated` roles have access (see [Exposing a Table to the Data API](https://supabase.com/docs/guides/api/securing-your-api.md)). For private schemas, prefer RLS as defense in depth. After enabling RLS, create policies that match the actual access model rather than defaulting every table to the same `auth.uid()` pattern.

**6. Security checklist.**
When working on any Supabase task that touches auth, RLS, views, storage, or user data, run through this checklist. These are Supabase-specific security traps that silently create vulnerabilities:

- **Auth and session security**
  - **Never use `user_metadata` claims in JWT-based authorization decisions.** In Supabase, `raw_user_meta_data` is user-editable and can appear in `auth.jwt()`, so it is unsafe for RLS policies or any other authorization logic. Store authorization data in `raw_app_meta_data` / `app_metadata` instead.
  - **Deleting a user does not invalidate existing access tokens.** Sign out or revoke sessions first, keep JWT expiry short for sensitive apps, and for strict guarantees validate `session_id` against `auth.sessions` on sensitive operations.
  - **If you use `app_metadata` or `auth.jwt()` for authorization, remember JWT claims are not always fresh until the user's token is refreshed.**

- **API key and client exposure**
  - **Never expose the `service_role` or secret key in public clients.** Prefer publishable keys for frontend code. Legacy `anon` keys are only for compatibility. In Next.js, any `NEXT_PUBLIC_` env var is sent to the browser.
  - **Use scoped personal access tokens for the Management API and CLI.** A classic personal access token carries the user's full account access, on every organization and project. For scripts, CI, and agents, have the user create a scoped token limited to the organizations, projects, and permissions the task needs. The [personal access tokens guide](https://supabase.com/docs/guides/platform/personal-access-tokens.md) lists the permission each Management API endpoint requires. Look permissions up there rather than guessing.

- **RLS, views, and privileged database code**
  - **Views bypass RLS by default.** In Postgres 15 and above, use `CREATE VIEW ... WITH (security_invoker = true)`. In older versions of Postgres, protect your views by revoking access from the `anon` and `authenticated` roles, or by putting them in an unexposed schema.
  - **UPDATE requires a SELECT policy.** In Postgres RLS, an UPDATE needs to first SELECT the row. Without a SELECT policy, updates silently return 0 rows — no error, just no change.
  - **`auth.role()` is deprecated — use the `TO` clause instead.** Supabase has deprecated `auth.role()` in favour of specifying the target role directly on the policy with `TO authenticated` or `TO anon`. Beyond deprecation, `auth.role() = 'authenticated'` breaks silently when anonymous sign-ins are enabled, because anonymous users carry the `authenticated` Postgres role and pass the check regardless of whether the user is genuinely signed in.
    ```sql
    -- Deprecated (do not use)
    create policy "example" on table_name for select
    using ( auth.role() = 'authenticated' );
    ```
  - **`TO authenticated` alone is authentication without authorization (BOLA / IDOR).** Using `TO authenticated` only checks the role — it does not restrict which rows a user can access. The correct pattern combines `TO authenticated` with an ownership predicate in `USING`:
    ```sql
    create policy "example" on table_name for select
    to authenticated
    using ( (select auth.uid()) = user_id );
    ```
  - **UPDATE policies require both `USING` and `WITH CHECK`.** Without `WITH CHECK`, a user can reassign a row's `user_id` to another user:
    ```sql
    create policy "example" on table_name for update
    to authenticated
    using ( (select auth.uid()) = user_id )
    with check ( (select auth.uid()) = user_id );
    ```
  - **`SECURITY DEFINER` functions bypass RLS.** A `SECURITY DEFINER` function runs with its creator's privileges — typically a role with `bypassrls` (e.g., `postgres`). Never add `SECURITY DEFINER` to resolve a permission error; it silently removes access control without fixing the underlying cause. Prefer `SECURITY INVOKER`.
  - **`SECURITY DEFINER` functions in `public` are callable by all roles.** Postgres grants `EXECUTE` to `PUBLIC` by default for every new function, so any `SECURITY DEFINER` function in `public` is a public API endpoint callable by `anon` and `authenticated` (which inherit from `PUBLIC`) without any additional grant. When `SECURITY DEFINER` is genuinely needed (e.g., bypassing RLS on an internal lookup table), keep the function in a non-exposed schema, always include an `auth.uid()` check in the function body, and verify both allowed and denied access through the repository workflow.

- **Storage access control**
  - **Storage upsert requires INSERT + SELECT + UPDATE.** Granting only INSERT allows new uploads but file replacement (upsert) silently fails. You need all three.

- **Dependency and supply-chain security**
  - **Always pin package versions and commit lockfiles** when installing Supabase packages (`supabase-js`, `@supabase/ssr`, `supabase-py`, etc.). See the [npm security guide](https://supabase.com/docs/guides/security/npm-security.md) for the full checklist.

For any security concern not covered above, fetch the Supabase product security index: `https://supabase.com/docs/guides/security/product-security.md`

## Supabase CLI and documentation

Check the pinned CLI in `package.json` with `bun x --no-install supabase --version`. For supported repository options, use `bun run db:query -- --help` and `bun run db:push -- --help`. Check local configuration with `bun x --no-install supabase config validate`.

For version-specific behavior, consult the [CLI reference](https://supabase.com/docs/reference/cli/introduction), [v3 migration guide](https://supabase.com/docs/guides/local-development/cli/migrating-to-v3) and [GitHub releases](https://github.com/supabase/cli/releases). For other topics, use official documentation pages or search the Supabase docs.

## Debugging

When you get an error on a Supabase-related request, for example an error code from the Supabase REST API, Postgres database, or PostgREST, an empty result, getting blocked by RLS unexpectedly, or an error from a Supabase service like Auth, Realtime, Edge Functions, or Storage, you **must** fetch Supabase's [Monitoring and Debugging](https://supabase.com/docs/guides/monitoring-and-debugging.md) documentation before diagnosing or proposing a fix, rather than working from memory. The same docs also cover performance optimizations, such as slow queries and missing indexes.

## Reference Guides

- **Skill Feedback** → [references/skill-feedback.md](references/skill-feedback.md)
  **MUST read when** the user reports that this skill gave incorrect guidance or is missing information.
