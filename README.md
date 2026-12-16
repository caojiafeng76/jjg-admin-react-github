# JJG Admin React

基于 React 19 + TypeScript + Vite 的企业管理后台系统，主要覆盖“西尼”扶梯踏板与“车间”生产相关业务。

## 技术栈

- React 19
- TypeScript 7 原生编译器和 6 兼容包，脚本版本用 `bun run tsc --version` 确认
- Vite 8
- Ant Design 6
- Tailwind CSS 4
- TanStack Query 5
- Zustand 5
- Supabase

## 开发命令

```bash
bun dev
bun run build
bun run check:changed
bun run typecheck
bun run test
bun run test:watch
bun run test:coverage
bun preview
bun run lint:changed
bun run lint
bun run ai:doctor
bun run graphify:build
bun run graphify:update
```

使用 Bun 安装和运行项目。

- 按[任务矩阵](.github/ai-task-matrix.md)验证。前端基础检查用 `bun run check:changed`，全量测试用 `bun run test`（Node 和 Vitest），`bun test` 会启动 Bun 自带测试器。
- `bun run typecheck` 只做 TypeScript 项目级类型检查（`tsc -b`），比完整 `bun run build` 快，适合作为改动后的快速校验
- 向 `main` 推送或提交 PR 后，CI 会检查根更新日志，并运行 lint、typecheck、test、build 等验证
- `bun run ai:doctor` 用于检查 AI 工具链、MCP 配置、环境变量和 Graphify 索引状态

### Supabase 数据库命令

- `bun run db:push`: 默认通过已绑定项目的 Session Pooler 运行标准 CLI migration
- `bun run db:push:dry-run`: 预演待执行 migration
- `bun run db:push:api`: 兼容别名，执行与 `db:push` 相同的标准迁移流程
- `bun run db:query -- --file <sql-file>`: 默认以只读事务执行，可显式加 `--read-only`
- `bun run db:query -- --write --file <sql-file>` 用于一次性数据修复。远程写入需本人在交互终端确认，危险 SQL 另需连续确认三次
- `bun run db:doctor`: 检查 CLI、登录、query 链路、push 链路分别是否正常
- `bun run db:types`: 执行 schema 变更后，从 linked 项目重新生成 `src/services/database.types.ts`

`supabase start/status` 的本地容器模式依赖 Docker Desktop。Docker 未运行时仍可走获准的远程 CLI。`db:push` 使用本机 `SUPABASE_ACCESS_TOKEN` 获取临时登录角色，并将密码仅放入子进程 `PGPASSWORD`，避免代理 Fake-IP 造成的直连误判。`db:doctor` 验证同一入口。显式 `SUPABASE_DB_URL` / `--db-url` / `--local` 仍保留原目标。迁移版本不一致会失败，不会自动改写远程历史或切换 API 裸执行。详见 [docs/Supabase数据库脚本执行说明.md](docs/Supabase数据库脚本执行说明.md)。

## 目录结构

```text
src/
├── features/      # 按业务域组织的功能模块
├── services/      # Supabase 数据访问层
├── hooks/         # 共享 Hooks
├── ui/            # 通用 UI 组件
├── config/        # 全局配置
├── store/         # Zustand 状态
├── routes/        # 路由
└── utils/         # 工具函数
```

常用路径别名：

- `@/` -> `src/`
- `@ui/` -> `src/ui/`
- `@features/` -> `src/features/`
- `@hooks/` -> `src/hooks/`
- `@services/` -> `src/services/`
- `@utils/` -> `src/utils/`

## 开发约定

- API 访问统一放在 `src/services/`
- Supabase 错误统一通过 `handleApiError` 处理
- 列表和详情查询优先复用 `queryClient` 中已有的缓存策略
- 新 mutation 使用 `useMutationWithInvalidation`，由调用处统一提供反馈
- 错误信息和用户可见文案默认使用中文
- `src/services/database.types.ts` 由工具生成，禁止手动修改

## AI 开发规则

Codex、OpenCode、Claude Code、Gemini CLI、Copilot 和 Cursor 共用 [AGENTS.md](AGENTS.md)。按[任务矩阵](.github/ai-task-matrix.md)选择对应的技能和验证。局部文字修改追踪文案来源和显示，跨模块字段再检查服务、缓存、表单、列表和导出。

- [Codex 项目配置](.codex/config.toml)仅在受信任的项目中生效。文档、演示和模板创作插件默认停用，其他插件、模型与记忆沿用个人设置。项目约束保存在仓库，不依赖个人记忆。
- [MCP 与插件](docs/MCP最小接入方案.md)说明 Context7、Chrome DevTools 和 Ponytail 的启用方式。数据库统一使用[仓库 CLI](docs/Supabase数据库脚本执行说明.md)。
- [历史笔记](docs/ai-notes/README.md)和 `openspec/` 用于追溯原始需求。实际行为以代码、测试和当前授权环境为准。
- 本地用 `bun run changelog:check --base HEAD~1 --head HEAD` 检查已提交范围。CI 对推送和 PR 检查根日志。

### Copilot 项目级 Prompt

VS Code Local 会话可以直接描述任务，也可以使用下列模板。

| 入口 | 示例 |
| --- | --- |
| [/task-exec](.github/prompts/task-exec.prompt.md) | 给生产工单列表增加按车间筛选 |
| [/bugfix](.github/prompts/bugfix.prompt.md) | 修复订单详情页切换分页后数据错乱 |
| [/review](.github/prompts/review.prompt.md) | 只读检查员工权限改动的风险 |
| [/db-change](.github/prompts/db-change.prompt.md) | 为员工手机端拟定 RLS 迁移方案 |
| [/feature-impl](.github/prompts/feature-impl.prompt.md) | 新增员工手机端工单详情页 |

## 环境配置

项目使用环境变量配置 Supabase 后端服务，环境变量存储在 `.env` 文件中，该文件不应提交到版本控制系统。

### 配置步骤

1. 复制 [`.env.example`](.env.example) 并重命名为 `.env`：

   ```bash
   cp .env.example .env
   ```

2. 登录 [Supabase Dashboard](https://app.supabase.com/)，进入项目 **Settings** → **API**，填入以下配置：

   | 变量名                        | 说明                          | 示例                        |
   | ----------------------------- | ----------------------------- | --------------------------- |
   | `VITE_REACT_APP_SUPABASE_URL` | Supabase 项目 URL             | `https://xxxxx.supabase.co` |
   | `VITE_REACT_APP_SUPABASE_KEY` | Supabase 匿名密钥 (公开密钥)  | `eyJhbGci...`               |
   | `SUPABASE_DB_URL`             | Supabase CLI 远程数据库连接串 | `postgresql://...`          |

   > `SUPABASE_DB_URL` 可选：仅供 Supabase CLI 使用。如果 `bun run db:push` 的 linked 直连失败（如 WARP/代理环境 TLS 拦截），配置该回退值即可；只读查询可使用 `bun run db:query -- --file <sql-file>`。

3. 用 `bun dev` 启动开发服务器。仅需核实获准数据库的连接时运行 `bun run db:doctor`。

### 安全注意事项

> [!WARNING]
>
> - **切勿**将 `.env` 文件提交到 Git 仓库
> - **切勿**在代码中硬编码敏感信息
> - 使用 `anon` 密钥而非 `service_role` 密钥
> - 确保 `.gitignore` 包含 `.env`
