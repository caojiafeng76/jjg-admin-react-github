# JJG Admin React 开发规则

本项目使用 React 19、Vite 8、Ant Design 6、Tailwind CSS 4、TanStack Query 5、Zustand 5、React Router 7 和 Supabase。业务域在 `src/features/`，服务在 `src/services/`，共享组件在 `src/ui/`。依赖以 [package.json](package.json) 和 `bun.lock` 为准。项目同时安装 TypeScript 7 原生编译器和 6 兼容包，排查类型差异时用 `bun run tsc --version` 确认脚本实际使用的版本。

## 任务执行

1. 动手前用一句话说明目标、范围和交付物。遇到重要发现、换方向、卡住或连续完成四五步时简短同步进展。
2. 先区分任务。仅分析、评审或给方案时保持只读，不改文件、不补日志、不部署。评审按严重程度给出证据、场景和文件位置，再说明结论和未验证范围。用户明确要求修复时继续完成实现和验证。
3. 改动前检查 `git status --short` 及相关的 `git diff`、`git diff --cached`。保留已有改动，尤其留意共享文件和未跟踪文件。提交时核对暂存区，只纳入本次内容。
4. 按[任务矩阵](.github/ai-task-matrix.md)选择相关 skill 和验证。用 `rg`、语言服务或可用的 Graphify 定位实现，核实调用链、类型、测试和实际配置。索引和历史计划只作线索。工具不可用时用等价证据继续，说明仍未覆盖的部分。
5. 业务口径、权限、真实数据写入或关键交互存在未决取舍时，先给出选项和推荐项。优先用交互式选择题，工具不可用时用文字。已明确的要求和常规实现细节无需重复确认。中高风险改动先说明切入点、影响和验证方案。
6. 先定位根因，复用现有入口，兼顾存量数据、其他调用方和异常路径。交付前检查最终 diff，用最后一次相关改动后的实际结果说明关键变化、两份日志的处理、验证及缺口。跳过、预演和局部通过各自如实说明。

## 验证与更新日志

- 使用 Bun。按矩阵运行与实际改动匹配的检查，多项适用时合并去重。前端基础检查可用 `bun run check:changed`。它不包含自动修复、Ant Design 检查、构建或浏览器验证。
- 对 ESLint 管理的改动先定向执行 `bunx --no-install eslint --fix <files>`，再执行 `bun run lint:changed` 确认 0 error。仅在全部待修复文件都属本任务且不会扩大范围时使用 `bun run lint:changed:fix`。`eslint.config.js`、`src/index.css`、`package.json` 或 `bun.lock` 会触发全库 lint，先用 `bun run lint:changed -- --dry-run` 核对修复范围。使用 `@antfu/eslint-config`，禁止引入 Prettier、关闭规则或格式化无关文件。
- 页面流程优先用当前客户端内置浏览器。不可用或需要外部调试时，依次考虑可用的 Chrome DevTools MCP、隔离 Playwright。仅用获准的环境、账号和数据做写入验证。报告实际工具、操作和覆盖范围，区分模拟结果与真实操作。
- 每批实际改动在 `CHANGELOG.MD` 首条历史记录前新增完整记录，填写日期、类别、范围、摘要和实际验证结果，保留历史原文。仅补根日志时可直接修订。`bun run changelog:check --base <ref> --head <ref>` 检查两个提交之间的变化，不含工作区。
- 业务用户可感知的变化同步更新 `src/pages/dashboardChangelog.ts`，用普通中文说明。同日追加，新日期置顶。内部规则、文档、测试和 CI 等维护只记根日志。

## 阿里云函数部署

- **本项目的阿里云函数计算（FC）需要重新部署时，验证通过后直接用本机阿里云 CLI 部署受影响的函数，无需用户再次提醒、确认或手动上传。** 用户明确要求只读、仅打包或暂不部署时，按当次要求执行。
- 根据函数入口及其实际打包依赖判断影响范围，共享代码变更要检查所有引用它的函数。只改前端、文档或测试且函数运行代码不变时，无需重部署。Git 推送和 Vercel 发布不会代替 FC 部署。
- 按[阿里云函数部署流程](docs/阿里云函数部署.md)执行。使用 OAuth 配置 `jjg-admin`，核对账号、地域和线上函数名，备份旧包后通过 `aliyun fc UpdateFunction` 只更新代码。部署后核对代码包和服务响应，交付时说明部署结果及验证缺口。

## 数据库与权限

