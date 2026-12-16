# JJG Admin React 开发规则

使用 Bun。依赖以 [package.json](package.json) 和 `bun.lock` 为准。业务在 `src/features/`，服务在 `src/services/`，共享组件在 `src/ui/`。项目同时安装 TypeScript 7 原生版和 6 兼容包，排查差异用 `bun run tsc --version`。

## 工作范围

- 开始时一句话说明目标、范围和交付物，重要发现、方向变化、阻塞或阶段完成时简短同步。仅分析、评审、给方案时保持只读，不改文件、不补日志、不部署。评审按严重程度给出证据、场景、位置及验证缺口。
- 修改前查 `git status --short`、相关 `git diff` 和 `git diff --cached`。保留已有工作，包括未跟踪文件。提交前核对暂存区，只纳入本次内容。
- 从实际调用方、配置和测试定位根因，优先复用现有入口。记忆、索引和历史笔记只作线索，不代表当前业务口径或操作授权。仅在业务口径、权限、真实写入或关键交互有未决取舍时给出选项与推荐，优先交互选择。中高风险改动先说明影响和验证方案。
- 按[任务矩阵](.github/ai-task-matrix.md)选相关行、合并检查。优先读所需的仓库 skill，与全局同名时用矩阵链接。同一份指导无需反复加载。工具缺失时用等价证据继续，通用示例不要求额外安装、联网或对外提交。

## 交付

- 每批实际改动在 `CHANGELOG.MD` 首条历史记录前新增日期、类别、范围、摘要和实际验证，保留历史原文。只修根日志时可直接修订。业务用户可感知的变化另用普通中文更新 `src/pages/dashboardChangelog.ts`，同日追加、新日期置顶。内部维护只记根日志。
- 交付前复核最终差异。说明关键变化、两份日志的处理、最后一次相关修改后的验证结果和缺口。区分跳过、模拟、预演、局部通过和真实操作。

## 数据库与部署

- 数据库操作只走[仓库 CLI](docs/Supabase数据库脚本执行说明.md)。先核对授权目标、显式参数、环境变量和绑定项目。查询默认只读，一次性修复由用户本人在交互终端执行。远程写入和正式推送由用户本人在 CLI 确认，危险 SQL 或动态执行还须针对当前目标和 SQL 指纹连续确认三次。禁止代填、管道、自动或复用确认，禁止用裸 `supabase db query/push/reset`、`psql`、数据库 MCP 或直接 API 绕过保护。不能交互时说明待确认步骤并继续独立验证。
- 结构、RLS、约束、索引、函数和触发器变更在 `supabase/migrations/` 新增迁移。先用 `bun run db:push:dry-run` 核对文件，再对同一授权目标执行 `bun run db:push`。仅写方案或迁移时不正式推送。实际变更后复核结构、权限和业务结果，确认远程来源一致再用 `bun run db:types` 生成并检查退出码及差异。禁止手改 `src/services/database.types.ts`。
- 客户端只用 publishable 或 anon key。服务端密钥、真实凭据不得进入前端、示例、提交或日志。权限变动覆盖页面、直接访问及服务端或 RLS 的允许和拒绝路径。
- 阿里云 FC 入口或打包依赖变化时，检查共享代码的所有调用方。除非用户要求只读、仅打包或暂不部署，验证通过后直接按[部署流程](docs/阿里云函数部署.md)用本机阿里云 CLI 部署受影响函数，无需再确认。使用 OAuth `jjg-admin`，核对账号、地域和函数名，备份旧包，只更新代码，复核线上包和响应。函数运行代码未变无需部署，Git 推送和 Vercel 发布不替代 FC 部署。

## 前端约定

- 服务层用 `handleApiError`。中文文案，用 `App.useApp()` 的 `message` / `modal` 和 `getUserErrorMessage`。新写入用 `useMutationWithInvalidation`，调用处通过 `feedbackText` 反馈一次。查询用 `queryConfig` 和模块 Query Key 工厂，按影响验证列表、详情与汇总刷新。
- 页面按改动查[风格](docs/前端页面风格规范与设计指南.md)、[交互反馈](docs/前端交互与反馈规范.md)或[功能域地图](.github/instructions/project-feature-map.instructions.md)的相关章节。局部文案只查来源、显示和相关用例。新模块参考金檀、优迈，西尼存量以实际调用方为准。暗色同步 Ant Design theme 和 Tailwind `dark`。中文 PDF 导出前 `await initializePDF()`。