- 按[数据库脚本执行说明](docs/Supabase数据库脚本执行说明.md)使用仓库 CLI。核对授权目标、显式参数、环境变量及绑定项目。查询用 `bun run db:query -- --file <sql-file>`，默认只读。一次性修复由用户本人在交互终端执行 `bun run db:query -- --write --file <sql-file>`。连接失败先跑 `bun run db:doctor`，该命令会连接数据库。本地 Docker 不可用时仍可使用已授权的远程路径。
- DDL、RLS、约束、索引、函数和触发器在 `supabase/migrations/` 新增 migration。先用 `bun run db:push:dry-run` 核对待执行文件，再对同一授权目标执行 `bun run db:push`。仅写方案或迁移时不正式推送。预演不能证明 SQL 已执行。执行后核对实际结构、权限和业务结果。
- 远程写入和正式推送由用户完成 CLI 交互确认。危险 SQL 或动态执行还需用户本人针对当前目标与 SQL 指纹连续确认三次。非交互被拦截时说明待确认步骤，继续独立验证。禁止代填、管道输入、自动确认、复用旧确认或用裸 `supabase db query/push/reset`、`psql`、数据库 MCP、直接调用 API 绕过保护。数据库重置没有自动执行入口。
- schema 实际变更后核对 `bun run db:types` 的远程来源与变更目标，匹配后生成 `src/services/database.types.ts`，检查退出码及文件差异。禁止手改生成文件。权限检查覆盖页面、路由和真实服务端或 RLS 的允许及拒绝路径。客户端只使用 publishable 或 anon key，服务端密钥和真实凭据不得进入前端、示例、提交或验证日志。

## 代码与业务规范

- 服务层统一用 `handleApiError`。用户文案使用中文。用 `App.useApp()` 中的 `message` / `modal` 反馈，错误消息通过 `getUserErrorMessage`。新 mutation 使用 `useMutationWithInvalidation` 并由调用处通过 `feedbackText` 反馈一次。
- 使用项目的 `queryConfig` 和模块 Query Key 工厂。查询键包含决定请求结果的变量，验证 mutation 后受影响的列表、详情和汇总会刷新。需要取消请求时沿调用链传递 `AbortSignal`，全局 queryClient 负责处理 AbortError。
- 保持组件和 Hook 渲染纯净，渲染期间不执行副作用。可由现有 props 或 state 计算的值直接推导。用户操作引发的副作用放在事件处理函数中，Effect 用于同步外部系统。
- TypeScript 使用严格类型和明确的服务接口，运行时输入在边界校验。组件和 Props 使用 PascalCase，Hook 用 `use` 前缀，常量用大写下划线。导入使用仓库已有别名，按 ESLint 排序。
- 新业务模块参考 `src/features/jintan/` 与 `src/features/youmai/` 的容器、表格、表单、搜索、hooks 和 Query Key 组织。改西尼存量模块时，以实际调用方和业务行为为依据。
- 改页面前读[前端页面风格规范与设计指南](docs/前端页面风格规范与设计指南.md)、[前端交互与反馈规范](docs/前端交互与反馈规范.md)和[项目功能域地图](.github/instructions/project-feature-map.instructions.md)的相关章节。字段改动检查服务层、类型、查询、搜索、表格、表单、详情和导出。路由与权限改动按功能域地图核对实际注册、导航与鉴权入口。业务计算或状态流转改动检查写入、展示和汇总。
- 暗色模式同步 Ant Design theme 和 Tailwind `dark` class。导出含中文的 PDF 前 `await initializePDF()` 加载 Noto Sans SC 字体。

## 工具与 skill

- 优先加载仓库对应 skill。客户端未列出或存在同名全局 skill 时，直接读取矩阵链接的 `SKILL.md`。通用示例按项目栈和本文件调整，不额外要求全局安装、联网、对外提交或引入依赖。精简实现时保留用户要求、权限、验证和日志。
- `.agents/skills/` 是通用 skill 源，`.claude/skills/` 是镜像，可能为目录链接。同步前核对镜像独有改动，`bun run skills:sync` 会覆盖差异并移除镜像多余文件。修改源后运行同步并检查两侧 diff。`.github/skills/` 的业务规则和 `.opencode/ponytail/skills/` 的 OpenCode 规则独立维护。
- 外部设计稿优先用官方 Figma MCP。不可用时按用户提供的截图或描述推进，说明验证范围。工具状态有疑问时运行 `bun run ai:doctor`。
