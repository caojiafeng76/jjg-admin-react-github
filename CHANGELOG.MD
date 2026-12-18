# 更新日志

本文件记录仓库的实际改动。每次改动完成后，在首条历史记录前追加一条记录。仅补记本文件时可直接修订。首页日志范围和验证要求见 [AGENTS.md](AGENTS.md)。

历史记录按月归档在 [docs/changelog/](docs/changelog/)（[2026-09](docs/changelog/2026-09.md)、[2026-08](docs/changelog/2026-08.md)、[2026-07](docs/changelog/2026-07.md)）。

## 记录格式

```markdown
## YYYY-MM-DD

- **类别**：新建 / 变更 / 修复 / 重构 / 性能 / 文档
- **范围**：受影响的模块或文件
- **摘要**：本次修改的内容与目的
- **验证**：执行过的检查、测试或构建命令；未执行时说明原因
```

## 2026-12-18

- **类别**：修复
- **范围**：生产工单单条明细、整单编辑、员工端扫码、明细写入与缓存刷新、相关测试及首页日志。
- **摘要**：修复员工端编辑时丢失料号导致工时清零的问题。待审核零秒明细仅在唯一匹配到正数标准时带入当前工时，同步补齐缺失的理论秒数，保存后生效。同项目同工序保留已审核及非零快照。新增或切换工序须匹配成功，支持明确维护的零秒。保存后刷新工单、日报与设备运行统计。
- **验证**：`bun run check:changed` 通过（8 个关联文件 34 项，4 个静态检查文件 1262 项），`bun run antd:lint:changed` 无阻断、提示或跳过，`bun run build` 通过（Vite 配置导入扩展名警告）。5173 内置浏览器实测 12 月 17 日夜班待审核工单，26120308-02 和 26120308-01 两行编辑时均按 A 类匹配并自动显示 100 秒，分别取消后明细仍为 0。生产库只读核对，未提交真实写入。隔离页模拟保存后理论秒数分别为 327、321，合计 11.12 小时、效率 92.67%。员工端使用模拟测试。

## 2026-12-17

- **类别**：修复
- **范围**：订单现状与金檀配件库存页面交互测试
- **摘要**：修复覆盖率运行中 4 个多步骤交互用例超过默认 5 秒上限的问题，仅将这 4 项上限调整至 20 秒。金檀申购单搜索后等待异步表单提交，查找第一页配件最多等待 5 秒。保留原断言、全局超时和覆盖率门槛，业务代码与首页日志未变。
- **验证**：首次 CI 报 4 项超时，两个文件串行复跑 23 项通过。首次本地全量覆盖率复现搜索后等待「配件1」失败，修正后 `bun run lint:changed`、`bun run typecheck` 和 `bun run test:coverage` 通过（318 个文件，2856 项测试）。

## 2026-12-17

- **类别**：变更
- **范围**：车间订单管理、订单现状、车间杂项材料资料与库存、出入库及月报、Excel、首页日志、迁移 `20261217140000_workshop_stock_colors.sql`
- **摘要**：订单现状展示、筛选和导出订单颜色。转库存料时默认半成品，可选原材料或成品，可改色或清空，保留订单原色校验。资料与库存按型号、客户型号、规格、类别和颜色区分，历史记录及旧模板默认空色。出入库及调整留存颜色，项目按三类转入总量扣减，调回项目仍只统计成品。
- **验证**：`bun run check:changed`（127 项关联测试、1352 项守卫）、`bun run typecheck:full`、`bun run antd:lint:changed`、`bun run build`、`bun run check:bundle`、`git diff --check` 通过。内置浏览器以模拟数据验证三类转入、改色、清空、重开及暗色窄屏。SQL 与 PL/pgSQL 离线解析通过。绑定项目已应用迁移，`bun run db:push:dry-run` 无待执行文件。只读核对 5 张表、4 个触发器、7 个函数体、约束及授权，34 条库存与资料全部匹配，合计无误。`bun run db:types` 成功，已移除临时类型。只读 CLI 角色调用月报被拒绝（42501），已核对登录角色有执行权、匿名角色无执行权。未实测登录月报、真实入库、撤销及并发。

## 2026-12-17

- **类别**：变更
- **范围**：`supabase/functions/_shared/admin.ts`、`supabase/functions/_shared/proxy-security.ts`、`deno.lock`
- **摘要**：补记 2026-12-14 的 Supabase Edge 函数依赖更新。管理员模块从 esm.sh 2.57.4、代理鉴权模块从 npm 2.x 统一到 `npm:@supabase/supabase-js@2.120.0`，与前端锁定版本一致。移除旧 CDN 校验项，保持权限逻辑不变，未更新首页日志。
- **验证**：本次提交前，增量 lint、11 个入口的 Deno 冻结锁文件检查、6 个文件的 43 项 Vitest 及禁网模拟的 10 项鉴权和错误路径检查通过。未部署函数。
  - 2026-12-14 验证记录：`deno check --frozen supabase/functions/*/index.ts` 检查 11 个入口通过，相关 Vitest 3 个文件 11 项通过。Deno 禁网模拟验证管理员允许与拒绝、代理允许、403 和 401 共 5 项通过。未运行前端全量测试或构建，未连接远程数据库或部署函数。

## 2026-12-17

- **类别**：修复 / 文档
- **范围**：`docs/sql-drafts/20261214_rename_jintan_parts_luosi_to_luoding.sql`、`scripts/db-sql-guard.mjs`、生产库 `public.jintan_parts_data` / `public.jintan_parts_inventory` / `public.jintan_parts_stock_in` / `public.jintan_parts_stock_out` / `public.jintan_inventory_adjustments`
- **摘要**：补记 2026-12-14 的配件名称修正和 Windows 终端确认修复。
  - 新增并执行一次性事务化 SQL 修复脚本，将金檀木业配件资料中 10 条后缀为「螺丝」的名称统一改为「螺钉」（`220U / A` 8 条、`通用 / A` 2 条，无唯一键冲突），经 `jintan_parts_data_inventory_sync` 触发器自动同步 `jintan_parts_inventory`（10 条）及月度库存报表 `get_jintan_monthly_inventory_report`，未改动数量与采购厂家（「南浔螺丝店」35 条保持不变）。
  - 事务内临时停用并恢复 `jintan_parts_stock_in_apply` / `jintan_parts_stock_out_apply` 触发器，同步更新上述 10 条配件关联的入库（4 条）、出库（15 条）和库存调整（7 条）历史名称快照；保留 4 条 `2026-11-26` 遗留旧入库快照（「钻尾螺丝」/「盘头钻尾螺丝」）不动。
  - 修复 `scripts/db-sql-guard.mjs` 在 Windows + Bun 1.4.5 下完成三次确认后调用 `terminal.close()` 破坏子进程 TTY raw mode 输入导致后续 `supabase` CLI 交互确认框无响应卡死的问题，改为 `terminal.pause()` 与 `process.stdin.unref?.()`。仅涉及数据修正与内部脚本维护，未改动应用源码、数据库 schema 及首页日志。
- **验证**：本次提交前，增量 lint、49 项 Node 测试及 25 项 SQL 保护脚本测试通过。静态核对了事务范围、触发器恢复和三次确认要求，未重新执行 SQL。
  - 2026-12-14 验证记录：已由用户在交互终端通过 `bun run db:query -- --write --file docs/sql-drafts/20261214_rename_jintan_parts_luosi_to_luoding.sql` 完成生产库（`mlcptrkvkseyqxxlfcme`）写入。写入后通过 `bun run db:query` 只读核验：`jintan_parts_data` / `jintan_parts_inventory` / `jintan_parts_stock_out` / `jintan_inventory_adjustments`（`category = 'parts'`）残留「螺丝」后缀均为 `0` 行，`jintan_parts_stock_in` 残留仅余 4 条 2026-11-26 旧快照，10 条目标配件名称在主表与库存表 100% 一致且库存数量未变（近 3 小时新增调整流水 `0` 条），关联入库 4 / 出库 15 / 调整 7 条快照均已同步为新名称，采购厂家「南浔螺丝店」35 条保持不变，`jintan_parts_stock_in_apply` 与 `jintan_parts_stock_out_apply` 等 12 个相关触发器状态均为启用（`O`）。脚本侧验证：`bunx eslint scripts/db-sql-guard.mjs`、`bun run lint:changed`（3 个受 ESLint 管理改动文件 0 error）、`bun run test:node`（49 项通过）、`bun run test:changed -- scripts/db-sql-guard.mjs`（25 项通过）、Windows ConPTY 实机交互测试（本地测试目标 `postgresql://postgres@127.0.0.1:1/postgres`，三次中文确认后子进程 `[y/N]` 确认框正常弹出并响应取消）及 `git diff --check` 均通过。未改动前端源码与 schema，未执行全量前端单测、构建、`db:types` 或 `get_jintan_monthly_inventory_report` RPC 实测。

## 2026-12-17

- **类别**：修复
- **范围**：订单现状搜索栏、表头筛选、查询服务、回归测试、`20261217130000_split_order_status_model_filters.sql` 及首页更新日志
- **摘要**：型号仅匹配产品型号，新增独立的客户型号搜索。单栏内多个关键词匹配任意一个，两栏同时填写时取交集，统一在分页、汇总之前筛选。保留客户型号表头的本页精确筛选，避免操作表头时丢失手输型号、重排关键词或重置页码。旧接口缺少新参数时提示更新，防止混入其他型号。
- **验证**：`bun run db:push:dry-run` 仅列出本次迁移。正式推送后只读核对生产库迁移记录、两个函数的签名、函数体校验值和执行权限，复跑预演无待执行迁移。`bun run db:types` 退出码 0，仅两个函数各新增一个参数。CLI 只读角色无函数执行权限，使用内置浏览器已有登录态，以本地构建连接线上数据实测「生产中」搜索 `222-167`，型号为 6 条、11,816 支且无铝片，客户型号为原 3 笔铝片、1,320 支。两栏同填为 0 条，型号加客户型号「百叶」为 5 条、11,766 支。只读 SQL 验证分页、多关键词和 11 个边界样例，模拟页面覆盖刷新、切换页签、翻页、表头精筛及重置。订单现状、Excel 和关联迁移专项测试 12 个文件 80 项通过。生成类型后 `bun run check:changed`（Node 25 项、关联 Vitest 74 项、静态守卫 1323 项）、`bun run antd:lint:changed`、`bun run build`、`bun run check:bundle` 通过。未发布前端。

## 2026-12-17

- **类别**：重构 / 文档
- **范围**：项目 AI 开发规则、Codex 插件、Claude Code 和 OpenCode 的 MCP 设置、Ponytail、通用技能与镜像、历史笔记、工程守卫和测试分流
- **摘要**：根规则保留授权、日志、数据库和部署要求，按任务查阅页面与工具细节。精简 9 个通用技能的入口，保留参考资料和业务规则。项目内停用文档、演示和模板创作插件，取消 MCP 预批准，OpenCode 两个服务默认关闭，Ponytail 无个人配置时按需开启。合并 5 份过时或重复的工具笔记，保留工单扫码和设备导入记录。仅调整开发工具，未改首页日志。
- **验证**：Codex CLI 在仓库内外及子目录核对插件开关，新会话预览可见技能由 20 个变为 17 个。定向 ESLint 修复、`bun run check:changed`、`bun run skills:sync`、`bun scripts/check-skills.mjs` 和 `git diff --check` 通过。28 个技能入口校验通过，150 个镜像文件一致。Node 测试 49 项通过，脚本 Vitest 首轮 2 个日志用例超时，改用本机 Command Line Tools 的 Git 后按原超时重跑 10 个文件 105 项全部通过。隔离测试覆盖 6 组错误配置与链接，以及 Node、Bun 下的 Ponytail 命令和模式切换。本机 Codex CLI 使用 6.3 Astra 对 3 个历史任务进行了 2 轮交叉对照，共 12 次开发。两组基础验收均通过 60/60 项。未启动完整桌面客户端或外部 MCP 服务，未做全量应用测试或构建，未连接数据库或部署。

## 2026-12-16

- **类别**：文档 / 修复
- **范围**：`AGENTS.md`、AI 任务矩阵与功能域地图、项目 skill 和 Claude 镜像、服务层指令、OpenCode Ponytail、增量测试与工程守卫
- **摘要**：按当前编译器、路由和脚本修订开发流程，区分评审、应用改动、数据库和函数验证。更新 19 个 skill 的项目用法，纠正全局安装、缓存刷新、RLS 授权及精简模式与交付要求的冲突。修复缺少本地 OpenCode 配置时的 CommonJS 加载，补上业务和 OpenCode skill 的增量检查。仅调整开发工具与指令，未更新首页日志。
- **验证**：`bun run skills:sync`、`bun scripts/check-skills.mjs`、定向 ESLint 修复、`bun run lint:changed`、`bun run typecheck`、`bun run test:changed`（25 项 Node、44 项 Vitest）及 `git diff --check` 通过。另跑 `bun run test:node` 49 项、脚本与路由等 16 个 Vitest 文件 117 项通过。28 份 skill 入口校验通过，150 个镜像文件一致。隔离验证独立镜像同步、6 类无效输入拦截及 Node、Bun 下 6 个 OpenCode 命令注册、模式切换与备用提示。未启动完整客户端、连接数据库、部署函数或运行全量前端测试及构建。

## 2026-12-16

- **类别**：新建 / 变更
- **范围**：车间杂项材料库存、材料出库和资料流水、生产排程订单现状及 Excel、Supabase 迁移与生成类型、首页日志
- **摘要**：新增「调整到项目号」。管理员及同时有材料库存、材料出库和订单现状权限的非查看员可将部分或全部成品调入型号、客户型号和长度匹配的生产中项目。确认后生成带目标项目号的出库单，月报计出库。订单现状按订单 ID 汇总有效调入，结余材料计入库存，转回只扣库存，完工率和物料转移量保持不变。删除对应出库单可撤销，项目库存不足时禁止撤销。库存过期可刷新重选，未收到回执时提示核对出库记录。
- **验证**：本次源码 ESLint --fix、`bun run lint:changed`、`bun run antd:lint:changed`、`bun run typecheck`、`bun run test:changed`（Node 25 项、关联测试 140 项、静态守卫 1346 项）、`bun run test`（Node 49 项、Vitest 315 个文件 2817 项）、`bun run build` 和 `git diff --check` 通过。构建仍有 Vite 配置导入扩展名提示。迁移预演后由用户在生产库执行 20261216150000，复查无待迁移项，已运行 `bun run db:types`。只读核对 9 个函数体、权限、约束、索引、策略及触发器，以 8 组匹配和 6 组汇总样例验证 SQL 表达式。现有 16 条成品库存均无严格匹配项目，未改存量资料。内置浏览器用隔离模拟数据验证权限、无匹配提示、刷新重选、部分和全部调入、回执丢失、目标查询、转回、库存不足拦截、撤销及月报。未使用真实业务账号或在生产库实测出入库、撤销和并发。

## 2026-12-16

- **类别**：新建 / 变更
- **范围**：生产排程订单现状、车间杂项材料入库及资料流水、项目库存计算、Supabase 迁移与生成类型、首页日志
- **摘要**：有订单现状和材料入库权限的非查看员可自行确认将整行项目库存转为成品。转入时锁定订单、重算库存并校验确认内容与有效长度，按型号、客户型号、长度和成品精确匹配，缺少资料自动建档。入库单记录来源项目并抵扣项目库存，不改变订单进度。材料入库可按来源项目号搜索，删除转入单时恢复项目库存，成品不足时拒绝删除。
- **验证**：本次源码 ESLint --fix、`bun run lint:changed`、`bun run antd:lint:changed`、`bun run typecheck`、`bun run test:changed`（Node 25 项、关联测试 99 项、静态守卫 1340 项）、专项 Vitest 19 文件 124 项、`bun run build` 和 `git diff --check` 通过。构建仍有 Vite 配置导入扩展名提示。迁移预演后由用户在生产库执行 20261216090000，复查无待迁移项，已运行 `bun run db:types`。只读核验 7 个函数体、权限、约束、索引和触发器，抽查 150 个项目的自切合格减报废计算，迁移 SQL 与看板结果一致。内置浏览器使用隔离模拟数据验证权限、长度、取消、整行转入、按来源查询及删除恢复。未用真实业务账号操作，未实测生产入库、撤回或并发，未跑全仓测试。

## 2026-12-16

- **类别**：变更
- **范围**：金檀木业 13 个主页面、资料详情流水、清单出库、Excel 预览、查询与导出服务、首页日志
- **摘要**：业务列支持单列排序及多列组合筛选。分页列表与流水在分页前应用条件，列表地址保留排序筛选。月报按页签独立记忆，合计、库存状态统计及常规分表导出同步更新。清单历史按需读取全部批次。Excel 和清单预览筛选只影响显示，确认仍提交全部有效记录。共享导入弹窗保留默认预览。
- **验证**：本次源码 ESLint --fix、`bun run check:changed`（Node 25 项、关联测试 155 项、静态守卫 1283 项）、`bun run antd:lint:changed`（0 阻断，原 Upload 受控 fileList 有 1 项提示）、`bun run build`、金檀与 Excel 导入专项 Vitest 54 文件 276 项及 `git diff --check` 通过。内置浏览器使用管理员会话打开全部主页面、9 个流水页签、清单批次和明细，抽查跨页刷新、库存统计、月报合计、暗色模式和重置；6 个 Excel 弹窗以样例文件验证预览后取消。未实写业务数据，清单导入及导出通过自动化验证，未用浏览器执行真实出库或核对下载文件，未跑全仓测试。无数据库或阿里云函数变更。

## 2026-12-15

- **类别**：修复
- **范围**：生产工单、刀具与优迈库存、刀具出库、西尼入库单、生产排产、四类月报及迁移 `20261215100000`
- **摘要**：后台工单整单保存改为一次事务调用，按版本校验并保留失败草稿，补齐设备、理论秒数和备注的变更检测。按保存值统计工时，历史零工时需人工采用建议值，修正舍入及误报。新增来料数量约束，不回填历史数据。库存编辑校验版本并保留待审数，刀具出库同一预览重试沿用主键。校验西尼入库单数值和单号，统一排产进度展示与导出，四类月报分页并核对总行数及重复项。
- **验证**：变更源码 ESLint --fix、`bun run lint:changed`、`bun run antd:lint:changed`、`bun run typecheck`、`bun run build` 通过。金檀配件申购跨页测试减少了重复全页查询，与构建并行时仍出现一次超时。分开执行后 `bun run test:changed` 在默认并发与原超时设置下通过，Node 25/25、关联测试 296/296、静态守卫 1302/1302。线上迁移已生效，`bun run db:push:dry-run` 复核无待发布项，`bun run db:types` 已生成新函数类型。只读核对函数体摘要与仓库一致、调用者权限、匿名和登录角色授权、两表 RLS 及数量约束。14279 条工序明细 JSON 还原差异及缺失表头版本均为 0，37 条有合格产量但标准秒数为零，来料超量 0 条。未回填历史数据，未实测业务账号写入、回滚、并发及登录后浏览器流程。本次未改阿里云函数。

## 2026-12-15

- **类别**：重构 / 验证
- **范围**：西尼对账单服务、Supabase 生成类型和生产库只读核验
- **摘要**：确认迁移 `20261215070000` 已登记、四个函数体与仓库一致。重新生成类型后移除三个 RPC 的临时类型声明。核查发现两表仍向匿名及登录角色授予 TRUNCATE，另有一张已校对单表头少 0.01 元，未修改权限及数据。
- **验证**：`bun run db:push:dry-run`、`bun run db:types`、服务文件 ESLint --fix、`bun run lint:changed`、`bun run typecheck`、指定路径 `bun run test:changed`、西尼权限和回归测试 28 项、`bun run build` 通过。生产库只读核对授权、RLS、触发器及级联，三个 RPC 在只读角色下均拒绝执行。核对 210 单、3566 条明细，按迁移公式只读推演 110 种异行删除顺序及 42 组合成场景。无隔离测试库，未实测业务账号写入、双会话锁等待、回滚及写后导出。

## 2026-12-15

- **类别**：修复 / 数据库迁移
- **范围**：西尼订单分解单、对账单明细和列表、`apiSyneyStoreReports`、`syneyDecomposition`、迁移 `20261215070000_syney_report_integrity.sql`、相关测试和首页日志
- **摘要**：对账单规格编辑改用仅接收单号、明细 ID 和规格的事务接口。删除明细锁定单头、保留末行、校验剩余小计并按分重算，已校对单据禁止删除，整单批删统一校验，刷新导出缓存。分解单按位置和尺寸归并、跨页续行，明确方向优先于加长板配置，方向冲突需逐条核对，已识别件缺尺寸时提示补齐。历史异常仅只读筛查，未改数据。
- **验证**：针对本次文件执行 ESLint --fix 后，`bun run lint:changed`、`bun run typecheck`、`bun run antd:lint:changed`、`bun run test:changed`（指定本次路径，57 项关联测试及 1296 项守卫）、`bun run build` 通过。内置浏览器使用本地模拟明细验证方向必选、取消和重开，使用真实字体生成并检查四单六行两页 PDF。SQL 和 PL/pgSQL 语法解析、`bun run db:push:dry-run` 通过。正式推送受仓库交互确认保护，迁移尚未应用，未生成远端类型，未进行实库权限、并发、写入及写后导出验证。发布前需先应用迁移。

## 2026-12-15

- **类别**：性能
- **范围**：金檀凉亭清单、生产工单及夜宵明细、物料转移单、生产日报、车间订单 Excel、导出分批工具、测试及首页日志
- **摘要**：清单按有效行解析，按库存索引匹配，预计算与手动核对分离。工单每页直接读取完整明细并独立筛选，物料转移合并外观和数量查询，超千项目分片取汇总。日报和工单按页保序并校验数量，车间订单复用简图及二维码。导出只读批次最多并发 3 个，失败或取消后停止后续批次。未改数据库、权限及云函数。
- **验证**：本次源码 ESLint 修复后，`bun run lint:changed`、`bun run antd:lint:changed`、`bun run typecheck`、`bun run test:changed`（Node 25 项、关联 Vitest 56 项、静态守卫 1251 项）、`bun run build` 和 `git diff --check` 通过。首轮全量运行期间更新了千项目分片，旧代码与新增用例不一致，配件库存跨页用例亦超时。最终版本分片 7 项和配件库存 4 项按默认超时单独复跑通过，`bun run test --testTimeout=15000` 全量通过（Node 49 项、Vitest 305 文件 2723 项），未修改默认配置。Bun 合成数据对照旧代码，2400 次候选匹配和 40 组预览一致。3000 行、150 组、1000 条库存预览中位数 153.99 → 8.24 ms，180 行数据在第 25 万行有备注时解析 167.03 → 0.85 ms。每请求模拟 12 ms，600 张筛选工单 530.27 → 109.88 ms（40 → 20 次），勾选工单 266.18 → 95.12 ms，4958 条物料转移、900 项目 313.83 → 122.36 ms（订单查询 18 → 9 次），4000 条日报 291.71 → 131.06 ms，20 张订单含 10 个不同简图 268.68 → 60.17 ms（20 → 10 次下载）。内置浏览器隔离合成数据验证清单预览、工单筛选、夜宵勾选、物料勾选与筛选、日报和车间订单工作簿回读，含图样例 4 个锚点、3 个媒体文件。无本地登录态，未验证真实账号页面、线上请求耗时或出库写入。

## 2026-12-15

- **类别**：文档 / 变更
- **范围**：`AGENTS.md`、阿里云函数部署说明、Supabase 反向代理目录、打包和测试脚本、环境变量说明
- **摘要**：将需要重部署时直接使用本机阿里云 CLI 的约定写入仓库规则，补充目标核对、备份、仅更新代码、验证和恢复流程。按杭州线上函数名 `supabase_proxy` 统一代理目录、打包命令、输出路径、日志前缀和测试入口。保留原有访问地址和转发逻辑。此次为内部维护，未改首页业务日志。
- **验证**：CLI 只读核对身份、杭州四个函数名和元数据，14 个本地文档链接及两段 PowerShell 示例语法检查通过。四个 `fc:package` 命令均成功，已核对 ZIP 根目录、请求体编码及本地代理 `/healthz`。对相关文件执行 ESLint 修复，`bun run lint:changed` 升级全量通过，`bun run typecheck:full`、`bun run build`、`bun run check:bundle`、代理专项检查和 `git diff --check` 通过。`bun run test:changed` 首次全量运行有 1 项金檀配件库存用例超时，单独复跑 4 项通过，按原配置再次全量运行 49 项 Node 测试和 2714 项 Vitest 全部通过。未执行线上更新或回滚。

## 2026-12-15

- **类别**：修复
- **范围**：Vercel 单页应用路由、`index.html` 启动异常处理、应用入口回归测试及首页日志
- **摘要**：避免缺失的脚本、字体和接口请求被改写到首页并以静态资源的缓存规则返回 HTML。入口模块加载失败时，浏览器绕过缓存重新请求该脚本并刷新页面，每个标签页一分钟内最多自动重试一次，失败后显示刷新提示。业务页面可直接访问，已经启动的表单不自动刷新。
- **验证**：修复前在两个正式域名复现缺失脚本返回 200 HTML 且带一年缓存，检查时当前部署的 10 个首屏资源均正常。内置浏览器在隔离站点模拟脚本首次返回缓存 HTML、持续失败与正常加载，分别验证自动恢复、重试后显示提示、无多余请求。对本次文件执行 ESLint 修复，`bun run lint:changed`、`bun run lint`、`bun run typecheck:full`、7 项入口测试、`bun run build`、`bun run check:bundle` 和 `git diff --check` 通过。全量 `bun run test` 通过 49 项 Node 测试和 303 个文件的 2714 项 Vitest。未能直接读取报错时的 Edge 缓存。

## 2026-12-15

- **类别**：新建
- **范围**：优迈成品出库、采购订单代理、杭州函数计算、Supabase 迁移和类型、专项测试及首页日志
- **摘要**：新增「获取未打印订单」，按北京时间查询横畈工厂从优迈默认起日到明天的未打印订单。按单独立导入待审核出库明细，只补缺行，整单冲突时保留原记录并列出差异。提交后再次核对整单，在优迈标记打印并回查。只重试本功能待确认的订单，支持跨日期补标。弹窗列出新增内容及失败原因。补回远端已存在的 `20261214075511_allow_eur_invoices.sql` 以对齐本地迁移历史，未重跑该迁移。
- **验证**：对本次文件执行 ESLint 修复。`bun run check:changed`（增量 ESLint、全库类型、25 项 Node 测试、69 项关联测试、1302 项静态守卫）、40 项专项 Vitest、`bun run antd:lint:changed`、Edge 入口 `deno check --frozen`、`bun run build`、`bun run fc:package:youmai-purchase-order` 和 `git diff --check` 通过。内置浏览器使用本地模拟数据验证禁用、无新订单、混合结果及明细弹窗，打包后的 HTTP 服务用模拟上游验证新增、已存在、缺料和原单号查询。已链接库只读核对新 RPC、权限拒绝、回执表 RLS 及零回执，`bun run db:types` 已更新，`bun run db:push:dry-run` 无待执行迁移。阿里云 CLI 已更新杭州 `youmai-purchase-order` 的 LATEST，下载包 SHA-256 一致，线上预检、未登录和非法来源分别返回 204、401、403。优迈只读登录复核遇到密码相关提示，未用真实订单执行导入或打印，未运行全量测试，未发布前端和备用 Edge 函数。

## 2026-12-15

- **类别**：新建
- **范围**：金檀木业配件库存、金檀月报 Excel 工具、相关测试及首页日志
- **摘要**：新增「导出申购单」，允许有库存和月报权限的非查看员跨页勾选配件。按当月月报的类别和类型分表，保留原序号，仅汇总选中项，留空申购数量供填写。匹配不全时停止下载并提示重新选择。原库存导出范围不变。
- **验证**：对本次文件执行 `bunx eslint --fix`，`bun run antd:lint:changed`、`bun run check:changed`（增量 ESLint、全库类型检查、25 项 Node 测试、14 项相关测试、1278 项静态守卫）、4 个文件 27 项专项 Vitest 和 `bun run build` 通过。内置浏览器使用本地模拟库存、月报和权限验证跨页勾选、取消、搜索与重置、下载。读回 Excel 确认仅有 2 条选中明细，月末结存合计 200，申购数量空白。权限拒绝路径由单测覆盖，未用真实账号联调月报 RPC，未运行全量测试。

## 2026-12-14

- **类别**：变更
- **范围**：金檀木业配件出库清单解析、匹配和批次详情、`apiJintanBom`、首页日志、`20261214111000_jintan_bom_purchased.sql` 及相关测试。
- **摘要**：紧固件以外备注为“外购”的配件也计入清单。新增衬套、白色转轴轴套候选，黑色轴套首次由仓库指定。D字型橡胶条与润滑油仅统计并参与防重，不产生库存流水。批次明细展示来源备注和库存处理方式。
- **验证**：`bun run check:changed`（关联 22 项、守卫 1285 项）、`bun run antd:lint:changed`、`bun run build`、`bun run check:bundle` 通过。原表试算 13 单、369 行、8548 总量，343 行预计扣减 8287 件，另 248 条橡胶条共 669.013 米和 13 份润滑油仅统计。隔离 Playwright Chrome 通过模拟库存接口验证预览、手动指定、提交、批次详情和撤销提示，内存试算共享映射复用和重复上传。已只读核验生产库迁移 20261214111000、仅统计约束和函数校验值，迁移预演无待执行项，公开接口类型无变化。未在数据库执行真实出库、撤销、并发及事务回滚测试，未运行全量测试。

## 2026-12-14

- **类别**：变更
- **范围**：`src/services/apiJintanBom.ts`、`src/services/database.types.ts`、金檀清单数据库迁移核验
- **摘要**：核对用户完成的迁移和类型生成，移除临时客户端类型，使用生成的 RPC 契约。首页已有功能说明，本次类型接入不重复追加。
- **验证**：`bun run db:push:dry-run` 无待推送迁移。生产库只读确认版本 20261214100000、4 张表 RLS、3 个触发器、有效订单唯一索引及角色授权，当前 0 批次。只读 CLI 角色调用预检被拒（42501），未执行授权用户的真实预检、出库、并发或撤销测试。`bun run check:changed`（关联 159 项、守卫 1277 项）、`bun run antd:lint:changed`、`bun run build`、`bun run check:bundle` 通过。隔离 Playwright Chrome 使用原表及模拟接口再次验证 13 单、17 项、6980 件、8 项待核对及 226 行来源提交和撤销操作。未运行全量测试。

## 2026-12-14

- **类别**：重构 / 新建
- **范围**：金檀木业配件出库、凉亭清单解析与库存匹配、批次服务、首页日志、`supabase/migrations/20261214100000_jintan_bom_batches.sql`、`supabase/tests/jintan_bom_stock_out.sql` 及相关测试
- **摘要**：按订单识别并排除重复、隔离差异，汇总三类配件，集中确认替换关系并在出库时共享。增加服务端有效订单唯一约束、来源快照、整批撤销及单条删除保护。保留原库存触发器和负结余预警。
- **验证**：`bun run check:changed`（含增量 ESLint、全库类型检查、关联 Vitest 159 项及静态守卫 1262 项）、`bun run antd:lint:changed`（0 阻断、0 提示）、`bun run build`、`bun run check:bundle` 均通过。隔离 Playwright Chrome 使用原表和只读库存规格、模拟接口，验证 13 单、226 行、17 项、6980 件、8 项首次确认，以及模拟提交、查看批次和填写撤销原因。已链接项目 `bun run db:push:dry-run` 仅列本次新增迁移，未执行迁移或生成类型。未获隔离数据库写入环境，事务、真实权限、并发与撤销回补尚未实测。未运行全量测试。

## 2026-12-14

- **类别**：变更
- **范围**：`supabase/migrations/20261214054431_allow_negative_jintan_parts_inventory.sql`、`supabase/tests/jintan_parts_stock_*.sql`、`src/features/jintan/PartsStockOut/`（`bomStockOutMatching.ts`、`JintanPartsBomStockOutModal.tsx`、`JintanPartsStockOutForm.tsx`、`JintanPartsStockOutPublicPage.tsx`）、`src/features/jintan/PartsInventory/JintanPartsInventoryForm.tsx`、`src/features/jintan/JintanInventoryAdjustForm.tsx`、`src/features/jintan/PartsData/JintanPartsDataDetailDrawer.tsx`、`src/services/apiJintanPartsStockOut.ts`、`src/pages/dashboardChangelog.ts` 及对应单元测试
- **摘要**：允许金檀配件负库存并展示预计结余。
  - 放开金檀木业配件出库与库存管理的负库存限制（保留金檀型材/素材与非金檀模块原有规则）：新增数据库迁移移除 `jintan_parts_inventory_quantity_non_negative`（`quantity >= 0`）约束，移除 `handle_jintan_parts_stock_out()` 插入触发器中的 `v_quantity < new.quantity` 拦截及 `handle_jintan_parts_stock_in()` 删除触发器中的 `v_quantity < old.quantity` 拦截（仍保留行锁 `FOR UPDATE`、库存存在性检查及单据正整数校验）。
  - 更新 PC 配件出库表单 `JintanPartsStockOutForm` 与免登录扫码出库页 `JintanPartsStockOutPublicPage`：移除前端超库存报错拦截，当填写数量导致结余小于 `0` 时在表单底部提示 `出库后库存将为 -N`。
  - 更新清单导入引擎 `bomStockOutMatching` 与弹窗 `JintanPartsBomStockOutModal`：`computeInitialSelectedRowKeys` 默认勾选所有已匹配到有效库存的紧固件行（含零/负库存与扣成负库存项），取消提交前对 `isInsufficient` 的阻断；表格「出库后结余」列以警告色直接显示负结余数值（如 `-108`）及跨行累计提示，按钮文案调整为「勾选全部已匹配 / 仅勾选已匹配螺钉」。
  - 放开 `JintanPartsInventoryForm` 的 `quantity` `min={0}` 限制；为共用调整表单 `JintanInventoryAdjustForm` 增加 `allowNegative`（默认 `false`）并仅在 `JintanPartsDataDetailDrawer` 启用，避免后续编辑或调整负库存记录时被前端拦截，同时不影响型材/素材/西尼材料库存的 `min={0}` 规则；同步更新 `src/pages/dashboardChangelog.ts` 与 SQL 事务/并发验证脚本。
- **验证**：以下为该阶段的检查结果与未覆盖范围。
  - 数据库推送与核验：用户已在交互终端执行 `bun run db:push` 完成迁移 `20261214054431`；随后通过 `bun run db:push:dry-run` 确认 `Remote database is up to date.`，并通过 `bun run db:query` 只读核验确认 `migration_applied = true`、`jintan_parts_inventory_quantity_non_negative` 已移除（`non_negative_constraint_dropped = true`）、`handle_jintan_parts_stock_out()` 与 `handle_jintan_parts_stock_in()` 已去除「当前库存不足」拦截（均为 `true`），且相关表 `9` 个非内部触发器均保持启用（`O`）。未单独在生产库执行 `supabase/tests/jintan_parts_stock_*.sql` 回滚脚本；列结构未变，未重跑 `bun run db:types`。
  - 静态与类型：`bun run lint:changed`（27 个受 ESLint 管理改动文件 0 error，跳过 7 个非托管文件）、`bun run antd:lint:changed`（24 个文件阻断 0 项、提示 0 项）、`bun run typecheck`（`tsc -b` 全库通过）及 `git diff --check` 通过。
  - 测试与构建：`bun run test:changed` 全部通过（`scripts/db-sql-guard.test.mjs` 25 项通过；Vitest 关联 27 个文件 159 项通过，含 `JintanPartsBomStockOutModal.vitest.tsx`、`JintanPartsStockOutForm.vitest.tsx`、`JintanPartsStockOutPublicPage.vitest.tsx`、`JintanPartsInventoryForm.vitest.tsx`、`JintanPartsInventoryTable.vitest.tsx`、`JintanInventoryAdjustForm.vitest.tsx`、`jintanPartsBomStockOutExcel.vitest.ts` 等；静态守卫 12 个文件 1,229 项通过），`bun run build` 与 `bun run check:bundle` 通过（入口 gzip 24.4 KB，静态依赖图 338.5 KB）。
  - 浏览器端（只读验证）：复用管理员已登录会话在 `https://127.0.0.1:4173/jintan-parts-stock-out` 验证通过，0 控制台报错：在「添加」出库弹窗选择库存 `220` 的配件并填写 `230` 时无红色报错且显示 `出库后库存将为 -10`、确定按钮启用；在「清单导入出库」上传 `凉亭0003.xlsx` 后默认全选全部 `17` 项（含 `4` 项负结余 `-12`、`-2436`、`-15`、`-160`，汇总提示 `4 项出库后库存为负`、按钮为「勾选全部已匹配 / 仅勾选已匹配螺钉」、确认按钮启用），切至「按工作表逐单」（`164` 行、`35` 项负结余）可正常显示 `-2436 · 多行累计`；全程未点击提交写入，列表维持 `共 65 条`。尚未实测 H5 扫码页 `/h5/jintan-parts-stock-out` 浏览器提交及真实负库存出库写入闭环，也未运行全量 `bun run test`。

## 2026-12-14

- **类别**：新建
- **范围**：`src/features/jintan/PartsStockOut/`（`JintanPartsBomStockOutModal.tsx`、`bomStockOutMatching.ts`、`index.tsx`、`useJintanPartsStockOut.ts`）、`src/features/jintan/queryKeys.ts`、`src/services/apiJintanPartsInventory.ts`、`src/services/apiJintanPartsStockOut.ts`、`src/utils/jintanPartsBomStockOutExcel.ts`、`src/pages/dashboardChangelog.ts`、对应单元测试与 `src/features/lazyDocumentModules.vitest.ts`
- **摘要**：新增凉亭清单导入及匹配预览，后续批次优化见上方。
  - 在「金檀木业 / 配件出库」新增「清单导入出库」功能：支持上传多工作表凉亭 BOM 清单 Excel（`.xlsx`/`.xls`），动态识别各工作表订单号、凉亭类别（`220U`/`140U`）与表头，自动提取螺钉、防松螺母与抽芯铆钉明细并跳过数量为 `0` 的行，提示公式未缓存结果或非正整数行警告。
  - 新增规范化匹配引擎与双粒度预览：兼容 `ST`/`M` 前缀、材质列拆色（`SUS304黑`/`SUS304白`）、后缀「螺丝→螺钉」、`内六角平头螺钉 → 内六角沉头螺钉`、`4mm/5MM抽芯铆钉 → 拉铆钉 M4*8mm/M5*13mm` 及回退「通用」类别；支持按紧固件分类筛选、切换「按配件汇总 / 按工作表逐单」粒度、展开行查看各工作表来源明细、人工改选库存配件、调整数量与跨行累计超库存冲突拦截。
  - 新增全量库存分页拉取接口 `getAllJintanPartsInventoryOptions` 与单次事务原子批量出库接口 `createJintanPartsStockOutBatch`（复用现有数据库触发器 `jintan_parts_stock_out_apply` 锁库扣减并刷新出库列表、配件库存与月度报表缓存），同步通过动态 `import()` 按需加载 Excel 解析模块并将说明写入首页更新日志 `src/pages/dashboardChangelog.ts`。
- **验证**：以下为该阶段的检查结果与未覆盖范围。
  - 静态与类型：`bun run lint:changed`（17 个 ESLint 管理改动文件 0 error）、`bun run antd:lint:changed`（14 个改动文件阻断 0 项、提示 0 项）、`bun run typecheck`（`tsc -b` 全库通过）。
  - 测试与构建：`bun run test:changed` 全部通过（Node 脚本测试 `scripts/db-sql-guard.test.mjs` 25 项通过；Vitest 关联 21 个文件 138 项通过，含新增解析匹配 4 项、批量出库服务 8 项、缓存失效 3 项、组件交互 3 项与懒加载守卫 52 项；静态守卫 3 个文件 1,193 项通过）、`bun run build` 与 `bun run check:bundle` 通过（入口 gzip 24.4 KB，静态依赖图 338.5 KB）。
  - 浏览器与未测范围：在用户完成管理员登录后，通过内置浏览器访问 `https://127.0.0.1:4173/jintan-parts-stock-out` 上传 `test-220u-bom.xlsx`（2 个工作表、15 条紧固件原始行、1 条 0 数量行），实测通过：13 条汇总与 13/13 全部规则/精确匹配真实库存、2 项库存不足默认未勾选与红框/红色缺口展示、展开来源明细、「按工作表逐单」切换（14 行）、「螺钉/螺母/铆钉」分类过滤、「仅勾选可出库螺钉」、暗色模式显示、调整列宽后核心数字列同屏展示及 0 控制台报错；为保护线上库，未点击「确认生成出库」提交真实生产出库写入（批量出库接口与缓存失效链由单元测试与 mock 覆盖）。

## 2026-12-14

- **类别**：变更
- **范围**：`package.json`、`bun.lock`、`deno.lock`、工程守卫、西尼采购订单选择框与回归测试、车间订单状态看板测试
- **摘要**：升级 24 个直接依赖，同步 DOMPurify 守卫。Ant Design 选择框使用 `suffix={null}` 保持隐藏箭头，测试按中文无障碍名称操作行复选框和分页按钮。保留 TypeScript 双版本及既有检查标准，业务流程未变，未更新首页日志。
  - 运行时升级 React / React DOM 19.3.0 → 19.3.1、React Router DOM 7.18.4 → 7.18.7、Supabase JS 2.117.3 → 2.120.0、TanStack React Query 及 Devtools 5.104.2 → 5.108.7、Zustand 5.0.15 → 5.1.0、jspdf-autotable 5.0.8 → 5.0.9。
  - 组件和样式升级 antd / @ant-design/cli 6.6.6 → 6.7.3、@ant-design/cssinjs 2.1.2 → 2.2.0、Tailwind CSS 及其 PostCSS 插件 4.3.3 → 4.3.5、PostCSS 8.5.30 → 8.5.35。
  - 工具升级 Vite 8.3.4 → 8.4.2、@vitejs/plugin-react 6.1.2 → 6.3.1、ESLint 10.12.0 → 10.17.0、@eslint-react/eslint-plugin 5.28.2 → 5.30.9、eslint-plugin-better-tailwindcss 4.10.0 → 4.12.0、eslint-plugin-react-refresh 0.5.7 → 0.5.8、@testing-library/user-event 14.6.8 → 14.6.15、@types/node 26.6.5 → 26.6.12、@types/react 19.3.0 → 19.3.3、jsdom 30.1.2 → 30.1.3。
  - 更新 typescript-eslint 8.x 及相关间接依赖，DOMPurify 覆盖 3.4.17 → 3.5.1。KaTeX 单独覆盖至 0.18.2，超出 micromark-extension-math 声明的 0.16 系列，后续升级需复查。
- **验证**：Bun 冻结安装、审计修复预演、Deno Edge Functions 冻结类型检查通过。生产审计 4 → 0，全量审计 35 → 0。过期清单仅保留 @antfu/eslint-config、jest-dom、jsdom 和 TypeScript 兼容别名。micromark 行内、块级公式和严格、容错错误处理通过。
  - ESLint 自动修复、全量 lint、typecheck:full、antd:lint 通过，保留 4 条 Upload 非阻断提示。增量测试 20 项及守卫 1,246 项通过。全量 Node 49 项、Vitest 296 个文件 2,657 项通过。首轮覆盖率运行时图标按钮无障碍测试超时，独立复跑全部通过，语句 42.61%、分支 36.57%、函数 35.96%、行 42.35%。构建与体积预算通过，入口 gzip 24.4 KB，静态依赖图 338.5 KB。Vite 提示未来原生配置加载器不支持部分省略扩展名的导入。
  - 内置浏览器验证生产预览的未登录回跳、登录必填校验、390 × 844 布局、公开刀具出库页读取、选择弹窗、筛选和日期面板。无有效登录会话，未实测登录成功、角色权限、后台表格分页、明暗切换、缓存与状态持久化、Excel 和中文 PDF 下载。未写入业务数据。

## 2026-12-14

- **类别**：文档
- **范围**：`.agents/skills/supabase/SKILL.md`、`.claude/skills/supabase/SKILL.md`
- **摘要**：统一项目 Supabase Skill 与仓库数据库规则，移除绕过保护入口的通用执行建议。明确默认只读、显式写入、用户交互确认、迁移预演和类型生成流程。仅维护 AI 指令，未更新首页日志。
- **验证**：执行 `bun run skills:sync` 并比对两份内容一致，核对各 4 个本地链接和 5 个数据库脚本、查询及迁移帮助，扫描旧指令。`bunx vitest run scripts/engineering-guards.vitest.ts` 15 项通过，`git diff --check` 通过。未连接数据库或执行全量应用验证。

## 2026-12-14

- **类别**：变更
- **范围**：`package.json`、`bun.lock`、`deno.lock`、`supabase/config.toml`、数据库脚本与 Node 测试、README、AGENTS 和数据库操作说明
- **摘要**：Supabase CLI 从 2.120.0 固定到 3.6.0，更新本地 SMTP、邮件及短信配置键，保留各项开关。兼容原目标参数并转换为 v3 远程参数，保留 Session Pooler。查询默认只读，写入需指定 `--write`，远程写入由 CLI 交互确认，危险 SQL 仍需三次确认。标准迁移验证结构化预演，跳过隐式 Vault 更新。未改动业务界面，不更新首页日志。
- **验证**：CLI 3.6.0 配置校验无错误或警告（7 个环境值未解析）。绑定项目的 `bun run db:doctor` 四项通过，`db:query` 只读查询成功，`db:push:dry-run` 及 `db:push:api -- --dry-run` 返回待执行 migration、seed、role 均为 0。仅模拟验证写入参数、确认与拦截，未执行真实写入、正式推送、类型生成或远程配置更新。冻结安装、Deno 冻结检查、改动文件 ESLint 修复、`bun run lint:changed`（全量）、`bun run typecheck:full`、`bun run test`（Node 49 项，Vitest 296 文件 2657 项）、`bun run test:coverage`（行覆盖率 42.35%）、`bun run build`、`bun run check:bundle`、`git diff --check` 通过。`bun audit` 仍有 35 项告警（严重 1、高危 15、中危 15、低危 4），生产审计仍有 4 项，均未通过。未运行远程 CI。

## 2026-12-14

- **类别**：变更
- **范围**：`package.json`、`bun.lock`、`vitest.config.ts`、`src/test/rtlCleanup.test.tsx`、`.github/workflows/ci.yml`
- **摘要**：将 Vitest 和 V8 覆盖率插件从 4.1.11 固定到 5.1.2。保留默认 mock 清理行为，用计数器验证组件卸载。并发上限设为 4，移除废弃的 coverage.all，保留覆盖范围、门槛和超时。CI 固定 Node 26.14.0，沿用 Bun 1.4.5。仅调整测试工具链，未更新首页日志。
- **验证**：`bun install --frozen-lockfile`、改动文件 `bunx eslint --fix`、`bun run lint:changed`（全量 ESLint）、`bun run typecheck:full`、`bun run test`（Node 43 项，Vitest 296 个文件 2657 项）、`bun run test:coverage`（2657 项通过，行覆盖率 42.35%）、`bun run test:changed -- src/utils/jintanPartsDataExcel.ts`（关联测试 17 项，静态守卫 1239 项）、`bun run build`、`bun run check:bundle` 和 `git diff --check` 通过。`bun audit` 未通过，原 @vitest/mocker 两项告警消除，仍有 35 项（严重 1、高危 15、中危 15、低危 4），含生产依赖 DOMPurify 和 React Router 的 4 项。未运行远程 GitHub Actions。

## 2026-12-14

- **类别**：变更
- **范围**：`package.json`、`.github/workflows/ci.yml`、`src/appShellConfig.vitest.ts`
- **摘要**：将项目和 CI 的 Bun 版本从 1.3.14 统一到本机使用的 1.4.5，测试直接比对项目声明与 CI 固定版本，防止后续升级遗漏。未改动依赖或锁文件。仅涉及开发工具，未更新首页日志。
- **验证**：本机 `bun --version` 和 `bunx --version` 均为 1.4.5。`bun install --frozen-lockfile`、改动文件 `bunx eslint --fix`、`bun run lint:changed`（触发全量 ESLint）、`bun run typecheck:full`、`bun run test --maxWorkers=4`（Node 43 项，Vitest 296 个文件、2657 项）、`bun run build`、`bun run check:bundle` 均通过。`bun audit --production` 未通过，DOMPurify 和 React Router 仍有 3 项高危、1 项中危告警。未运行远程 GitHub Actions。

## 2026-12-11

- **类别**：修复
- **范围**：`src/utils/excelStyleUtils.ts`、`src/utils/excelStyleUtils.vitest.ts`、`src/utils/excelStrictStyleWrite.vitest.ts`、`src/utils/youmaiFinishedGoodsStockOutWorkbook.ts`、`src/utils/toolingStockOutExport.ts`、`src/utils/extrusionProductionDailyReportExcel.ts`、`src/utils/attendanceMonthlyExcelWorkbook.ts`、`src/utils/toolingDataExcel.ts`、`src/utils/laborProtectionRequisitionExport.ts`、`src/utils/productionOrderNightSnackExcel.ts`、`src/utils/productionOrderExcelWorkbook.ts`、`src/utils/productionDailyReportSummaryWorksheet.ts`、`src/utils/productionDailyReportExcelWorkbook.ts`、`src/utils/orderStatusDashboardExcelWorkbook.ts`、`src/features/villa-lift/OrderList/villaLiftOrdersExcelDocument.ts`、`supabase/functions/_shared/production-daily-report-excel-style.ts`、`supabase/functions/_shared/production-daily-report-summary-worksheet.ts`、`supabase/functions/_shared/production-daily-report-export-workbook.ts`、`supabase/functions/_shared/production-order-export-workbook.ts`、`src/pages/dashboardChangelog.ts`
- **摘要**：修复 Stage 5 冻结共享 Excel 单元格样式对象后，`xlsx-js-style@1.2.0` 在浏览器 Vite ESM、Web Worker 与 Deno Edge Function 严格模式下写入工作簿时触发 `TypeError: Cannot assign to read only property 'rgb' of object '#<Object>'`（以及 `bgColor` / `numFmt` 只读写入异常）的问题。全面解除 17 个前后端导出模块的 `Object.freeze` 样式冻结，改为按单次工作簿/工作表构建可写共享样式调色板与局部样式缓存，既保持单次导出内单元格引用复用性能，又隔离 `xlsx-js-style` 原地改写 `fgColor.rgb` 与补写 `bgColor` 的跨导出状态污染；新增严格模式 `xlsx-js-style` 写入回归测试 `src/utils/excelStrictStyleWrite.vitest.ts` 覆盖全部 13 个前端工作簿构建器及 17 个文件零 `Object.freeze` 守卫，并同步更新 `src/pages/dashboardChangelog.ts`。
- **验证**：终稿代码（含 `dashboardChangelog.ts`）后执行 `bun run lint:changed:fix` 与 `bun run lint:changed`（20 个 ESLint 管理文件 0 error / 0 warning）、`bun run antd:lint:changed`（16 个 `src` 文件阻断 0 / 提示 0）、`bun run typecheck`（`tsc -b` 0 error）、`deno check supabase/functions/export-production-daily-report/index.ts supabase/functions/export-production-orders/index.ts` 通过、`deno eval` 实测两套 Deno Edge Function 共享工作簿严格模式写入通过（输出 `34,567` / `30,934` 字节）、`bun run build` 与 `bun run check:bundle`（`assets/index-CDh3sgw2.js` gzip 23.2 KB，静态依赖图 325.6 KB）通过；`bun run test:changed` 通过 57/58 个受影响测试文件（246/247 用例，含 `excelStrictStyleWrite.vitest.ts` 4/4 与 `excelStyleUtils.vitest.ts` 4/4），唯一在全核并发下命中 5000ms 超时的 `OrderStatusDashboard/index.vitest.tsx` 连同 3 项静态守卫以 `bunx vitest run --maxWorkers=2` 补跑全过（4 文件 / 1246 用例全过）。补记本根日志后复核 `bun run lint:changed`、`bun run antd:lint:changed` 与 `git diff --check`。验证缺口：未在浏览器中逐一点击触发文件下载，亦未重新部署已上线的 Supabase Edge Function（如已部署 `export-production-daily-report` 或 `export-production-orders`，需同步重新部署）。

## 2026-12-11

- **类别**：重构 / 性能
- **范围**：`supabase/migrations/20261211090000_optimize_dashboard_and_attendance_algorithms.sql`、`supabase/migrations/20261211091000_pushdown_scheduling_blockers_and_distinct_rpcs.sql`、`supabase/migrations/20261211092000_optimize_inventory_reports_and_pending_triggers.sql`、`src/services/database.types.ts`、`src/services/apiProductionScheduling.ts`、`src/services/apiWorkshopOrderDeleteBlockers.ts`、`src/services/apiWorkshopOrderDeleteBlockers.vitest.ts`、`src/services/apiPermissions.ts`、`src/services/apiPermissions.vitest.ts`、`src/services/phase3ServiceRpcs.vitest.ts`、`src/utils/toolingDataExcel.ts`、`src/utils/toolingDataExcel.vitest.ts`、`scripts/stage6-database-migrations.vitest.ts`、`src/pages/dashboardChangelog.ts`
- **摘要**：完成算法优化方案 **Stage 6（PostgreSQL / Supabase SQL 算法、触发器、覆盖索引与前后端 RPC 切换）**：
  - **看板与考勤 RPC 优化（Migration `20261211090000`）**：`get_order_status_dashboard_v2` 对 `paged_project_nos` 去重过滤空串、移除冗余全表 `precision_cutting_summary` / 重复 `extrusion_summary`、将物流转移/入库聚合下推至 20 条分页窗口并合并计数与 KPI（精确判定 `transfer_quantity >= order_quantity` 与 `ESCAPE '\'` 转义）；`get_attendance_details_page`、`get_attendance_shift_stats`、`get_attendance_late_early_stats` 单遍扫描日期区间、保留 12:00 跨天夜班切分与 `[D 12:00, D+1 12:00)` 连贯签退逻辑并消除多打卡/多员工同日笛卡尔展开（`SECURITY DEFINER`、`search_path = ''`）。
  - **排产分页、删除阻塞、去重与权限原子 RPC（Migration `20261211091000` + 服务层切换）**：新增 `get_production_scheduling_orders_page`（将 `progressStatus`、`COUNT(*)` 总数与 `LIMIT/OFFSET`、正则日期校验及转调 RLS 范围统一压入数据库）、`get_production_scheduling_length_options` 与 `get_workshop_order_delete_blockers` 替代前端全量拉取；合并 `get_material_transfer_filter_options` 为单次 `GROUPING SETS`；`get_packaging_work_order_batches` 按空格分词取最长锚点词过滤；优化 `get_machine_runtime_items_page`/`summary` 为 `INNER JOIN` 与 `numeric` 精确计算；为 `syney_pos(po_no)` 建索引并在 `import_syney_purchase_order` 预加载去重；反驱连接优化 `get_my_permissions`，新增事务级咨询锁与 `IS DISTINCT FROM` 差量更新 RPC `set_role_permissions` / `set_user_permission_overrides`；移除前端临时 RPC 兼容断言并重新生成 `database.types.ts`。
  - **月报覆盖索引、语句级审核触发器与刀具调整审计（Migration `20261211092000` + 导出对齐）**：为金檀（7 张）、西尼材料（3 张）、车间杂项（3 张）出入库/调整表及刀具已审核流水建 15 个覆盖/部分覆盖索引，预聚合对应月报 RPC；统一金檀/西尼材料/杂项触发器 `FOR UPDATE` 防并发负库存锁；为刀具/优迈成品库位兜底触发器增加 `IS DISTINCT FROM` 守卫并将行级 pending 汇总触发器重构成 `REFERENCING NEW TABLE / OLD TABLE` 语句级触发器（按 UUID 确定性排序防死锁）；新建 `tooling_inventory_adjustments` 审计表与触发器追踪库房调整差量，升级 `get_tooling_monthly_summary` 接入角色权限校验并扣减/加回 `later_adjust`/`monthly_adjust`（`toolingDataExcel` 在存在当月调整差量时写入真实月末结存数值并跳过 `H+J-L` 公式）。同步更新 `src/pages/dashboardChangelog.ts`。
- **验证**：已由用户执行 `bun run db:push` 推送全部 3 份 migration 至远端并确认 `bun run db:push:dry-run` 返回 `Remote database is up to date.`，重新生成 `src/services/database.types.ts` 后在最终 TS/SQL 改动后执行：`bun run lint:changed:fix` 与 `bun run lint`（`eslint .` 0 error / 0 warning）、`bun run antd:lint`（阻断 0 项，仅 4 条既有非阻断 `Upload fileList` 提示）、`bun run typecheck:full`（`tsc -b --force` 0 error）、`bun run test:node`（43 项全过）、`bunx vitest run --maxWorkers=2`（295 文件 / 2653 用例全过；无并发限制 `bun run test` 通过 294/295 文件 2652/2653 用例，仅 `remoteToolingSelect.vitest.tsx` 出现 1 次全核并发竞争，单跑 7/7 通过）、`bun run build`（3359 模块 1.94s）与 `bun run check:bundle`（`assets/index-B_kjgpR-.js` gzip 23.2 KB，静态依赖图 325.6 KB）。实库验证：24 个 Stage 6 函数/触发器确认 `search_path=""` 与 `anon_exec=false`、`tooling_inventory_adjustments` 启用 RLS；实库 `EXPLAIN (ANALYZE, BUFFERS)` 实测所有 14 项核心 RPC/查询均正常收敛（含 `idx_jintan_parts_stock_in_created_cover` / `idx_workshop_misc_materials_stock_in_created_cover` 命中 `Index Only Scan`、`idx_syney_materials_stock_in_created_cover` 命中 `Bitmap Index Scan`，排产分页 `37.003 ms`、考勤统计 `12.931–58.619 ms`、材料转移选项 `56.391 ms`、金檀/西尼/杂项/刀具月报 `19.215–78.981 ms`）；四角色 RLS 放行/拒绝探针（`admin` / `employee` / `villa_elevator_attendant` / `anon`）全部符合预期。内置浏览器（`https://localhost:5173`，管理员登录态）只读巡检 `/production-scheduling`、`/order-scheduling`（验证长度下拉及 `进行中` 筛选）、`/attendance-summary`、`/machine-runtime`、`/material-transfer`、`/packaging-process-work-order-list`（验证 `'包装 20'` 分词查询）、`/jintan-monthly-report`、`/tooling-data`、`/syney-po-list` 与 `/access-management` 均正常渲染且 `0` console error 与 `0` `>=400` 失败请求。补记本根日志后复核 `bun run lint:changed`、`bun run antd:lint:changed` 与 `git diff --check`（待提交后可运行 `bun run changelog:check --base <ref> --head <ref>` 校验提交记录）。验证缺口：写触发器（`tooling_inventory_adjustments`、`FOR UPDATE` 锁、语句级 pending 触发器、PO 导入与权限写 RPC）由静态迁移单测、服务单测与实库拒绝探针覆盖，未对线上数据表提交实际写入；浏览器端仅以管理员登录态巡检。

## 2026-12-11

- **类别**：重构 / 性能
- **范围**：`src/utils/workshopOrderSketchXlsx.ts`、`src/utils/workshopOrderSketchXlsx.vitest.ts`、`src/utils/precisionFinishingProcessExcel.ts`、`src/utils/precisionFinishingProcessExcel.vitest.ts`、`src/utils/excelStyleUtils.ts`、`src/utils/excelStyleUtils.vitest.ts`、`src/utils/helps.ts`、`src/utils/helps.vitest.ts`、`src/utils/pdfUtils.ts`、`src/utils/pdfUtils.vitest.ts`、`src/utils/costAccountingExcelWorkbook.ts`、`src/utils/productionSchedulingPlanExcelWorkbook.ts`、`src/utils/precisionFinishingCuttingExcel.ts`、`src/utils/precisionCuttingTransferExcel.ts`、`src/utils/productionDailyReportAbnormalDisplay.ts`、`src/utils/productionDailyReportSummaryWorksheet.ts`、`src/utils/productionDailyReportExcelWorkbook.ts`、`src/utils/productionDailyReportExcelWorkbook.vitest.ts`、`supabase/functions/_shared/production-daily-report-abnormal-display.ts`、`supabase/functions/_shared/production-daily-report-excel-style.ts`、`supabase/functions/_shared/production-daily-report-summary-worksheet.ts`、`supabase/functions/_shared/production-daily-report-export-workbook.ts`、`src/utils/productionOrderExcelWorkbook.ts`、`src/utils/productionOrderExcelWorkbook.vitest.ts`、`src/utils/productionOrderNightSnackExcel.ts`、`supabase/functions/_shared/production-order-export-workbook.ts`、`supabase/functions/export-production-orders/index.ts`、`src/utils/materialTransferSummaryWorksheet.ts`、`src/utils/materialTransferExcelWorkbook.ts`、`src/features/material-transfer/MaterialTransferTable.tsx`、`src/features/precision-cutting-transfer/MaterialTransferTable.tsx`、`src/features/workshop/OrderStatusDashboard/dashboardColumns.tsx`、`src/features/workshop/OrderStatusDashboard/useOrderStatusDashboardExport.ts`、`src/utils/orderStatusDashboardExcelWorkbook.ts`、`src/features/villa-lift/OrderList/VillaLiftOrderTable.tsx`、`src/features/villa-lift/OrderList/villaLiftOrdersExcelDocument.ts`、`src/services/apiAttendanceDetails.ts`、`src/utils/attendanceMonthlyExcelWorkbook.ts`、`src/utils/extrusionProductionDailyReportExcel.ts`、`src/utils/extrusionProductionDailyReportExcel.vitest.ts`、`src/utils/workshopMiscMaterialsExcel.ts`、`src/utils/toolingDataExcel.ts`、`src/utils/toolingDataExcel.vitest.ts`、`src/utils/toolingStockOutExport.ts`、`src/utils/youmaiFinishedGoodsStockOutWorkbook.ts`、`src/utils/laborProtectionRequisitionExport.ts`、`src/features/syney-materials/MonthlyReport/reportUtils.ts`、`src/features/jintan/MonthlyReport/reportUtils.ts`、`src/utils/packagingWorkOrdersExcelWorkbook.ts`、`src/features/packaging-process/WorkOrderList/workOrdersExcelDocument.ts`、`src/utils/qualityIssueRecordExcelWorkbook.ts`、`src/utils/qualityIssueRecordExcel.ts`、`src/features/quality/IssueRecord/index.tsx`、`src/utils/excelExportWorker.ts`、`src/utils/excelExport.worker.ts`、`src/utils/excelExportWorkerDispatch.vitest.ts`、`src/services/apiProductionOrderItems.ts`、`src/services/apiProductionOrderItems.vitest.ts`、`src/features/production-order/useProductionOrderItems.ts`、`src/features/production-order/useProductionOrderSubmit.ts`、`src/features/production-order/useProductionOrderSubmit.vitest.ts`、`src/features/production-order/index.vitest.tsx`、`src/pages/dashboardChangelog.ts`
- **摘要**：完成算法优化方案 **Stage 5（导出性能、文档引擎、OOXML 去重与工单差量/批量提交通道）**：
  - **OOXML 媒体去重与共享引擎收敛（5.1 / 5.2A）**：`workshopOrderSketchXlsx` 支持一次性解析关系表、`twoCellAnchor`/`oneCellAnchor` 锚点、按 `mediaPath` 记忆化并行抽取与按 `mediaKey` / 字节内容去重复用 `rId` 及 `xl/media/*`；`precisionFinishingProcessExcel` 对通用夹具图先按 `process_image_path` 去重下载再带 `mediaKey` 嵌入。`excelStyleUtils` 缓存列字母、补全 `startRow` 自适应列宽、单行快速宽度计算、`toUniqueExcelSheetName` 与冻结样式模板，并通过 `withStyleNumberFormat` / `applyCellNumberFormat` 修复冻结 `cell.s` 写入 `.z` 数字格式丢失及 ARGB 样式保留问题；`helps` 缓存 `Intl.NumberFormat` 实例，`pdfUtils` 改为 $O(1)$ Map LRU 淘汰与严格弱序 `Intl.Collator` 排序；统一多份导出文件名为本地日期/时间戳 `formatLocalDateYmd` / `formatLocalTimestampForFilename`。
  - **多遍循环收敛与前后端导出口径对齐（5.2B）**：前后端生产日报表收口为单遍行扫描聚合、`0.00` 重量格式、空数据集汇总行写入数值 `0` 避免循环引用及北京时间文件名；生产工单与夜宵明细按 `employee_id` 分组并单遍预计算汇总指标、工作表同名去重与冻结样式，Edge 端同步支持 `汇总表-非外来` / `汇总表-外来` 双汇总并按并发分片分页与跳过次页重复 `COUNT(*)`；物料转移与精切转移收口汇总表/明细表/列头筛选项为单遍遍历；订单现状看板将多列筛选选项与导出矩阵生成收敛为单遍扫描、缓存冻结单元格样式并改用轻量字段快照替代全量 `structuredClone`；别墅梯表格将 25 列筛选合并为单遍并缓存日历差值；考勤月报按员工分桶后仅对唯一员工姓名做一次 `zh-CN` 排序并复用冻结样式；挤压生产日报写入可汇总数值与 `0`/`0.00`/`0.0000` 格式及 `cellStyles: true`；车间杂项、刀具月度汇总（并防护空 `unit_price` 产生 `NaN`）、劳保领料、优迈成品出库与金檀/西尼月报汇总均收口重复遍历。
  - **Worker 扩展与生产工单差量/批量提交（5.2C / 5.3）**：将包装工序工单与质量问题记录拆分纯工作簿模块 `packagingWorkOrdersExcelWorkbook`、`qualityIssueRecordExcelWorkbook` 接入共享 `excelExport.worker.ts` 后台生成并保留 `youmaiDelayApplication` 通道与主线程回退；`useProductionOrderSubmit` 与 `apiProductionOrderItems` 对已存在明细做 18 字段差量比对跳过未变更更新，多条新增明细先批量补齐标准秒数再单次 `.insert(payloads)` 落库。同步更新 `src/pages/dashboardChangelog.ts`。
- **验证**：终稿代码（含 `dashboardChangelog.ts`）后执行 `bun run lint:changed:fix`、`bun run lint`（`eslint .` 0 error / 0 warning）、`bun run antd:lint`（阻断 0 项，仅既有 4 条非阻断 `Upload fileList` 提示）、`bun run typecheck:full`（`tsc -b --force` 0 error）、`deno check supabase/functions/export-production-daily-report/index.ts supabase/functions/export-production-orders/index.ts` 通过、`bun run test:node`（43 项全过）、`bunx vitest run --maxWorkers=2`（294 文件 / 2648 用例全过）、`bun run build`（3360 模块 1.94s 构建成功）与 `bun run check:bundle`（`assets/index-BBpMbJpP.js` gzip 23.3 KB，静态依赖图 325.6 KB）。内置浏览器（`https://localhost:5173`，管理员登录态）只读巡检 `/production-scheduling`、`/production-daily-report`、`/material-transfer`、`/precision-cutting-transfer`、`/villa-lift-order-list`、`/packaging-process-work-order-list` 与 `/quality-issue-record` 均正常渲染且无 `>=400` 失败请求及运行期 console error（另 `/production-daily-report` 复现既有 AntD `RangePicker popupClassName` 弃用告警及长字段溢出，`/material-transfer`、`/precision-cutting-transfer` 与 `/villa-lift-order-list` 存在既有窄视口/长文本列宽溢出，非本次改动引入）。补记本根日志后复核 `bun run lint:changed`、`bun run antd:lint:changed` 与 `git diff --check`。验证缺口：Excel 样式/数字格式及 OOXML 去重包结构由 Vitest 读取校验，未在桌面 Excel 客户端打开核验；Web Worker 执行路径由调度与主线程回退单测覆盖；Edge Function 仅完成 `deno check` 静态检查。

## 2026-12-10

- **类别**：重构 / 性能
- **范围**：`src/services/orderStatusDashboard/jobMatching.ts`、`src/services/orderStatusDashboard/packaging.ts`、`src/services/orderStatusDashboard/textUtils.ts`、`src/services/apiOrderStatusDashboardCalculations.ts`、`src/services/apiOrderStatusDashboard.ts`、`src/services/apiOrderStatusDashboard.vitest.ts`、`src/features/workshop/OrderStatusDashboard/dashboardUtils.ts`、`src/features/workshop/OrderStatusDashboard/dashboardUtils.test.ts`、`src/features/workshop/OrderStatusDashboard/dashboardRenderUtils.tsx`、`src/features/workshop/OrderStatusDashboard/dashboardRenderUtils.test.tsx`、`src/features/workshop/OrderStatusDashboard/index.vitest.tsx`、`src/services/apiProductionSchedulingCalculations.ts`、`src/services/apiProductionSchedulingCalculations.vitest.ts`、`src/services/apiProductionScheduling.ts`、`src/utils/syneySafePartRules.ts`、`src/utils/syneySafePartRules.vitest.ts`、`src/features/syney/PoList/safePartInfoRows.ts`、`src/utils/syneyDecomposition.ts`、`src/utils/syneyDecomposition.test.ts`、`src/utils/syneyOrderDefaults.ts`、`src/utils/syneyExcelOrderInference.ts`、`src/utils/syneyExcelOrderInference.vitest.ts`、`src/utils/syneyExcelOrderTransform.ts`、`src/utils/syney.ts`、`src/utils/syney.vitest.ts`、`server/syneyScmClient.ts`、`supabase/functions/fetch-syney-store-report/index.ts`、`src/utils/excelStyleUtils.ts`、`src/utils/syneyStoreReport.ts`、`src/utils/syneyStoreReport.vitest.ts`、`src/features/syney/ReportList/useExportReportsAsExcel.ts`、`src/features/syney/ReportList/index.tsx`、`src/services/apiSyneyPos.ts`、`src/services/apiSyneyStoreReports.ts`、`src/services/apiSyneySpecs.ts`、`src/features/syney/PoList/useExportSafePartInfoAsExcel.ts`、`src/features/syney/PoList/deliveryOrderBatch.ts`、`src/features/syney/PoList/useGenerateDeliveryOrders.tsx`、`src/features/syney/PoList/shippingListExcelDocument.ts`、`src/features/syney/PoList/shippingListExcelDocument.vitest.ts`、`src/features/syney/PoList/poLabelPdfDocument.ts`、`src/features/syney/ReportList/useGenerateSummaryPDF.ts`、`src/features/syney/ReportList/useGenerateSyneyStoreReportPDF.ts`、`src/utils/syneyStoreReceiptPdf.ts`、`src/features/syney/phase4Regressions.vitest.tsx`、`src/utils/toolingOptionSearch.ts`、`src/utils/toolingOptionSearch.vitest.ts`、`src/ui/mobile/MobileBottomSelectSheet.tsx`、`src/ui/mobile/MobileBottomSelectSheet.vitest.tsx`、`src/features/tooling/remoteToolingOptions.ts`、`src/features/tooling/ToolingStockOut/ToolingStockOutForm.tsx`、`src/features/tooling/remoteToolingSelect.vitest.tsx`、`src/services/salesOrderProjectOptions.ts`、`src/services/salesOrderProjectOptions.vitest.ts`、`src/services/apiQualityIssueRecords.ts`、`src/services/apiQualityReworkRepair.ts`、`src/features/quality/IssueRecord/useQualityIssueRecords.ts`、`src/features/quality/IssueRecord/IssueRecordForm.tsx`、`src/features/quality/IssueRecord/index.tsx`、`src/features/quality/ReworkRepair/useQualityReworkRepair.ts`、`src/features/quality/ReworkRepair/ReworkRepairStageFields.tsx`、`src/features/quality/ReworkRepair/ReworkRepairFormModal.tsx`、`src/features/quality/ReworkRepair/index.tsx`、`src/services/apiStandardTimes.ts`、`src/services/apiStandardTimes.vitest.ts`、`src/utils/costAccounting.ts`、`src/features/workshop/StandardTimeList/StandardTimeForm.tsx`、`src/features/workshop/StandardTimeList/StandardTimeCostDetail.tsx`、`src/features/workshop/StandardTimeList/StandardTimeCostDetail.vitest.tsx`、`src/utils/costAccountingExcelWorkbook.ts`、`src/utils/costAccountingExcelWorkbook.vitest.ts`、`src/features/workshop/StandardTimeList/buildStandardTimeSubmitValues.ts`、`src/features/workshop/StandardTimeList/buildStandardTimeSubmitValues.vitest.ts`、`src/features/machine-runtime/index.tsx`、`src/features/machine-runtime/MachineRuntimeSearch.tsx`、`src/services/apiMachineEquipmentMaintenances.ts`、`src/services/apiMachineEquipmentMaintenances.vitest.ts`、`src/features/access-management/RolePermissionList/useRolePermissions.ts`、`src/features/access-management/RolePermissionList/RolePermissionDetail.tsx`、`src/features/access-management/UserPermissionList/index.tsx`、`src/features/access-management/UserPermissionList/UserPermissionDetail.tsx`、`src/features/access-management/UserPermissionList/UserPermissionDetail.vitest.tsx`、`src/ui/mainMenuItems.tsx`、`src/ui/MainMenu.vitest.tsx`、`src/pages/dashboardChangelog.ts`
- **摘要**：完成算法优化方案 **Stage 4（核心业务匹配、拆单、推理、检索、成本与权限算法优化）**：
  - **订单现状与排产（4.1 / 4.2）**：`jobMatching` 改用 `Set` 与 `WeakMap` 索引及单次短路 `resolveProductionRowProcess`，合并明细有序归并并修复 `getPackagingDefectiveWeight` 空值分支、`roundDecimal`、`canCloseDashboardOrder` 精确阈值与 `REWORK_REPAIR` 语义徽标映射；排产校验 `partNo` 非空与正长度，建立 `WeakMap` A/B 产能索引并复用单次排程汇总与 `O(P + S)` 对账。
  - **西尼全域（4.3）**：安全件规则先归一化去空再降序排序及 `WeakMap` 记忆化缓存，精简 `safePartInfoRows` 至单遍 `O(N)`；拆单修正 `Qty <= 0`/空规格幻影项、偶数/奇数 `ceil + floor` 拆分与半槽优先对齐；统一型号边界正则、12 个中板前缀、子句否定词、单遍行扫描、`WeakMap` `specMap` 与 3 处 JSON `extractDataArray`（Edge Function 同步补全按 `total` 分页拉全）；金额累计改 `sumScaled(..., 100)`，批量采购/入库明细改 `fetchAllByInChunks`，SCM 与安全件导出按 50 单分片；修复发货清单 A–H 列宽与行高、Summary/Receipt PDF 真实页数、二分 `trimTextToWidth`、可重试 Logo、Excel 工作表重名去重，并将标签 PDF 调整为“已保存明细优先、空值回退规则表、0 数量不打印”。
  - **刀具检索、质量下拉、成本核算、设备与权限（4.4）**：`toolingOptionSearch` 仅对中文调用 `pinyin-pro({ pattern: 'first', toneType: 'none' })` 并建 2000 条有界缓存，扩展多词交集与相关度排序，`ToolingStockOutForm` 保留移动端底部选择窗本地拼音池；质量问题与返工返修抽取 `salesOrderProjectOptions` 改为 `pg_trgm` 远端防抖 Top-50 检索并保留编辑/选中快照；`apiStandardTimes` 复用生成列 `is_zero_standard` 将分页合为单次原子查询并统一导出排序与 `< 次日零点` 边界，集中成本公式至 `costAccounting.ts`，详情页与导出 Excel 统一 4 位小数且 Excel 写入原始数值与 `0.0000` 格式，班组长编辑支持清空可空字段为 `null`；修正机台运行动态默认日期与设备维护默认 `annual_runtime_hours = 1`；权限详情建 `Set` / `Map` 缓存与 `Collapse` `useMemo`，补充角色权限加载态并对齐空角色 SQL 行为，`mainMenuItems` 先验父权限短路子树并预计算 `ANCESTOR_KEYS_MAP`；同步更新 `src/pages/dashboardChangelog.ts`。
- **验证**：源码及 `dashboardChangelog.ts` 终稿后执行 `bun run lint:changed:fix`、`bun run lint`（全库 `eslint .` 0 error / 0 warning）、`bun run antd:lint`（阻断 0 项）、`bun run typecheck:full`（`tsc -b --force` 0 error）、`deno check supabase/functions/fetch-syney-store-report/index.ts`、`bun run test:node`（43 项全过）、`bunx vitest run --maxWorkers=2`（291 文件 / 2631 用例全过；前期默认并发 `bun run test` 跑通 289/291 文件 2629/2631 用例，仅 `MobileMaterialTransferScanPage.vitest.tsx` 与 `OrderStatusDashboard/index.vitest.tsx` 各 1 条因全核 CPU 争抢触发 5s 超时，随后在 `--maxWorkers=2` 下均通过）、`bun run build`（3358 模块 2.52s 构建成功）及 `bun run check:bundle`（`assets/index-BpJpX8h_.js` gzip 23.3 KB，静态依赖图 325.6 KB）；补记本根日志后复核 `bun run lint:changed`、`bun run antd:lint:changed` 与 `git diff --check`。内置浏览器（`https://localhost:5173`，管理员登录态）只读巡检 `/production-scheduling`、`/standard-time-list`（确认行详情 4 位小数 `26.3975` / `0.0000`）、`/syney-po-list`、`/syney-store-report-list`、`/tooling-stock-out`（打开新建弹窗搜索 `xd` 并关闭）、`/quality-issue-record`（打开新增弹窗在项目号下拉输入 `P` 并关闭）及 `/access-management` 均正常渲染且 0 console error 与 4xx/5xx 请求。验证缺口：Excel 样式/数字格式及 PDF 排版由 Vitest 解析验证，未在桌面 Excel/PDF 阅读器中打开核验；移动端 bottom-sheet 拼音搜索保底由组件单测验证，未在手机实机 Viewport 验证；Edge Function 仅完成 `deno check` 静态检查。

## 2026-12-10

- **类别**：重构 / 性能
- **范围**：`supabase/functions/fetch-youmai-purchase-order/index.ts`、`server/youmaiPurchaseOrderServer.ts`、`src/services/youmaiPurchaseOrderHttp.vitest.ts`、`src/services/apiYoumaiFinishedGoodsStockIn.ts`、`src/services/apiYoumaiFinishedGoodsStockIn.vitest.ts`、`src/services/apiYoumaiFinishedGoodsInventory.ts`、`src/services/apiYoumaiFinishedGoodsInventory.vitest.ts`、`src/services/apiYoumaiFinishedGoodsStockOut.ts`、`src/services/apiYoumaiFinishedGoodsStockOut.vitest.ts`、`src/services/apiYoumaiProductData.ts`、`src/services/apiYoumaiRawMaterialInventory.ts`、`src/services/apiToolingInventory.ts`、`src/services/apiToolingInventory.vitest.ts`、`src/services/apiToolingData.ts`、`src/services/apiToolingStockIn.ts`、`src/services/apiToolingStockOut.ts`、`src/services/apiToolingFixture.ts`、`src/services/apiToolingFixture.vitest.ts`、`src/services/apiToolingFixturePublic.ts`、`src/services/apiSyneyMaterialsInventory.ts`、`src/services/apiSyneyMaterialsData.ts`、`src/services/apiWorkshopMiscMaterialsInventory.ts`、`src/services/apiWorkshopMiscMaterialsData.ts`、`src/services/apiLaborProtectionRequisitions.ts`、`src/services/apiLaborProtectionData.ts`、`src/services/apiJintanMaterialsInventory.ts`、`src/services/apiJintanMaterialsData.ts`、`src/services/apiJintanPartsInventory.ts`、`src/services/apiJintanPartsData.ts`、`src/services/apiJintanProfilesInventory.ts`、`src/services/apiJintanProfilesData.ts`、`src/services/apiJintanPartCategory.vitest.ts`、`src/services/apiJintanItemType.vitest.ts`、`src/services/apiJintanColor.vitest.ts`、`src/utils/toolingFixtureExcel.ts`、`src/utils/toolingFixtureExcel.vitest.ts`、`src/utils/youmaiProductDataExcel.ts`、`src/utils/youmaiFinishedGoodsInventoryExcel.ts`、`src/utils/youmaiFinishedGoodsStockOutExcel.ts`、`src/utils/toolingInventoryExcel.ts`、`src/utils/toolingStockOutExcel.ts`、`src/utils/toolingDataExcel.ts`、`src/utils/syneyMaterialsExcel.ts`、`src/utils/syneyMaterialsExcel.vitest.ts`、`src/utils/workshopMiscMaterialsExcel.ts`、`src/utils/jintanMaterialsDataExcel.ts`、`src/utils/jintanMaterialsInventoryExcel.ts`、`src/utils/jintanPartsDataExcel.ts`、`src/utils/jintanPartsInventoryExcel.ts`、`src/utils/jintanProfilesDataExcel.ts`、`src/utils/jintanProfilesInventoryExcel.ts`、`src/services/apiMaterialTransfers.ts`、`src/services/apiMaterialTransfersCalculations.ts`、`src/services/materialTransferWarehouse.vitest.ts`、`src/services/apiPrecisionCuttingTransfers.ts`、`src/services/apiPrecisionCuttingTransfersCalculations.ts`、`src/services/apiPrecisionCuttingTransfersCalculations.vitest.ts`、`src/services/precisionFinishingCuttings/queries.ts`、`src/services/precisionFinishingCuttings/mutations.ts`、`src/services/precisionFinishingCuttings/normalize.ts`、`src/features/villa-lift/OrderList/villaLiftOrdersExcelDocument.ts`、`src/features/villa-lift/OrderList/villaLiftOrdersExcelDocument.vitest.ts`、`src/features/villa-lift/CuttingProcess/CuttingProcessForm.tsx`、`src/features/villa-lift/FinishingProcess/FinishingProcessForm.tsx`、`src/features/villa-lift/FinishingProcess/useFinishingProcess.ts`、`src/services/apiVillaLiftFinishing.ts`、`src/utils/attendanceExcel.ts`、`src/utils/attendanceExcel.vitest.ts`、`src/features/packaging-process/WorkOrderList/workOrdersExcelDocument.ts`、`src/features/packaging-process/WorkOrderList/useExportWorkOrdersAsExcel.vitest.ts`、`src/services/apiPackagingWorkOrders.ts`、`src/services/apiPackagingWorkOrders.vitest.ts`、`src/features/packaging-process/WorkOrderList/WorkOrderForm.tsx`、`src/services/apiQualityIssueRecords.ts`、`src/services/apiQualityIssueRecords.vitest.ts`、`src/features/quality/ReworkRepair/reworkRepairFormUtils.ts`、`src/features/quality/ReworkRepair/index.tsx`、`src/pages/dashboardChangelog.ts`
- **摘要**：完成算法优化方案 **Stage 3（P0 修复、库存服务、SRM 代理与中风险业务模块）**：
  - SRM 采购订单代理与 Edge Function 补齐 `pageIndex` 分页拉全及 `(poNumber, lineNumber)` 去重；优迈成品/刀具/金檀/西尼材料/车间杂项/劳保与夹具服务统一改用 `fetchAllByInChunks`、分批写入/删除、`.order('id')` 稳态导出与安全过滤/本地时区边界（含优迈成品入库千分位整数反审核核验、盘点/导入不覆盖 `pending_*` 计数及 `\0` 行键隔离）；夹具/刀具/优迈/西尼/杂项/金檀 14 份 Excel 解析器接入 ZIP64 读取、`Number.isFinite`、`int4` 整数上限与严格日历校对。
  - 物料转移单、精切转移单、精加工切割单分片查全与稳定导出，修复项目汇总权重长列表截断、`normalizeOperatorPayload` 同名同工号成对去重与 `transferTotal >= orderQuantity` 完工口径、`roundDecimal` 舍入及 `escapeLikeLiteral`。
  - 别墅梯导出用 `utils.encode_cell` 支持超过 26 列并修复行高覆盖，切/加工明细表单通过排序去重 queryKey、`Map` 与 `JSON.stringify` 键消除 `O(R*I)` 卡顿与分隔符冲突；考勤 Excel 解析改为异步 ZIP64 读取并修复 `考勤日期/考勤时间` 别名冲突、Excel 整数时间序列、`24:00:00` 进位、非法日期校验及预计算秒数去重排序；包装工单统一 `roundDecimal`、千克单位重量换算、`part_no + lengthMm` 精准匹配标准工时、导出区间顺序修正与动态表单默认日期；质量问题记录改用 `calculateExactPercentage` 与带取消信号的稳态导出/分批审核删除，返工返修改用动态表单日期工厂，同步更新 `src/pages/dashboardChangelog.ts`。
- **验证**：终改（含日志）后执行 `bun run lint:changed`（120 个 ESLint 管理文件 `0` error）、`bun run antd:lint:changed`（117 个 `src` 文件阻断 `0` / 提示 `0`）、`bun run typecheck`（`tsc -b` 通过）、`deno check supabase/functions/fetch-youmai-purchase-order/index.ts`、`bun run build`（Vite 3357 模块构建通过）、`bun run check:bundle`（`assets/index-DZ2S-LO4.js` gzip 23.3 KB，静态依赖图 325.6 KB）与 `git diff --check` 均通过；受影响测试集全量以 `--maxWorkers=2` 运行全部 `test:changed` 目标文件与静态守卫（Vitest 146 文件 / 697 用例全过 + 静态守卫 4 文件 / 1238 用例全过，而无参 `bun run test:changed` 全并发下 `MobileMaterialTransferScanPage.vitest.tsx` 与 `OrderStatusDashboard/index.vitest.tsx` 偶发 5s/20s CPU 抢占超时）。内置浏览器（`https://localhost:5173`）只读巡检 `/villa-lift-order-list`、`/material-transfer`、`/packaging-process-work-order-list`（打开新建弹窗验证默认日期为当天 `2026-12-10` 并取消）、`/youmai-finished-goods-stock-out`、`/tooling-inventory`、`/attendance-detail`、`/quality-issue-record` 及 `/quality-rework-repair`（弹窗默认日期为当天 `2026-12-10` 并取消），全程 `0` console error 及 `>=400` 失败请求（`/rework-repair` 未命中路由提示页面不存在，实际菜单路由为 `/quality-rework-repair`）。

## 2026-12-10

- **类别**：重构 / 性能
- **范围**：`src/services/apiProductionDailyReport.ts`、`supabase/functions/export-production-daily-report/index.ts`、`src/utils/extrusionCalculations.ts`、`src/utils/extrusionCalculations.test.ts`、`src/services/apiExtrusionProductions.ts`、`src/features/extrusion-production/ExtrusionProductionForm.tsx`、`src/services/apiProductionSchedulingCalculations.ts`、`src/services/apiProductionScheduling.ts`、`src/utils/productionSchedulingPlanExcelWorkbook.ts`、`src/features/workshop/ProductionScheduling/productionSchedulingUtils.tsx`、`src/features/workshop/ProductionScheduling/productionSchedulingUtils.vitest.ts`、`src/services/apiWorkshopOrderDeleteBlockers.ts`、`src/services/apiWorkshopOrderDeleteBlockers.vitest.ts`、`src/services/apiWorkshopOrdersCalculations.ts`、`src/services/apiWorkshopOrders.ts`、`src/utils/workshopExcelDocument.ts`、`src/utils/workshopExcelDocument.vitest.ts`、`src/services/apiProcessStandards.ts`、`src/services/apiProcessStandards.vitest.ts`、`src/services/apiProductionOrderCalculations.ts`、`src/services/apiProductionOrderItems.ts`、`src/services/apiProductionOrderItems.vitest.ts`、`src/services/apiProductionOrders.ts`、`src/features/production-order/ProductionOrderDetail.tsx`、`src/pages/dashboardChangelog.ts`
- **摘要**：完成算法优化方案 Stage 2（生产日报与 Edge Function 导出、挤压生产与车间排产、工单导入、工序标准与生产工单工时汇总）：修复外键排序与结束日期 UTC 偏移并分块降并发；修正挤压理论支数“先乘后除”、成材率归一化顺序及表单保存期派生计算；用 `Date.UTC` 校验项目号日期与工单编辑最新进度并解决删除前置校验 1000 行截断；强化 ERP Excel ZIP64 与稀疏扫描及去重；改造工序标准批查与 `O(1)` 缓存淘汰并新增 `calculateProductionOrderHourSummary` 对齐数据库先减后和单次舍入口径；同步更新 `src/pages/dashboardChangelog.ts`。
- **验证**：应用代码终改后已通过 `bun run lint:changed`（43 个 ESLint 管理文件 0 error，跳过 4 个非 ESLint 管理文件）、`bun run antd:lint:changed`（42 个 `src` 文件阻断 0 / 提示 0）、`bun run typecheck`、`deno check supabase/functions/export-production-daily-report/index.ts`、`bun run build`（3357 模块构建成功）与 `bun run test:changed`（Vitest 120 文件 534 用例全过，静态守卫 4 文件 1238 用例全过）；内置浏览器只读访问 `https://localhost:5173` 的 `/production-daily-report`（确认跨第 1/2 页按日期降序）、`/order-scheduling`、`/workshop-order-list` 与 `/extrusion-production-order` 均正常渲染且无报错或 >=400 请求，`/production-order` 显示管理密码锁屏界面未提交密码。

## 2026-12-10

- **类别**：重构 / 性能
- **范围**：`src/utils/numberPrecision.ts`、`src/utils/numberPrecision.vitest.ts`、`src/services/chunkedQuery.ts`、`src/services/chunkedQuery.vitest.ts`、`src/utils/postgrestFilters.ts`、`src/utils/postgrestFilters.vitest.ts`、`src/utils/searchKeywords.ts`、`src/services/jintanSearchFields.ts`、`src/services/youmaiSearchFields.ts`、`src/services/toolingSearchFields.ts`、`src/services/syneyMaterialsSearchFields.ts`、`src/services/syneyMaterialsSearchFields.vitest.ts`、`src/services/workshopMiscMaterialsSearchFields.ts`、`src/services/workshopMiscMaterialsSearchFields.vitest.ts`、`src/services/apiMaterialTransfersCalculations.vitest.ts`、`src/utils/excelZip64.ts`、`src/utils/excelZip64.vitest.ts`、`src/utils/excelUtils.ts`
- **摘要**：完成算法优化 **Stage 1（公共底层算法底座）**：
  - 新增十进制精确运算模块 `numberPrecision.ts`（`roundDecimal` 远离零四舍五入与科学计数法移位、`sumScaled` / `toScaledInt` 整数缩放累加、`calculateExactPercentage` BigInt 精确百分比），对齐 PostgreSQL `NUMERIC` 舍入口径并消除 `-0` 与二进制浮点累加漂移。
  - 新增分片与防截断查询底座 `chunkedQuery.ts`（`chunkUniqueValues` 自动 trim/去重分片、`runWithConcurrency` 有界并发池、`fetchAllByInChunks` 分片自动分页拉全），为后续业务服务消除 HTTP 414 与 PostgREST 1,000 行静默截断提供复用基础。
  - 收敛全库 PostgREST `.or()` 与 `ILIKE` 通配符转义：`postgrestFilters.ts` 导出 `escapeLikeLiteral` 并新增多关键词安全拼装 `buildPostgrestOrIlikeFilters`；`searchKeywords.ts:buildOrIlikeFilter` 与金檀、优迈、刀具、西尼材料、车间杂项 5 组 `*SearchFields.ts` 统一复用安全转义原语（修复含 `,` / `(` / `)` / `"` / `%` / `_` 规格字符时触发 400 或 SQL 通配符全表扫描，并更新对应单测断言）。
  - 升级 `excelZip64.ts`（`normalizeZip64ExcelBuffer`）：改为从文件尾定位 EOCD / ZIP64 EOCD Locator 再遍历中央目录并按 `localHeaderOffset` 回跳修复局部文件头，完整支持带 Bit 3 Data Descriptor 的流式 `.xlsx` 与 APPNOTE 4.5.3 局部扩展块（保留无 EOCD 合成缓冲降级路径）；在 `excelUtils.ts` 导出公共 `readExcelWorkbook` 并规范 `validateExcelData` 对 `采购单号` 的 `String(...).trim()` 去重。属内部公共底座与转义加固，无用户可见界面变化，暂未改动 `src/pages/dashboardChangelog.ts`。
- **验证**：源码与测试终稿后执行 `bun run lint:changed:fix`（18 个 ESLint 管理文件 `0` error）、`bun run lint`（全库 `eslint .` `0` error / `0` warning）、`bun run typecheck:full`（`tsc -b --force` `0` error）与 `bun run test`（`node --test` 43 项全过；Vitest 全量 275 文件 / 2,579 用例全过）；补充本根日志后复核 `bun run lint:changed`、`git diff --check` 与 `git status --short` 均通过。

## 2026-12-10

- **类别**：新建
- **范围**：`src/utils/youmaiDelayApplicationConstants.ts`、`src/utils/youmaiDelayApplicationWorkbook.ts`、`src/utils/excelPrintSetup.ts`、`src/utils/excelExportWorker.ts`、`src/utils/excelExport.worker.ts`、`src/utils/youmaiFinishedGoodsStockOutExport.ts`、`src/features/youmai/FinishedGoodsStockOut/YoumaiDelayApplicationModal.tsx`、`src/features/youmai/FinishedGoodsStockOut/index.tsx`、`src/pages/dashboardChangelog.ts`、`src/utils/youmaiDelayApplicationWorkbook.vitest.ts`、`src/utils/excelPrintSetup.vitest.ts`、`src/utils/excelExportWorkerDispatch.vitest.ts`、`src/features/youmai/FinishedGoodsStockOut/YoumaiDelayApplicationModal.vitest.tsx`、`src/features/youmai/FinishedGoodsStockOut/index.vitest.tsx`
- **摘要**：在「优迈成品出库」新增「生成延期申请表」功能，支持勾选记录后统一填写「供应商反馈预计交期」和「异常原因」并导出 17 列《风险预警》Excel：
  - 新增 `youmaiDelayApplicationConstants.ts` 存放固定字段常量（`横畈- 玻璃门装配`、`银都`、`横畈工厂`）与表单类型，保持主线程与弹窗零静态重型库依赖；新增 `youmaiDelayApplicationWorkbook.ts` 构建 17 列（A–Q）《风险预警》工作表：自动映射订单号/物料编码/物料名称/下单数量/要求交货日期/合同号，从标准采购订单号提取 8 位 `下单日期`（无法识别或日期非法时留空），空合同号及系统无对应数据的 M–Q 列留空，K/L 列统一填入用户输入并应用黄色高亮（`#FFC000`）及蓝底表头（`#00B0F0`）、细边框、`m/d/yyyy` 日期数字格式与自动筛选（`autoFilter`）。
  - 扩展 `excelPrintSetup.ts`（`freezeRowCount` / `injectWorksheetFreezeRowsXml`）为导出的 `.xlsx` 注入首行冻结窗格 `<pane state="frozen"/>` 与 A4 横向打印配置；将工作簿构建接入共享 `excelExport.worker.ts` 并在 `youmaiFinishedGoodsStockOutExport.ts` 保留主线程动态回退导出。
  - 新增 `YoumaiDelayApplicationModal.tsx`（`width={520}`、`destroyOnHidden`、`Form layout="vertical"`、暗色兼容摘要块与 `FormErrorAlert`），并在 `FinishedGoodsStockOut/index.tsx` 工具栏新增受 `feature:youmai.manage` 与查看员只读保护控制的 `PermissionButton`（「生成延期申请表」及选中计数、悬停/聚焦预加载），同步更新 `src/pages/dashboardChangelog.ts`。
- **验证**：终稿代码（含 `dashboardChangelog.ts`）后执行 `bun run lint:changed:fix`、`bun run lint:changed`（14 个 ESLint 管理文件 `0` error）、`bun run antd:lint:changed`（阻断 `0` 项、提示 `0` 项、跳过 `0` 项）、`bun run typecheck`（`tsc -b` 通过）、`bun run test:changed`（12 个 Vitest 单测文件 44 项用例 + 4 个静态守卫文件 1,237 项用例全部通过）、`bun run build`（`tsc -b && vite build` 成功）及 `bun run check:bundle`（`assets/index-B2urOcj9.js` gzip 23.1 KB，静态依赖图 325.5 KB）；内置浏览器于 `https://localhost:5173/youmai-finished-goods-stock-out`（管理员登录态）实测无勾选时按钮禁用、勾选 2 条记录后启用并显示 `(2)`、打开弹窗展示固定字段、空提交触发必填校验、填写 `2026-12-14` 与 `库存不足，需加工` 提交后触发下载 `优迈延期申请表_2条_2026-12-10_11-02-38.xlsx` 并提示 `已导出 2 条延期申请表`、切换暗色模式与取消勾选后页面恢复整洁且无控制台报错及 `>=400` 网络请求；补充本根日志后复跑 `bun run check:changed`、`bun run antd:lint:changed` 与 `git diff --check`。验证缺口：导出文件的样式、颜色、首行冻结与筛选由 Vitest 结合 JSZip 与 `xlsx-js-style` 解析验证，未在本地桌面 Excel 软件中双击打开验证，亦未在查看员/无权限账号登录态下实测浏览器禁用 Tooltip 交互。

## 2026-12-10

- **类别**：变更
- **范围**：`src/services/apiMaterialTransfersTypes.ts`、`src/services/precisionFinishingCuttings/types.ts`、`src/services/apiPrecisionCuttingTransfersTypes.ts`、`src/services/apiMaterialTransfersCalculations.vitest.ts`、`src/features/material-transfer/MobileMaterialTransferScanPage.vitest.tsx`、`src/pages/dashboardChangelog.ts`
- **摘要**：为三张流转/切割单的常用「接收人」名单补充「朱经理」「张宏」并同步手机扫码端：
  - `MATERIAL_TRANSFER_RECIPIENTS` 与 `PRECISION_FINISHING_CUTTING_RECIPIENTS` 在「顾鉴申」后追加 `'朱经理'`、`'张宏'`（共 8 项），PC 端表单 `AutoComplete` 与手机扫码页 `/material-transfer/scan`、`/precision-finishing-cutting/scan`「常用」底部抽屉 `MobileBottomSelectSheet` 共用同一常量实现同步；`PRECISION_CUTTING_TRANSFER_RECIPIENTS` 保留已有 `'张宏'` 并在末尾追加 `'朱经理'`（共 10 项，无重复）。数据库三表 `recipient_name` 字段均为无枚举约束 `text not null`，无需数据库迁移。
  - 补充 `apiMaterialTransfersCalculations.vitest.ts` 三张单据接收人常量契约测试及 `MobileMaterialTransferScanPage.vitest.tsx` 员工手机扫码页「常用」抽屉选值回填单测，并同步更新 `src/pages/dashboardChangelog.ts`。
- **验证**：源码与 `dashboardChangelog.ts` 终稿后执行 `bun run lint:changed:fix`、`bun run lint:changed`（`6` 个 ESLint 管理文件 `0` error）、`bun run typecheck`（`tsc -b` 通过）、`bun run test:changed`（`13` 个 Vitest 文件 `44` 项用例及 `1` 个静态守卫 `useAppStoreSelectors.vitest.ts` 全部通过）、`bun run build`（`tsc -b && vite build` 成功，耗时 `1.94s`）与 `git diff --check`；补记本根日志后复跑 `bun run check:changed`、`bun run antd:lint:changed` 与 `git diff --check`。内置浏览器（`https://localhost:5173`，管理员会话只读实测，未提交写入数据）：`/material-transfer`（8 项完整列出且搜索「朱」过滤出「朱经理」）、`/precision-finishing-cutting`（8 项含「朱经理」「张宏」）、`/precision-cutting-transfer`（滚动列表共 10 项含「朱经理」且「张宏」不重复），期间 0 控制台错误；管理员会话访问 `/material-transfer/scan` 显示「当前账号不可使用扫码录入」保护提示，手机扫码抽屉交互由 `MobileMaterialTransferScanPage.vitest.tsx` 组件单测覆盖（真实员工手机登录态扫码页未在真机/员工账号下现场操作，`/precision-finishing-cutting/scan` 未单独新建组件单测）。

## 2026-12-09

- **类别**：性能
- **范围**：`src/routes/`（`lazyPages.ts`、`routeHelpers.tsx`、`routePreloaders.ts`）、`src/ui/`（`MainMenu.vitest.tsx`、`mainMenuItems.tsx`、`TableState.tsx`、`TableState.vitest.tsx`）、`src/hooks/`（`useUrlListState.ts`、`useUrlListState.vitest.tsx`）、`src/utils/`（`excelExport.worker.ts`、`excelExportWorker.ts`、`excelExportWorkerDispatch.vitest.ts` 及 6 个导出 `*Workbook.ts`/包装器、`precisionFinishingProcessExcel.ts`、`syneySafePartRules.ts`、`syneySafePartRules.vitest.ts`、`syneyDecomposition.ts`）、`src/services/`（金檀/西尼材料/车间杂项出入库列表服务、`apiMaterialTransfers.ts`、`apiMaterialTransfers.vitest.ts`）、`src/features/`（67 处 `<TableState hasData>` 适配、21 处查询 `keepPreviousData`、金檀/西尼订单/岗位基础设置缓存失效修正、5 个库存详情抽屉并行加载、VillaLift 表单/表格与西尼/优迈/刀具选区热路径优化）、`src/pages/dashboardChangelog.ts`、`docs/全链路性能优化实施计划.md`
- **摘要**：完成全栈性能优化 Phase 4（体验打磨、Excel Worker 扩展、并行抽屉与长尾清理），并顺手修复 `material-transfer` 全量导出筛选查询串超限问题：
  - 菜单悬停预加载与公共组件边界修复：新增 `routePreloaders.ts` 并在 `lazyPages.ts`/`routeHelpers.tsx`/`mainMenuItems.tsx` 实现叶子菜单悬停即触发路由 chunk `.preload()`；修复 `TableState.tsx` `hasData` 保留已加载数据展示并在 AntD `Alert` 使用 `closable.onClose` + 更新全库 `67` 个调用方（`69` 处 `<TableState>`）；修复 `useUrlListState.ts` 空 `filterKeys` 边界（`''.split('|')` 生成空键）及 `JintanMaterialsStockRecordsTabs` 分页 `loading={isFetching}`。
  - 重型 Excel 导出迁入 Web Worker 与并发拉图：`excelExport.worker.ts` 扩展支持 `orderStatusDashboard`、`attendanceMonthly`、`attendanceLateEarly`、`costAccounting`、`productionScheduledPlan`、`materialTransfer`、`youmaiFinishedGoodsStockOut` 7 类导出；拆分纯工作簿构造模块与异步 Worker 包装器（保留主线程动态导入降级回退，主线程零静态引入 `xlsx-js-style`/`jszip`）；`precisionFinishingProcessExcel.ts` 图片拉取由串行改为 5 并发工作池并保持行序与失败日志。
  - `keepPreviousData` 与缓存失效精确收敛：为非安全敏感的 21 处筛选统计、进度查询与关键字下拉 Hook 补齐 `placeholderData: keepPreviousData`（权限勾选编辑页 `useRolePermissionIds`/`useUserPermissionOverrides` 因仍以 `isLoading` 门控骨架、并发切换存在跨角色/跨用户短暂闪烁与误操作风险而按安全排除）；`JobBaseSetting` 移除多余 options key 并收敛 `process-standards` 失效范围；`syneyPoKeys` 抽取 `SYNEY_PO_MUTATION_INVALIDATE_KEYS` 避免 1 小时 `serialNumbers()` 缓存被清空；补全金檀资料/库存/出入库全套 `jintanKeys.monthlyReport.all` 联动失效。
  - 消除 5 个库存详情抽屉 2 步串行瀑布：金檀素材/配件/型材、西尼材料及车间杂项材料 5 个资料详情抽屉取消 `if (!inventory) return []` 门控，立即传递 `materialDataId`/`partDataId`/`profileDataId`；后端服务新增基于外键的 PostgREST `!inner` 联表过滤与嵌套属性剥离、Query Keys 补充 `byData`（保留 `byInventory` 兼容手机端等现有调用方）、调整记录 Tab 安全门控 `inventoryId` 并统一所有子表切换至 `loading={isFetching}`。
  - 剩余渲染与计算长尾清理 & 导出分片修复：`VillaLiftOrderForm` / `FinishingProcessForm` / `CuttingProcessForm` 抽离 `<Form.List>` 独立子组件并缓存列定义与订单/物料下拉选项；`VillaLiftOrderTable`、`CuttingProcessTable`、`FinishingProcessTable` 及 `PoDetail`/`ReportDetail` `DetailTable` 静态/缓存列定义、展开行子表列、当日零点 `todayStart` 与 `expandable`/`rowSelection`/`onRow`；`syneySafePartRules.ts` 将方向正则提升为静态常量并以 `WeakMap` + `sourceLength` 校验缓存排序归一化规则、`syneyDecomposition.ts` 消除双次查表；Youmai/Tooling 出入库列表 `selectedRecords` 改为 `Set` + `useMemo`；并在 `apiMaterialTransfers.ts` 为 `getOrderQuantitiesByProjectNos` 补充 `100` 条项目号分片查询（复用 `chunkProjectNos` 统一 `attachOrderAppearance`）修复全量导出 HTTP 400。
- **验证**：终稿代码（含 `src/pages/dashboardChangelog.ts`）修改后执行 `bun run lint:changed:fix`、`bun run antd:lint`（阻断 0 项，存量提示 4 项）、`bun run lint`（`eslint .` 0 error / 0 warning）、`bun run typecheck:full`（`tsc -b --force` 0 error）、`bun run test`（`node --test` 43 项全部通过；Vitest 全量 268 文件 / 2,549 用例全部通过）、`bun run build`（`tsc -b && vite build` 成功，耗时 1.88s）、`bun run check:bundle`（`assets/index-CbuCZekR.js` gzip 23.1 KB，静态依赖图 325.5 KB）与 `git diff --check` 均通过；后续仅补充本根日志与进度文档并复核 `lint:changed`、`test:changed` 与 `git diff --check`。内置浏览器（`https://localhost:5173`，管理员会话只读实测）：`/dashboard` 悬停 `金檀木业 -> 素材 -> 素材资料` 菜单即触发 `MaterialsData/index.tsx` 及关联模块预加载（HTTP 200）；`/jintan-materials-data`、`/syney-materials-data`、`/workshop-misc-materials-data` 详情抽屉入库/出库/调整 3 页签与 `!inner` 联表查询均返回 HTTP 200；`/material-transfer` 第 1→2 页翻页无空态闪烁，修复分片后点击 `导出当前筛选结果`（4,958 条）分片查询全部 HTTP 200 并通过 `excelExport.worker.ts` 完成 `物料转移单_2026-12-09.xlsx` 下载；`/production-scheduling` 20 行表格加载与 `导出当前页`（`订单现状_当前页_20条_2026-12-09.xlsx`）正常；`/villa-lift-order-list` 行展开子表请求（HTTP 200）正常，全流程 0 控制台报错；验证缺口：其余 5 类 Worker 导出、`precisionFinishingProcessExcel` 真实含图并发导出及写后失效在当前只读窗口未逐一触发，相关逻辑由 Vitest 单元测试与构建检查覆盖。

## 2026-12-09

- **类别**：性能
- **范围**：`supabase/migrations/20261209133000_optimize_rls_initplan.sql`、`supabase/migrations/20261209133100_optimize_reporting_views_and_attendance_rpc.sql`、`supabase/migrations/20261209133200_add_trgm_fk_and_composite_indexes.sql`、`supabase/migrations/20261209133300_optimize_dashboard_packaging_and_distinct_rpcs.sql`、`supabase/migrations/20261209140000_materialize_dashboard_and_machine_runtime_cte.sql`、`supabase/migrations/20261209141000_fix_dashboard_nested_loop_plan.sql`、`src/services/`、`src/features/machine-runtime/`、`src/features/material-transfer/`、`src/pages/dashboardChangelog.ts`、`docs/全链路性能优化实施计划.md`、`scripts/phase3-performance-migrations.vitest.ts`
- **摘要**：完成全栈性能优化 Phase 3（Supabase 数据库 RLS InitPlan、视图与统计下推、索引与重型 RPC 治理，保持 `current_user_has_permission(p_key text)` 签名及 `aliyun-fc/`/`server/`/`api/` 不变，阿里云函数无需重部署）：
  - RLS InitPlan 与视图汇总切换（Migration A）：改写 6 个权限辅助函数内部为 `(select auth.uid())`，将全库 152 条活跃未包裹 RLS 策略改写为 `(select ...)` InitPlan 调用并收紧 `sales_orders` 至 `authenticated`；为 `v_sales_order_project_options`、`v_production_quantity_by_project` 与 `v_material_transfer_summary_by_project` 启用 `security_invoker = true` 且回收 `public/anon` 权限，新增 `get_production_quantities_by_projects` 与 `get_material_transfer_summaries_by_projects` 批量作用域 RPC 并切换前端服务调用。
  - 参数化分页/汇总 RPC 与 `PGRST123` 修复（Migration B/E）：新增 `get_machine_runtime_items_page`、`get_machine_runtime_summary` 与 `get_attendance_details_page`，修复 `apiMachineRuntime` `runtime_seconds.sum()` 线上 `PGRST123` 400 并消除 `v_machine_runtime_items` 总数统计临时落盘；加固 `get_attendance_shift_stats` / `get_attendance_late_early_stats` 权限校验与 `next_morning` 过滤；新增 `get_jintan_parts_inventory_status_summary`（4 次 count 合一）、`get_material_transfer_quantity_stats`、`get_precision_cutting_transfer_quantity_stats` 与 `get_precision_finishing_cutting_quantity_stats`，同步切换服务层、Hooks、重新生成 `database.types.ts` 并在 `apiProductionOrderItems.ts` 显式剥离生成列 `defect_hours`/`qualified_hours` 写入字段。
  - 索引体系补全（Migration C）：在 `extensions` schema 安装 `pg_trgm`，为核心表与 `syney-*` 历史表高频 `ILIKE` 列建立 GIN 三元组索引；补齐线上全部 6 处未索引外键（`notifications` 表在线上库不存在已跳过）；新增 `process_standards.is_zero_standard` 生成列及复合/局部 B-Tree 索引。
  - 重型 RPC 与字典下推（Migration D/E/F）：重构 `get_order_status_dashboard_v2`（前置 `sales_orders` 过滤、改为参数化动态 `WHERE` 消除选择率低估导致的 187 万行 Nested Loop、按 `paged_orders` 作用域聚合 `extrusion_summary`、折叠 `packagingRows` 并移除重复相关子查询，[apiOrderStatusDashboard.ts](src/services/apiOrderStatusDashboard.ts) 优先消费折叠 `packagingRows`）；重构 `get_packaging_work_order_batches`（`candidate_batches`）；新增 `get_tooling_monthly_summary(p_month)`、`get_material_transfer_filter_options()`、`get_production_daily_report_product_models()`、`get_process_standard_models()` 替代前端分页拉取与全量遍历，并补充对应 Vitest 契约与服务回归测试；同步更新 [dashboardChangelog.ts](src/pages/dashboardChangelog.ts) 与 [全链路性能优化实施计划.md](docs/全链路性能优化实施计划.md)。
- **验证**：全部 6 份迁移推送远端后 `bun run db:push:dry-run` 返回 `upToDate: true`；终稿修改后已完成 `bun run antd:lint`、`bun run lint`、`bun run typecheck:full`、`bun run test`、`bun run build`、`bun run changelog:check --base origin/main --head HEAD` 与 `git diff --check` 全量验证。实测 `get_order_status_dashboard_v2` 由 `1400.390 ms` 降至 `99.163 ms`（带项目号过滤 `45.336 ms`，`total = 2678`、`filtered_total = 1` 一致）、`get_machine_runtime_items_page` 由 `681.062 ms`（`temp read/written = 258`）降至 `157.467 ms`（0 落盘）、`get_machine_runtime_summary` 恢复至 `16.464 ms`（91 台）、`get_attendance_details_page` 由 `202.317 ms` 降至 `36.092 ms`、`get_packaging_work_order_batches` 由 `69.057 ms` 降至 `53.022 ms`、`production_order_items` 3+ 字符 `pg_trgm` 检索由 `421.111 ms` 降至 `0.980 ms`；线上校验 `unindexed_fks = []`、`unwrapped_policies = 0`、17 个 RPC 收敛 `anon/public` 并完成 `admin`/`employee`/`villa_elevator_attendant`/`anon` 四角色 RLS 实测；内置浏览器以管理员只读巡检 13 个路由（`/machine-runtime`、`/production-scheduling`、`/order-scheduling`、`/workshop-order-list`、`/material-transfer`、`/precision-cutting-transfer`、`/precision-finishing-cutting`、`/jintan-parts-inventory`、`/attendance-detail`、`/attendance-summary`、`/production-daily-report`、`/tooling-data`、`/packaging-process-work-order-list`）均 `200`/渲染正常、0 报错、`>=400` 请求 0 条（保留 1 条既有 `/production-daily-report` AntD `DatePicker popupClassName` 弃用告警）。验证缺口：浏览器实测以管理员只读为主，条件触发统计/字典 RPC（`get_material_transfer_quantity_stats` 等）、写操作回流及非管理员 UI 由 DB RLS 四角色测试与 Vitest 单测覆盖。

## 2026-12-09

- **类别**：文档
- **范围**：`docs/全链路性能优化实施计划.md`、`CHANGELOG.MD`
- **摘要**：将《JJG Admin React 全链路性能优化实施计划》沉淀保存到本地 `docs/全链路性能优化实施计划.md`，并按 Phase 1 ~ Phase 4 核对填写完整阶段状态与条目勾选进度（标记 Phase 1 与 Phase 2 已完成项、取舍项及实测/单测验证结果，列出待用户确认的 Phase 3 数据库迁移与 Phase 4 长尾任务清单）。属内部开发计划与进度跟踪文档沉淀，无用户可见界面或业务行为变化，无需更新 `src/pages/dashboardChangelog.ts`。
- **验证**：已校验 `docs/全链路性能优化实施计划.md` 内全部相对链接目标文件存在性，并通过 `bun run lint:changed` 与 `git diff --check`；仅新增本地跟踪文档与更新根日志，未修改源码、类型或构建配置，未重跑 `typecheck`、`test` 与 `build`。

## 2026-12-09

- **类别**：性能
- **范围**：`src/features/workshop/OrderStatusDashboard/`、`src/features/workshop/StandardTimeList/`、`src/features/workshop/EmployeeList/`、`src/features/workshop/ProductionScheduling/`、`src/features/workshop/OrderList/`、`src/features/workshop/JobBaseSetting/`、`src/features/workshop/MachineEquipmentMaintenance/`、`src/features/production-order/`、`src/features/material-transfer/`、`src/features/precision-finishing-cutting/`、`src/features/precision-cutting-transfer/`、`src/features/extrusion-production/`、`src/features/quality/`、`src/features/tooling/`、`src/features/youmai/`、`src/features/jintan/`、`src/features/syney-materials/`、`src/features/syney/PoList/`、`src/features/workshop-misc-materials/`、`src/features/packaging-process/`、`src/features/villa-lift/`、`src/features/attendance/AttendanceDetail/`、`src/features/production-report/`、`src/features/access-management/`、`src/hooks/`、`src/utils/googleFontLoader.ts`、`src/utils/pdfUtils.ts`、`src/services/`、`src/pages/dashboardChangelog.ts`
- **摘要**：完成全栈性能优化 Phase 2（纯前端与无迁移服务层收敛）：
  - 优化重页面渲染与图片签名：`OrderStatusDashboard` 将未提交搜索草稿状态下沉至本地、构建行时顺手聚合 `jobDetailCounts` 消除单元格 `O(Rows × Jobs × Details)` 遍历、解除主表与工序标准工时串行瀑布改为并行拉取并在导出循环外单次拉取工序行、`mousemove` 拖拽列宽加 `rAF` 节流、拆分列筛选与列宽 `useMemo`、4 个详情弹窗改为按需条件挂载并 memo 化列定义；`StandardTimeList` 工艺图示改为按页分批（每批 100 条）调 `createSignedUrls` 并配 4 分钟缓存、`StandardTimeTable` 与 `EmployeeTable` 的 `body.cell` 提升为模块级组件读取 `--table-row-height` CSS 变量避免拖动分栏重挂载、`StandardTimeForm`/`MachineEquipmentMaintenanceForm`/`JobBaseSettingForm` 拆出独立 `*Preview` 子组件局部订阅 `Form.useWatch`。
  - 收敛关闭态弹窗预拉与远程 Select 防抖：新增通用 `useDebouncedValue` 并在 16 个工装/优迈/金坛/西尼材料/车间辅材远程搜索表单接入防抖；`ProductionOrder`/`MaterialTransfer`/`PrecisionFinishingCutting`/`PrecisionCuttingTransfer`/`ExtrusionProduction` 与 `ToolingStockOut`/`ToolingStockIn`/`ToolingInventory` 弹窗改为打开时挂载并仅在必要时拉取字典；`ProductionScheduling`、`IssueRecord`、`ReworkRepair` 对弹层字典按 `enabled: open` 门控；清理 4 处表单内重复 `buildProjectNoSelectOptions` 全量构建。
  - 缓存中文字体与修复 PDF 内存泄漏：`googleFontLoader.ts` 直接缓存 `NotoSansSC` Base64 字符串避免重复编码 10.56 MB TTF；`pdfUtils.ts` 避免 `processTableData` 原地 `.sort()` 修改入参，为 `openPDFInNewWindow` / `previewPDF` 补充 `pagehide`/`beforeunload` 与超时 `URL.revokeObjectURL`、转义文档标题，并消除 `printPDF` 降级分支重复创建 `ObjectURL`。
  - 收敛 Query 缓存、失效风暴与取消信号：`useMutationWithMessage` / `useMutationWithInvalidation` 新增 `awaitInvalidation?: boolean`；`useProductionOrderSubmit` 与 `youmai/RawMaterial*` 批量删除改为整批完成后统一刷新缓存，避免循环内多次全列表失效风暴；新建 `useSalesOrdersProjectNos` 统一 7 处 `sales_orders` 项目号查询键前缀并移除 `refetchOnMount: 'always'`，在 `useWorkshopOrders` 变更时统一失效；升级 28+ 低频字典至 `detail`/`static` 缓存并去重 `useRoles` 与 `useVillaLiftOrdersForSelect`；补齐 9 处 Hook 漏传的 `AbortSignal` 并为 `apiStandardTimes`、`apiProcessStandards`、`apiProductionOrders`、`apiProductionDailyReport`、`apiMaterialTransfers`、`apiAttendanceDetails`、`apiEmployees` 补齐 `signal` 传递。
  - 服务层并发与传输裁剪：`apiStandardTimes` 去除 `buildBaseQuery()` 多余 `{ count: 'exact' }` 并并行化 `applyMachineEquipmentDefaults`；`apiMaterialTransfers`/`apiPrecisionCuttingTransfers`/`precisionFinishingCuttings/queries` 统计循环补充 `.order('id', { ascending: true })`；导出循环去除多余计数（`apiProductionDailyReport`、`apiProductionOrderExportData`、`apiSyneySpecs`、`apiPackagingWorkOrders`）；并行化 `apiEmployees`、`apiWorkshopOrderDeleteBlockers`、`apiMachineRuntime`、`apiYoumaiFinishedGoodsStockOut` 独立查询、`apiWorkshopOrders` 草图 4 并发上传与 `apiSyneyPos` `getPosWithItemsByNos` 嵌套查询；裁剪 `apiProductionScheduling` 与 `apiExtrusionProductionDailyReport` 列表查询冗余列。
- **验证**：已通过全量静态检查、类型校验、全量测试与生产构建，并完成内置浏览器只读实测：
  - `bun run lint:changed:fix`、`bun run lint`（`eslint .` 0 error）、`bun run antd:lint`（阻断 0 项，存量提示 4 项）、`bun run typecheck:full`（`tsc -b --force` 0 error）、`bun run test`（`node --test` 43 项通过；Vitest 全量 263 文件 / 2,512 用例通过）、`bun run build` 与 `bun run check:bundle`（`assets/index-VB9wgPD8.js` gzip `23.1 KB`，静态依赖图 `325.4 KB`）均在全部源码与 `src/pages/dashboardChangelog.ts` 最终改动后新鲜执行通过。
  - 内置浏览器（`https://localhost:5173`，管理员会话只读实测）：`/production-scheduling` 首屏 20 行 × 35 列（共 2,679 条）、输入过滤/清空、拖拽列宽（`157px → 182px`）、点击数字单元格打开「精切明细」弹窗并关闭、第 1→2 页翻页均正常，0 报错；`/standard-time-list` 打开新建弹窗输入 `标准工时（秒）= 36` 后右侧「成本预览」实时计算正常，切换分页时观察到旧 `HEAD` 请求被 `AbortSignal` 取消（`net::ERR_ABORTED`），当前样本页「图示」列均暂无图片（批量签名由单元测覆盖）；`/tooling-stock-out` 与 `/quality-issue-record` 打开页面未打开新建弹窗前均未预拉取 `tooling_data` 与 `v_sales_order_project_options`，开启弹窗后可正常远程检索/按需拉取（`keyboard.type('X-D1', { delay: 30 })` 在浏览器输入节奏下触发 4 次 HTTP `200` 查询，300ms `useDebouncedValue` 逻辑由单元测试覆盖）；`/quality-rework-repair`（当前 0 条）、`/order-scheduling`（2,515 条，翻页及只读编辑弹窗预览正常，含 1 条既有 AntD `useForm` 警告）与 `/syney-po-list`（582 条及详情 `#830` 正常，跳过潜在写操作打印）均无新增异常。
  - 已知验证缺口：PDF 预览/Blob 释放、Font Base64 缓存、各批量删除与工单保存去风暴、`StandardTimeList` 有图行批量签名未在真实写库或含图环境下做端到端操作，相关行为已通过 Vitest 单元回归测试；表内聚合统计与 `jintan_parts_inventory` 多状态单次 RPC 受 PostgREST `PGRST123` 限制延续至 Phase 3 数据库迁移处理。

## 2026-12-09

- **类别**：性能
- **范围**：`vite.config.ts`、`index.html`、`src/index.css`、`vercel.json`、`package.json`、`scripts/check-bundle-budget.mjs`、`src/store/`、`src/contexts/`、`src/routes/`、`src/ui/`、`src/hooks/useTableHeight.ts`、`src/features/access-management/`、`src/features/attendance/AttendanceStats/`、`src/features/machine-runtime/`、`src/features/tooling/`、`src/features/labor-protection/`、`src/features/jintan/PartsStockOut/`、`src/features/tooling-fixture/`、`src/features/workshop/`、`src/features/production-order/`、`src/features/syney/PoList/`、`src/utils/toolingOptionSearch.ts`、`src/pages/dashboardChangelog.ts`
- **摘要**：完成全栈性能优化 Phase 1：
  - 收紧构建分包与资源边界：为 `vendor-react`/`vendor-dayjs`/`vendor-antd-core`/`vendor-antd-deps` 添加 `tags: ['$initial']`（排除 `react-dom/server` 与 `dayjs` 混入），Tailwind CSS v4 限定扫描 `src/` 并排除测试文件，静态入口 JS 依赖图从 13 个文件 `1,875.5 KB`（gzip `576.0 KB`）降至 9 个文件 `1,038.0 KB`（gzip `322.5 KB`），入口 CSS 从 `114.8 KB`（gzip `16.1 KB`）降至 `107.2 KB`（gzip `15.3 KB`）；升级 `scripts/check-bundle-budget.mjs` 对入口静态依赖图总 gzip 预算（`450 KB`）与泄漏依赖做静态校验；消除 `qr-scanner-worker` 重复打包，并在 `index.html`/`vercel.json` 补齐暗色防闪烁脚本、`preconnect` 与 `/assets/*`、`/fonts/*` 长效不可变缓存头；清理未使用的 `immer`、`@ant-design/icons`、`public/vite.svg` 与 `src/contexts/DarkModeContext.tsx`。
  - 按需拆分重型依赖：`react-dom/server` 改为 5 处二维码打印/导出触发时动态加载；`pinyin-pro` 改为按需动态加载，桌面端工装选择不再预生成冗余拼音字段，H5 扫码抽屉在展开时才生成/筛选拼音索引，使 `/h5/tooling-stock-out` 静态 JS 总量从 `2,214.4 KB`（gzip `734.1 KB`）降至 `1,334.8 KB`（gzip `429.4 KB`）；`ExcelUpload` 撤销挂载预加载并改为悬停/聚焦预加载，`App` 移动端断点监听仅保留在开发环境。
  - 并行化冷启动与路由精简：`AuthContext` 先走零网络读本地 `getSession()` 并显式传入 JWT 调 `getUser(access_token)`，允许 `PermissionProvider` 与员工资料并行请求；`user` 刷新引用稳定化，移除全局管理员自动写入 `permissions` 表（改为「权限管理 → 权限注册表」手动按钮同步）；懒加载 `AppLayout`、`RouteErrorFallback`、`PageForbidden` 与 `EmployeeMobileLayout`，角色首页与登录重定向改为同步派生。
  - 消除壳层重渲染与修复表格高度：移除 `AppLayout` 150ms 全屏模糊切换遮罩；解耦 `PageTabs` 导航回调并 memo 化 `MainMenu`、`AppHeader`、`AppLogo` 与 `PageTabs` items；修复 `useTableHeight` 同步首测、`ResizeObserver` 条件挂载追踪与 `containerHeight <= 0` 保护；补齐 `AttendanceStats` `<Tabs>` `body`/`content` 高度传递、移除 `AppPagination`/`ProductionScheduling` 冗余 `<ConfigProvider>` 并修复 `MachineRuntimeDetailTable` 分页高度预留。
- **验证**：已通过 Phase 1 全量静态检查、类型校验、全量测试、Deno 校验与生产构建，并完成内置浏览器实测：
  - `bun run lint:changed:fix`、`bun run lint`、`bun run antd:lint`、`bun run typecheck:full`、`bun run test`（`node --test` 43 项通过；Vitest 260 文件 / 2,501 用例通过）、`bun run build`、`bun run check:bundle`（`assets/index-CryvtWc-.js` gzip 22.9 KB，静态依赖图 325.3 KB）在代码及 `src/pages/dashboardChangelog.ts` 最终改动后全部通过；`deno check supabase/functions/*/index.ts` 通过（依赖清理时执行）。
  - 使用内置浏览器在 `https://localhost:5173` 以管理员会话实测：冷重载 `/dashboard` 无 `permissions` 403 且 `get_my_permissions` 200；深色模式刷新持久化；`/access-management` 权限注册表显示 `170 / 170` 与手动同步按钮；`/material-transfer` 翻页流畅且无全屏模糊遮罩；`/h5/tooling-stock-out` 免登录加载与抽屉汉字/编号检索及 `pinyin-pro` 懒加载 200 无报错；`/attendance-summary` 两页签表格 `.ant-table-wrapper` 高度由约 `269px`/`296px` 恢复至 `559.84px`/`561.41px`。已知验证缺口：`/production-order` 受管理密码锁定未展开验证、未单独登出验证 `/login` 渲染，且 `/machine-runtime` 因线上 PostgREST `PGRST123` 禁用了服务端 `.sum()` 聚合（属存量接口缺陷，已调整 Phase 2/3 方案由 Phase 3 SQL RPC 修复）。

## 2026-12-07

- **类别**：变更
- **范围**：`src/features/workshop/ProductionScheduling/productionSchedulingColumns.tsx`、`src/features/workshop/ProductionScheduling/productionSchedulingUtils.tsx`、`src/features/workshop/ProductionScheduling/index.tsx`、`src/features/workshop/ProductionScheduling/productionSchedulingColumns.vitest.ts`、`src/utils/productionSchedulingPlanExcel.ts`、`src/utils/productionSchedulingPlanExcel.vitest.ts`、`src/pages/dashboardChangelog.ts`
- **摘要**：调整「订单排产」（`/order-scheduling`）表格与导出 Excel 列结构：在表格 `makeOrderColumns` 中移除 `订单编号`（`order_code`）列、清理无用 `renderOrderCode`，并在勾选列后方新增跨页连续编号的 `序号` 列（宽度 `56`、左固定、居中，按 `(page - 1) * pageSize + index + 1` 计算，表格 `scroll.x` 调整为 `2476`）；在 `productionSchedulingPlanExcel.ts` 核心详情表移除 `*订单编号` 表头、对应行值 `order.id?.slice(0, 8)` 与首列列宽 `12`（Excel 保持计划表结构未新增序号列）；补齐 `productionSchedulingColumns.vitest.ts`、更新 `productionSchedulingPlanExcel.vitest.ts` 列位置断言，并同步更新 `src/pages/dashboardChangelog.ts`。
- **验证**：已通过 `bun run lint:changed`（7 个受管文件 0 error）、`bun run antd:lint:changed`（7 个文件阻断 0 / 提示 0 / 跳过 0）、`bun run typecheck`（`tsc -b` 0 error）、`bun run test:changed`（依赖链关联 Vitest 5 文件 9 项 + 静态守卫 5 文件 1233 项全部通过）、`bun run build`（`tsc -b && vite build` 成功）与 `git diff --check`；并通过 Antigravity 内置浏览器（`https://localhost:5173/order-scheduling`，管理员登录态）先后实测点击「导出选中 (1)」成功触发 `精加工车间订单排产计划表_2026-12-07.xlsx` 下载，以及新增「序号」列后表头顺序（勾选 → `序号` → `订单日期` → `项目号`）、第 1/2 页连续编号（`1–20` / `21–40`）与横向滚动固定列对齐均正常（交互阶段 0 新增控制台报错；页面刷新存在既有无关 `permissions` RLS 同步 `403` 控制台错误）。

## 2026-12-07

- **类别**：文档
- **范围**：`AGENTS.md`、`docs/MCP最小接入方案.md`、`CHANGELOG.MD`
- **摘要**：调整项目浏览器验证工具优先级，将“优先使用当前工具内置浏览器（如 Antigravity 内置 `browser` 子代理），默认不启用 MCP”写入 `AGENTS.md`，并将 `Chrome DevTools MCP` 与隔离的 `Playwright` 收敛为无内置浏览器、内置浏览器不可用或确需外部 Chrome DevTools 调试时的兜底顺序；同步更新 `docs/MCP最小接入方案.md` 中的页面调试工具说明。属内部开发规则与文档维护，无业务用户可见功能或界面变化，无需更新 `src/pages/dashboardChangelog.ts`。
- **验证**：已通过 `bun run test:changed`（`scripts/engineering-guards.vitest.ts` 15 项全部通过）、`bun run lint:changed`（未命中需 ESLint 检查的代码文件，正常跳过）与 `git diff --check`；仅涉及规则与文档文件，未改动源码、类型或构建配置，未运行 `bun run typecheck`、全量 `bun run test` 与 `bun run build`。

## 2026-12-03

- **类别**：变更
- **范围**：`.rgignore`、`scripts/ai-doctor.mjs`、`scripts/engineering-guards.vitest.ts`
- **摘要**：补齐 `ripgrep`（`rg`）工具链配置与仓库检索规则：在 `.rgignore` 中屏蔽 `bun.lock`、`.claude/skills/` 技能镜像目录与 `.serena/` 本地缓存目录（保留 `src/services/database.types.ts` 与文档可搜），降低日常及 `--hidden` 代码搜索噪音；在 `scripts/ai-doctor.mjs` 新增 `commandVersion('rg')` 自检（缺失记 `WARN`，已安装展示版本号）；在 `scripts/engineering-guards.vitest.ts` 补齐对应工程守卫；同时在本机通过 `winget` 安装 `BurntSushi.ripgrep.MSVC` 16.0.0。属内部工程与工具链维护，无业务用户可见界面或功能变化，无需更新 `src/pages/dashboardChangelog.ts`。
- **验证**：已通过 `rg --version`（`ripgrep 16.0.0 (rev 669cb4c755)`）、`rg --hidden --files .` 屏蔽核验（`bun.lock`、`.claude/skills/`、`.serena/` 命中 `0` 项，且 `rg -l "sales_orders" src/services/` 正常命中 `src/services/database.types.ts`）、`bun run ai:doctor`（`[OK   ] rg - ripgrep 16.0.0`，0 error，1 既有 `docker` warning）、`bun run lint:changed:fix` 与 `bun run lint:changed`（2 个受管改动文件 0 error）、`bun run typecheck`（0 error）、`bun run test:changed`（`scripts/engineering-guards.vitest.ts` 15 项全过）与 `git diff --check`。

## 2026-12-03

- **类别**：变更
- **范围**：`src/features/workshop/OrderStatusDashboard/OrderStatusDashboardSearchBar.tsx`、`src/features/workshop/OrderStatusDashboard/index.vitest.tsx`、`src/pages/dashboardChangelog.ts`
- **摘要**：精简「订单现状」页面筛选栏布局，移除 `OrderStatusDashboardSearchBar` 中 6 个筛选控件（交货日期、项目号、客户、型号、料号、状态）左侧的外置 `<label>` 文字、多余外层包裹及不再使用的 `useId`/`id`，同步作用于「生产中」与「已结案」两个页签，保留原有控件宽度、右侧「搜索 / 重置」按钮对齐方式与既有 `placeholder` 提示；为 6 个筛选控件补齐 `aria-label`（交货日期、项目号、客户、型号、料号、生产状态）以保持无障碍语义与测试定位兼容；在 `index.vitest.tsx` 补充双页签筛选栏无外置 `<label>`、保留占位符与无障碍名称的单测断言，并同步更新首页 `src/pages/dashboardChangelog.ts`。
- **验证**：已通过 `bun run lint:changed:fix` 与 `bun run lint:changed`（3 个受管文件 0 error）、`bun run antd:lint:changed`（3 个文件 0 阻断 / 0 提示 / 0 跳过）、`bun run typecheck`（0 error）、`bun run test:changed`（Vitest 关联测试 3 文件 10 项全过，含 `OrderStatusDashboard/index.vitest.tsx` 7 项；静态守卫 4 文件 1226 项全过，含 `uiStyleConventions.vitest.ts` 1173 项与 `iconButtonAccessibility.vitest.ts`）、`bun run build`（`tsc -b && vite build` 成功）与 `git diff --check`；并通过 Chrome DevTools MCP 复用本地管理员登录态（`https://localhost:5173/production-scheduling`，1440×900 视口）实测「生产中」「已结案」双页签 DOM 均无 `<label>` 元素、6 控件单行齐平（高度 34px、间距 8px）且 `aria-label` 完整，输入项目号回车查询与点击重置均正常同步 URL，暗色模式切换样式正常（`take_screenshot` 在当前 Windows MCP 环境下超时，改以无障碍快照与 `evaluate_script` DOM/几何校验完成页面验证）。

## 2026-12-03

- **类别**：变更
- **范围**：`scripts/antd-lint.mjs`、`scripts/antd-lint.vitest.ts`、`scripts/ai-doctor.mjs`、`scripts/engineering-guards.vitest.ts`、`package.json`、`.github/workflows/ci.yml`、`.agents/skills/query-before-page-edit/SKILL.md`、`.claude/skills/query-before-page-edit/SKILL.md`、`.github/ai-task-matrix.md`
- **摘要**：完成 `@ant-design/cli` 安装必要性评估并按推荐方案保留在 `devDependencies`（无需全局安装），同时修复 CI 假门禁、联网更新噪音与工具链割裂问题：新增离线分级门禁脚本 `scripts/antd-lint.mjs`（默认注入 `NO_UPDATE_CHECK=1` 静默联网检查、支持全量 `src/`、增量 `--changed`/`--base` 与显式路径、改动 `package.json`/`bun.lock` 自动升级全量，对 `severity=error`、`deprecated`、绕过 `App.useApp()` 的静态反馈 API 与解析跳过文件返回退出码 `1`，存量 4 处受控手动 `Upload` 提示保持非阻断输出）及单测 `scripts/antd-lint.vitest.ts`（11 项）；在 `package.json` 暴露 `antd:lint` 与 `antd:lint:changed`，将 `.github/workflows/ci.yml` 的 `bunx antd lint` 升级为真正的门禁 `bun run antd:lint`；在 `scripts/ai-doctor.mjs` 新增本地 `@ant-design/cli` 安装及与 `antd` 主/次版本对齐检测，并在 `scripts/engineering-guards.vitest.ts` 补齐对应守卫；同步更新 `query-before-page-edit` skill（镜像至 `.claude/skills/`）与 `.github/ai-task-matrix.md`，明确复用项目内 `bunx antd` / `bun run antd:lint:changed` 而无需全局安装。属内部工程与工具链维护，无业务界面或功能变化，无需更新 `src/pages/dashboardChangelog.ts`。
- **验证**：已通过 `bun run skills:sync`（`.claude/skills` 指向 `.agents/skills`，镜像一致）、`bun run ai:doctor`（0 error，1 既有 warning：`docker` 未安装；新增 `antd cli - local v6.6.6 (antd 6.6.6)` 通过）、`bun run antd:lint`（全量扫描 `src` 阻断 0 项、既有非阻断提示 4 项、跳过 0 个文件）、`bun run antd:lint -- src/ui/FilterBar.tsx`（0 阻断 / 0 提示）、`bun run antd:lint:changed -- --dry-run`（命中 `package.json` 升级全量）、全量 `bun run lint`（0 error / 0 warning）、全量 `bun run typecheck:full`（0 error）、全量 `bun run test`（Node 脚本测试 43 项 + Vitest 258 文件 2492 项全部通过，含新增 `scripts/antd-lint.vitest.ts` 11 项与 `scripts/engineering-guards.vitest.ts` 14 项）、`bun run build`、`bun run check:bundle`（`Bundle budget passed: assets/index-yRn3oPlv.js gzip 33.7 KB`）与 `git diff --check`。

## 2026-12-02

- **类别**：性能
- **范围**：`scripts/changed-files.mjs`、`scripts/test-changed.mjs`、`scripts/lint-changed.mjs`、`scripts/test-changed.vitest.ts`、`scripts/lint-changed.vitest.ts`、`scripts/engineering-guards.vitest.ts`、`tsconfig.app.json`、`tsconfig.node.json`、`eslint.config.js`、`package.json`、`.github/workflows/ci.yml`、`AGENTS.md`、`.github/ai-task-matrix.md`
- **摘要**：建立「本地分层快检 + 高风险改动自动升级全量 + CI 全量兜底」验证体系：新增共享改动文件收集模块 `scripts/changed-files.mjs`、按影响范围分流执行的 `bun run test:changed`（`vitest related` 依赖链追踪 + 按路径补跑轻量静态红线守卫 + 公共底座/构建配置自动升级全量 + 默认阻止 0 用例假通过）与 `bun run lint:changed` / `bun run lint:changed:fix`（仅检受 ESLint 管理的改动文件，配置/Tailwind 入口变更时自动升级全量）；为 `tsconfig.app.json` 与 `tsconfig.node.json` 启用原生 TS 7 `incremental` 缓存（写入 `node_modules/.tmp/*.tsbuildinfo`）并新增 `bun run typecheck:full` 与一键 `bun run check:changed`；在 `eslint.config.js` 补入 `.serena/**` 忽略项消除未跟踪目录误报；将遗漏的 `aliyun-fc/syney-store-report/proxy-security.test.js` 收口进 `bun run test:node` 并在 `.github/workflows/ci.yml` 补跑该步骤；同步更新 `AGENTS.md`、`.github/ai-task-matrix.md` 与 `scripts/engineering-guards.vitest.ts`。属内部工程与规则维护，未改动业务功能界面，无需更新 `src/pages/dashboardChangelog.ts`。
- **验证**：已通过 `bunx eslint --fix` 与 `bunx eslint`（全部 11 个新增/改动文件 0 error / 0 warning）、全量 `bun run lint`（40.43s，0 error / 0 warning）、`bunx vitest run scripts/test-changed.vitest.ts scripts/lint-changed.vitest.ts scripts/engineering-guards.vitest.ts`（3 文件 44 项全过，2.00s）、`bun run test:node`（4 文件 43 项全过，490ms）、多场景 `test:changed` / `lint:changed` `--dry-run`、端到端实跑 `bun run lint:changed -- src/features/youmai/YoumaiFieldSearch.tsx`（3.97s）与 `bun run test:changed -- src/features/youmai/YoumaiFieldSearch.tsx`（18.10s，含 3 个关联测试 10 项 + 4 个静态守卫 1226 项）、`bun run typecheck:full`（冷 4.09s）、`bun run typecheck`（热增量 0.17s）、`bun run build`（6.26s）、`bun run check:bundle`（`gzip 33.7 KB`）与 `git diff --check`；本次未修改 `src/` 业务源码与 `vitest.config.ts`，未在本机跑全量 255 文件 Vitest（全量回归由 CI `bun run test:coverage` 兜底）。

## 2026-12-02

- **类别**：变更
- **范围**：`.agents/skills/*`、`.claude/skills/*`、`skills-lock.json`、`.github/ai-task-matrix.md`
- **摘要**：完成本项目技能库全面盘点与精简重构：清理 5 个与企业后台设计规范冲突、技术栈错位、被仓库自研技能覆盖或与全局重复的技能（`frontend-design`、`tailwind-design-system`、`mobile-responsiveness`、`find-skills`、`webapp-testing`）；精准新增 3 个核心技术栈官方/作者维护技能（`antfu/skills@vitest`、`antfu/skills@vite`、`supabase/agent-skills@supabase`）；刷新 4 个保留核心外部技能（`ant-design`、`supabase-postgres-best-practices`、`tanstack-query`、`vercel-react-best-practices`）至最新上游版本并将 `skills-lock.json` 升级至 v2 格式；更新 `.github/ai-task-matrix.md` 消除悬空引用，接入 `.github/skills/mobile-responsive-patterns`、`vitest`、`vite`、`supabase` 并重申受保护数据库 CLI 优先级。纯内部 AI 技能与规则路由维护，未改动应用代码，无需更新 `src/pages/dashboardChangelog.ts`。
- **验证**：已通过 `bun run skills:sync`（`.claude/skills` 指向 `.agents/skills`，镜像一致）、`bunx skills check`（`All project skills are up to date`）、`skills-lock.json` JSON 解析校验、`bunx eslint --fix skills-lock.json` 与 `bunx eslint skills-lock.json`（0 error / 0 warning）、`bunx vitest run scripts/engineering-guards.vitest.ts`（1 文件 14 项全部通过）、`bun run ai:doctor`（0 error，1 warning：`docker` 命令不可用）与 `git diff --check`；仅涉及技能与规则配置，未修改前端源码与构建配置，未运行 `bun run typecheck`、全量 `bun run test` 与 `bun run build`。

## 2026-12-02

- **类别**：重构
- **范围**：`.agents/skills/using-superpowers/*`、`.claude/skills/using-superpowers/*`、`skills-lock.json`、`AGENTS.md`、`.github/prompts/bugfix.prompt.md`
- **摘要**：完成本项目是否引入 `obra/superpowers` 技能套件的评估并落地收敛方案：移除仓库中孤立残留的 `using-superpowers` 技能（同步清理 `.claude/skills/using-superpowers/*` 与 `skills-lock.json` 对应条目），避免跨环境断链及与仓库单一规则源冲突；保留 `docs/superpowers/` 历史档案不动；将 superpowers 中最具价值的“新鲜验证证据”约束吸收进 `AGENTS.md` 第 6 条，将“多组件边界取证、单变量最小修复与连续 3 次无效修复即停手重审架构”吸收进 `.github/prompts/bugfix.prompt.md`。纯内部 AI 规范与技能维护，不涉及业务用户可见变更，无需更新 `src/pages/dashboardChangelog.ts`。
- **验证**：已通过 `bun run skills:sync`（`.claude/skills` 指向 `.agents/skills`，镜像一致）、`skills-lock.json` JSON 解析校验、`bunx eslint --fix skills-lock.json` 与 `bunx eslint skills-lock.json`（0 error / 0 warning）、`bunx vitest run scripts/engineering-guards.vitest.ts`（1 文件 14 项全部通过）、`bun run ai:doctor`（0 error，1 warning：`docker` 命令不可用）与 `git diff --check`；全量 `bun run lint` 因工作区原有未跟踪文件 `.serena/project.yml` 存在 9 条既有 YAML 格式报错而退出码为 1（仓库内已跟踪文件 0 error，未改动范围外文件）；仅涉及文档、规则与技能清单，未修改前端源码与构建配置，未运行 `bun run typecheck`、全量 `bun run test` 与 `bun run build`。

## 2026-11-30

- **类别**：变更
- **范围**：`src/services/youmaiSearchFields.ts`、`src/services/youmaiSearchFields.vitest.ts`、`src/services/apiYoumaiProductData.ts`、`src/services/apiYoumaiFinishedGoodsInventory.ts`、`src/services/apiYoumaiFinishedGoodsStockIn.ts`、`src/services/apiYoumaiFinishedGoodsStockOut.ts`、`src/services/apiYoumaiRawMaterialInventory.ts`、`src/services/apiYoumaiRawMaterialStockIn.ts`、`src/services/apiYoumaiRawMaterialStockOut.ts`、`src/features/youmai/queryKeys.ts`、`src/features/youmai/YoumaiFieldSearch.tsx`、`src/features/youmai/YoumaiFieldSearch.vitest.tsx`、`src/features/youmai/ProductData/*`、`src/features/youmai/FinishedGoodsInventory/*`、`src/features/youmai/FinishedGoodsStockIn/*`、`src/features/youmai/FinishedGoodsStockOut/*`、`src/features/youmai/RawMaterialInventory/*`、`src/features/youmai/RawMaterialStockIn/*`、`src/features/youmai/RawMaterialStockOut/*`、`src/features/youmai/queryKeyHooks.vitest.ts`、`src/features/queryKeys.vitest.ts`、`src/pages/dashboardChangelog.ts`
- **摘要**：将优迈模块全部 7 个桌面列表页的筛选栏统一拆分与收口为按字段独立输入的多字段 AND 组合模糊搜索（货品资料、成品库存、成品入库均支持物料编码/物料名称/型号/规格/备注；成品出库支持采购订单号/合同号/物料编码/物料名称/型号/规格/备注；成品入库与成品出库保留状态下拉；原料库存支持型号/规格并同步作用于「导出库存」；原料入库与原料出库支持型号/规格/备注）；抽离 `youmaiSearchFields` 与 `YoumaiFieldSearch`，将 7 个列表及原料库存导出查询改为逐列 `ilike`（含 `%`/`_`/`\` 通配符转义）、7 个页面的 Query Key 统一收口至 `youmaiKeys` 并按固定键序归一化 `filters`，并将 7 页筛选条件统一改为以 URL 为唯一数据源（`replace: true`，自动清理历史 `keyword` 参数）；同步更新首页 `src/pages/dashboardChangelog.ts` 更新日志，并保持表单远程货品/原料下拉联想的单关键词搜索不变。
- **验证**：已通过 `bunx antd lint src/features/youmai/YoumaiFieldSearch.tsx --format json`（0 issue；整目录扫描仅存量未改动 `YoumaiFinishedGoodsStockOutExcelImport.tsx:287` 有 1 条 `Upload` warning）、`bun run lint`（0 error / 0 warning）、`bun run typecheck`（`tsc -b` 0 error）、`bun run test`（Node 测试 38 项 + Vitest 255 文件 2451 项全部通过，含新增 `youmaiSearchFields.vitest.ts` 6 项、`YoumaiFieldSearch.vitest.tsx` 6 项、更新 `queryKeyHooks.vitest.ts` 6 项与 `queryKeys.vitest.ts` 3 项及 `uiStyleConventions.vitest.ts` 1173 项）、`bun run build`（`built in 2.32s`）与 `bun run check:bundle`（`Bundle budget passed: assets/index-CIkLtU1f.js gzip 33.7 KB`）；通过 Chrome DevTools MCP 复用本地 `https://localhost:5173` 管理员会话（曹佳峰）完成全部 7 个优迈路由（`/youmai-product-data`、`/youmai-finished-goods-inventory`、`/youmai-finished-goods-stock-in`、`/youmai-finished-goods-stock-out`、`/youmai-raw-material-inventory`、`/youmai-raw-material-stock-in`、`/youmai-raw-material-stock-out`）的多字段组合过滤（含新增 `remarks` 字段）、刷新回填、重置、历史 `?keyword=old` 参数清理及成品出库详情抽屉流水 Tab 只读检查（全部优迈 REST 请求返回 200/206），未额外执行暗色模式实机截图、原料库存 Excel 导出下载及写操作提交。

## 2026-11-29

- **类别**：变更
- **范围**：`src/services/toolingSearchFields.ts`、`src/services/toolingSearchFields.vitest.ts`、`src/services/apiToolingData.ts`、`src/services/apiToolingInventory.ts`、`src/services/apiToolingStockIn.ts`、`src/services/apiToolingStockOut.ts`、`src/features/tooling/queryKeys.ts`、`src/features/tooling/ToolingFieldSearch.tsx`、`src/features/tooling/ToolingFieldSearch.vitest.tsx`、`src/features/tooling/ToolingData/*`、`src/features/tooling/ToolingInventory/*`、`src/features/tooling/ToolingStockIn/*`、`src/features/tooling/ToolingStockOut/*`、`src/features/tooling/useToolingQueryKeys.vitest.ts`、`src/features/queryKeys.vitest.ts`、`src/pages/dashboardChangelog.ts`
- **摘要**：将刀具模块 4 个桌面列表页（刀具资料、刀具库存、刀具入库、刀具出库）的单关键词模糊搜索框拆分为按字段独立输入的多字段 AND 组合搜索框（资料：刀具编号/刀具名称/刀具规格/材质/用途/备注；库存与入库：刀具编号/刀具名称/刀具规格/材质/备注；出库：领用人/用途/刀具编号/刀具名称/刀具规格/材质/备注；入库与出库保留状态下拉）；抽离 `toolingSearchFields` 与 `ToolingFieldSearch`，将列表查询改为逐列 `ilike`（含 `%`/`_`/`\` 通配符转义）、Query Key 归一化结构化 `filters`，并将 4 页筛选条件统一收口为以 URL 为唯一数据源（`replace: true`，自动清理历史 `keyword` 参数）；同步更新首页 `src/pages/dashboardChangelog.ts` 更新日志，并保持表单远程刀具下拉及免登录扫码出库页的单关键词搜索不变。
- **验证**：已通过 `bunx antd lint src/features/tooling --format json`（0 issue）、`bun run lint`（0 error / 0 warning）、`bun run typecheck`（`tsc -b` 0 error）、`bun run test`（Node 测试 38 项 + Vitest 253 文件 2437 项全部通过，含新增 `toolingSearchFields.vitest.ts` 6 项、`ToolingFieldSearch.vitest.tsx` 4 项及 `uiStyleConventions.vitest.ts` 1171 项）、`bun run build`（`built in 1.97s`）与 `bun run check:bundle`（`Bundle budget passed: assets/index-CIiNEmm7.js gzip 33.7 KB`）；通过 Chrome DevTools MCP 复用本地 `https://localhost:5173` 管理员会话（曹佳峰）完成 `/tooling-data`、`/tooling-inventory`、`/tooling-stock-in`、`/tooling-stock-out` 四个页面的多字段组合过滤、刷新回填、重置及历史 `keyword` 参数清理与详情抽屉只读检查（请求返回 200/206），未额外执行暗色模式实机页面切换截图与写操作提交。

## 2026-11-30

- **类别**：变更
- **范围**：`src/services/youmaiSearchFields.ts`、`src/services/youmaiSearchFields.vitest.ts`、`src/services/apiYoumaiProductData.ts`、`src/services/apiYoumaiFinishedGoodsInventory.ts`、`src/services/apiYoumaiFinishedGoodsStockIn.ts`、`src/services/apiYoumaiFinishedGoodsStockOut.ts`、`src/services/apiYoumaiRawMaterialInventory.ts`、`src/services/apiYoumaiRawMaterialStockIn.ts`、`src/services/apiYoumaiRawMaterialStockOut.ts`、`src/features/youmai/queryKeys.ts`、`src/features/youmai/YoumaiFieldSearch.tsx`、`src/features/youmai/YoumaiFieldSearch.vitest.tsx`、`src/features/youmai/ProductData/*`、`src/features/youmai/FinishedGoodsInventory/*`、`src/features/youmai/FinishedGoodsStockIn/*`、`src/features/youmai/FinishedGoodsStockOut/*`、`src/features/youmai/RawMaterialInventory/*`、`src/features/youmai/RawMaterialStockIn/*`、`src/features/youmai/RawMaterialStockOut/*`、`src/features/youmai/queryKeyHooks.vitest.ts`、`src/features/queryKeys.vitest.ts`、`src/pages/dashboardChangelog.ts`
- **摘要**：将优迈模块全部 7 个桌面列表页的筛选栏统一拆分与收口为按字段独立输入的多字段 AND 组合模糊搜索（货品资料、成品库存、成品入库均支持物料编码/物料名称/型号/规格/备注；成品出库支持采购订单号/合同号/物料编码/物料名称/型号/规格/备注；成品入库与成品出库保留状态下拉；原料库存支持型号/规格并同步作用于「导出库存」；原料入库与原料出库支持型号/规格/备注）；抽离 `youmaiSearchFields` 与 `YoumaiFieldSearch`，将 7 个列表及原料库存导出查询改为逐列 `ilike`（含 `%`/`_`/`\` 通配符转义）、7 个页面的 Query Key 统一收口至 `youmaiKeys` 并按固定键序归一化 `filters`，并将 7 页筛选条件统一改为以 URL 为唯一数据源（`replace: true`，自动清理历史 `keyword` 参数）；同步更新首页 `src/pages/dashboardChangelog.ts` 更新日志，并保持表单远程货品/原料下拉联想的单关键词搜索不变。
- **验证**：已通过 `bunx antd lint src/features/youmai/YoumaiFieldSearch.tsx --format json`（0 issue；整目录扫描仅存量未改动 `YoumaiFinishedGoodsStockOutExcelImport.tsx:287` 有 1 条 `Upload` warning）、`bun run lint`（0 error / 0 warning）、`bun run typecheck`（`tsc -b` 0 error）、`bun run test`（Node 测试 38 项 + Vitest 255 文件 2451 项全部通过，含新增 `youmaiSearchFields.vitest.ts` 6 项、`YoumaiFieldSearch.vitest.tsx` 6 项、更新 `queryKeyHooks.vitest.ts` 6 项与 `queryKeys.vitest.ts` 3 项及 `uiStyleConventions.vitest.ts` 1173 项）、`bun run build`（`built in 2.32s`）与 `bun run check:bundle`（`Bundle budget passed: assets/index-CIkLtU1f.js gzip 33.7 KB`）；通过 Chrome DevTools MCP 复用本地 `https://localhost:5173` 管理员会话（曹佳峰）完成全部 7 个优迈路由（`/youmai-product-data`、`/youmai-finished-goods-inventory`、`/youmai-finished-goods-stock-in`、`/youmai-finished-goods-stock-out`、`/youmai-raw-material-inventory`、`/youmai-raw-material-stock-in`、`/youmai-raw-material-stock-out`）的多字段组合过滤（含新增 `remarks` 字段）、刷新回填、重置、历史 `?keyword=old` 参数清理及成品出库详情抽屉流水 Tab 只读检查（全部优迈 REST 请求返回 200/206），未额外执行暗色模式实机截图、原料库存 Excel 导出下载及写操作提交。

## 2026-11-29

- **类别**：文档
- **范围**：`AGENTS.md`
- **摘要**：在 `AGENTS.md` 的「任务执行」第 1 条新增过程汇报规范（干活时边做边说，动手前简述意图，遇到发现、换方向、卡住或连续多步执行时及时同步，禁止沉默）；保持 `GEMINI.md` 仍为单行 `@./AGENTS.md` 转发，使 Gemini / Antigravity 及其他 AI 助手通过单一规则源共同生效。
- **验证**：已通过 `bunx vitest run scripts/engineering-guards.vitest.ts`（1 文件 14 项全部通过）、`bun run ai:doctor`（0 error，1 warning：`docker` 命令不可用）与 `git diff --check`；仅修改文档与规则，未修改前端源码与构建配置，未运行全量 `bun run lint`、`bun run typecheck`、`bun run test` 与 `bun run build`。

## 2026-11-30

- **类别**：变更
- **范围**：`src/services/youmaiSearchFields.ts`、`src/services/youmaiSearchFields.vitest.ts`、`src/services/apiYoumaiProductData.ts`、`src/services/apiYoumaiFinishedGoodsInventory.ts`、`src/services/apiYoumaiFinishedGoodsStockIn.ts`、`src/services/apiYoumaiFinishedGoodsStockOut.ts`、`src/services/apiYoumaiRawMaterialInventory.ts`、`src/services/apiYoumaiRawMaterialStockIn.ts`、`src/services/apiYoumaiRawMaterialStockOut.ts`、`src/features/youmai/queryKeys.ts`、`src/features/youmai/YoumaiFieldSearch.tsx`、`src/features/youmai/YoumaiFieldSearch.vitest.tsx`、`src/features/youmai/ProductData/*`、`src/features/youmai/FinishedGoodsInventory/*`、`src/features/youmai/FinishedGoodsStockIn/*`、`src/features/youmai/FinishedGoodsStockOut/*`、`src/features/youmai/RawMaterialInventory/*`、`src/features/youmai/RawMaterialStockIn/*`、`src/features/youmai/RawMaterialStockOut/*`、`src/features/youmai/queryKeyHooks.vitest.ts`、`src/features/queryKeys.vitest.ts`、`src/pages/dashboardChangelog.ts`
- **摘要**：将优迈模块全部 7 个桌面列表页的筛选栏统一拆分与收口为按字段独立输入的多字段 AND 组合模糊搜索（货品资料、成品库存、成品入库均支持物料编码/物料名称/型号/规格/备注；成品出库支持采购订单号/合同号/物料编码/物料名称/型号/规格/备注；成品入库与成品出库保留状态下拉；原料库存支持型号/规格并同步作用于「导出库存」；原料入库与原料出库支持型号/规格/备注）；抽离 `youmaiSearchFields` 与 `YoumaiFieldSearch`，将 7 个列表及原料库存导出查询改为逐列 `ilike`（含 `%`/`_`/`\` 通配符转义）、7 个页面的 Query Key 统一收口至 `youmaiKeys` 并按固定键序归一化 `filters`，并将 7 页筛选条件统一改为以 URL 为唯一数据源（`replace: true`，自动清理历史 `keyword` 参数）；同步更新首页 `src/pages/dashboardChangelog.ts` 更新日志，并保持表单远程货品/原料下拉联想的单关键词搜索不变。
- **验证**：已通过 `bunx antd lint src/features/youmai/YoumaiFieldSearch.tsx --format json`（0 issue；整目录扫描仅存量未改动 `YoumaiFinishedGoodsStockOutExcelImport.tsx:287` 有 1 条 `Upload` warning）、`bun run lint`（0 error / 0 warning）、`bun run typecheck`（`tsc -b` 0 error）、`bun run test`（Node 测试 38 项 + Vitest 255 文件 2451 项全部通过，含新增 `youmaiSearchFields.vitest.ts` 6 项、`YoumaiFieldSearch.vitest.tsx` 6 项、更新 `queryKeyHooks.vitest.ts` 6 项与 `queryKeys.vitest.ts` 3 项及 `uiStyleConventions.vitest.ts` 1173 项）、`bun run build`（`built in 2.32s`）与 `bun run check:bundle`（`Bundle budget passed: assets/index-CIkLtU1f.js gzip 33.7 KB`）；通过 Chrome DevTools MCP 复用本地 `https://localhost:5173` 管理员会话（曹佳峰）完成全部 7 个优迈路由（`/youmai-product-data`、`/youmai-finished-goods-inventory`、`/youmai-finished-goods-stock-in`、`/youmai-finished-goods-stock-out`、`/youmai-raw-material-inventory`、`/youmai-raw-material-stock-in`、`/youmai-raw-material-stock-out`）的多字段组合过滤（含新增 `remarks` 字段）、刷新回填、重置、历史 `?keyword=old` 参数清理及成品出库详情抽屉流水 Tab 只读检查（全部优迈 REST 请求返回 200/206），未额外执行暗色模式实机截图、原料库存 Excel 导出下载及写操作提交。

## 2026-11-29

- **类别**：文档
- **范围**：`docs/sql-drafts/20261129_insert_caojiafeng_nov2026_production_orders.sql`、`public.production_orders`（员工「曹佳峰」`caojiafeng@ydly.cn`）
- **摘要**：新增并执行曹佳峰 2026 年 11 月（`2026-11-01` ~ `2026-11-30`）生产工单幂等补录 SQL 脚本：全月 30 天统一按白班、已审核（`is_audited = true`，触发器自动回填 `audited_at`）写入；其中 23 个出勤日记录出勤工时 9 小时与零工工时 9 小时（`total_qualified_hours = 9.00`、`efficiency = 1.0000`），4 个周六（11-07/14/21/28）出勤与零工均为 0 且备注「休息」，11-24/25/27 三天出勤与零工均为 0 且备注「病假（请假）」以兼容月度考勤导出关键词统计（未修改应用代码及数据库 schema）。
- **验证**：已在已链接目标库（`mlcptrkvkseyqxxlfcme`）通过 `bun run db:query -- --file docs/sql-drafts/20261129_insert_caojiafeng_nov2026_production_orders.sql` 完成写入（`RETURNING` 返回 30 行）及幂等复测（再次执行返回 0 行）；执行写入后只读汇总与逐日核对查询确认总计 30 条（正常出勤 23 天、休息 4 天、病假 3 天、已审核 30 条、总出勤 207.00 小时、总零工 207.00 小时、总合格工时 207.00 小时、异常效率 0 行、关联工序明细 0 条）；本地已通过 `git diff --check`；未改动应用源码与数据库 schema，未运行前端 `lint` / `typecheck` / `test` / `build` 与 `db:types`。

## 2026-11-28

- **类别**：修复
- **范围**：`src/services/apiMaterialTransfersTypes.ts`、`src/services/apiMaterialTransfersCalculations.ts`、`src/services/apiMaterialTransfersCalculations.vitest.ts`、`src/features/material-transfer/MaterialTransferSearch.tsx`、`src/features/material-transfer/MaterialTransferSearch.vitest.tsx`、`src/pages/dashboardChangelog.ts`
- **摘要**：修复「物料转移单」（`/material-transfer`）筛选栏将第 3 个搜索框误配为「料号」（`materialCode`）导致查不出数据的缺陷：`material_transfers` 表仅存在 `customer_model`（客户型号）列而无 `material_code` 列，此前提交在查询中拼接 `material_code.ilike` 导致请求报错；现将 `MaterialTransferFilters.materialCode`、`applyMaterialTransferFilters` 与 `MaterialTransferSearch` 统一修正为 `customerModel` / 「客户型号」，复用空格/逗号分隔多关键词 OR 模糊搜索，并同步覆盖列表查询、导出当前筛选结果及首页 `src/pages/dashboardChangelog.ts` 更新日志。
- **验证**：定向测试 `bunx vitest run src/services/apiMaterialTransfersCalculations.vitest.ts src/features/material-transfer/MaterialTransferSearch.vitest.tsx`（2 文件 12 项通过，含新增客户型号筛选与回显/重置用例）、`bunx antd lint src/features/material-transfer/MaterialTransferSearch.tsx --format json`（0 issue）、`bun run lint`（0 error / 0 warning）、`bun run typecheck`、`bun run test`（Node 测试 38 项 + Vitest 251 文件 2425 项全部通过）、`bun run build`（`built in 3.62s`）与 `bun run check:bundle`（`Bundle budget passed: assets/index-C0dlI3Z0.js gzip 33.7 KB`）均已通过；通过 Chrome DevTools MCP 访问本地开发服务 `https://localhost:5173/material-transfer` 时因持久配置中的刷新令牌失效（`refresh_token` 返回 400、`AuthSessionMissingError`）被重定向至 `/login?redirect=%2Fmaterial-transfer`，未能在已登录浏览器页面与实库代理中执行端到端检索与导出复核。

## 2026-11-23

- **类别**：变更
- **范围**：`src/utils/excelPrintSetup.ts`、`src/utils/excelPrintSetup.vitest.ts`、`src/utils/youmaiFinishedGoodsStockOutExport.ts`、`src/utils/youmaiFinishedGoodsStockOutExcel.vitest.ts`、`src/features/youmai/FinishedGoodsStockOut/index.tsx`、`src/pages/dashboardChangelog.ts`
- **摘要**：优化优迈成品出库导出 Excel 的 A4 横向 100% 单页打印排版：新增通用 OOXML 工作表打印配置注入工具 `excelPrintSetup.ts`（按 ECMA-376 子元素顺序写入 `<printOptions horizontalCentered="1"/>`、`<pageMargins>` 与 `<pageSetup>`）；修复导出列宽因 `setColumnWidths` 写入 `wpx` 导致在 XML 中膨胀约 1.5 倍的问题，结合生产数据字段长度分布将 14 列精确 `<col width>` 收紧至合计 `137.0`；默认设置 A4 横向（`paperSize="9" orientation="landscape"`）、`scale="100"` 无缩放、左右窄边距 `0.2 in`（上下 `0.35 in`、页眉/页脚 `0.15 in`）与水平居中，表头与正文统一为宋体 `10pt`，并为超长物料编码等折行数据自动提升行高防止裁切；同步更新页面导出调用 `await` 与首页 `src/pages/dashboardChangelog.ts`。
- **验证**：`bun run lint`（0 error / 0 warning）、`bun run typecheck`、`bunx antd lint src/features/youmai/FinishedGoodsStockOut/index.tsx --format json`（0 issue）、`bun run build`、`bun run check:bundle`（`Bundle budget passed: assets/index-BhRY-BpL.js gzip 33.7 KB`）与 `bun run test`（Node 测试 38 项 + Vitest 251 文件 2422 项，含新增 `excelPrintSetup.vitest.ts` 4 项及扩展 `youmaiFinishedGoodsStockOutExcel.vitest.ts` 4 项通过 `JSZip` 校验 XML 列宽、页边距、A4 横向与 `scale="100"`）均已通过；本机未安装 Excel / WPS / LibreOffice，且本地开发服务未启动（`https://localhost:5173` 连接被拒绝），尚未在浏览器登录态及桌面表格软件打印预览中完成实机导出复核。

## 2026-11-28

- **类别**：修复
- **范围**：`src/services/apiMaterialTransfersTypes.ts`、`src/services/apiMaterialTransfersCalculations.ts`、`src/services/apiMaterialTransfersCalculations.vitest.ts`、`src/features/material-transfer/MaterialTransferSearch.tsx`、`src/features/material-transfer/MaterialTransferSearch.vitest.tsx`、`src/pages/dashboardChangelog.ts`
- **摘要**：修复「物料转移单」（`/material-transfer`）筛选栏将第 3 个搜索框误配为「料号」（`materialCode`）导致查不出数据的缺陷：`material_transfers` 表仅存在 `customer_model`（客户型号）列而无 `material_code` 列，此前提交在查询中拼接 `material_code.ilike` 导致请求报错；现将 `MaterialTransferFilters.materialCode`、`applyMaterialTransferFilters` 与 `MaterialTransferSearch` 统一修正为 `customerModel` / 「客户型号」，复用空格/逗号分隔多关键词 OR 模糊搜索，并同步覆盖列表查询、导出当前筛选结果及首页 `src/pages/dashboardChangelog.ts` 更新日志。
- **验证**：定向测试 `bunx vitest run src/services/apiMaterialTransfersCalculations.vitest.ts src/features/material-transfer/MaterialTransferSearch.vitest.tsx`（2 文件 12 项通过，含新增客户型号筛选与回显/重置用例）、`bunx antd lint src/features/material-transfer/MaterialTransferSearch.tsx --format json`（0 issue）、`bun run lint`（0 error / 0 warning）、`bun run typecheck`、`bun run test`（Node 测试 38 项 + Vitest 251 文件 2425 项全部通过）、`bun run build`（`built in 3.62s`）与 `bun run check:bundle`（`Bundle budget passed: assets/index-C0dlI3Z0.js gzip 33.7 KB`）均已通过；通过 Chrome DevTools MCP 访问本地开发服务 `https://localhost:5173/material-transfer` 时因持久配置中的刷新令牌失效（`refresh_token` 返回 400、`AuthSessionMissingError`）被重定向至 `/login?redirect=%2Fmaterial-transfer`，未能在已登录浏览器页面与实库代理中执行端到端检索与导出复核。

## 2026-11-23

- **类别**：重构
- **范围**：西尼模块第四阶段（`src/features/syney/PoList/poLabelPdfDocument.ts`、`decompositionPdfDocument.ts`、`usePrint.ts`、`usePrintEnglish.ts`、`usePrintDecomposition.ts`、`usePo.vitest.tsx`、`lazyDocumentModules.vitest.ts`、`shippingListExcelDocument.vitest.ts`、`src/features/syney/ReportList/useGenerateSyneyStoreReportPDF.ts`、`lazyDocumentModules.vitest.ts`、`src/features/syney/phase4Regressions.vitest.tsx`）
- **摘要**：完成西尼模块第四阶段 P3 重型 PDF/Excel 文档模块抽离与测试补强：抽取 `PoList/poLabelPdfDocument.ts` 合并 `usePrint.ts` 与 `usePrintEnglish.ts` 中重复的标签 PDF 绘图代码并通过 `usePoLabelPrint` 按需动态懒加载；抽取 `PoList/decompositionPdfDocument.ts` 剥离 `usePrintDecomposition.ts` 中 400 余行 jsPDF 绘制逻辑并实现按需懒加载与按钮悬停预加载；移除 `ReportList/useGenerateSyneyStoreReportPDF.ts` 中无人消费且触发列表页高频重渲染的 `progress` 状态；同步更新 `PoList/lazyDocumentModules.vitest.ts` 与 `ReportList/lazyDocumentModules.vitest.ts` 守卫规则，修复 `PoList/usePo.vitest.tsx` 并新增 `phase4Regressions.vitest.tsx` 与 `shippingListExcelDocument.vitest.ts` 用例（覆盖中英文标签及 `~` 备注导出/打印、`side_frame` 件号配置驱动分解单与无额外 `progress` 重渲染）。本次为内部模块抽离与测试补强，未涉及界面或业务规则变更，未改动 `src/pages/dashboardChangelog.ts`。
- **验证**：`bun run test`（Node 测试 38 项 + Vitest 251 文件 2422 项，含修复后的 `usePo.vitest.tsx` 4 项、更新的守卫测试及新增 `phase4Regressions.vitest.tsx` 5 项、`shippingListExcelDocument.vitest.ts` 第 3 项）、`bun run lint`（0 error / 0 warning）、`bun run typecheck`、`bunx antd lint src/features/syney --format json`（0 issue）、`bun run build`（`built in 4.42s`）与 `bun run check:bundle`（`Bundle budget passed: assets/index-LKwry89R.js gzip 33.7 KB`，`PoList` chunk 由 `30.64kb` 降至 `27.03kb`）均已通过；Chrome DevTools MCP 连接本地开发服务（`https://localhost:5173`，已登录账号 `曹佳峰（管理员）`）只读核验 `/syney-po-list`（首屏未加载 PDF 依赖，悬停「打印中文标签」「打印分解单」触发 `poLabelPdfDocument.ts`、`decompositionPdfDocument.ts` 与 `jspdf.js` HTTP 200 按需预加载）与 `/syney-store-report-list`（207 条及悬停「打印对账单」预加载），仅见既有启动期 `syncPermissionRegistry` 403 且无新增错误；实库 PDF 生成下载弹出未在真实浏览器点击触发，已通过自动化单测与回归覆盖。

## 2026-11-28

- **类别**：修复
- **范围**：`src/services/apiMaterialTransfersTypes.ts`、`src/services/apiMaterialTransfersCalculations.ts`、`src/services/apiMaterialTransfersCalculations.vitest.ts`、`src/features/material-transfer/MaterialTransferSearch.tsx`、`src/features/material-transfer/MaterialTransferSearch.vitest.tsx`、`src/pages/dashboardChangelog.ts`
- **摘要**：修复「物料转移单」（`/material-transfer`）筛选栏将第 3 个搜索框误配为「料号」（`materialCode`）导致查不出数据的缺陷：`material_transfers` 表仅存在 `customer_model`（客户型号）列而无 `material_code` 列，此前提交在查询中拼接 `material_code.ilike` 导致请求报错；现将 `MaterialTransferFilters.materialCode`、`applyMaterialTransferFilters` 与 `MaterialTransferSearch` 统一修正为 `customerModel` / 「客户型号」，复用空格/逗号分隔多关键词 OR 模糊搜索，并同步覆盖列表查询、导出当前筛选结果及首页 `src/pages/dashboardChangelog.ts` 更新日志。
- **验证**：定向测试 `bunx vitest run src/services/apiMaterialTransfersCalculations.vitest.ts src/features/material-transfer/MaterialTransferSearch.vitest.tsx`（2 文件 12 项通过，含新增客户型号筛选与回显/重置用例）、`bunx antd lint src/features/material-transfer/MaterialTransferSearch.tsx --format json`（0 issue）、`bun run lint`（0 error / 0 warning）、`bun run typecheck`、`bun run test`（Node 测试 38 项 + Vitest 251 文件 2425 项全部通过）、`bun run build`（`built in 3.62s`）与 `bun run check:bundle`（`Bundle budget passed: assets/index-C0dlI3Z0.js gzip 33.7 KB`）均已通过；通过 Chrome DevTools MCP 访问本地开发服务 `https://localhost:5173/material-transfer` 时因持久配置中的刷新令牌失效（`refresh_token` 返回 400、`AuthSessionMissingError`）被重定向至 `/login?redirect=%2Fmaterial-transfer`，未能在已登录浏览器页面与实库代理中执行端到端检索与导出复核。

## 2026-11-23

- **类别**：重构
- **范围**：西尼模块第三阶段（`src/features/syney/queryKeys.ts`、`PoList`、`PoDetail`、`ReportList`、`ReportDetail`、`SpecList`、`SafePartSetting`、`Setting`）、`src/services/apiSyneyPos.ts`、`apiSyneyStoreReports.ts`、`apiSyneySpecs.ts`、`apiSyneySafePartSettings.ts`、`apiSyneySerialNo.ts`、`src/routes/lazyPages.ts`、`src/services/types.ts`、`src/types.d.ts`、`src/utils/syneyOrderDefaults.ts`、`syneyExcelOrderInference.ts`、`syneyDecomposition.ts`、`syneySafePartRules.ts`、`src/pages/dashboardChangelog.ts`
- **摘要**：完成西尼模块第三阶段 Query Key、服务接口与业务规则收敛重构：统一扩展 `syneyKeys` 覆盖 `po`/`report`/`spec`/`safePartSettings` 全域键（保留 `syneyPoKeys` 兼容别名），拆出 `useSyneySpecsList(params)` 与 `useAllSyneySpecs(enabled)` 避免非列表弹窗读取路由分页参数，修复 `ReportDetail/useUpdateDetail`、`ReportDetail/useDeleteDetail` 与 `PoDetail/useUpdate` 三处缓存失效范围并全链路传递 `AbortSignal`；合并 `apiSyneyPo.ts` 至 `apiSyneyPos.ts`、`apiSyneyStoreReport.ts` 至 `apiSyneyStoreReports.ts`，移除 `apiSyneySafePartSettings.ts` 冗余类型与 `as never` 强转，改造 `updateSyneySpec` 优先按主键 `id` 更新（兼容 `PartNo` 兜底）并清理 `isAll=true` 预建查询；将 `src/pages/SyneySetting.tsx` 迁入 `src/features/syney/Setting/index.tsx` 并规范化 `SafePartSetting/index.tsx`（同步更新 `src/routes/lazyPages.ts`），移除 `useSyneySpec.ts`、`useUpdateReports.ts`、旧表单 Ref 无效类型与 5 份过时子目录 `CLAUDE.md`；将 4 份 `normalizePartNo` 收敛为 `normalizeSyneyPartNo`，将 13 项标准规格列表派生为 `SYNEY_STANDARD_SPEC_OPTIONS`/`isValidStandardSyneySpec`，统一 `extractBrandFromRemark`（支持带括号商标名）与 `inferSyneySpecTypeFromPartNo`（`syneyExcelOrderInference.ts` 同步支持 `XN2838` 扶梯识别）；同步更新 `src/pages/dashboardChangelog.ts`。
- **验证**：`bun run test`（Node 测试 38 项 + Vitest 249 文件 2403 项，含新增 `phase3Regressions.vitest.tsx` 6 项、`apiSyneySpecs.vitest.ts` 4 项、`syneyOrderDefaults.vitest.ts` 4 项及扩展 `syneyExcelOrderInference.vitest.ts`）、`bun run lint`（0 error / 0 warning）、`bun run typecheck`、`bunx antd lint src/features/syney --format json`（0 issue）与 `bun run build`（`built in 2.09s`）均已通过；Chrome DevTools MCP 复用本地开发服务（`https://localhost:5173`，已登录账号 `曹佳峰（管理员）`）只读核验 `/syney-setting`（读取编号 `5287`）、`/syney-safe-part-setting`、`/syney-spec-list`（189 条）、`/syney-po-list`（挂载零多余 `syney-specs` 请求）、`/syney-po-list/830`、`/syney-store-report-list`（207 条，零多余 `syney-specs` 请求）、`/syney-store-report-list/K202611190051` 与 `/dashboard`（核验更新日志条目），仅见既有启动期 `syncPermissionRegistry` 403 且无西尼模块新增错误；`ReportDetail` 与 `SpecList` 写操作缓存更新未在本会话浏览器中触发实库写入，已由自动化回归与单元测试覆盖。

## 2026-11-28

- **类别**：修复
- **范围**：`src/services/apiMaterialTransfersTypes.ts`、`src/services/apiMaterialTransfersCalculations.ts`、`src/services/apiMaterialTransfersCalculations.vitest.ts`、`src/features/material-transfer/MaterialTransferSearch.tsx`、`src/features/material-transfer/MaterialTransferSearch.vitest.tsx`、`src/pages/dashboardChangelog.ts`
- **摘要**：修复「物料转移单」（`/material-transfer`）筛选栏将第 3 个搜索框误配为「料号」（`materialCode`）导致查不出数据的缺陷：`material_transfers` 表仅存在 `customer_model`（客户型号）列而无 `material_code` 列，此前提交在查询中拼接 `material_code.ilike` 导致请求报错；现将 `MaterialTransferFilters.materialCode`、`applyMaterialTransferFilters` 与 `MaterialTransferSearch` 统一修正为 `customerModel` / 「客户型号」，复用空格/逗号分隔多关键词 OR 模糊搜索，并同步覆盖列表查询、导出当前筛选结果及首页 `src/pages/dashboardChangelog.ts` 更新日志。
- **验证**：定向测试 `bunx vitest run src/services/apiMaterialTransfersCalculations.vitest.ts src/features/material-transfer/MaterialTransferSearch.vitest.tsx`（2 文件 12 项通过，含新增客户型号筛选与回显/重置用例）、`bunx antd lint src/features/material-transfer/MaterialTransferSearch.tsx --format json`（0 issue）、`bun run lint`（0 error / 0 warning）、`bun run typecheck`、`bun run test`（Node 测试 38 项 + Vitest 251 文件 2425 项全部通过）、`bun run build`（`built in 3.62s`）与 `bun run check:bundle`（`Bundle budget passed: assets/index-C0dlI3Z0.js gzip 33.7 KB`）均已通过；通过 Chrome DevTools MCP 访问本地开发服务 `https://localhost:5173/material-transfer` 时因持久配置中的刷新令牌失效（`refresh_token` 返回 400、`AuthSessionMissingError`）被重定向至 `/login?redirect=%2Fmaterial-transfer`，未能在已登录浏览器页面与实库代理中执行端到端检索与导出复核。

## 2026-11-23

- **类别**：重构
- **范围**：西尼模块第二阶段（`src/features/syney/PoList`、`PoDetail`、`ReportList`、`ReportDetail`、`SpecList`、`SafePartSetting`、`useTableSelection.ts`、`SyneyDetailInfoItem.tsx`）、`src/pages/SyneySetting.tsx`、`src/pages/dashboardChangelog.ts`、`src/ui/uiStyleConventions.vitest.ts`
- **摘要**：完成西尼模块第二阶段交互、表单与规范重构：新增 `PoSearch`、`ReportSearch`、`SpecSearch`、`SafePartSearch` 统一接入 `useUrlListState`、`FilterBar` 与 `FilterBarActions`（`SafePartSettingPage` 接入 URL 状态、`AppPagination` 与 `useTableHeight`），修复旧筛选刷新不同步、`page=1` 未重置及 `pageSize=10` 强覆盖缺陷；移除 `PoTable`、`ReportTable` 与 `SafePartSettingTable` 重复表头本地筛选并清除 `uiStyleConventions.vitest.ts` 白名单例外；将 `PoSelected` 移至订单列表顶部工具栏并收敛为语义色 Token，`DeliveryOrderButton`/`ExportInfoButton`/`ExportShippingListButton` 改用 `<PermissionButton>`；全部表单弹窗与 `SyneySetting` 移除 `useImperativeHandle`、`antd/lib` 导入及 `onFinishFuc` 拼写错误，迁移至 `useMutationWithInvalidation` 并接入 `<FormErrorAlert>`（失败保留弹窗与输入），切换 `ReportDetail` 路由时清空勾选；抽取共用 `SyneyDetailInfoItem` 清理表格死 props 与硬编码颜色/尺寸、保留并统一表格行键盘选择交互，并修复 `usePos`/`useReports`/`useSyneySpecs` 在 `placeholderData` 期间按旧总条数触发 HTTP 416 预取的问题；同步更新首页 `src/pages/dashboardChangelog.ts`。
- **验证**：`bun run test`（Node 测试 38 项 + Vitest 246 文件 2391 项，含新增 `phase2Regressions.vitest.tsx` 6 项、`SafePartSettingPage.vitest.tsx` 5 项及 `keyboardTableIntegration.vitest.ts` 29 项）、`bun run lint`（0 error / 0 warning）、`bun run typecheck`、`bunx antd lint src/features/syney --format json`（0 issue）、`bunx antd lint src/pages/SyneySetting.tsx --format json`（0 issue）与 `bun run build` 均已通过；Chrome DevTools MCP 连接本地开发服务器（`https://localhost:5173`，已登录账号 `曹佳峰（管理员）`）只读核验 `/syney-po-list`（筛选搜索、URL 同步与重置，并复测确认消除 416 预取）、`/syney-po-list/830`、`/syney-store-report-list`、`/syney-safe-part-setting`、`/syney-spec-list`、`/syney-setting` 与 `/dashboard` 展示；弹窗提交写库、`SyneySetting` 保存及按钮写操作失败表单分支通过 Vitest 自动化回归覆盖，未在连接真实代理的会话中触发实库写入。

## 2026-11-28

- **类别**：修复
- **范围**：`src/services/apiMaterialTransfersTypes.ts`、`src/services/apiMaterialTransfersCalculations.ts`、`src/services/apiMaterialTransfersCalculations.vitest.ts`、`src/features/material-transfer/MaterialTransferSearch.tsx`、`src/features/material-transfer/MaterialTransferSearch.vitest.tsx`、`src/pages/dashboardChangelog.ts`
- **摘要**：修复「物料转移单」（`/material-transfer`）筛选栏将第 3 个搜索框误配为「料号」（`materialCode`）导致查不出数据的缺陷：`material_transfers` 表仅存在 `customer_model`（客户型号）列而无 `material_code` 列，此前提交在查询中拼接 `material_code.ilike` 导致请求报错；现将 `MaterialTransferFilters.materialCode`、`applyMaterialTransferFilters` 与 `MaterialTransferSearch` 统一修正为 `customerModel` / 「客户型号」，复用空格/逗号分隔多关键词 OR 模糊搜索，并同步覆盖列表查询、导出当前筛选结果及首页 `src/pages/dashboardChangelog.ts` 更新日志。
- **验证**：定向测试 `bunx vitest run src/services/apiMaterialTransfersCalculations.vitest.ts src/features/material-transfer/MaterialTransferSearch.vitest.tsx`（2 文件 12 项通过，含新增客户型号筛选与回显/重置用例）、`bunx antd lint src/features/material-transfer/MaterialTransferSearch.tsx --format json`（0 issue）、`bun run lint`（0 error / 0 warning）、`bun run typecheck`、`bun run test`（Node 测试 38 项 + Vitest 251 文件 2425 项全部通过）、`bun run build`（`built in 3.62s`）与 `bun run check:bundle`（`Bundle budget passed: assets/index-C0dlI3Z0.js gzip 33.7 KB`）均已通过；通过 Chrome DevTools MCP 访问本地开发服务 `https://localhost:5173/material-transfer` 时因持久配置中的刷新令牌失效（`refresh_token` 返回 400、`AuthSessionMissingError`）被重定向至 `/login?redirect=%2Fmaterial-transfer`，未能在已登录浏览器页面与实库代理中执行端到端检索与导出复核。

## 2026-11-23

- **类别**：重构
- **范围**：西尼模块第一阶段（`src/features/syney/PoList`、`PoDetail`、`ReportList`、`ReportDetail`、`SpecList/useSyneySpecs.ts`）、`src/services/apiSyneyPos.ts`、`src/services/apiSyneySerialNo.ts`、`src/services/apiSyneyStoreReport.ts`、`src/services/apiSyneyStoreReports.ts`、`src/utils/syney.ts`、`src/utils/syneyPurchaseOrder.ts`、`src/utils/syneyDecomposition.ts`、`src/utils/errorHandler.ts`、`src/pages/dashboardChangelog.ts`
- **摘要**：完成西尼模块第一阶段 P0 重构与缺陷修复：手工建单与 Excel 导入统一接入 `import_syney_purchase_order` 原子建单 RPC（移除废弃 `createPo` 与非原子 `atomicIncrementSerialNo` 跳号路径）；订单列表与入库单列表选中行改为点击打印/导出按钮时按需 `fetchQuery` 拉取，`syney-store-reports` 选择查询排除大字段 `Detail`；入库单列表不再在挂载时全量拉取踏板规格；订单/入库单详情页移除渲染期 `throw new Error` 改由 `TableState` 展示错误与重试，并修正订单详情页脚「当前页合计」口径与按钮权限校验；踏板分解表在 `buildDecompositionCells` 统一支持 `decomposition_role === 'side_frame'`（保留 `XN2808ED`/`XN2838CQ` 兼容兜底）并移除硬编码过滤；补全入库单打印准备页 HTML 转义、`ExcelUpload` 扩展名校验兜底与受控状态；移除 `getItemsWithExtraInfo` 及 `~` 字符串拼接键，修正 `extractDataArray`/`jsonToArray` 字符串字面量扫描，并修复 `handleApiError` 对 PostgREST 包装版 `AbortError` 的识别及 `getSyneyStoreReport` 的 `.maybeSingle()` 查询；同步更新首页 `src/pages/dashboardChangelog.ts`。
- **验证**：`bun run test`（Node 测试 38 项 + Vitest 245 文件 2384 项，含新增 `phase1Regressions.vitest.tsx` 与更新的 5 个单测文件）、`bun run lint`（0 error）、`bun run typecheck`、`bunx antd lint src/features/syney --format json`（0 issue）与 `bun run build` 均已通过；Chrome DevTools MCP 连接本地开发服务器（`https://localhost:5173`，已登录账号 `曹佳峰（管理员）`）只读验证 `/syney-po-list`、`/syney-po-list/830`、`/syney-store-report-list`、`/syney-store-report-list/K202611190051` 与 `/dashboard` 渲染、页脚当前页合计（`37`）、零自动选中明细请求、入库单页零页面初始化踏板规格全量请求、更新日志展示及控制台无新增错误；实库写入/删除与打印导出按钮点击通过自动化单测覆盖，未在连接真实代理的会话中触发实库写入。

## 2026-11-28

- **类别**：修复
- **范围**：`src/services/apiMaterialTransfersTypes.ts`、`src/services/apiMaterialTransfersCalculations.ts`、`src/services/apiMaterialTransfersCalculations.vitest.ts`、`src/features/material-transfer/MaterialTransferSearch.tsx`、`src/features/material-transfer/MaterialTransferSearch.vitest.tsx`、`src/pages/dashboardChangelog.ts`
- **摘要**：修复「物料转移单」（`/material-transfer`）筛选栏将第 3 个搜索框误配为「料号」（`materialCode`）导致查不出数据的缺陷：`material_transfers` 表仅存在 `customer_model`（客户型号）列而无 `material_code` 列，此前提交在查询中拼接 `material_code.ilike` 导致请求报错；现将 `MaterialTransferFilters.materialCode`、`applyMaterialTransferFilters` 与 `MaterialTransferSearch` 统一修正为 `customerModel` / 「客户型号」，复用空格/逗号分隔多关键词 OR 模糊搜索，并同步覆盖列表查询、导出当前筛选结果及首页 `src/pages/dashboardChangelog.ts` 更新日志。
- **验证**：定向测试 `bunx vitest run src/services/apiMaterialTransfersCalculations.vitest.ts src/features/material-transfer/MaterialTransferSearch.vitest.tsx`（2 文件 12 项通过，含新增客户型号筛选与回显/重置用例）、`bunx antd lint src/features/material-transfer/MaterialTransferSearch.tsx --format json`（0 issue）、`bun run lint`（0 error / 0 warning）、`bun run typecheck`、`bun run test`（Node 测试 38 项 + Vitest 251 文件 2425 项全部通过）、`bun run build`（`built in 3.62s`）与 `bun run check:bundle`（`Bundle budget passed: assets/index-C0dlI3Z0.js gzip 33.7 KB`）均已通过；通过 Chrome DevTools MCP 访问本地开发服务 `https://localhost:5173/material-transfer` 时因持久配置中的刷新令牌失效（`refresh_token` 返回 400、`AuthSessionMissingError`）被重定向至 `/login?redirect=%2Fmaterial-transfer`，未能在已登录浏览器页面与实库代理中执行端到端检索与导出复核。

## 2026-11-23

- **类别**：新建
- **范围**：西尼订单新增弹窗、列表与编辑表单、送货单生成与安全部件导出、杭州 SCM 代理、`import_syney_purchase_order` 事务、`src/pages/dashboardChangelog.ts`
- **摘要**：新增西尼订单「导入散件」录入方式与「散件」规格类型，支持无生产编号（如 `P202611100277`）及带生产编号的散件采购单直接导入建单；按单号获取查到无生产编号单据时提示并支持一键切换复用已拉取预览。散件不匹配踏板规格与安全件规则、不分配流水号并保留原 `SONo`，列表链接与搜索框兼容无生产编号并支持同时搜索订单号与生产号；生成送货单及导出安全部件信息时自动跳过散件的安全部件查询与填写。
- **验证**：定向西尼回归 5 文件 28 项（`syneyPurchaseOrder.vitest.ts`、`SyneyPurchaseOrderModal.vitest.tsx`、`deliveryOrderBatch.vitest.ts`、`apiSyneyPos.vitest.ts`、`safePartInfoRows.vitest.ts`）、全量测试（Node 38 项 + Vitest 245 文件 2372 项）、`bun run lint`（0 error）、`bun run typecheck`、`bun run build` 与 `bun run fc:package:syney-delivery-order` 均已通过；`bunx antd lint src/features/syney/PoList` 本次改动文件 0 issue（存量 `ExcelUpload.tsx` 1 条既有 warning）。数据库迁移 `20261123130000_support_syney_loose_parts_import.sql` 已由用户在交互终端推送至已链接数据库并只读核验 `import_syney_purchase_order` 生效；杭州函数 `syney-delivery-order` 已更新部署至 `2026-11-23 13:11:40`（`16.68 KB`）。线上真实建单、生成送货单写入及页面端到端点击未在本会话浏览器中实际执行，待业务使用时现场验收。

## 2026-11-28

- **类别**：修复
- **范围**：`src/services/apiMaterialTransfersTypes.ts`、`src/services/apiMaterialTransfersCalculations.ts`、`src/services/apiMaterialTransfersCalculations.vitest.ts`、`src/features/material-transfer/MaterialTransferSearch.tsx`、`src/features/material-transfer/MaterialTransferSearch.vitest.tsx`、`src/pages/dashboardChangelog.ts`
- **摘要**：修复「物料转移单」（`/material-transfer`）筛选栏将第 3 个搜索框误配为「料号」（`materialCode`）导致查不出数据的缺陷：`material_transfers` 表仅存在 `customer_model`（客户型号）列而无 `material_code` 列，此前提交在查询中拼接 `material_code.ilike` 导致请求报错；现将 `MaterialTransferFilters.materialCode`、`applyMaterialTransferFilters` 与 `MaterialTransferSearch` 统一修正为 `customerModel` / 「客户型号」，复用空格/逗号分隔多关键词 OR 模糊搜索，并同步覆盖列表查询、导出当前筛选结果及首页 `src/pages/dashboardChangelog.ts` 更新日志。
- **验证**：定向测试 `bunx vitest run src/services/apiMaterialTransfersCalculations.vitest.ts src/features/material-transfer/MaterialTransferSearch.vitest.tsx`（2 文件 12 项通过，含新增客户型号筛选与回显/重置用例）、`bunx antd lint src/features/material-transfer/MaterialTransferSearch.tsx --format json`（0 issue）、`bun run lint`（0 error / 0 warning）、`bun run typecheck`、`bun run test`（Node 测试 38 项 + Vitest 251 文件 2425 项全部通过）、`bun run build`（`built in 3.62s`）与 `bun run check:bundle`（`Bundle budget passed: assets/index-C0dlI3Z0.js gzip 33.7 KB`）均已通过；通过 Chrome DevTools MCP 访问本地开发服务 `https://localhost:5173/material-transfer` 时因持久配置中的刷新令牌失效（`refresh_token` 返回 400、`AuthSessionMissingError`）被重定向至 `/login?redirect=%2Fmaterial-transfer`，未能在已登录浏览器页面与实库代理中执行端到端检索与导出复核。

## 2026-11-23

- **类别**：新建
- **范围**：西尼订单新增弹窗、杭州 SCM 代理、Supabase 建单事务、首页更新日志
- **摘要**：新增「按单号获取」。按生产编号预览 SCM 全部物料行，确认时补建缺失订单，保留上下头部的独立明细以及已建订单的人工修改。订单、明细和流水号在同一事务内提交。手填与 Excel 模式切换时清理上一种录入的数据。
- **验证**：全量测试通过（Node 38 项，Vitest 2366 项），评审调整后的西尼回归 89 项通过。ESLint、TypeScript、构建、Bundle 预算、Ant Design 检查、函数打包和数据库迁移预演通过。函数包本地验证来源预检返回 204，未登录返回 401，非法来源返回 403。隔离 PostgreSQL 验证首次建单、部分补建、重复提交、权限拒绝和明细失败回滚。真实采购单只读取到 29 行、2 个生产编号，核对了上下头部的件数和备注。生产迁移已由用户在终端执行，检查确认建单函数已安装、匿名角色无执行权限，数据库类型已重新生成。杭州函数 `syney-delivery-order` 已备份旧代码并部署新版，线上触发器的白名单预检、匿名和无效令牌拒绝、非白名单拒绝均符合预期。部署后的 18 项取单、权限及弹窗测试通过。Vercel 已切换至新版，`ydlyerp.top/syney-po-list` 返回 200。已核对样单的两个生产编号均在生产库，登录后页面只读验收待完成。

## 2026-11-28

- **类别**：修复
- **范围**：`src/services/apiMaterialTransfersTypes.ts`、`src/services/apiMaterialTransfersCalculations.ts`、`src/services/apiMaterialTransfersCalculations.vitest.ts`、`src/features/material-transfer/MaterialTransferSearch.tsx`、`src/features/material-transfer/MaterialTransferSearch.vitest.tsx`、`src/pages/dashboardChangelog.ts`
- **摘要**：修复「物料转移单」（`/material-transfer`）筛选栏将第 3 个搜索框误配为「料号」（`materialCode`）导致查不出数据的缺陷：`material_transfers` 表仅存在 `customer_model`（客户型号）列而无 `material_code` 列，此前提交在查询中拼接 `material_code.ilike` 导致请求报错；现将 `MaterialTransferFilters.materialCode`、`applyMaterialTransferFilters` 与 `MaterialTransferSearch` 统一修正为 `customerModel` / 「客户型号」，复用空格/逗号分隔多关键词 OR 模糊搜索，并同步覆盖列表查询、导出当前筛选结果及首页 `src/pages/dashboardChangelog.ts` 更新日志。
- **验证**：定向测试 `bunx vitest run src/services/apiMaterialTransfersCalculations.vitest.ts src/features/material-transfer/MaterialTransferSearch.vitest.tsx`（2 文件 12 项通过，含新增客户型号筛选与回显/重置用例）、`bunx antd lint src/features/material-transfer/MaterialTransferSearch.tsx --format json`（0 issue）、`bun run lint`（0 error / 0 warning）、`bun run typecheck`、`bun run test`（Node 测试 38 项 + Vitest 251 文件 2425 项全部通过）、`bun run build`（`built in 3.62s`）与 `bun run check:bundle`（`Bundle budget passed: assets/index-C0dlI3Z0.js gzip 33.7 KB`）均已通过；通过 Chrome DevTools MCP 访问本地开发服务 `https://localhost:5173/material-transfer` 时因持久配置中的刷新令牌失效（`refresh_token` 返回 400、`AuthSessionMissingError`）被重定向至 `/login?redirect=%2Fmaterial-transfer`，未能在已登录浏览器页面与实库代理中执行端到端检索与导出复核。

## 2026-11-23

- **类别**：变更
- **范围**：`/production-scheduling` 订单现状主页面、相关回归测试、`src/pages/dashboardChangelog.ts`
- **摘要**：统一订单现状页签、工具栏、筛选和分页样式。筛选项随可用宽度自动换行，预警和延期采用全局语义色，表头与固定汇总按实际高度为表体分配滚动空间。表格上方展示岗位数与按权限可见的本页可结案数，可结案数随列头筛选更新。
- **验证**：改动文件 ESLint 修复、`bun run lint`（0 error）、`bun run typecheck`、`bun run build`、Ant Design 检查（3 文件、0 issue）、`bun run test`（Node 38 项、Vitest 2351 项）均通过。使用 GPT in Chrome 复用本地管理员登录态，在 1648px 与 1024px 视口检查亮暗主题、筛选布局、固定列和汇总、分页、列宽拖动、排序、刷新、精切明细及当前页 Excel 导出。结案入口与非管理员导出权限由自动化测试验证，未执行真实结案写入。

## 2026-11-22

- **类别**：变更
- **范围**：`src/ui/FilterBar.tsx`、`src/ui/FilterBar.vitest.tsx`、`src/ui/uiStyleConventions.vitest.ts`、`src/features/` 38 个业务筛选组件、`src/features/workshop/ProductionScheduling/ProductionSchedulingControls.vitest.tsx`、`docs/前端页面风格规范与设计指南.md`、`src/pages/dashboardChangelog.ts`
- **摘要**：统一全站搜索与重置按钮前置图标与组件复用：
  - 升级共享组件 `FilterBarActions`（`src/ui/FilterBar.tsx`），内置 `@heroicons/react/16/solid` 的 `MagnifyingGlassIcon`（「搜索」）与 `ArrowPathIcon`（「重置」），尺寸统一为 `size-4`，并扩展可选 `onSearch`、`size` 与 `className` 属性以适配非表单提交、紧凑尺寸及移动端两列按钮布局。
  - 将 28 个原无前置图标的业务筛选组件及 8 个原有内联图标/尺寸不统一的筛选组件收口复用 `FilterBarActions`（覆盖考勤、金檀、劳保、设备运行时间、包装工序、质量、西尼材料、刀具、别墅梯、车间基础资料、优迈、挤压生产、物料流转、生产日报表、订单排产等），同步将 `ProductionSchedulingSearchBar` 的「查询」文案统一为「搜索」。
  - 保留 `ProductionOrderSearch` 与 `OrderStatusDashboardSearchBar` 的定制按钮外观，仅将前置图标与尺寸统一为 `MagnifyingGlassIcon` / `ArrowPathIcon`（`size-4`）；同步更新 `docs/前端页面风格规范与设计指南.md` §5.2 与首页更新日志 `src/pages/dashboardChangelog.ts`。
  - 在 `src/ui/uiStyleConventions.vitest.ts` 新增基于 TypeScript AST 的全仓库风格守卫，强制校验搜索/重置按钮前置规范图标（表格列筛选下拉中的 `SafePartSettingTable.tsx` 紧凑「重置」小按钮已显式登记白名单）。
- **验证**：`bun run lint`（0 error）、`bun run typecheck`、`bun run build`、`bunx antd lint`（`FilterBar.tsx`、`ProductionOrderSearch.tsx`、`OrderStatusDashboardSearchBar.tsx`、`ProductionSchedulingSearchBar.tsx` 均 0 issue）、`bun run test`（Node 测试 38 项 + Vitest 243 文件 2349 项，含新增的 `FilterBarActions` 单测与全仓库搜索/重置按钮 AST 守卫）全部通过；使用 Chrome DevTools MCP 复用本地 `https://localhost:5173` 管理员登录态抽检首页更新日志、订单排产（亮色）、刀具资料（亮色）、物料转移单（亮色）、订单现状（暗色）、别墅梯订单（暗色）及安全件设置列筛选下拉（无回归），均符合预期（生产工单页受二次管理密码锁定未解锁抽检，未执行真实数据写入）。

## 2026-11-22

- **类别**：变更
- **范围**：`supabase/migrations/20261122120000_add_liangting_warehouse_workshop.sql`、`src/services/apiMaterialTransfersTypes.ts`、`src/services/apiMaterialTransfers.ts`、`src/services/apiPrecisionCuttingTransfersTypes.ts`、`src/services/precisionFinishingCuttings/types.ts`、`src/features/workshop/OrderList/WorkshopOrderInfoHeader.tsx`、`src/features/material-transfer/MaterialTransferTable.tsx`、`src/features/precision-cutting-transfer/MaterialTransferTable.tsx`、`src/features/precision-finishing-cutting/PrecisionFinishingCuttingTable.tsx`、`src/utils/*Transfer*Excel.ts`、`src/utils/precisionFinishingCuttingExcel.ts`、`src/pages/dashboardChangelog.ts`
- **摘要**：新增「凉亭仓库」接收车间并统一仓库入库统计口径：
  - 为 `MATERIAL_TRANSFER_WORKSHOPS`、`PRECISION_CUTTING_TRANSFER_WORKSHOPS`、`PRECISION_FINISHING_CUTTING_WORKSHOPS` 在「仓库」后追加「凉亭仓库」，PC 端表单/筛选栏与手机扫码页选择器同步生效；微调 3 张桌面表格与 4 处 Excel 导出「接收车间」列宽。
  - 在 `apiMaterialTransfersTypes.ts` 抽离 `MATERIAL_TRANSFER_WAREHOUSE_WORKSHOPS` 与 `isWarehouseWorkshop`；同步更新订单详情 `getTransferStatsByProjectNo`（`totalInWarehouse`）、`WorkshopOrderInfoHeader`（入库支数与绿色状态胶囊高亮）以及订单现状看板视图 `order_status_dashboard_order_summaries`（`warehouse_transfer_quantity`）。
  - 新增数据库迁移 `20261122120000_add_liangting_warehouse_workshop.sql`，扩展三张表的 `target_workshop` CHECK 约束及订单现状视图过滤条件，并补充单测与迁移一致性守卫、同步首页更新日志。
- **验证**：`bun run db:push` 已推送至远程库并运行 `bun run db:types`（`database.types.ts` 无变更），`bun run db:push:dry-run` 返回 `Remote database is up to date.`，`bun run db:query` 只读核验 3 张表的 `CHECK` 约束与 `order_status_dashboard_order_summaries` 视图定义均已包含 `'凉亭仓库'`；`bun run lint`（0 error）、`bun run typecheck`、`bun run build`、`bunx antd lint`（4 个改动组件均 0 issue）及 `bun run test`（Node 测试 38 项 + Vitest 243 文件 2348 项）全部通过；使用 Chrome DevTools MCP 复用管理员登录态验证首页更新日志与「物料转移单」「精切转移单」「精加工切割单」新建表单中的「接收车间」下拉均已出现「仓库」「凉亭仓库」，并验证「订单现状」列表加载正常（未写入测试业务单据，未在员工手机端真实账号下打开扫码页，未在浏览器端实测下载 Excel）。

## 2026-11-20

- **类别**：变更
- **范围**：`src/features/`、`src/pages/SyneySetting.tsx`、`src/utils/*Excel.ts`、`src/utils/materialTransferSummaryWorksheet.ts`、`src/ui/uiStyleConventions.vitest.ts`、`src/pages/dashboardChangelog.ts`、`todolist.md`
- **摘要**：完成全站前端界面风格统一收官 Phase 5（`P5-1`～`P5-3`）：
  - `P5-1`（Modal 宽度全站收敛）：将 `material-transfer`、`precision-cutting-transfer`、`precision-finishing-cutting` 表单弹窗及 `workshop/StandardTimeList` 弹窗宽度收敛为 `520 / 960` 档；全库仅 `SafePartDrawingPreviewModal.tsx`（`80vw` 图纸预览）保留在守卫显式白名单并注明原因。
  - `P5-2`（表单布局与日期展示统一）：将 `SyneySetting` 表单收口为 `layout="vertical"`（全库非搜索表单 100% 垂直布局）；将全库残留的 40 余处 `new Date(...).toLocaleString('zh-CN')` / `.toLocaleDateString('zh-CN')`（覆盖列表页、详情页、移动端卡片、`syney-materials/display.ts`、PDF 与 Excel 导出）统一替换为 `@/utils/format` 的 `formatDate` / `formatDateTime`。
  - `P5-3`（全仓库强守卫上线）：将 `src/ui/uiStyleConventions.vitest.ts` 升级为覆盖全部 `src/features/`、`src/pages/`、`src/ui/` 与日期格式化红线的全仓库强制测试门槛（1162 项守卫测试），勾选 `todolist.md` 全部阶段并同步首页更新日志。
- **验证**：`bun run lint`（0 error）、`bun run typecheck`、`bun run build`、`bun run check:bundle` 及 `bun run test`（含 `src/ui/uiStyleConventions.vitest.ts` 1162 项全库风格守卫测试）全部通过；尚未在真实浏览器下对本次日期格式调整与各弹窗尺寸做逐页交互走查。

## 2026-11-20

- **类别**：变更
- **范围**：`src/ui/EmployeeMobileLayout.tsx`、`src/ui/EmployeeMobileChangePasswordPage.tsx`、`src/ui/mobile/`、`src/features/production-order/`、`src/features/material-transfer/`、`src/features/precision-finishing-cutting/`、`src/features/labor-protection/`、`src/features/tooling/`、`src/features/jintan/`、`src/features/tooling-fixture/`、`src/pages/Login.tsx`、`src/pages/AccessDenied.tsx`、`src/pages/RouteErrorPage.tsx`、`src/pages/WorkshopOrderQrDetail.tsx`、`src/ui/uiStyleConventions.vitest.ts`、`src/pages/dashboardChangelog.ts`、`todolist.md`
- **摘要**：完成前端界面风格统一 Phase 4（`P4-A`～`P4-C`）：
  - `P4-A`（员工手机端壳、改密页、移动端选择/汇总/扫码壳及 7 个移动端扫码与工单页面）：重构 `EmployeeMobileLayout` 为浅灰画布、`DarkModeButton` 单行顶栏、品牌主色激活态 + 文字标签底栏；清除全局 `rounded-4xl` / `rounded-[30px]` / `shadow-[...]` 并补全暗色模式，状态徽章与审核时间统一收口至 `StatusPill` 与 `formatDateTime`。
  - `P4-B`（4 个免登录公开二维码页及海报打印 Hook）：劳保领用、刀具出库、金檀配件出库与工装使用公开页统一接入 `PublicQrPageShell` 并启用 `size="large"` 触控表单，移除各自渐变背景、光斑、深黑头图、`stone-*` 灰阶及宋体装饰字，海报打印改用无衬线系统字体。
  - `P4-C`（系统登录、权限提示、路由错误与订单扫码详情页）：替换 `Login`、`AccessDenied`、`RouteErrorPage`、`WorkshopOrderQrDetail` 残留 `@ant-design/icons` 为 `@heroicons/react/16/solid`，清理登录页任意圆角/阴影并按 C 类详情骨架重构订单扫码详情页；扩展 `uiStyleConventions.vitest.ts` 覆盖 `src/ui/`、`src/pages/` 及全部 `src/features/` 业务域（移除 `DEFERRED_UNTIL_PHASE_4A/4B` 豁免），同步更新 `todolist.md` 与首页更新日志。
- **验证**：`bun run lint`（0 error）、`bun run typecheck`、`bun run build`、`bun run check:bundle` 及 `bun run test`（含 `src/ui/uiStyleConventions.vitest.ts` 442 项 UI 风格守卫测试）全部通过；尚未在真实移动端与浏览器下逐页实机走查明/暗色视觉表现。

## 2026-11-20

- **类别**：新建
- **范围**：`supabase/migrations/20261120090000_add_jintan_parts_category.sql`、`src/services/database.types.ts`、`src/services/jintanPartCategory.ts`、`src/services/apiJintanParts*.ts`、`src/services/apiJintanMonthlyReport.ts`、`src/utils/jintanPartsDataExcel.ts`、`src/utils/jintanPartsInventoryExcel.ts`、`src/utils/jintanMonthlyReportExcel.ts`、`src/features/jintan/`、`src/pages/dashboardChangelog.ts`
- **摘要**：金檀木业配件模块新增「类别」字段（`140U` / `220U` / `通用`，默认 `通用`，存量配件回填为 `通用`），并将 Excel 导出拆分为 6 张分表：
  - 数据库迁移在配件资料、库存、入库、出库与调整流水中新增 `part_category` 字段及快照同步触发器，更新 `jintan_parts_data` 唯一约束为 `(part_category, item_type, part_name, specification, color)` 允许不同类别同名建档并独立记账，同步扩展 `get_jintan_monthly_inventory_report` 返回 `part_category`；
  - 配件资料新建/编辑表单新增「类别」单选按钮组（默认选中 `通用`）；配件资料、库存、出入库、详情抽屉、公开扫码页与月度报表同步展示并支持按类别筛选和下拉区分；
  - 配件资料导出与配件库存导出拆分为 `140U-A`、`140U-B`、`220U-A`、`220U-B`、`通用-A`、`通用-B` 6 张工作表，月度库存报表配件部分拆分为 `配件140U-A`～`配件通用-B` 6 张工作表（跟随页面筛选，范围内保留空表头）；导入模板末尾追加选填「类别」列并保持旧模板兼容；同步首页更新日志。
- **验证**：`bun run db:push` 已推送至远程库并重新生成 `database.types.ts`，`bun run db:query` 只读核对 `part_category` 列与唯一约束已生效；`bunx antd lint src/features/jintan --format json`（0 issue）、`bun run lint`（0 error）、`bun run typecheck`、`bun run test`（38 项脚本测试、242 个 Vitest 文件共 1595 个用例）及 `bun run build`（2.29s）全部通过；尚未在浏览器界面写入真实业务数据做端到端操作验证。

## 2026-11-19

- **类别**：修复
- **范围**：`src/features/youmai/FinishedGoodsStockIn/useYoumaiFinishedGoodsStockIn.ts`、`src/features/youmai/FinishedGoodsStockIn/useYoumaiFinishedGoodsStockIn.vitest.ts`、`src/features/youmai/FinishedGoodsInventory/useYoumaiFinishedGoodsInventory.vitest.ts`、`src/pages/dashboardChangelog.ts`
- **摘要**：修复优迈成品出库「查看」抽屉内新建入库后主表「最终库存」不刷新的问题。出库列表实时读取库存表 `final_stock`，而成品入库的新建、编辑、批量审核/反审和删除 4 个 mutation 只失效了入库与库存缓存；现统一追加失效 `youmai-finished-goods-stock-out` 前缀。新增回归测试锁定入库 mutation 的三项失效范围，以及抽屉「调整库存」已有的库存与出库列表失效；同步首页更新日志。
- **验证**：新增入库测试在修复前失败、修复后通过；`bunx vitest run src/features/youmai`（8 个文件 29 个用例）、`bun run lint`（0 error）、`bun run typecheck`、`bun run test` 通过；未在浏览器写入真实库存数据做端到端验证。

## 2026-11-19

- **类别**：变更
- **范围**：`src/features/tooling/`、`src/features/labor-protection/`、`src/features/quality/`、`src/features/packaging-process/`、`src/features/villa-lift/`、`src/features/extrusion-production/`、`src/features/extrusion-production-daily-report/`、`src/features/workshop/`、`src/features/syney/`、`src/features/material-transfer/`、`src/features/precision-cutting-transfer/`、`src/features/precision-finishing-cutting/`、`src/features/production-order/`、`src/features/production-report/`、`src/pages/SyneySetting.tsx`、`src/pages/WorkshopOrderProduction.tsx`、`src/ui/uiStyleConventions.vitest.ts`、`src/pages/dashboardChangelog.ts`、`todolist.md`
- **摘要**：完成前端界面风格统一 Phase 3（`P3-A`～`P3-D`，覆盖 14 个桌面端业务域及 2 个页面入口组件）：统一筛选区为 `FilterBar`、表格为 `TableState`/`TableEmpty`/`zebraRowClassName`、状态标签为 `StatusPill`、弹窗宽度与 `FormErrorAlert` 错误提示，移除非规范 `.ant-*` 样式穿透、`Tag.CheckableTag` 及手写 `<svg>` 图标等；扩展 `uiStyleConventions.vitest.ts` 守卫覆盖 Phase 3 全目录并将移动端扫码与公开二维码海报页纳入 Phase 4 延期名单；同步勾选 `todolist.md` 并更新首页更新日志。
- **验证**：`bun run lint`（0 error）、`bun run typecheck`、`bun run build`、`bun run check:bundle`（主包 gzip 33.6 KB）及 `bun run test`（38 项脚本测试、238 个 Vitest 文件、1571 个用例，含 414 项 UI 风格守卫测试）全部通过。

## 2026-11-19

- **类别**：变更
- **范围**：`src/features/youmai/`、`src/features/jintan/`、`src/features/syney-materials/`、`src/features/machine-runtime/`、`src/features/access-management/`、`src/features/attendance/`、`src/features/tooling-fixture/`、`src/ui/uiStyleConventions.vitest.ts`、`src/pages/dashboardChangelog.ts`、`todolist.md`
- **摘要**：完成前端界面风格统一 Phase 2（高感知冲突域优先治理：消除“双卡套娃”与“外边距叠加”，覆盖 7 个业务域共 31 个管理端页面及西尼材料移动端壳）。
  - `youmai`（7 页）、`jintan`（13 个管理端页）与 `syney-materials`（5 个管理端页 + 移动端壳）：去除页面内搜索白卡（含蓝点「筛选条件」标题）与表格外层带阴影白卡套娃，统一改用扁平 `<FilterBar>`；对齐工具栏主次顺序（危险操作「删除」置尾，移除硬编码彩虹图标类）；将 10 个 Excel 批量导入组件收口至 960px `<ExcelImportModal>`；统一优迈原料/成品出入库与西尼材料表格紧凑密度、`<StatusPill>` 语义胶囊及暗色斑马纹 `zebraRowClassName`，并清理西尼材料移动端任意圆角與重阴影。
  - `machine-runtime`（1 页）：移除外层重复 `p-4` 与 3 处 `<Card>` 嵌套，改用 `<FilterBar>` 与 B 类上下分栏轻量标题头，并为汇总表与明细表补齐 `<TableState>`、`<TableEmpty>` 与暗色斑马纹。
  - `access-management`（1 页 3 标签页）：移除外层重复 `p-4`，将 `@ant-design/icons` 统一替换为 `@heroicons/react/16/solid`，将 `gray-*` 灰阶统一为 `slate-*`（含暗色对偶），筛选区接入 `<FilterBar>`，状态与端标识统一为 `<StatusPill>`。
  - `attendance`（2 页）：移除外层 `p-4` 与 `rounded-2xl` 任意阴影套娃卡片，接入 `<FilterBar>`、`<TableState>`、`<TableEmpty>`、`<FormErrorAlert>` 与暗色斑马纹；将 `AttendanceStats` 的 `message.useMessage()` 改为 `App.useApp()`，手写班次与迟到/早退彩色胶囊统一为 `<StatusPill>`，导入弹窗对齐 960px 档。
  - `tooling-fixture`（2 个管理端页）：`FixtureDataView` 与 `FixtureRecordsPage` 移除外层 `p-4 md:p-6` 与 `<Card>` 套娃，接入 `<FilterBar>`、`<TableState>`、`<StatusPill>` 与暗色斑马纹；表单弹窗对齐 720px 档，`ToolingFixtureExcelImport` 接入 `<ExcelImportModal>`。
  - 扩充 `src/ui/uiStyleConventions.vitest.ts` 的 `GUARDED_DIRS`，将上述 7 个业务域共 201 个已达标 `.tsx` 文件纳入自动化防回退守卫（3 个归属 Phase 4-B 的公开扫码页显式登记待 P4-B 迁移后移除豁免）。
- **验证**：`bunx eslint --fix`、`bun run lint`（0 error）、`bun run typecheck`、`bun run build`、`bun run check:bundle`（主包 gzip 33.5 KB）及 `bun run test`（38 项脚本测试、238 个 Vitest 文件、1359 个用例，含 202 项 UI 风格守卫测试）全部通过。

## 2026-11-19

- **类别**：新建
- **范围**：`supabase/migrations/20261119140000_create_workshop_misc_materials.sql`、`src/services/{database.types,workshopMiscMaterialsSearchFields,apiWorkshopMiscMaterialsData,apiWorkshopMiscMaterialsInventory,apiWorkshopMiscMaterialsStock,apiWorkshopMiscMaterialsReport}.ts`、`src/utils/workshopMiscMaterialsExcel.ts`、`src/features/workshop-misc-materials/`、`src/routes/{lazyPages,modules/inventoryRoutes,router,routeLabels,pagePermissionRoutes}.ts*`、`src/config/permissionRegistry.ts`、`src/ui/{mainMenuItems,MainMenu.vitest,uiStyleConventions.vitest}.*`、`src/features/lazyDocumentModules.vitest.ts`、`src/pages/dashboardChangelog.ts`、`.github/instructions/project-feature-map.instructions.md`
- **摘要**：新增「车间杂项材料库存」模块（PC 端材料资料、材料入库、材料出库、材料库存、月度报表）。
  - 新建 5 张数据库表（`workshop_misc_materials_data`、`workshop_misc_materials_inventory`、`workshop_misc_materials_stock_in`、`workshop_misc_materials_stock_out`、`workshop_misc_materials_inventory_adjustments`）、同事务库存同步与调整审计触发器、RLS 权限策略、历史类别联想 RPC（`get_workshop_misc_materials_categories`）及支持按「合计 / 原材料 / 半成品 / 成品」倒推结存的月度报表 RPC（`get_workshop_misc_materials_monthly_report`）；型号必填，以「型号 + 客户型号 + 规格 + 类别」组合唯一，合计由数据库自动计算。
  - 落地 5 个 PC 页面与资料详情抽屉（支持历史类别联想、单笔同时登记原材料/半成品/成品数量、直接调数与流水追溯），接入新版工业风设计规范与 `uiStyleConventions.vitest.ts` 自动化守卫，并修复空表头固定列与长宽比不同步导致的列标题轻微遮挡问题。
  - 实现材料资料、材料库存、月度报表 Excel 按型号开头（取第一个 `-` 含横杠如 `196-`、`267-`，不含横杠归入「其他」）拆分多工作表导出，每表独立编号并附本组小计行。
- **验证**：`bun run db:push:dry-run`、远端 `db:push` 迁移后 `bun run db:types` 及只读 `db:query` 核验表/函数/RLS/权限通过；`bunx antd lint src/features/workshop-misc-materials --format json`（0 issues）、`bun run lint`（0 error）、`bun run typecheck`、`bun run build`、`bun run check:bundle`（主包 gzip 33.4 KB）及 `bun run test`（38 项脚本测试、238 个 Vitest 文件、1210 个用例）全部通过；使用 Chrome DevTools MCP 核验 5 个页面及亮/暗色界面、表单校验与权限管理模块注册。

## 2026-11-19

- **类别**：变更
- **范围**：`src/App.tsx`、`src/ui/{tableStyles,filterBarTokens,FilterBar,ExcelImportModal,PublicQrPageShell,AddButton,EditButton,DeleteButton,ImportButton,DownloadTemplateButton,TableState,AppErrorView,SelectedSummaryBar,AppLogo,AppLayout,AppHeader}.*`、`src/ui/uiStyleConventions.vitest.ts`、`src/ui/CLAUDE.md`、`src/pages/dashboardChangelog.ts`、`todolist.md`
- **摘要**：完成前端界面风格统一 Phase 1（全局 Token、共享按钮层级与核心 UI 抽象）。
  - 统一 `src/App.tsx` 的 `TABLE_TOKENS` 标准紧凑密度（`13px / 6px / 10px`，`small` 保留 `12px / 4px / 6px` 供极密场景降级），并新增 `src/ui/tableStyles.ts` 提供暗色兼容斑马纹与报表汇总行样式。
  - 升级共享工具栏按钮主次层级：`AddButton` 默认改为品牌主色 `type="primary"`（保留 `variant="text"`）；`DeleteButton` 改用语义 `danger`；`EditButton`、`ImportButton`、`DownloadTemplateButton` 去除硬编码彩色图标类，与 `ExportButton`、`PrintButton` 统一视觉语义。
  - 清理共享基建异味：`TableState` 与 `AppErrorView` 移除 `@ant-design/icons` 并收敛为克制风格；`SelectedSummaryBar` 与 `AppLogo` 移除任意重阴影/渐变并对齐品牌主色；`AppLayout` 移除 `message.useMessage()` 改用 `App.useApp()`；`AppHeader` 统一为 `@heroicons/react/16/solid`。
  - 新增 3 个高复用共享壳组件及单测：`FilterBar`（含 `filterBarTokens.ts`）、`ExcelImportModal`（960px 统一导入弹窗）、`PublicQrPageShell`（免登录公开二维码页统一壳），并将全部 7 个新达标共享 UI 组件加入 `uiStyleConventions.vitest.ts` 防回退守卫。
- **验证**：`bunx eslint --fix`、`bun run lint`（0 error）、`bun run typecheck`、`bun run build`、`bun run check:bundle`（主包 gzip 32.7 KB）及 `bun run test`（38 项脚本测试、231 个 Vitest 文件、1152 个用例）全部通过。

## 2026-11-19

- **类别**：文档
- **范围**：`docs/前端页面风格规范与设计指南.md`、`docs/前端交互与反馈规范.md`、`docs/UI设计调研与改版指南.md`、`docs/UI改版-逐页问题分析与改进方案.md`、`AGENTS.md`、`src/ui/CLAUDE.md`、`todolist.md`、`scripts/engineering-guards.vitest.ts`、`src/ui/uiStyleConventions.vitest.ts`
- **摘要**：完成前端界面风格统一 Phase 0（规范收口与自动化守卫建基）。
  - 新增唯一权威视觉与布局文档 `docs/前端页面风格规范与设计指南.md`，确立极简扁平单层、统一微呼吸紧凑表格密度、工具栏主次分层及全端（含移动端与公开二维码页）暗色同权标准。
  - 消除 `docs/前端交互与反馈规范.md` 中与现状冲突的卡片/工具栏/表格密度/进度条目，将两份早期调研文档标注为历史归档，并在 `AGENTS.md`、`src/ui/CLAUDE.md` 与 `scripts/engineering-guards.vitest.ts` 接入新规范入口。
  - 重置 `todolist.md` 为覆盖全站 83 个路由页面的 Phase 0–Phase 5 分阶段任务清单（补齐 `jintan` 与 `syney-materials` 等遗漏域）。
  - 新增渐进式风格守卫测试 `src/ui/uiStyleConventions.vitest.ts`，锁定文档收口状态及首批 29 个已达标基线文件的视觉红线，供后续阶段逐步扩面。
- **验证**：`bunx eslint --fix`、`bun run lint`、`bun run typecheck` 通过；`bun run test` 全量通过（38 项脚本测试、226 个 Vitest 文件、1133 个用例，含新增 30 项风格守卫测试与 14 项工程守卫测试）。

## 2026-11-18

- **类别**：变更
- **范围**：Codex 项目配置、MCP 文档、工程守卫测试
- **摘要**：删除仓库内的 Codex 配置，让使用者自行选择模型、推理强度和 MCP 工具。同步更新文档和原先要求该文件存在的测试。
- **验证**：`bun run lint` 和 14 项工程守卫测试通过。已确认项目配置文件移除，并解析其余两份 MCP 配置，核对 Context7 和 Chrome DevTools 注册。

## 2026-11-18

- **类别**：变更
- **范围**：AI 开发规则、Copilot 数据库保护、CI 更新日志检查
- **摘要**：六种代码代理共用仓库规则，验证按影响范围执行。更新任务模板和技能引用，修正 Copilot hook 的配置与拒绝响应。CI 检查新增的根日志记录，首页只记录业务用户可感知的变化。
- **验证**：ESLint、`bun run test`、`bun run build`、`bun run check:bundle` 与新增文档链接检查通过。Codex 已核对启动上下文，OpenCode 新会话已确认规则。其余客户端完成静态入口检查。

## 2026-11-18

- **类别**：文档
- **范围**：首页更新日志
- **摘要**：根据上线确认，在 11 月 17 日的优迈成品出库更新中补记快捷入库、库存调整和查看调整记录，并写明页面入口。
- **验证**：`bunx eslint --fix src/pages/dashboardChangelog.ts`、`bun lint`、首页回归测试、`bun run build` 和 `git diff --check` 通过。使用 Chrome DevTools 确认文案展示在首页 11 月 17 日条目下。

## 2026-11-18

- **类别**：变更
- **范围**：首页、首页更新日志、仓库开发规则
- **摘要**：首页改为按日期倒序展示 2026 年 11 月 1 日起的更新，用简明中文说明业务变化。移除旧统计卡片及专用数据查询，沿用首页入口和访问权限。在 `AGENTS.md` 与 `.github/copilot-instructions.md` 中要求每次代码变更同步更新首页日志，并在最终汇报中确认。
- **验证**：已执行 `bunx eslint --fix`，`bun lint`、`bun run build`、`bunx antd lint` 和 `git diff --check` 通过。`bun run test` 重跑通过（38 项脚本测试、224 个 Vitest 文件、1084 个用例），首轮超时的西尼打包测试也通过了单独复核。GPT in Chrome 扩展当前不可用，使用 Chrome DevTools 和已有管理员会话检查日期倒序、桌面和 390px 窄屏布局、滚动、深色模式及旧统计请求。管理员从根路径进入首页，独立访客会话访问首页时跳转登录。

## 2026-11-17

- **类别**：变更
- **范围**：`src/features/youmai/FinishedGoodsStockOut/YoumaiFinishedGoodsStockOutTable.tsx`
- **摘要**：将优迈成品出库表格的「最终库存」列调整至右侧并与「库存/入库」操作列相邻固定（`fixed: 'right'`），无需横向滚动即可直接查看最终库存。
- **验证**：`bunx eslint --fix`、`bun lint`、`bunx antd lint`、`bun run typecheck`、`bun run test` 与 `bun run build` 通过；未在浏览器实操检查窄屏滚动效果。

## 2026-11-17

- **类别**：变更
- **范围**：`supabase/migrations/20261117164500_add_youmai_finished_goods_inventory_adjustments.sql`、`src/services/{apiYoumaiFinishedGoodsInventoryAdjustments,apiYoumaiFinishedGoodsInventory,apiYoumaiFinishedGoodsStockIn,apiYoumaiFinishedGoodsStockOut}.ts`、`src/services/apiYoumaiFinishedGoodsInventory.vitest.ts`、`src/features/youmai/{permissions,queryKeys}.ts`、`src/features/youmai/FinishedGoodsInventory/useYoumaiFinishedGoodsInventory.ts`、`src/features/youmai/FinishedGoodsStockIn/YoumaiFinishedGoodsStockInForm.tsx`、`src/features/youmai/FinishedGoodsStockOut/*`
- **摘要**：参考金檀木业详情抽屉与库存调整流水模式，为优迈成品出库新增货品库存概览、快捷入库、直接库存调整与流水查看功能。
  - 新增数据库 migration `20261117164500_add_youmai_finished_goods_inventory_adjustments.sql`：创建 `youmai_finished_goods_inventory_adjustments` 调整流水表（`numeric(12, 3)` 精度、操作人快照、只读 RLS），并通过 `pg_trigger_depth() > 1` 保护的 `AFTER UPDATE OF current_stock` 触发器仅记录直接修改库存的变更（不重复记录出入库审核触发器改动）；同时补充 `youmai_finished_goods_inventory` 面向成品入/出库页面的只读 `SELECT` RLS。
  - 优迈成品出库表格右侧固定新增「库存/入库 → 查看」列，点击打开 `YoumaiFinishedGoodsStockDetailDrawer` 抽屉展示货品信息、4 项库存指标（待入库/现有库存/待出库/最终库存）及「入库记录」「出库记录」「调整记录」三个分页页签；抽屉内支持锁定当前货品「新建入库」（可选待审核/已审核）与「调整库存」（`adjustYoumaiFinishedGoodsInventory` 仅更新 `current_stock` 与 `remarks` 并联动刷新库存及出库列表最终库存）。
- **验证**：`bun run db:push:dry-run` 预演通过（正式 `bun run db:push` 因项目危险 SQL 三次交互确认保护需用户本人终端执行，待推送后执行 `bun run db:types`）；`bun lint`、`bun run typecheck`、`bun run test`、`bun run build` 与 `bunx antd lint` 通过（详见最终验证结果）。

## 2026-11-17

- **类别**：文档
- **范围**：`.github/copilot-instructions.md`、`.github/prompts/task-exec.prompt.md`、`AGENTS.md`
- **摘要**：调整 AI 助手需求澄清与 Plan 阶段交互规则，明确在需求不明确、存在多方案权衡或处于 Plan 模式且关键决策未对齐时，必须立即暂停并优先调用交互式选择题工具（`ask_question` / `AskUserQuestion`）让用户当场选择，避免先跑完一轮或写完完整方案后再在回复末尾用纯文本追问。
- **验证**：`git diff --check` 与 `git diff` 跨文件一致性检查通过；已同步检查 `.claude/DEVELOPMENT_WORKFLOW.md` 与其余 `.github/prompts/*.prompt.md`，无需额外改动。仅修改规则文档，未重复运行应用测试或构建。

## 2026-11-17

- **类别**：变更
- **范围**：`supabase/migrations/20261117153500_add_youmai_finished_goods_stock_out_contract_no.sql`、`server/youmaiPurchaseOrderServer.ts`、`supabase/functions/fetch-youmai-purchase-order/index.ts`、`src/services/{apiYoumaiFinishedGoodsStockOut,database.types}.ts`、`src/utils/{youmaiFinishedGoodsStockOutExcel,youmaiFinishedGoodsStockOutExport}.ts`、`src/features/youmai/FinishedGoodsStockOut/*`、`src/services/youmaiPurchaseOrderHttp.vitest.ts`、`src/utils/youmaiFinishedGoodsStockOutExcel.vitest.ts`
- **摘要**：优迈成品出库模块新增独立「合同号」（`contract_no`）字段，打通 SRM 获取订单、Excel 导入导出及列表/搜索/表单全链路。
  - 数据库 `youmai_finished_goods_stock_out` 新增 `contract_no text not null default ''`（已有 807 条历史数据默认为空字符串），并将 `contract_no` 纳入已审核锁定触发器 `validate_youmai_finished_goods_stock_out_edit_rules` 校验。
  - 优迈 SRM 采购订单代理（`server/youmaiPurchaseOrderServer.ts`）与备用 Edge Function（`fetch-youmai-purchase-order`）从明细 `contractNumber` 提取 `contract_no`，并不再在 `remarks` 中重复拼接 `合同号：...`。
  - 列表页新增「合同号」列（支持排序、列筛选、URL 参数联动搜索）、新建/编辑弹窗增加「合同号」输入框（已审核锁定）、Excel 导入支持可选「合同号」列并兼容无该列的旧模板、导入预览与 Excel 导出同步新增「合同号」列并顺移数值列格式索引。
- **验证**：`bun run db:push` 已由用户确认执行，`bun run db:types` 重新生成类型，`bun run db:query` 只读核验 807 条现有记录 `contract_no` 均为空字符串；杭州阿里云 FC `youmai-purchase-order`（`7.93 KB`，2026-11-17 16:09:51）与备用 Supabase Edge Function `fetch-youmai-purchase-order` 均已完成部署；`bun lint`、`bun run typecheck`、`bun run test` 与 `bun run build` 全部通过（未在浏览器端对已登录账号页面实操点击导入真实 SRM 订单）。

## 2026-11-17

- **类别**：变更
- **范围**：`src/utils/orderStatusDashboardExcel.ts`、`src/utils/orderStatusDashboardExcel.vitest.ts`
- **摘要**：重设计订单现状当前页 Excel 导出样式。新增第 1–2 行报表主标题（「订单现状生产进度报表」）与导出元信息栏（当前页记录区间及导出时间）；去掉高饱和亮宝蓝表头与冰蓝斑马纹，改用极简浅色商务配色（表头 `#EEF2F6` + 深炭字 `#0F172A` + 底部 `#334155` 分隔线，斑马纹 `#FFFFFF` / `#F8FAFC`，汇总行 `#F1F5F9` 双中粗边框）；为左对齐文本列增加 `indent: 1` 留白与均衡列宽，弱化零值 `-`（`#94A3B8`），为负库存增加淡红底加粗红字提示，为生产状态（正常/预警/延期）及订单状态补充语义色区分。保持原有 3 参导出签名与全部汇总口径不变；经检查 `xlsx-js-style` 序列化层会忽略 `!freeze` 属性，未写入无效冻结配置。
- **验证**：改动文件已执行 `bunx eslint --fix`；`bun lint`（0 error）、`bun run typecheck`、`bun run test`、`bun run build` 与 `bun run check:bundle` 全部通过；生成真实 `.xlsx` 样本校验合并单元格、样式、数值格式与千分位汇总结果。

## 2026-11-17

- **类别**：文档
- **范围**：`AGENTS.md`、`.github/copilot-instructions.md`
- **摘要**：记录项目浏览器测试默认使用 GPT in Chrome 扩展，复用可用的 Chrome 登录态；明确连接不可用时的恢复与替代工具说明要求，单元测试、类型检查和构建不能替代浏览器测试。
- **验证**：`git diff --check`、规则关键字及跨文档一致性检查通过；已检查 README、相关 prompt 和开发流程摘要，无需同步修改。仅调整文档，未重复运行应用测试或构建。

## 2026-11-17

- **类别**：变更
- **范围**：`src/utils/orderStatusDashboardExcel.ts`、`src/utils/orderStatusDashboardExcel.vitest.ts`
- **摘要**：重设计订单现状当前页 Excel 导出样式。新增第 1–2 行报表主标题（「订单现状生产进度报表」）与导出元信息栏（当前页记录区间及导出时间）；去掉高饱和亮宝蓝表头与冰蓝斑马纹，改用极简浅色商务配色（表头 `#EEF2F6` + 深炭字 `#0F172A` + 底部 `#334155` 分隔线，斑马纹 `#FFFFFF` / `#F8FAFC`，汇总行 `#F1F5F9` 双中粗边框）；为左对齐文本列增加 `indent: 1` 留白与均衡列宽，弱化零值 `-`（`#94A3B8`），为负库存增加淡红底加粗红字提示，为生产状态（正常/预警/延期）及订单状态补充语义色区分。保持原有 3 参导出签名与全部汇总口径不变；经检查 `xlsx-js-style` 序列化层会忽略 `!freeze` 属性，未写入无效冻结配置。
- **验证**：改动文件已执行 `bunx eslint --fix`；`bun lint`（0 error）、`bun run typecheck`、`bun run test`、`bun run build` 与 `bun run check:bundle` 全部通过；生成真实 `.xlsx` 样本校验合并单元格、样式、数值格式与千分位汇总结果。

## 2026-11-17

- **类别**：修复 / 变更
- **范围**：订单现状页、当前页 Excel 导出、表格筛选与工序列排序、相关测试
- **摘要**：导出改为仅包含当前页经列头筛选、排序后的订单，保留页面序号，点击时固定数据快照，不再额外查询全部订单；复用前端汇总口径，追加数量合计、比率平均值、返工计数和生产状态计数。统一页面与导出的工序列顺序，精切仅出现一次；导出应用蓝白表头、斑马行、加粗汇总、中文字体、列宽与换行、千分位数值及负库存红字。按钮改为“导出当前页”，空结果和加载期间禁用，保留管理员权限和按需加载。
- **验证**：改动文件已执行 `bunx eslint --fix`；最终 `bun lint`（0 error）、`bun run test`（38 项 Node 脚本测试、220 个 Vitest 测试文件、1076 个用例）、`bun run build`（含 TypeScript 编译）、`bunx antd lint src/features/workshop/OrderStatusDashboard --format json`（0 issue）均通过，`git diff --check` 通过。新增 13 项用例覆盖当前页导出、第二页编号、排序与列头筛选、刷新、重置、空结果、权限、数据快照、异常重试、汇总及样式；生成真实 XLSX 并在本机表格应用中打开、导出预览，核对订单数量 27,700、库存 8,820、正常 1 / 预警 1 / 延期 3、负库存红字及百分比一位小数显示。保留现有 Vite 原生配置加载器关于导入缺少扩展名的警告。

## 2026-11-15

- **类别**：变更
- **范围**：本地 T5 自动化原型目录、`.gitignore`、`CHANGELOG.MD`，以及订单现状页既有改动的提交整理
- **摘要**：从项目移除整个 T5 自动化原型（脚本、说明、虚拟环境和截图输出）、专用忽略规则与尚未提交的原型新增记录；递归永久删除被自动审批拦截，原型目录移至系统临时目录保留备份。保留无关的材料牌号、工具规格和任务编号。提交同时纳入订单现状页删除 KPI 看板、增加底部固定汇总行的完整既有改动和测试；本地 `.claude/launch.json` 不纳入提交。
- **验证**：改动的 TS/TSX 文件已执行 `bunx eslint --fix`；同步远端前后均复跑 `bun lint`、`bun run test` 和 `bun run build`，全部通过（lint 0 error，构建含 TypeScript 编译）。最终同步版本通过 38 项 Node 脚本测试、216 个 Vitest 测试文件、1063 个用例。项目原型目录已不存在，提交版本自动化关键字扫描无残留（更新日志清理说明除外），`git diff --cached --check` 通过；本次未新增浏览器人工回归。构建保留现有 Vite 原生配置加载器关于导入缺少扩展名的警告。

## 2026-11-13

- **类别**：变更
- **范围**：`src/features/workshop/OrderStatusDashboard/{index.tsx,OrderStatusDashboardHeader.tsx,dashboardColumns.tsx,dashboardUtils.ts,dashboardSummary.tsx(新)}`，删除 `OrderStatusKpiGrid.tsx`
- **摘要**：订单现状页去掉顶部 KPI 看板（订单总数、生产明细、平均完工率、平均成品率、物料转移 5 张卡片和生产状态分布条），同时去掉页头的「收起看板/展开看板」按钮。表格新增汇总行，固定在表格底部（`Table.Summary fixed="bottom"`，按用户要求由最初的置顶改为放在最下面），纵向滚动时不动。汇总行只统计当前页显示的行，随列头筛选实时变化，不另发请求。汇总方式：订单数量、挤压、精切、各岗位列、物料转移数量、库存求和（库存为负标红）；成品率、完工率取非空值平均；返工返修按状态累加；生产状态显示正常/预警/延期各几单。项目号及其他文本列不汇总，序号列显示「汇总」。服务层 `kpis` 字段和 RPC 未改。
- **验证**：`bun lint` 0 error，`bun run typecheck` 通过；`bun run test` 215 个文件、1061 个用例通过（新增 `buildDashboardSummary` 求和/平均/计数/空数据用例，以及汇总行渲染在表体下方、项目号列为空、无数据不渲染的用例）。Claude in Chrome（本地 dev server，用户本人登录的管理员账号，型号 03-43 共 3 单）：看板和「收起看板」按钮已消失；汇总行在表格最下面，订单数量 238、切割 252、CNC 237、库存 92、成品率 98.2%、完工率 65.4%、物料转移 143、延期 3，与逐行手算一致；横向滚到最右时库存、生产状态固定列与表头对齐；暗色模式底色正常；汇总行实测高 31px，表格高度计算按此预留。控制台只有原有的 antd 弃用警告和 `syncPermissionRegistry` 权限报错，与本次无关。未在浏览器里试列头筛选后汇总是否变化（由单元测试覆盖），也未看多页数据时的效果。

## 2026-11-10

- **类别**：修复
- **范围**：`src/test/setup.ts`、`src/test/rtlCleanup.test.tsx`（新）
- **摘要**：修复 CI `verify`（`bun run test:coverage`）偶发失败：用例全过，但 Vitest 报 1 个 unhandled error `ReferenceError: window is not defined`，堆栈指向 `src/ui/AppLayout.tsx` 切页后 150ms 的 `setTimeout` 回调里的 `setIsNavigating(false)`（如 run 42766302551）。根因：项目未开启 Vitest `globals`，Testing Library 检测不到全局 `afterEach`，从未自动执行 `cleanup()`，所有测试渲染的组件都一直挂载到测试文件结束。`AppLayout.test.tsx` 第二个用例最后一次 rerender 切到新路由，启动的 150ms 定时器没有被卸载清理；若 jsdom 环境销毁后 worker 进程还没退出，定时器触发并访问 `window` 即报错，是否出现取决于 CI 机器上的时序，所以时好时坏。修复：在全局测试 setup 里注册 `afterEach(cleanup)`，每个用例结束后卸载组件、执行 effect 清理（含 `clearTimeout`）；新增守卫用例确认上一个用例渲染的组件已被卸载。没有关闭 Vitest 的 unhandled error 检查，也没有给 CI 加重试。
- **验证**：守卫用例在恢复原 setup 时失败、修复后通过；`bunx vitest run src/ui/AppLayout.test.tsx` 连续 20 次全部通过、无 unhandled error；以 CI 占位环境变量执行 `bun run test:coverage` 215 个文件、1059 个用例通过，无 unhandled error，退出码 0；`bun lint` 0 error，`bun run typecheck` 通过。未覆盖：原问题在本地 Windows 上无法稳定复现（单文件运行时 worker 在定时器触发前就退出），修复效果最终以 CI 多次运行为准。

## 2026-11-10

- **类别**：新建
- **范围**：`src/features/syney-materials/Mobile/`（新）、`src/features/syney-materials/{StockIn,StockOut,Inventory}/index.tsx`、`src/features/syney-materials/Inventory/SyneyMaterialsInventoryPcPage.tsx`（由原 `Inventory/index.tsx` 改名）、`src/features/production-order/MobileScanHubPage.tsx`、`src/services/apiSyneyMaterials{Stock,Inventory}.ts`、`src/services/syneyMaterialsSearchFields.ts`、`src/features/syney-materials/queryKeys.ts`、`user_permission_overrides`（生产数据）
- **摘要**：员工端 H5「扫码」页新增「西尼材料」分组（材料入库 / 材料出库 / 查库存），按 `page:syney-materials-*` 权限逐个显示。员工侧角色打开这三个路由时显示手机版页面，其他角色仍是 PC 页面：一个搜索框同时搜品名和规格，卡片列表 +「加载更多」，底部固定「新增入库 / 新增出库」；新增在底部弹层里完成，材料从底部列表选，数量用数字键盘和大号 −/+，出库超库存时直接提示并禁用提交；点记录可改备注或删除（二次确认，提示库存回退）；查库存只读，点材料看最近入库 / 出库，并可直接带入该材料入库 / 出库。资料维护、月报、Excel 不放到手机端。服务层 `getSyneyMaterialsStockList` / `getSyneyMaterialsInventoryList` 增加可选 `keyword`（品名或规格模糊匹配），PC 页面不传，查询键不变。只给 test1（`test1@ydly.cn`）加了 3 条个人权限覆盖（材料入库、出库、库存），未改员工角色。
- **验证**：`bun lint` 0 error，`bun run typecheck`、`bun run build`、`bun run check:bundle` 通过；`bun run test` 214 个文件、1057 个用例通过（新增：单关键词 or 条件与特殊字符过滤；扫码页按权限显示西尼材料入口及跳转；录入弹层选材料、出库超库存禁用提交、−/+ 步进、带入材料锁定与提交参数、入库不受库存限制；员工/班组长显示手机版、管理员/仓库管理员显示 PC 版）。test1 的 3 条权限覆盖已写入并读回确认（均为 enabled=true）。Claude in Chrome（本地 dev server，用户本人登录 test1）：扫码页显示西尼材料三个入口；查库存列表、按规格「1525」搜索命中 243-xxx 行（请求为 `or=(material_name.ilike…,specification.ilike…)`）；点材料打开底部抽屉，库存 0 时出库按钮禁用；从抽屉打开入库弹层，材料锁定、显示当前库存与单位；材料出库页底部固定「新增出库」，底部列表选库存为 0 的材料后提示「库存不足，当前库存 0 块」并禁用提交；控制台无报错。未覆盖：窗口无法缩到手机宽度（浏览器窗口为最大化），在桌面宽度下查看（页面本身限制在手机宽度的居中列）；未实际提交入库/出库、未改备注或删除记录（由单元测试覆盖）。

## 2026-11-10

- **类别**：新建
- **范围**：`supabase/migrations/20261110090000_create_syney_materials.sql`、`src/services/apiSyneyMaterials{Data,Inventory,Stock,Report}.ts`、`src/services/syneyMaterialsSearchFields.ts`、`src/utils/syneyMaterialsExcel.ts`、`src/features/syney-materials/`（新）、`src/routes/{lazyPages,pagePermissionRoutes,routeLabels,router}.ts(x)`、`src/routes/modules/inventoryRoutes.ts`、`src/ui/mainMenuItems.tsx`、`src/config/permissionRegistry.ts`、`src/services/database.types.ts`（重新生成）
- **摘要**：新增一级菜单「西尼材料库存」，含材料资料、材料入库、材料出库、材料库存、月度报表 5 个页面，功能和界面照搬金檀木业型材模块，字段为品名、规格、单位、数量（整数）、备注。资料按“品名 + 规格”判重，新建资料时数据库自动生成 0 库存行，改品名/规格/单位同步到库存；入库/出库在同一事务里加减库存，出库超库存被拒绝，记录只允许改备注，删除记录回退库存；直接改库存（库存页编辑、Excel 导入、详情抽屉调整）由触发器写调整流水。资料页支持新建、编辑、复制新增、删除、Excel 导入导出和详情抽屉（快捷入库/出库/调整库存，入库/出库/调整记录）；库存页支持改数、Excel 导入导出（按品名+规格匹配）；月度报表按月显示上月结余、本月入库/出库/调整、月末结存和合计，可导出。新增 6 个权限（`nav:syney-materials` + 5 个 `page:syney-materials-*`），各表按对应页面权限做 RLS。相对型材模块的差异：资料→库存同步函数改为 `security definer`，只有资料权限也能新建资料；详情抽屉的快捷入库/出库按入库/出库权限判断（型材按资料权限判断，与数据库检查不一致）；提示文案统一用 `feedbackText` + `getUserErrorMessage`；入库/出库共用一套页面、表单和服务，按方向区分。
- **验证**：迁移由用户本人在终端执行 `bun run db:push`，之后 `db:push:dry-run` 显示远端无待推送迁移，`bun run db:types` 只新增了 syney_materials 相关类型（+219 行，无删除）。`bun lint` 0 error，`bun run typecheck`、`bun run build`、`bun run check:bundle` 通过；`bun run test` 210 个文件、1043 个用例通过（新增出入库服务、Excel 解析与月报合计、出库超库存校验、资料页增删改与复制新增、月报页加载与导出、query key、菜单分组、Excel 按需加载用例）。生产库回滚事务验证：新建资料自动建 0 库存行，入库 5、出库 2 后库存 3，直接改为 8 只写 1 条调整流水（差额 5，出入库不写流水），改规格/单位后库存行同步、历史入库快照不变；超量出库报“当前库存不足，无法出库”，改入库数量报“入库记录仅允许修改备注”，同品名同规格资料被唯一约束拒绝；事后确认无测试数据残留；6 条权限、11 条 RLS 策略、5 张表开启 RLS。Claude in Chrome（用户本地 dev server，管理员账号）只读检查：菜单分组与 5 个页面、表格列、空状态、新建资料和新建出库弹窗（未保存），月报 RPC 正常返回空结果。未覆盖：删除出入库记录回退库存（`db:query` 守卫拦截 DELETE，只由触发器代码和单元测试覆盖）；生产库暂无数据，页面上的保存、详情抽屉、Excel 下载与导入未实际操作；非管理员账号的 RLS 未在浏览器中验证。控制台仍有已知的 `syncPermissionRegistry` 权限报错，与本次无关。

## 2026-11-09

- **类别**：变更
- **范围**：`src/services/jintanSearchFields.ts`（新）、`src/services/apiJintan{Parts,Profiles,Materials}{Data,Inventory,StockIn,StockOut}.ts`、`src/features/jintan/JintanFieldSearch.tsx`（新）、`src/features/jintan/queryKeys.ts`、`src/features/jintan/*/index.tsx`、`*/*Search.tsx`、`*/use*.ts`
- **摘要**：金檀木业 12 个列表页（配件/型材/原材料 × 资料/库存/入库/出库）的筛选栏，从一个模糊关键词框改为每个字段一个输入框，可同时组合筛选（框内模糊匹配，框之间同时满足）。配件：名称、规格、颜色、材质、采购厂家；型材：型号、名称、规格、颜色、材质；原材料：型号、名称、规格、材质。类型筛选、配件库存的库存状态筛选不变。筛选写入 URL（`name`/`model`/`specification`/`color`/`material`/`supplier`，旧的 `keyword` 参数会被忽略并在下次搜索时清除），刷新后回填；导出和配件库存状态统计跟随同样的条件。查询改用逐列 `ilike` 并转义 `%`、`_`。入库/出库表单里的库存下拉和公开扫码出库页仍用原来的单关键词搜索，未改动。12 个搜索组件改为共用 `JintanFieldSearch`。
- **验证**：`bun lint` 0 error，`bun run typecheck` 通过；`bun run test -- src/services src/features/jintan` 83 个文件、473 个用例通过（新增 `jintanSearchFields.vitest.ts`：逐字段 ilike、按域映射列、通配符转义、URL 读写与归一化；更新库存状态统计 key 用例）。Claude in Chrome 只读检查（用户本地 dev server）：配件资料页填名称“转角”+颜色“灰”回车，URL 带 `name`/`color`，结果 3 条且都满足两个条件；带参数刷新后输入框回填；重置清空。配件库存同条件 3 条，状态统计随筛选变为“未设置 3”，点状态标签后名称/颜色条件保留。型材入库 `model=YDG222&specification=3250` 返回 2 条；原材料出库页显示型号/名称/规格/材质 4 个框。控制台只有已知的 `syncPermissionRegistry` 权限报错，与本次无关。未覆盖：Excel 导出未在浏览器实际下载（导出与列表共用同一个筛选函数）；其余 8 个页面只经类型检查和代码路径一致性确认，未逐页打开；未跑 `bun run build`。

## 2026-11-09

- **类别**：新建
- **范围**：`supabase/migrations/20261109090000_add_jintan_color.sql`、`src/services/apiJintan{Parts,Profiles}*`、`src/services/apiJintanMonthlyReport.ts`、`src/services/jintanColor.ts`、`src/features/jintan/{Parts,Profiles}*`、`src/features/jintan/MonthlyReport`、`src/utils/jintan{Parts,Profiles}*Excel.ts`、`src/utils/jintanMonthlyReportExcel.ts`
- **摘要**：金檀配件、型材增加颜色字段 `color`（自由文本、选填，默认空字符串，已有数据为空）。判重改为“类型+(型号)+名称+规格+颜色”，同名同规格不同颜色是两种物料，资料、库存、出入库分开记账。库存、入库、出库保存颜色快照，调整流水新增 `item_color` 快照，月度报表函数新增返回列 `item_color`（素材为空）。资料表单可填颜色；资料、库存、入库、出库、月报表格和详情抽屉显示颜色，入库/出库和公开扫码出库页的库存下拉与选中摘要带颜色；关键字搜索覆盖颜色。资料和库存 Excel 模板在“类型”后增加选填的“颜色”列，旧模板仍可导入，库存导入按颜色匹配库存行；导出和月报导出增加“颜色”列。素材不变。
- **验证**：迁移由用户本人在终端执行 `bun run db:push`，之后 `db:push:dry-run` 显示远端无待推送迁移，`bun run db:types` 已更新 `database.types.ts`（仅新增 `color` / `item_color`）。`bun lint` 0 error，`bun run typecheck`、`bun run build`、`bun run check:bundle` 通过；`bun run test` 203 个文件、1004 个用例通过（新增颜色判重、库存导入按颜色匹配、Excel 颜色列和表头校验用例）。生产库配件、型材资料行数与推送前一致（57、78），已有资料颜色全部为空。在回滚事务中验证：同类型名称规格的无色与黑色配件可并存且各有库存行；黑色入库 5、出库 2 后库存 3，出入库快照为黑色；资料改为红色后库存行跟随，直接改库存写入的调整流水 `item_color` 为红色；型材银色/无色并存，入库快照为银色；两条唯一约束已含 `color`，月报函数返回 `item_color`；事后确认无测试数据残留。调整流水由推送前 39 条变为 68 条，新增的是用户账号当天 09:23–09:40 在页面上对配件库存的直接修改，与迁移无关。Claude in Chrome 只读检查：配件资料、配件库存、配件出库、型材入库页有颜色列或颜色搜索提示，型材资料新增弹窗有颜色输入框（未保存），月报配件页签有颜色列且合计行对齐，公开扫码出库页（未登录）下拉正常加载。未覆盖：生产库暂无带颜色的数据，下拉和摘要里的颜色段只由单元测试覆盖；页面新增保存、Excel 下载与导入未在浏览器实际操作（由单元测试和回滚事务覆盖）。控制台仍有一条已知的 `syncPermissionRegistry` 权限报错，与本次无关。

## 2026-11-06

- **类别**：新建
- **范围**：`supabase/migrations/20261106090000_add_jintan_parts_item_type.sql`、`src/services/apiJintanParts*`、`src/features/jintan/Parts*`、`src/features/jintan/MonthlyReport`、`src/utils/jintanParts*Excel.ts`、`src/utils/jintanMonthlyReportExcel.ts`
- **摘要**：金檀配件增加类型字段 `item_type`（A / B），默认 A，已有数据归为 A。判重改为“类型+名称+规格”，A、B 的资料、库存、出入库和安全库存分开。配件资料、库存、入库、出库、详情抽屉和公开扫码出库页显示类型，列表可按类型筛选，导出跟随筛选，库存状态统计也跟随筛选；Excel 模板末尾增加选填的“类型”列，库存导入按类型匹配。月度报表导出拆为配件A、配件B、型材A、型材B、素材A、素材B 6 个工作表，各自合计；页面选了类型时只导出该类型的 3 个工作表，文件名带类型。月报页面的类型筛选扩展到配件页签。
- **验证**：迁移由用户本人在终端执行 `bun run db:push`，之后 `db:push:dry-run` 显示远端无待推送迁移，`bun run db:types` 已更新 `database.types.ts`。`bun lint`、`bun run typecheck`、`bun run build`、`bun run check:bundle`、`bunx antd lint`、`bun audit --production` 通过；`bun run test:coverage` 202 个文件、994 个用例通过（含配件 Excel 类型列、库存导入按类型匹配、资料判重、月报分表和页面导出用例）。生产库配件 4 张表行数与推送前一致（57/57/3/23），全部为 A；调整流水没有类型为空的行。在回滚事务中验证：同名称规格的 A、B 可并存且各有库存行，不传类型默认 A，B 行入库 5、出库 2 后库存为 3，改资料类型后库存快照跟随，调整流水带类型，给 B 设单台数量只影响 B 的状态；同 key 同类型被唯一约束拒绝，类型 C 被 check 约束拒绝；事后确认无测试数据残留。Claude in Chrome 只读检查：配件资料、库存、入库、出库页的类型列，库存页类型筛选和状态统计联动，扫码出库页下拉和选中摘要带类型（未提交），月报各页签筛选。用 2026 年 11 月真实数据在页面内存中生成工作簿（未下载）：6 张表依次为配件A/B、型材A/B、素材A/B，行数 57/0、78/0、65/8，与报表合计 57、78、73 一致；选 B 时只有 3 张。未覆盖：配件没有真实 B 数据；页面新增保存、Excel 文件的实际下载和导入未在浏览器操作（由单元测试和回滚事务覆盖）。

## 2026-11-05

- **类别**：新建
- **范围**：`supabase/migrations/20261105090000_add_jintan_item_type.sql`、`src/services/apiJintan{Materials,Profiles}*`、`src/services/jintanItemType.ts`、`src/features/jintan/{Materials,Profiles}*`、`src/features/jintan/MonthlyReport`、`src/utils/jintan{Materials,Profiles}*Excel.ts`、`src/utils/jintanMonthlyReportExcel.ts`
- **摘要**：金檀素材、型材增加类型字段 `item_type`（A / B），默认 A，已有数据归为 A。判重改为“类型+型号+名称+规格”，同一物料可同时有 A、B 两条，资料、库存和出入库分开记账。库存、入库、出库、调整流水保存类型快照；资料、库存、入库、出库和月度报表显示类型并可按类型筛选（`itemType` URL 参数），资料、库存和月报导出按当前筛选输出。资料和库存 Excel 模板末尾增加选填的“类型”列，留空按 A，旧模板仍可导入；库存导入按类型匹配库存行。资料页、库存页的搜索状态改为只从 URL 读取。配件不变，月报中配件类型为空。
- **验证**：迁移由用户本人在终端执行 `bun run db:push`（命令触发 SQL 安全守卫，需本人确认），之后 `db:push:dry-run` 显示远端无待推送迁移，`bun run db:types` 已更新 `database.types.ts`。`bun lint`、`bun run typecheck`、`bun run build`、`bun run check:bundle` 通过；`bun run test` 202 个文件、984 个用例通过。生产库 8 张表行数与推送前一致（63/63/15/30、78/78/32/51），已有行全部为 A。在回滚事务中验证：同 key 的 A、B 可并存且各有库存行，不传类型默认 A，入库、出库快照和库存增减正确，改资料类型后库存快照跟随，调整流水带类型；同 key 同类型被唯一约束拒绝，类型 C 被 check 约束拒绝；事后确认无测试数据残留。Claude in Chrome 只读检查素材/型材的资料、库存、入库、出库页及月报：类型列、默认 A、筛选、URL 保留、重置、物料下拉和详情抽屉正常。未覆盖：生产库现无 B 数据，月报只验证了函数返回 `item_type`、已有行和筛选 B 时为空，没有看到真实 B 行；页面新增保存、Excel 下载与导入未在浏览器实际操作（由单元测试和回滚事务覆盖）。验证时控制台有一条 `syncPermissionRegistry` 权限报错，本次未改动相关代码，未调查。

## 2026-11-05

- **类别**：修复
- **范围**：线上 Edge Function `fetch-syney-store-report`、`supabase/functions/fetch-syney-store-report/index.ts`
- **摘要**：把线上函数从 2026-05-09 的 v6 更新为带来源白名单、页面权限校验（`page:syney-store-report-list`）和限流（scope `syney-store-report`）的仓库版本，线上现为 v7。
  - 修复预检：`new Response('ok', { status: 204 })` 会抛 `TypeError`，合法来源预检全部 500，改为空响应体，和 `fetch-youmai-purchase-order` 一致。
  - 部署前发现 v6 虽显示 ACTIVE，但所有请求都返回 404（`NOT_FOUND_FUNCTION_BLOB`），重试和指定区域结果相同，原因未查明。因此部署前探测时该函数不可调用；部署后接口恢复服务，只放行有页面权限的用户。
  - 生产影响：`ydlyerp.top` 构建产物已配置 `VITE_SYNEY_STORE_REPORT_API_URL`，入库单请求走杭州 FC，不调用此函数。代码里只有该变量为空时才回退到此函数。
- **验证**：Deno 本地运行修复版：三个合法来源预检 204 且回显来源，非法来源 403，无 token 401，GET 405。线上 v7 实测：无 token 和假 token 返回网关 401，anon key 作为 Bearer 返回函数自身的 401，非法来源 POST 和预检返回 403，三个合法来源预检返回 204 且回显来源。依赖核对：线上 `consume_proxy_rate_limit` 存在且映射 scope，权限键存在；用只读 SQL 按在职员工身份调用线上 `current_user_has_permission`：有权限 4 人（均为 admin），无权限 57 人。`bunx eslint --fix` 无报错，`syneyStoreReportFields`、`proxyDiagnosticSanitization` 测试 7 个用例通过，未跑全量 `bun run test`。未用真实无权限账号或有权限账号实调函数，因此 403（无权限）、限流和 SCM 查询成功路径都没有线上实测；CHANGELOG 记录西尼 SCM 只接受中国 IP，此函数实际查询可能返回 502。

## 2026-11-05

- **类别**：修复
- **范围**：线上 Edge Function `fetch-youmai-purchase-order`、Supabase secret `ALLOWED_ORIGIN`、`supabase/functions/fetch-youmai-purchase-order/index.ts`
- **摘要**：把线上函数从 2026-05-10 的 v1（只校验 JWT 角色）更新为带来源白名单、页面权限校验和限流的仓库版本，函数保留作前端回退通道。
  - 新增 secret `ALLOWED_ORIGIN`，值为 ydlyerp.top、ydlyerp.xyz、wumalu.top 三个 HTTPS 域名。
  - 修复预检：`new Response('ok', { status: 204 })` 会抛 `TypeError`，合法来源预检全部 500，改为空响应体。首次部署的 v3 带有此 bug，修复后重新部署，线上现为 v4。
  - 已知问题：`fetch-syney-store-report` 仓库版本有相同的预检写法，线上仍是 2026-05-09 的 v6，早于权限和限流加固；本次未改动。
- **验证**：线上 v4 实测：无 token 和假 token 返回 401，anon key 作为 Bearer 返回函数自身的 401，非法来源 POST 和预检返回 403，三个合法来源预检返回 204 且回显来源（v3 时为 500）。`bunx eslint --fix` 无报错。权限判定用只读 SQL 模拟在职员工身份：有权限 15 人（admin、viewer、warehouse_admin），无权限 46 人。未用真实无权限账号实调函数，未在浏览器中用已登录账号走通回退通道，未跑 `bun run test`（改动在 Deno 函数内，该测试不覆盖预检）。

## 2026-11-05

- **类别**：新建
- **范围**：`aliyun-fc/youmai-purchase-order/*`、`scripts/package-youmai-purchase-order-fc.mjs`、`server/youmaiPurchaseOrder{FcServer,Http,Errors,Server}.ts`、`server/viteYoumaiPurchaseOrderProxy.ts`、`server/syneyDeliveryOrderHttp.ts`、`api/proxySecurity.ts`、`package.json`、`.env.example`、`src/services/youmaiPurchaseOrderHttp.vitest.ts`
- **摘要**：生产环境获取优迈采购订单时报「优迈 SRM 登录请求超时」，新增杭州阿里云函数作为跳板，部署后配置 `VITE_YOUMAI_PURCHASE_ORDER_API_URL` 即可切换，清空即回退到 Edge Function。
  - Vite 开发代理和函数共用 `createYoumaiPurchaseOrderHandler`，权限、限流校验不变；开发代理改用 `resolveDevProxyEnv` 和同源放行，本地不再需要配置 `ALLOWED_ORIGIN`、`SUPABASE_URL`。
  - 新增 `YoumaiSrmUserError`：超时、无法连接、登录失败、未找到订单、没有可导入明细、账号未配置返回 422 和具体提示；其他上游错误仍只返回通用 502。网络错误只记录错误码。
  - `isSameOriginRequest` 移到 `api/proxySecurity.ts`，避免函数包打入西尼代码。
  - 已知问题：线上 `fetch-youmai-purchase-order` 仍是 2026-05-10 的 v1，只校验 JWT 角色，没有页面权限校验和限流；本次未改动，切换后需决定重新部署或删除。
- **验证**：`bun lint`、`bun run typecheck` 通过，`bun run test` 201 个文件 959 个用例全部通过。函数包不含西尼代码，本地启动后预检、无 token、非法来源、GET 分别返回 204/403（拒绝来源）、401、403、405。Chrome 本地开发环境实测：`HFZDCG20261105001573` 取到 6 行明细，不存在的单号提示「未找到优迈采购订单」，未点确认导入；不存在单号的首次请求偶发一次「无法连接优迈 SRM」，重试正常，Node 单独连跑 6 次未复现，原因未查明，错误码日志是实测后才补的，仅单元测试覆盖。函数 `youmai-purchase-order` 已部署到杭州（Web 函数、Node.js 22、最小实例 0，触发器无需认证、只开放 POST/OPTIONS，`ALLOWED_ORIGIN` 含 ydlyerp.top、ydlyerp.xyz、wumalu.top）；线上实测预检通过、非法来源 403、无 token 和假 token 401。在 `ydlyerp.top` 页面内直接调用杭州函数：`HFZDCG20261105001573` 两次返回 200 / 6 行（1.6 秒、0.5 秒），不存在的单号返回 422「未找到优迈采购订单」。Vercel 生产环境已配置 `VITE_YOUMAI_PURCHASE_ORDER_API_URL` 并重新构建（代码仍为 70ed066），`ydlyerp.top` 页面实操取到 6 行明细，请求发往杭州函数，未调用旧 Edge Function，未点确认导入。未复测新加坡链路，超时根因是否确为该链路没有直接证据；`ydlyerp.xyz` 和 `wumalu.top` 未做页面实测，只验证了预检。

## 2026-11-04

- **类别**：修复
- **范围**：`supabase/migrations/20261104090000_fix_jintan_material_ydg222_162_3300.sql`、`supabase/migrations/20261104090100_add_jintan_inventory_adjustments.sql`、`src/services/{apiJintanInventoryAdjustments,apiJintanMonthlyReport,database.types}.ts`、`src/features/jintan/JintanInventoryAdjustmentRecordsTab.tsx`、`src/features/jintan/{JintanInventoryAdjustForm.tsx,queryKeys.ts,MonthlyReport/*,{PartsData,ProfilesData,MaterialsData}/*DetailDrawer.tsx}`、`src/utils/jintanMonthlyReportExcel.ts` 及对应测试
- **摘要**：修复金檀月度报表素材 YDG222-162 / 3300 上月结余显示 -9 的问题。原因是库存被直接改小 9，而报表用当前库存减流水倒推，差额被摊到历史月份。
  - 数据修复：实物确认为 16，把库存调回流水结余 25，再补录 9 的出库单，库存仍为 16。修复后 10 月为 0 / 53 / 53 / 0，11 月为 0 / 78 / 62 / 16。
  - 新增 `jintan_inventory_adjustments` 表和三张库存表的触发器：抽屉调整、库存页编辑、Excel 导入改数量都会留下调整前后数量、差额、备注和操作人；出入库单引起的变化已有流水，不重复记录。这取代了此前「直接改数、不留记录」的口径。
  - 月度报表和导出的 Excel 新增「本月调整」，并计入结余倒推，历史月份不再随直接改数变化。
  - 三个资料详情抽屉新增「调整记录」Tab（需对应库存页权限），调整弹窗和报表页的提示文案同步更新。
  - 上线前的直接改数没有记录，无法补回，只修正了这一条。
- **验证**：`bun run db:push` 由用户在交互终端确认后执行；只读查询确认库存 16、补录出库单已入账、调整表为空。在线上库用回滚事务验证触发器：直接改数记录一条（配件、型材、素材各一条），出入库单和只改备注不记录，回滚后无残留；Excel 导入使用的 upsert 路径因含受限关键字未做线上实测。`bun run typecheck`、`bun lint` 通过，`bun run test src/features/jintan src/utils/jintanMonthlyReportExcel` 97 个用例全部通过。Chrome 确认 10 月、11 月报表数值，素材抽屉调整记录 Tab 和弹窗文案正常；暗色模式仅核对计算样式，截图超时未目视确认。未在浏览器提交真实调整，操作人写入真实姓名未实测。

## 2026-11-04

- **类别**：新建
- **范围**：`src/features/jintan/JintanInventoryAdjustForm.tsx`、`src/features/jintan/{PartsData,ProfilesData,MaterialsData}/*DetailDrawer.tsx` 及对应测试
- **摘要**：金檀木业配件、型材、素材资料详情抽屉新增「调整库存」按钮，填写调整后数量即可直接修改库存，弹窗实时提示差额。
  - 按钮看对应库存页权限，只读账号不可操作；复用库存页的更新接口，无数据库改动。
  - 直接改数，不生成出入库记录。月度报表用当前库存减流水倒推结余，调整后各月的上月结余和月末结存会随差额变化，弹窗内有提示。
  - 备注选填，写入库存备注并覆盖旧值。配件调整时原样保留单台数量和倍数，不影响安全库存。
- **验证**：`bunx eslint --fix src/features/jintan`；`bun lint` 0 error；`bun run typecheck` 通过；`bun run test src/features/jintan` 27 个文件、90 个用例通过。在 Chrome 中确认三个抽屉的按钮和弹窗显示正常；在素材抽屉确认差额提示、必填校验、取消后恢复和暗色模式正常。为避免改动线上数据，未在浏览器中实际提交调整，保存逻辑由单元测试覆盖。

## 2026-11-02

- **类别**：变更
- **范围**：`src/features/tooling/{ToolingStockIn,ToolingStockOut,ToolingInventory,ToolingData}/*`、`src/utils/{toolingStockOutExport,toolingStockOutExcel,toolingInventoryExcel}.ts`、`supabase/migrations/20261102100000_enforce_integer_tooling_quantities.sql`
- **摘要**：刀具资料、库存、入库、出库各模块的数量统一为整数。单价和金额仍保留 2 位小数。
  - 入库数量、出库数量（含手机端和公共扫码出库页）、现有库存的输入框改为整数：`precision=0`、`step=1`；入库和出库数量最小为 1。
  - 列表、出入库记录、详情抽屉库存卡片、出库 PDF 打印、出库 Excel 导出中的数量都显示为整数，不再显示 `13.00` 或 `0.000` 这样的小数位。
  - 刀具出库、刀具库存的 Excel 导入遇到小数数量时会报错，提示“需为整数”。
  - 新增 migration：给 `tooling_stock_in`、`tooling_stock_out`、`tooling_inventory` 的数量列加整数 check 约束。线上现有数据已经核对过，全部是整数。
- **验证**：`bunx eslint --fix` 改动的文件；`bun lint` 0 error；`bun run typecheck` 通过；`bun run test -- src/features/tooling src/utils/tooling` 18 个文件、51 个用例通过，其中新增了 2 个 Excel 导入整数校验用例；`bun run db:push:dry-run` 确认待推送的只有本 migration。之后由用户手动执行了 `bun run db:push`，并用只读查询确认线上已有这 5 个整数约束。

- **类别**：新建
- **范围**：`supabase/migrations/20261102090000_add_jintan_monthly_inventory_report.sql`、`src/services/apiJintanMonthlyReport.ts`、`src/utils/jintanMonthlyReportExcel.ts`、`src/features/jintan/{MonthlyReport/*,permissions.ts,queryKeys.ts}`、`src/routes/{lazyPages.ts,modules/inventoryRoutes.ts,pagePermissionRoutes.ts,routeLabels.ts}`、`src/ui/mainMenuItems.tsx`
- **摘要**：新增「金檀木业 / 月度报表」页面，可一键导出配件、型材、素材的月度库存数据。
  - 导出为一个工作簿，配件、型材、素材各一张工作表，格式相同：`# / 型号 / 名称 / 规格 / 材质 / 上月结余 / 本月入库 / 本月出库 / 月末结存`，末行为合计。
  - 页面可选择任意历史月份（默认上月，不能选未来月份）；月份和当前分类都保存在 URL 中。页面上分三类预览，表格带合计行。
  - 新增只读 RPC `get_jintan_monthly_inventory_report(p_month)`，类型为 `security definer`，按 Asia/Shanghai 的月份区间汇总。调用时要求是管理员或拥有 `page:jintan-monthly-report` 权限，因此报表用户不需要 12 张出入库表的读权限。该权限已写入 `public.permissions`。
  - 计算口径：上月结余 = 当前库存 − 月初以来的入库 + 月初以来的出库；月末结存 = 上月结余 + 本月入库 − 本月出库。在库存页直接改数量、用 Excel 导入库存都不产生流水，这两种情况结余会有偏差，页面上已注明。结余为负数时照常输出，并标红显示。
  - migration 已推送，并重新生成了 `database.types.ts`（只新增这个 RPC 的类型），service 改为带类型的 `supabase.rpc` 调用。
- **验证**：
  - 代码检查：`bun lint` 0 error；`bun run typecheck` 通过；`bun run test` 196 个文件、930 个用例全部通过（新增 Excel 工作簿、月份工具、页面三组测试）；`bun run build`、`bun run check:bundle` 通过。
  - SQL 交叉核对（只读事务，最后回滚）：报表行数与库存表一致（配件 57 / 型材 78 / 素材 43）；2026-10 与独立 SQL 计算 0 处不一致；10 月月末结存等于 11 月上月结余；当月月末结存等于现有库存；没有登录身份时调用报「无权查看金檀月度报表」。
  - 浏览器验证（管理员账号）：三类的条数与合计和 SQL 一致；分类和月份写入 URL；12 月不可选；导出提示「已导出 178 条2026年10月库存记录」；用线上数据生成的工作簿共三张表（配件、型材、素材），表头、标题、合计行和冻结窗格都正确。下载下来的文件没有用 Excel 打开检查。

## 2026-10-29

- **类别**：变更
- **范围**：`src/features/syney/SafePartSetting/{constants.ts,SafePartSettingFormModal.tsx,SafePartSettingPage.tsx,SafePartSettingPage.vitest.tsx}`
- **摘要**：件号配置弹窗的「产品型号」「编号前缀」「英文名称」由输入框改为下拉选择。
  - 选项为固定常量 `SAFE_PART_LABEL_PRESETS`：梳齿支撑板 → YD1001XN / ZC00 / COMB PLATE；楼层板 → YD0201XN / LC00 / COVER PLATE。
  - 选择「名称」为梳齿支撑板或楼层板时，自动带出这三项，之后仍可修改。选择横框、侧框或清空名称时，不改动这三项。
  - 编辑回填时，空值改为 `undefined`，下拉框会显示占位文字。
- **验证**：`bunx eslint --fix` + `bunx eslint` 改动目录 0 error；`bun run typecheck` 通过；`bun run test src/features/syney/SafePartSetting` 4/4 通过（新增联动用例）。未在浏览器中手动验证。

## 2026-10-29

- **类别**：变更
- **范围**：`server/syneyDeliveryOrderLogic.ts`、`server/syneyDeliveryOrderServer.ts`、`server/syneyDeliveryOrderHttp.ts`、`src/services/syneyDeliveryOrderContract.ts`、`src/services/apiSyneyDeliveryOrder.ts`、`src/features/syney/PoList/{deliveryOrderBatch.ts,DeliveryOrderProgressModal.tsx,safePartInfoRows.ts,useExportSafePartInfoAsExcel.ts,ExportInfoButton.tsx}`，及对应测试
- **摘要**：按 SCM「采购订单履行」明细的 `IsSafePart` 判断订单是否含安全部件。
  - **生成送货单**：`create` 返回 `hasSafeParts`。明细全部为 false 时跳过「填写安全部件」，进度框显示「无需填写」；如果本系统按件号配置仍识别出安全部件，额外提示核对件号配置。
  - **导出安全部件信息**：导出前调用新的代理 action `checkSafeParts`，一次登录，按订单号逐个串行查询。
    - 全部订单都没有安全部件时，提示「无需导出」。
    - 只有部分订单没有时，跳过这些订单并在成功提示中说明。
    - SCM 查不到的订单保留。
    - 查询失败时照常按本系统配置导出，并给出警告。
    - 导出按钮在查询期间显示 loading。
  - **权限**：`checkSafeParts` 有「西尼订单-导出」或「西尼订单-生成送货单」任一权限即可，其余 action 仍只认生成送货单权限。
  - **注意**：导出现在也会登录 SCM，会顶掉浏览器里同账号的 SCM 会话。
  - **部署**：已通过用户的 Chrome，把新代码包上传到 FC 函数 `syney-delivery-order`（「上传 ZIP 包」→「保存并部署」）。代码大小从 14.89 KB 变为 15.52 KB。冒烟测试：预检 204，无 token 和假 token 均为 401，非白名单来源为 403。
- **验证**：新增测试覆盖以下内容：`isScmTrue` / `hasSafePartLines` / `checkSafeParts` 请求解析；按 action 区分权限（导出权限可查询、不能 create）；batch 跳过安全部件步骤；`filterPosBySafePartCheck`。`bun run test` 193 个文件 / 919 个测试全部通过，`bun run typecheck` 通过，`bun lint` 0 error，`bun run fc:package:syney-delivery-order` 打包成功。未在浏览器中联调。

## 2026-10-28

- **类别**：修复
- **范围**：`src/features/syney/SpecList/index.tsx`、`src/features/syney/SpecList/SpecForm.tsx`、`src/features/syney/SpecList/index.vitest.tsx`
- **摘要**：修复「编辑踏板规格」弹窗字段不回填。原因是 Modal 用了 `destroyOnHidden`，打开时 `useEffect` 调 `setFieldsValue` 早于表单挂载，赋值丢失。改为 `SpecForm` 接收 `initialValues`，编辑时传入选中规格；删掉该 effect 和对未挂载表单的 `resetFields`，标题改在 `handleEdit` 中设置。新增编辑回填组件测试。
- **验证**：新测试修复前失败、修复后通过；`bun run test src/features/syney/SpecList` 3/3 通过，`bun run typecheck` 通过，`bun lint` 0 error。未在浏览器中手动验证。

- **类别**：变更（部署）
- **范围**：阿里云函数计算华东 1（杭州）新函数 `syney-delivery-order`；本地 `.env`（不入库）
- **摘要**：通过用户的 Chrome 在 FC 控制台部署「生成送货单」跳板函数。
  - **函数配置**：Web 函数，自定义运行时 Node.js 22（Debian 11）；0.35 vCPU / 0.5 GB，单实例并发 20，最小实例数 0；启动命令 `npm run start`，端口 9000，超时 120 秒；允许默认网卡访问公网；代码包为 `bun run fc:package:syney-delivery-order` 的产物。
  - **环境变量**：`ALLOWED_ORIGIN`、`SUPABASE_URL`、`SYNEY_SCM_USERNAME` 沿用 `syney-store-report`；`SUPABASE_PUBLISHABLE_KEY`、`SYNEY_SCM_PASSWORD` 由用户本人填写。
  - **HTTP 触发器**：认证方式由用户改为「无需认证」，与入库单函数一致，鉴权由函数代码完成：来源白名单、Supabase 登录、功能权限。
  - **前端**：本地 `.env` 新增 `VITE_SYNEY_DELIVERY_ORDER_API_URL`，指向该函数公网地址。
- **验证**：对公网地址做冒烟测试，均符合预期：无 token 返回 401、伪造 token 返回 401、非白名单来源返回 403，`wumalu.top` 的 CORS 预检返回 204 并放行 POST。尚未在线上前端实际生成送货单；线上前端需带新变量重新构建发布后才会生效。

- **类别**：变更
- **范围**：`src/features/syney/PoList/PoForm.tsx`、`src/services/apiSyneyPos.ts`、`src/services/apiSyneyPos.vitest.ts`
- **摘要**：订单列表「编辑订单」弹窗新增「送货单号」字段，可修改或清空（带清除按钮），便于删除测试送货单后改回。清空时存为 NULL。只改状态等不涉及该字段的更新不会动送货单号。清空送货单号不会自动改状态，需要时在「操作」里另行修改。
- **验证**：新增 `normalizeSyneyPoUpdatePayload` 用例（修改、清空存 NULL、未传不更新）；PoList 与 apiSyneyPos 相关 22 个用例通过；`bun run typecheck` 通过；改动文件 ESLint 0 error。在开发页面打开 S202610280324 所在订单的编辑弹窗，确认字段已显示原值与清除按钮（未保存）。

- **类别**：修复
- **范围**：`server/syneyScmClient.ts`、`server/viteSyneyDeliveryOrderProxy.ts`、`server/syneyDeliveryOrderLogic.ts`（注释）、`src/services/syneyDeliveryOrderLogic.vitest.ts`、`.env.example`
- **摘要**：「生成送货单」单张试跑在「查询送货单列表」处失败，提示 SCM 返回内容为空。
  - **排查**：
    - 新增仅开发环境、按需开启的 SCM 请求跟踪（`SYNEY_SCM_TRACE=1`），写入系统临时目录 `syney-scm-trace.log`，不记录密码和 cookie 值。
    - 在用户的开发页面完整复现后，又在用户已登录的 SCM 里逐项对比查询写法，确认原因：**SCM 的 BindGrid 在查询结果为 0 条时返回空内容（0 字节），而不是 `{ data: [] }`**。订单 P202610270408 此前没有送货单，所以生成前按采购单号查送货单列表必然为空。同样的情况还出现在安全部件明细为 0 条，以及安全部件列表、送货单列表按不存在的单号查询时。
    - 上一条把空内容归因于自行添加 `PKID` 的判断不成立，相关注释已更正；BindFields 保持与页面一致。
  - **修复**：`bindScmGrid` 把空响应按 0 条处理。
  - **会话**：SCM 同一账号只允许一处登录，代理登录会把浏览器里同账号的 SCM 会话挤下线（用户已确认知晓）。
- **验证**：
  - 在开发页面对 P202610270408 完整跑通，跟踪日志中 SCM 逐步返回：
    1. 「生成成功！送货单号：S202610280324」（14 条明细）；
    2. 安全部件明细 2 条均「添加成功」（ZC005276 / YD1001XN / 梳齿支撑板，LC005276 / YD0201XN / 楼层板，制造日期 2026-11-05）；
    3. 「确认成功」；
    4. 「导出成功」。
  - 下载得到 `1f176828…送货单.pdf`（75 KB，3 页，`%PDF-1.4`）。本系统该订单变为「已送货」，送货单号为 S202610280324。
  - 新增 `bindScmGrid` 空响应与 MiniUI 格式解析用例；`bun run test` 192 个文件 / 906 个用例全部通过；`bun lint` 0 error；`bun run typecheck` 通过。

- **类别**：修复
- **范围**：`server/syneyScmClient.ts`、`server/syneyDeliveryOrderServer.ts`
- **摘要**：「查询采购订单履行明细」仍返回空内容。
  - **排查**：在用户已登录的 Chrome 里打开 SCM「采购订单履行」，用页面自带的查询功能搜索 P202610270408，记录真实请求。真实请求的 URL、`BindFields`、分页、排序与代码完全一致；在同一登录会话里，带与不带 `charset` 发送同样的查询，都能返回完整数据。由此判断差异在会话：浏览器登录成功后由 `login.js` 写入「上次登录用户」cookie 并跳转 `Main.aspx`，代码只登录后就直接打开页面。
  - **修改**：新增 `openScmSession`，按浏览器顺序执行：登录 → 写入用户 cookie → 进入 `Main.aspx` → 收集返回的 cookie。送货单代理的所有动作改用它。入库单服务仍用原 `loginToScm`，行为不变。`login.js` 还把密码明文写入 cookie，这一点不模仿。
- **验证**：`bun run typecheck` 通过；`syneyDeliveryOrderLogic`、`syneyDeliveryOrderHttp`、`proxyHandlers`、`viteProxySecurity`、`deliveryOrderBatch` 共 75 个用例通过；改动文件 ESLint 0 error。会话假设尚未经真实流程验证，待用户重试。

- **类别**：修复
- **范围**：`server/syneyDeliveryOrderLogic.ts`、`server/syneyDeliveryOrderServer.ts`、`src/services/syneyDeliveryOrderLogic.vitest.ts`
- **摘要**：单张试跑时，「查询采购订单履行明细」返回 HTTP 200 但内容为空。登录有效，页面也没有跳回登录页，说明是 SCM 查询本身出错后吞掉了异常。
  - **原因**：`BindFields` 由我们自行挑选，其中包含不在页面表格列里的 `PKID`、`QuoteStatus`。SCM 页面脚本直接使用 `row.PKID`、`row.QuoteStatus`，可见这两列由服务端自动附带，重复请求会导致查询出错。
  - **字段列表**：采购订单履行、送货单列表、安全部件列表三处查询的 `BindFields` 改为与 SCM 页面表格列完全一致，字段和顺序都相同，安全部件明细原本就一致。
  - **PKID 校验**：返回行统一把 `PKID` 转为数字，缺失时明确报错，不会悄悄选错行。
  - **QuoteStatus**：没有返回时不在本地拦截，交给 SCM 自己校验。
- **验证**：新增 BindFields 与缺少 QuoteStatus 的用例；`syneyDeliveryOrderLogic`、`syneyDeliveryOrderHttp`、`deliveryOrderBatch` 共 55 个用例通过；`bun run typecheck` 通过；改动文件 ESLint 0 error。是否解决待用户重试确认。

- **类别**：修复
- **范围**：`server/syneyScmClient.ts`、`src/services/syneyDeliveryOrderLogic.vitest.ts`
- **摘要**：单张试跑在「查询采购订单履行明细」处提示「返回的数据无法解析」，但没有附 SCM 原文，原因是返回内容为空或只有 HTML 标签，清理后什么都不剩。现在：
  - 打开 SCM 页面时，如果页面是未登录时那段跳回登录页的脚本（`UserLogin.aspx?tar=UnKnowUser`），直接提示「登录状态无效，被跳转到登录页，请确认账号有该页面权限」。
  - 查询结果无法解析时，区分三种情况：返回为空、跳回登录页、其他。其他情况附上压缩后的原始片段。
- **验证**：新增 `describeScmResponse` / `isScmLoginRedirect` 用例；`syneyDeliveryOrderLogic`、`syneyDeliveryOrderHttp`、`proxyHandlers`、`viteProxySecurity` 共 65 个用例通过；`bun run typecheck` 通过；改动文件 ESLint 0 error。真实原因待用户重试确认。

- **类别**：修复
- **范围**：`server/syneyDeliveryOrderHttp.ts`、`server/viteSyneyDeliveryOrderProxy.ts`、新增 `src/services/syneyDeliveryOrderHttp.vitest.ts`
- **摘要**：本地 `bun dev` 下点「生成送货单」时提示「Origin not allowed」，请求没有到达 SCM。
  - **原因**：开发代理沿用了 FC 的来源白名单 `ALLOWED_ORIGIN`，本地 `.env` 未配置该变量，页面自己发出的 POST 也带 Origin，因此被拒绝。
  - **同源放行**：开发中间件开启 `allowSameOrigin`，Origin 与请求 Host 相同即放行。FC 仍只认 `ALLOWED_ORIGIN`。
    - Vite 以 HTTPS（mkcert）运行时走 HTTP/2，请求没有 `Host` 头，因此改为在缺少 `Host` 时读取 `:authority`。
    - 已对正在运行的 dev server 用 HTTP/2 复现并验证：修复前 403「Origin not allowed」，修复后 401「未登录」，即已通过来源校验。
  - **Supabase 校验配置**：本地 `.env` 也没有 `SUPABASE_URL` / `SUPABASE_PUBLISHABLE_KEY`，否则下一步登录校验会失败。开发代理在未配置时沿用前端的 Supabase 地址（优先 `VITE_REACT_APP_SUPABASE_PROXY_URL`）和公开 key，仍会校验用户 token 与权限。
- **验证**：新增 `syneyDeliveryOrderHttp.vitest.ts`（7 个用例：同源判断、未开启时拒绝、开启后放行同源但仍拒绝其他来源、env 回退）；与 `syneyDeliveryOrderLogic`、`deliveryOrderBatch` 共 50 个用例通过；`bun run typecheck` 通过；改动文件 ESLint 0 error。真实 SCM 联调待用户重试。

- **类别**：修复
- **范围**：`server/syneyScmClient.ts`、`server/syneyDeliveryOrderServer.ts`、`server/syneyDeliveryOrderHttp.ts`、`src/features/syney/PoList/deliveryOrderBatch.ts`（含测试）
- **摘要**：单张试跑时，「生成送货单」步骤只显示「处理失败，请稍后重试」，看不到真实原因。原因是 SCM 返回的是英文异常页，前端 `getUserErrorMessage` 遇到不含中文的消息会换成兜底文案。现在：
  - 每个 SCM 请求带中文步骤名，失败时提示「<步骤>失败（HTTP 状态码）：SCM 原文」，如「查询采购订单履行明细失败（HTTP 500）：…」；返回数据无法解析时同样附原文。
  - SCM 登录失败、账号未配置改为可展示的业务错误。
  - 其他意外错误在 502 提示后附原因，如连不上 SCM 或超时。
  - 进度弹窗在只能拿到英文原文时，把原文附在兜底文案后面。
- **验证**：`deliveryOrderBatch.vitest.ts` 新增 `describeError` 用例；`deliveryOrderBatch`、`syneyDeliveryOrderLogic`、`proxyHandlers`、`viteProxySecurity`、`syneyStoreReportFields` 共 68 个用例通过；`bun run typecheck` 通过；改动文件 ESLint 0 error。真实原因待用户重试后确认。

- **类别**：新建
- **范围**：
  - 服务端：`server/{syneyScmClient,syneyDeliveryOrderLogic,syneyDeliveryOrderServer,syneyDeliveryOrderHttp,syneyDeliveryOrderFcServer,viteSyneyDeliveryOrderProxy}.ts`、`server/syneyStoreReportServer.ts`、`api/proxySecurity.ts`、`vite.config.ts`
  - 阿里云 FC：`aliyun-fc/syney-delivery-order/`、`scripts/package-syney-delivery-order-fc.mjs`、`package.json`
  - 数据库：`supabase/migrations/20261028090000_add_syney_po_delivery_no.sql`、`src/services/database.types.ts`（重新生成）
  - 前端：`src/services/{apiSyneyDeliveryOrder,syneyDeliveryOrderContract,apiSyneyPos,types}.ts`、`src/types.d.ts`；`src/features/syney/PoList/{DeliveryOrderButton,DeliveryOrderProgressModal,useGenerateDeliveryOrders}.tsx`、`deliveryOrderBatch.ts`、`safePartInfoRows.ts`；`index.tsx`、`PoTable.tsx`、`PoSelected.tsx`、`PoSelectedFilter.tsx`、`useSelectedPos.ts`、`useExportSafePartInfoAsExcel.ts`、`useExportShippingListAsExcel.ts`、`shippingListExcelDocument.ts`；`src/features/syney/{permissions,statusTones}.ts`；`.env.example`
- **摘要**：西尼订单列表新增「生成送货单」，把在西尼 SCM 里手动做的整套流程自动化。
  - **流程**：勾选订单后按订单号逐张、严格串行执行：① 在「采购订单履行」勾选该订单号全部可送明细（已创建 / 部分送货）并生成送货单 → ② 在「安全部件」按「修改 → 添加明细」逐条填写 → ③ 供应商确认 → ④ 回写本系统。全部结束后只调用一次 SCM 导出，由 SCM 合并成一个送货单文件并自动下载。
  - **进度弹窗**：每张订单逐步显示状态，安全部件显示 x/n。某张失败会记录原因并继续下一张；可以「停止」，在当前步骤完成后停下；结束后支持「重新下载」。
  - **安全部件数据**：与「导出安全部件信息」同源，行构建逻辑抽为 `safePartInfoRows.ts` 共用，并取该订单号下全部订单行，而不只是勾选的行。
    - 字段对应：编号 → 编号、型号 → 型号、名称 → 产品名称、订单交货日期 → 制造日期。
    - 按「生产号 + 件号」匹配 SCM 行：SCM 中一行对应多条信息时全部作为明细添加；n 行对 n 条时按顺序一一对应。
    - 以下情况整张单不提交并提示：信息匹配不上、产品名称不在 SCM 可选项中、产品名称为安全钳 / 限速器（需上传附件）。
    - 已存在的编号自动跳过，重跑不会重复添加；已生成但未确认的送货单会沿用。
  - **SCM 前置校验**：服务端复刻 SCM 页面在生成送货单前的校验，包括供应商、交货期、订单类型、备注、有效价格和原材料称重规则。
  - **回写**：`syney-pos` 新增 `DeliveryNo`，订单状态改为新增的「已送货」。列表新增「送货单号」列，「导出发货清单」的送货单号列改为自动带出。
  - **网络**：西尼 SCM 只接受中国 IP，生产环境新增杭州 FC 函数 `syney-delivery-order` 做跳板（`VITE_SYNEY_DELIVERY_ORDER_API_URL`）；开发环境走 Vite 中间件。
    - 业务逻辑只在 `server/` 维护一份 TS，FC 包由 `bun build` 打成单文件，不再手抄 JS。
    - SCM 登录、Cookie、表单提交抽为 `syneyScmClient.ts`，入库单服务改为复用，行为不变。
  - **权限与限流**：新增功能权限 `feature:syney-po-list.delivery-order`；代理限流新增 `syney-delivery-order` 作用域，上限 120 次/分钟，其余作用域仍为 30；代理请求体上限放宽为 64 KiB（仅该接口）。
- **验证**：
  - 新增 `src/services/syneyDeliveryOrderLogic.vitest.ts`（36 个用例：校验、匹配、FormSave 载荷快照、响应解析、请求体校验）和 `deliveryOrderBatch.vitest.ts`（7 个用例：严格串行顺序、失败继续、只导出一次、停止、沿用），更新 `shippingListExcelDocument.vitest.ts` 和 `apiSyneyPos.vitest.ts`（查询列加 `DeliveryNo`）。
  - `bun run test`：191 个文件 / 892 个用例，修正 `apiSyneyPos.vitest.ts` 后全部通过。
  - `bun lint` 0 error。
  - migration 由用户推送；随后用 Supabase CLI 重新生成 `src/services/database.types.ts`，差异仅为 `syney-pos` / `syney_pos_sorted` 新增 `DeliveryNo`。
  - `bun run typecheck`、`bun run build`、`bun run check:bundle` 通过。
  - `bun run fc:package:syney-delivery-order` 打包成功；本地起包后未带 token 的请求返回 401。
  - **未完成**：未连真实 SCM 联调，FC 函数也未部署。SCM 接口参数是从页面源码推断的，首次请用单张订单在 `bun dev` 下试跑并到 SCM 核对。

## 2026-10-22

- **类别**：重构 / 修复（前端体验统一 Phase 3：西尼 syney）
- **范围**：`src/features/syney/**`（PoList / PoDetail / ReportList / ReportDetail / SpecList / SafePartSetting），新增 `src/features/syney/{TableSelectionProvider.tsx,tableSelectionContext.ts,useTableSelection.ts,statusTones.ts}`；`src/pages/SyneySetting.tsx`；`src/store/index.ts`；`src/ui/StatusPill.tsx`；`docs/前端交互与反馈规范.md`、`src/hooks/REFACTORING_SUMMARY.md`
- **摘要**：按《前端交互与反馈规范》迁移西尼模块（Phase 2 车间生产因影响面大暂缓）。用户确认：选中状态改每页独立、hook 文件不合并、表单改纵向。
  ① **选中状态**：删除全局 zustand `tableSelectedKeys`，改为每个页面根组件提供 `TableSelectionProvider`，组件通过 `useTableSelection()` 读取；多标签页缓存下订单列表、对账单列表和两个详情页不再互相串选中项。
  ② **反馈**：去掉 22 个文件里的 `message.useMessage()` + `contextHolder` 和 `messageApi` 透传，统一 `App.useApp()`；文案统一为 `feedbackText`（对象+动作+结果），错误统一 `getUserErrorMessage`，不再直接展示 `error.message`；修正「导出成功！」「提交失败,请重试」「请稍候重试」「请选择至少一条数据」等不一致写法。修复几处重复提示：对账单 PDF / 汇总单 PDF 生成成功时 hook 和按钮各弹一次；创建订单失败时 hook 与页面各弹一次。对账单 PDF 进度提示改用固定 key 原地替换，不再用 `message.destroy()` 清掉页面上的其他提示。
  ③ **失败不关弹窗**：订单新建 / 编辑、订单明细编辑、对账单明细编辑、新建对账单、踏板规格保存失败时弹窗保持打开、已填内容（含已解析的 Excel）保留；对账单明细编辑原先在提交前就清空选中项（校验失败也会清空），已修正。
  ④ **表单**：5 个表单由横向（labelCol）改为纵向布局，11 条缺少文案的必填规则补全；明细编辑弹窗补 `destroyOnHidden`，改用 `afterOpenChange` 回填（替代 `setTimeout`）；弹窗宽度归到 520 / 720 档；「参数」标签统一为「参数规格」。
  ⑤ **视觉**：状态徽章统一 `StatusPill`（4 处自写颜色映射收敛为 `statusTones.ts`；`StatusPill` 新增 `info` 进行中色，部分送货→info、暂停→warning）；选中摘要条统一 `SelectedSummaryBar`（去掉手写 SVG / 渐变）；筛选区去掉「筛选条件」卡片外壳；详情信息区和编号设置页不再在内容卡片里再套 `app-card`；日期统一 `formatDate`。
  ⑥ **命名**：对账单页内统一称「对账单 / 对账单明细」，件号配置页统一「件号配置」（替换 Phase 1 写的「安全件设置」），踏板规格页统一「踏板规格」。
  ⑦ 规范文档补充「选中状态不放全局 store」与 StatusPill tone 语义，迁移进度更新。
- **验证**：`bun lint` 0 error；`bun run typecheck` 通过；`bun run test` 189 个文件 / 849 个用例全部通过（新增 `TableSelectionProvider.vitest.tsx` 验证两个页面实例选中互不影响；`usePo` / `useItem` / `queryKeys` 测试改为用 Provider 注入选中项；`SpecList/index.vitest.tsx` 随标签与错误文案更新）；`bun run build`、`bun run check:bundle` 通过。**未做浏览器手测**：建议人工确认订单列表与对账单列表同时打开时选中互不影响、打印对账单只出现一次成功提示、表单纵向布局观感。
- **遗留**：踏板规格 / 对账单列表 / 件号配置的按钮没有对应的功能权限 key（仅订单列表有），本批未新增；菜单名「入库单列表」与页内「对账单」称呼不一致，待确认是否改菜单名。

- **类别**：变更
- **范围**：`src/utils/toolingDataExcel.ts`、`src/utils/toolingDataExcel.vitest.ts`
- **摘要**：刀具资料「导出月度汇总」中上次盘点 / 入库 / 出库 / 结余四组数量列改为整数（四舍五入取整，单元格格式 `0;-0;;@`，0 仍显示为空）；合计行数量格式改为 `0`，合计与金额的缓存值均按取整后的数量计算，与 Excel 公式结果一致。只改导出层，service 计算与数据库不变。
- **验证**：`bun run test src/utils/toolingDataExcel.vitest.ts src/features/tooling/ToolingData/index.vitest.tsx`（5 passed）、`bun run typecheck`、`bun lint`（0 error）；未在浏览器中实际导出验证

- **类别**：变更
- **范围**：`src/utils/syneyDecomposition.ts`、`src/utils/syneyDecomposition.rear.test.ts`
- **摘要**：删除分解单后板候选（AF/FN/BX/BY/Y997）中"`Qty===2` 一律拆成上 1 下 1"的规则。这条规则是为导入去重造成的合并行准备的；导入去重已移除，存量合并行也已拆开，所以不再需要。现在带上头部或下头部标记的行整行进入对应格子；无标记的单条后板仍走原有的均分队列（单条 1+1，两条按顺序上/下），这部分不变。删除前核查数据库：后板候选中"Qty=2 且只带一个方向标记"的行为 0 条，存量订单的分解单结果不受影响。
- **验证**：`bun run test src/utils/syneyDecomposition`、全量 `bun run test`、`bun run typecheck`、`bun lint`

- **类别**：修复
- **范围**：`src/features/syney/PoList/index.tsx`、`src/services/apiSyneyPos.ts`（删除 `distinctItemsForPo`）；新增 `src/utils/syney.vitest.ts`
- **摘要**：西尼订单 Excel 导入时，同一生产编号下同件号的多行明细被合并。例如 XNJD-FZ26-148-0374 的 XN2808AF998 有上头部 L1=648 和下头部 L1=684 两行，创建后只剩 `1325*648 ×2`。原因是 2026-08-27（`a38fa0e`）加入的两处导入去重按 `PartNo+TaxUnitPrice` 合并，而导入明细没有单价。现在两处去重都删除，Excel 每行原样入库，入库条数与导入预览一致。
  删除依据：去重之前创建的 546 张订单中，同订单同件号多行共 626 组。其中 574 组参数规格相同、备注不同，是上/下头部成对的独立零件（ED1/ED2/AF1/AF2 等）；50 组参数规格不同；真正完全重复的只有 2 组。当时"14→24"的实际原因是详情页假分页，同一提交已经修好。去重反而让订单 800/803/804/805/816–819 的上/下头部两行合并成"Qty=2 + 只剩上头部备注"，这些存量数据已一并修正，见下文"数据修正"第 2 条。
  下游核对：分解单按上/下头部标记分格，并保留 `Qty===2` 的兼容分支；标签按 Qty 循环打印；安全件导出改为上/下各一行，与 08-27 之前一致；入库单汇总仍自行调用 `distinctItems`，口径不变。当天曾先尝试"去重键加入 `ParamSpec`"的方案，因无法覆盖规格相同、备注不同的情况，已撤回。
  **数据修正**：订单 P202610100541 / XNJD-FZ26-148-0374（`syney-pos.id=814`）的明细 `id=10944` 由 `1325*648 ×2` 改为 ×1（上头部）；另新增 `id=11008`，为 `1325*684 ×1`、下头部备注，其余字段复制自 10944。两步在同一事务中执行，并带当前状态守卫。② 经用户确认上/下头部规格相同，订单 800/803/804/805/816/817/818/819 的 AF1 或 AF2、ED1、ED2 共 24 行，由"Qty=2 + 上头部备注"拆为上头部、下头部各 Qty=1。下头部备注按历史 421 对成对数据的格式生成：AF 行把"上头部"换成"下头部"，原备注中的地区前缀（中国大陆/海外）已无法还原，因此留空；ED 行同时去掉"1件"。其余字段复制自原行，同一事务执行，并带"Qty=2、仅含上头部、同件号无其他行"的守卫。
- **验证**：`bun run test src/utils/syney.vitest.ts`、全量 `bun run test`、`bun run typecheck`、`bun lint`；数据修正后查询 814 共 15 条明细（与 Excel 行数一致），AF998 为 648 和 684 各 1 行；8 张订单修正后核查 24 组均为上/下各 1 行（异常组 0），各单明细由 11 条变为 14 条

## 2026-10-21

- **类别**：修复 / 变更 / 文档（前端体验统一 Phase 1）
- **范围**：`src/hooks/useMutationWithMessage.ts`；`src/utils/{errorHandler,feedbackText,format}.ts`；`src/ui/{TableState,FormErrorAlert,DeleteButton,AppPagination,MainMenu,AppLayout}.tsx`，新增 `src/ui/{PageErrorBoundary,PageForbidden,ErrorTechnicalDetail}.tsx`、`src/hooks/useUrlListState.ts`、`src/config/pagination.ts`；`src/routes/{routeHelpers,RouteGuards,router}.tsx`、`src/pages/PageNotFound.tsx`、`src/main.tsx`；production-order / material-transfer / extrusion-production 的 mutation hook 与明细组件；syney 的 PoList / PoDetail / ReportList / ReportDetail / SpecList / SafePartSetting；villa-lift 三个页面；packaging / quality / workshop 的 7 张表；文档 `docs/前端交互与反馈规范.md`（新增）、`AGENTS.md`、`.github/copilot-instructions.md`、`src/ui/CLAUDE.md`、`docs/UI设计调研与改版指南.md`
- **摘要**：用户反馈前端体验割裂。排查结论是三代写法并存（syney 早期、车间中期、jintan/youmai 新一代），且文档仍以最老的 syney/PoList 为样板。本批先修实际 bug、补基础设施、定统一规范，模块迁移后续分批进行。
  ① **提示被吞**：`useMutationWithMessage` 原用 `message.useMessage()`，调用方不渲染 `contextHolder` 时提示不显示（syney 规格编辑/删除、入库明细编辑/删除、标记已校对等 7 处成功失败均无反馈），改为 `App.useApp()`，`contextHolder` 恒为 null 以兼容旧调用；production-order / material-transfer / extrusion 的 hook 原本也配了（被吞的）提示，页面另有 toast，改为静默 `useMutationWithInvalidation` 避免修复后双弹；生产工单详情的工序明细增删改原本无任何反馈且失败时为未处理异常，补齐提示与 `confirmLoading`。
  ② **错误原因**：`handleApiError` 不再把数据库英文原文拼进用户消息；常见 Postgres 错误码（23505 / 23503 / 23502 / 23514 / 22P02 / 42501 / PGRST116 等）翻译为中文原因，数据库抛出的中文业务错误原样保留；原文和错误码存入 `AppError.details` / `code`；`Failed to fetch` 先于通用分支识别为网络错误（原逻辑因 TypeError 也带 message 而走不到）；标点改全角。新增 `getUserErrorMessage` / `getErrorTechnicalDetail`；`TableError` 改为显示真实原因（原先固定为「请检查网络连接后重试」），`TableError` 与 `FormErrorAlert` 增加可折叠、可复制的「技术详情」；删除 0 处使用的 `useErrorHandler` / `showErrorNotification`。
  ③ **出错不再整页崩**：每个 `permissionRoute` 包裹 `PageErrorBoundary`（结合 `QueryErrorResetBoundary`，提供重试），首屏查询失败或渲染异常只替换当前内容区，菜单和其他缓存标签页不受影响（原先冒泡到根路由 errorElement，整个布局被替换）；404 移入布局内；syney 列表查询改 `throwOnError:false` 并去掉 `useEffect` 中的报错 toast，消除与 `TableError` 的双重反馈。
  ④ **权限**：仅当前页面无权限时在布局内渲染 403（`PageForbidden`），不再跳到「当前账号暂无可用前端入口」全屏页；villa-lift 新增按钮由「无权限隐藏」改为与全站一致的「禁用 + 提示」。
  ⑤ **删除确认**：SafePartSetting 批量删除原本无二次确认，改用 `DeleteButton`；`DeleteButton` 默认标题由「删除订单」改为按 `itemName` 推导（默认「删除记录」），补全 syney 规格 / 对账单 / 入库明细 / 订单、生产工单调用方的 `title` / `itemName` / `count`；3 处手写删除 Popconfirm 补危险色确认按钮，文案统一为「确认删除」。
  ⑥ **格式与状态基础设施**：`dayjs.locale('zh-cn')`（已确认代码无依赖周起始日的逻辑）；`format.ts` 新增 `DATE_FORMAT` / `DATETIME_FORMAT` / `formatDate` / `formatDateTime`；新增 `feedbackText` 文案模板（对象+动作+结果）、`config/pagination.ts`、`useUrlListState`（筛选/分页只以 URL 为源，replace 写入）；`AppPagination` 改 replace 模式；点击菜单进入已打开的页面时恢复该标签页的完整地址（与标签切换一致）；syney 详情「返回列表」由 `navigate(-1)` 改为携带列表地址返回。
  ⑦ **暗色**：7 张表的斑马行和高亮行补 `dark:` 变体。
  ⑧ **规范文档**：新增 `docs/前端交互与反馈规范.md` 作为唯一权威规范（样板为 jintan/youmai），`AGENTS.md` / `copilot-instructions.md` 的模块结构与 mutation 示例改指向新规范，重写过时的 `src/ui/CLAUDE.md`，在 UI 设计指南中标注与现状冲突的 Drawer / 24px 条目。
- **验证**：`bun lint` 0 error；`bun run typecheck` 通过；`bun run test` 187 个文件 / 843 个用例全部通过。新增测试：`useMutationWithInvalidation.vitest.tsx` 补 2 例（不渲染 contextHolder 也能出提示、静默版不弹错误）、`errorHandler.vitest.ts`、`PageErrorBoundary.vitest.tsx`（布局内报错、重试恢复）、`DeleteButton.vitest.tsx`、`useUrlListState.vitest.tsx`、`RouteGuards.test.tsx`（无权限渲染 403 不跳转、停用账号仍跳转）。随行为变化更新的断言：`apiWorkshopOrderOptions.vitest.ts`（错误消息改为「动作：原因」）、`ProductionOrderForm.vitest.tsx`（确认按钮改为「确认删除」）、`SafePartSettingPage.vitest.tsx`（补权限 hook mock）。`bun run build` 和 `bun run check:bundle` 通过（入口 gzip 32.0 KB）。**未做浏览器手测**（需要登录账号）：标记已校对提示、断网时只有内容区报错、无权限账号看到布局内 403、暗色斑马行这几项建议人工确认。
- **遗留（后续批次）**：Phase 2 车间生产、Phase 3 syney、Phase 4 其余模块按规范迁移（页面骨架、`TableState` + `throwOnError:false`、`StatusPill`、`formatDateTime`、`useUrlListState`、`feedbackText`、Modal 三档宽度、14 个 ExcelImport 收敛、员工端暗色）；villa-lift 批量删除仍为「选中后才出现、无权限隐藏」，随 Phase 4 改用 `DeleteButton`。审计列出的 5 处 service 层裸 `throw error` 经核查均为清理后重抛已处理的错误或 fetch 层透传，无需修改。

## 2026-10-21

- **类别**：变更 / 工程配置
- **范围**：`.vscode/settings.json`
- **摘要**：新增 `"deno.enablePaths": ["supabase/functions"]`，让 Deno 扩展只检查 Supabase Edge Functions 目录，避免在工作区启用 Deno 时把 `src/` 前端代码也按 Deno 规则检查、与 TypeScript 语言服务冲突。
- **验证**：`bunx eslint .vscode/settings.json` 通过；需在 VS Code 中重新加载窗口后生效，未做编辑器内人工确认。

## 2026-10-20

- **类别**：重构 / 工程优化
- **范围**：`scripts/sync-skills.mjs`（新增）、`scripts/engineering-guards.vitest.ts`、`package.json`、`AGENTS.md`；`CHANGELOG.MD` 与新增 `docs/changelog/2026-0{7,8,9}.md`；超大文件拆分（`src/services/apiOrderStatusDashboardCalculations.ts` → `src/services/orderStatusDashboard/`，`src/services/apiPrecisionFinishingCuttings.ts` → `src/services/precisionFinishingCuttings/`，`src/features/workshop/StandardTimeList/`，`src/features/syney/SafePartSetting/`）；ESLint 告警（`src/contexts/`、`src/ui/{PermissionGate,PermissionField,ExcelParseErrorList}.tsx`、syney 三个表单、14 个 Excel 导入组件等）；antd 废弃 API 迁移（约 60 个组件文件）；3 个偶发超时测试与 `remoteEmployeeSelect.vitest.tsx`、`usePo.vitest.tsx`、`lazyDocumentModules.vitest.ts`
- **摘要**：只做工程项，不改业务行为。① `git gc --prune=now` 清掉 27 MB 孤儿 pack（本地维护，不入库）。② 本机 `.claude/skills` 是指向 `.agents/skills` 的目录链接，但 git 里是两份普通文件，其他检出环境会漂移：新增 `bun run skills:sync`（以 `.agents/skills` 为准镜像到 `.claude/skills`，两者是同一目录时跳过），守卫测试校验两份内容一致。③ CHANGELOG 293 KB → 87 KB：07–09 月记录原文搬到 `docs/changelog/`（233 条逐行比对无丢失），根文件只留 10 月，"记录格式"挪到文件头。④ 偶发超时：守卫测试明确禁止全局 `testTimeout`，因此按现有约定只给 `remoteEmployeeSelect`、`MobileProductionOrderScanPage`、`ProductionOrderForm` 三个套件设 15s；另外 `remoteEmployeeSelect` 在真实 `.env` 下全量运行稳定失败，根因是断言取了中间帧（关键字走 `useDeferredValue`、已选项走 `Form.useWatch` + effect 回写，要多次渲染才稳定），改为在 `waitFor` 内断言最终状态。⑤ 拆分 4 个 700+ 行文件，原导入路径保留为 barrel（导出列表与拆分前逐项比对一致），调用方零改动：订单现状计算拆成 constants / textUtils / jobMatching / productionDetail / packaging；精加工切割接口拆成 types / normalize / queries / mutations；成本核算页 823 → 332 行（抽出 `buildStandardTimeSubmitValues` 纯函数、搜索 URL 同步、表单、批量操作、导出 5 个模块，搜索参数 8 段 if/else 改为按原顺序循环，URL 结果一致）；安全件设置页 761 → 250 行（表格 / 表单弹窗 / 图纸预览弹窗 / 图纸 hook / 常量，两处相同的"是/否"徽标合并成 `BooleanBadge`）。⑥ ESLint 43 条 warning 清零：Context 改 React 19 写法（`<Ctx value>` / `use()`）；syney 三个表单去掉 `forwardRef` 改 ref 作为 prop；修正 JSDoc（含两处被 `normalizePartNo` 插在中间、错挂到别的函数上的注释）；两个泄漏的 `setTimeout` 补清理（`useTableHeight` 取消定时器时同步复位 `isUpdatingRef`，避免后续计算被一直跳过）；3 处 `useState` 改惰性初始化；14 个 Excel 导入组件里完全相同的解析问题列表抽成 `ExcelParseErrorList`；静态只读列表下标 key、`PermissionGate`/`PermissionField` 的 `cloneElement` 属组件契约，保留并写明原因的行内 disable。⑦ `antd lint` 125 → 16：用 TS AST 按 lint 报告的文件/行号精确改写（`destroyOnClose`→`destroyOnHidden`、Alert `message`→`title`、Select/AutoComplete 的 `filterOption`/`optionFilterProp` 移入 `showSearch={{...}}`（所有涉及的 Select 原本都开了 showSearch，不改变是否可搜索）、Space/Splitter→`orientation`、Spin `tip`→`description`、Progress `trailColor`→`railColor`、Descriptions/Empty 改 `styles`、Tag `bordered={false}`→`variant="filled"`）；静态 `message`/`Modal.confirm` 改 `App.useApp()`；Input/InputNumber `addonAfter` 改 `Space.Compact` + `Space.Addon`（内层 `Form.Item noStyle` 绑定字段，外层补 `required` 星号）；两个机器编号下拉从 `Select.Option` 子元素改为 `options` + `optionRender`。
- **遗留**：`antd lint` 剩 16 条"受控 `fileList` 未提供 `onChange`"（Excel 导入组件），这些组件在 `beforeUpload` 里异步解析后自行设置列表、`onRemove` 清空，加同步型 `onChange` 会与异步解析竞争覆盖 `done` 状态，加空 `onChange` 只是规避检查，故保留；antd lint 不支持行内忽略，在此记录。根治方式是把 14 个几乎相同的导入弹窗收敛成一个公共 hook，另行处理。
- **验证**：`CI=true bunx eslint .` 0 error / 0 warning；`bun run typecheck` 通过；`bun run test` node 脚本测试 + Vitest 183 文件 / 823 项全部通过，真实 `.env` 下全量 Vitest 连续 3 次通过；`vitest run --coverage` 连续 3 次 823/823 通过、覆盖率门槛未报错；`vite build`、`bun run check:bundle`（入口 gzip 30.9 KB）通过；`bunx antd lint src` 0 deprecated / 16 usage（即上述遗留）。新增 / 调整测试：`buildStandardTimeSubmitValues.vitest.ts`、`useStandardTimeSearchParams.vitest.tsx`、`SafePartSettingPage.vitest.tsx`（拆分前后的页面都跑过并通过）、skills 一致性守卫（人为制造漂移后确认会失败，再同步恢复）。另在 HEAD 的临时 worktree 中，真实与占位 env 下各跑两次全量 Vitest，确认 `remoteEmployeeSelect` 的失败与本次业务改动无关（worktree 已清理）。**未做浏览器回归**（需要登录）：标准工时页、安全件设置页、两个移动端扫码页的"常用"输入框、排产弹窗的进度百分比、机器编号下拉，建议手动点一遍。

- **类别**：工程配置 / ESLint · 格式化
- **范围**：`eslint.config.js`（重写）、`package.json`、`bun.lock`、删除 `.prettierrc`、新增 `.vscode/settings.json`、`.vscode/extensions.json`、`.gitignore`、AI 指令（`AGENTS.md`、`.github/copilot-instructions.md`、`.github/ai-task-matrix.md`、`.claude/DEVELOPMENT_WORKFLOW.md`、`docs/ai-notes/{style_conventions,suggested_commands,task_completion}.md`）、守卫测试（`scripts/engineering-guards.vitest.ts`、`src/appShellConfig.vitest.ts`），以及全仓 ESLint 自动修复（约 860 个 TS/TSX/JS/JSON 文件）
- **摘要**：改用 `@antfu/eslint-config@9.5.1` 统一 lint 与格式化，移除 Prettier。依赖：新增 `@antfu/eslint-config`、`@eslint-react/eslint-plugin`、`eslint-plugin-better-tailwindcss`（Tailwind v4 类名排序 / 去重 / 多余空格，替代 `prettier-plugin-tailwindcss`）；移除 `prettier`、`prettier-plugin-tailwindcss`、`@eslint/js`、`typescript-eslint`、`globals`、`eslint-plugin-react-hooks`（由 antfu react 预设提供）。`bun format` 改为 `eslint . --fix`。配置要点：`react` + `typescript`，单引号 / 无分号 / 2 空格；忽略 `docs/**`、AI 工具目录、`openspec/**`、`supabase/config.toml`、生成文件 `database.types.ts`，关闭 Markdown 代码块 lint。沿用原规则：关闭 `ts/ban-ts-comment`、`ts/no-explicit-any`、`react/set-state-in-effect`，`_` 前缀变量可不使用，`react-refresh/only-export-components` 为 warn。为适配本仓库额外关闭或放宽的规则：`node/prefer-global/{process,buffer}`（多运行环境直接用全局变量）；`no-console`（只在 `aliyun-fc` / `api` / `scripts` / `server` / `supabase/functions` 关闭）；`new-cap` 例外 `jsPDF`；`ts/no-use-before-define` 允许变量在闭包中先引用后声明；`*.worker.ts` 允许用 `self`；`node --test` 脚本测试关闭 `test/no-import-node-test` 和 `test/consistent-test-it`（否则自动修复会把它们改成 vitest，导致测试失败）；`e18e/prefer-array-fill`（修复后 TS 推断成 `unknown[]`）；`style/jsx-one-expression-per-line`（修复时会丢 JSX 文本空格，如 `{a} / {b}` 渲染成 `a /b`；发现后全部 `.tsx` 回到原代码，关闭该规则后重新修复）；`test/prefer-lowercase-title`（保留原测试标题，已改动的 3 处已还原）。全仓自动修复只改格式和 import 顺序。手动处理了 autofix 改不了的报错：未使用的正则捕获组改成非捕获组并同步调整取值下标（`syney.ts` 的 `LENGTH_PATTERN`、日期标题正则 3 处、`queryClient`、`attendanceExcel`）；`isNaN` 改成 `Number.isNaN`（参数已经是 `Number()` 的结果，行为不变）；`new Array(n).fill(x)` 改成 `Array.from({ length }, () => x)`；调整 `RouteGuards.test` 中 hook 的顺序；`edge-runtime.d.ts` 改用函数属性签名；生产工单页 JSX 三元表达式换行；旧规则名的 disable 注释改为新名称；`new URL()` 校验和 2 处正则回溯告警加了带原因的行内 disable。守卫测试的正则改为同时兼容 antfu 风格（对象键可带引号、箭头函数参数可不带括号），ESLint 守卫改为断言使用 antfu 配置、未引入 Prettier。AI 指令新增强制步骤：写完代码后先 `bunx eslint --fix <改动文件>` 格式化，再确认 `bun lint` 0 error。剩余 43 条 warning（React 19 写法建议，如 `forwardRef`、`useContext`、数组下标作 key 等）保持 warning，没有批量改动。
- **验证**：`bun lint` 0 error / 43 warning；`bun run typecheck` 通过；`bun run test` 38 项 node 脚本测试 + 180 个 Vitest 文件 / 811 项全部通过；`bun run build` 通过；`bun run check:bundle` 通过（入口 gzip 30.9 KB）；`deno check supabase/functions/*/index.ts` 通过；用临时文件抽查 Tailwind 类名排序、去重和多余空格清理均生效；`database.types.ts` 未改动；除说明已移除的文字外，`rg prettier` 只剩历史文档、CHANGELOG 旧记录和锁文件中的间接依赖。未做浏览器端到端验证。

- **类别**：功能 / 金檀木业
- **范围**：`supabase/migrations/20261020000000_add_jintan_parts_inventory_safety_stock.sql`、`supabase/migrations/20261020000100_seed_jintan_parts_safety_stock_20261020_excel.sql`、`src/services/apiJintanPartsInventory.ts`、`src/services/database.types.ts`（重新生成）、`src/features/jintan/queryKeys.ts`、`src/features/jintan/PartsInventory/`（`index.tsx`、`JintanPartsInventoryTable.tsx`（含 vitest）、`JintanPartsInventorySearch.tsx`、`JintanPartsInventoryForm.tsx`、`useJintanPartsInventory.ts`、新增 `stockStatus.ts`（含 vitest）、`inventoryOptions.vitest.ts`）、`src/utils/jintanPartsInventoryExcel.ts`（含 vitest）
- **摘要**：配件库存按安全库存三色显示。`jintan_parts_inventory` 新增 `unit_quantity`（单台数量，空 = 未设置）和 `safety_multiple`（倍数，默认 10，至少 5），以及生成列 `safety_stock`（单台 × 倍数）、`threshold_stock`（单台 × 5）、`stock_status`（库存 ≥ 安全库存为 safe，< 阈值为 danger，介于两者之间为 warning，未设置为 unset）和 `stock_status_rank`。出入库只改 quantity，状态会自动重算。页面：库存数量显示为红/黄/绿 Tag，新增单台数量、安全库存、阈值三列；顶部状态统计可点击筛选；搜索栏加"库存状态"下拉（同步到 URL `status` 参数）；列表把不足的排在最前面；编辑弹窗可改单台数量和倍数，并实时预览。导出 Excel 增加单台数量、安全库存、阈值、状态四列，库存数量和状态单元格按状态填底色。导入模板不变。
- **数据**：按《凉亭螺丝安全库存.xlsx》（220U凉亭 + 140U凉亭 两个工作表，只取"倍数"列有值的行）写入 40 个配件的单台数量和倍数。口径已由用户确认：表格"倍数"列 = 单台 × 10；同一配件多行或跨型号时单台数量全部相加；扳手倍数按表格合计反推（4mm 2×15，5mm 1×20）；17 项名称或规格写法不一致的按同一配件合并（如 内六角沉头螺钉 → 内六角沉头螺丝、润滑油 → 润滑脂）。新增 8 个配件资料（库存 0）：玻璃胶、外六角螺钉 M10*55、毛刷 2883、手摇杆 2.2m、转角盖板 50*50*2.5、横梁盖板、转角组件、叶片固定盖板组件。型材件（铝合金固定座、固定座封头板）、叶片固定盖板、叶片弹簧盖板跳过。推送后库内共 56 条：不足 16 / 偏低 5 / 充足 19 / 未设置 16。已知：140U橡胶密封条库存按"卷"记、安全库存按根算，会一直显示红色（用户已知悉）。
- **验证**：`bun run db:push`（用户在交互终端确认后执行）成功，`db:push:dry-run` 显示已是最新；只读查询核对 40 行数值与表格一致；`bun run db:types` 已重新生成（CLI 同时把 `PostgrestVersion` 从 "14.5" 改为 "13.0.5"，未手动改回）；`bun run typecheck` 通过；`bun lint` 0 问题；`bun run test` 180 文件 / 811 项全部通过；`bun run build`、`bun run check:bundle`（入口 gzip 31.1 KB）通过。未在浏览器中验证页面效果（需要登录）。

## 2026-10-15

- **类别**：功能 / 车间
- **范围**：`src/services/apiOrderStatusDashboard{,Calculations,Types}.ts`（含 vitest）、`src/features/workshop/OrderStatusDashboard/`（`dashboardColumns.tsx`、`dashboardRenderUtils.tsx`（含 test）、`index.tsx`、`useOrderStatusDashboard.ts`）、`src/utils/orderStatusDashboardExcel.ts`
- **摘要**：订单现状页（`/production-scheduling`，`OrderStatusDashboard`）新增「库存」列，按项目号计算：库存 = 精切转入（`precisionCuttingQuantity`）+ 自动切合格（看板「切割 / 自动切」岗位末道工序产量）− 各工序报废（`totalDefectQuantity`）− 物料转移数量（`transferQuantity`）。所有输入都来自看板已有的 RPC 数据，不新增查询，也没有数据库迁移。列序调整为 返工返修 → 成品率 → 完工率 → 物料转移数量 → 接收车间 → 库存（固定右侧）→ 生产状态（固定右侧）。负数库存标红，悬停显示四项明细。Excel 导出在「接收车间」后面新增「库存」列。动态更新：看板每 30 秒自动刷新，切回窗口时也会刷新；后台刷新不显示遮罩，只有查询、翻页和手动刷新时才显示 loading。
- **撤销**：提交 4ee4614 误把库存列加到了订单排产页（`/order-scheduling`，`ProductionScheduling`），本次通过 `git revert --no-commit 4ee4614` 将其完整撤销（包括该提交写入的 CHANGELOG 条目）。
- **数据提示**：抽查生产库，非关闭订单中约 996 / 5495 个项目号的库存为负数。这些订单有转移记录，但没有精切转入或自动切报工数据。
- **验证**：`bun run typecheck` 通过；相关 vitest 全部通过（apiOrderStatusDashboard、OrderStatusDashboard 共 4 个文件 / 26 项；撤销后的订单排产相关测试也已通过）；改动文件 eslint 0 问题，没有引入新的 Prettier 问题。未在浏览器中验证页面效果（需要登录）。

## 2026-10-14

- **类别**：修复 / CI
- **范围**：`.github/workflows/ci.yml`、`package.json`、`bun.lock`、`scripts/engineering-guards.vitest.ts`、`supabase/functions/_shared/production-daily-report-summary-worksheet.ts`
- **摘要**：修复 CI 的三个既有失败（main 最近几次推送的 CI 都失败）：① gitleaks-action 在 `pull_request` 事件下必须提供 token，给 Secret scan 步骤加上 `GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}`；② `deno check` 报 TS2345：7dc4d43 给 `ProductionDailyReportAbnormalDisplayRow` 新增了必填字段 `productModel`，但 Edge 版汇总表的 `ProductionDailyReportSummaryRow` 没有同步。运行时数据本来就带这个字段（`export-production-daily-report/index.ts` 组装行时会设置 `productModel`），所以只补了类型声明，不影响运行行为；③ `bun audit --production` 报 dompurify 3.4.12 有 GHSA-55q2-fjhq-7xh7（中危）和 GHSA-6688-9rhm-gjv2（低危），把 overrides 升到 3.4.17（在 jspdf 要求的 `^3.3.1` 范围内），工程守卫测试里的固定版本断言同步更新。
- **验证**：`bunx deno check supabase/functions/*/index.ts` 通过；`bun audit --production` 无漏洞；`bun run lint`、`bun run typecheck`、`bun run build`、`bun run check:bundle` 通过；`bun run test:coverage` 跑了两次，都是 178 文件 / 800 项中 798 项通过，但每次失败的 2 项都不一样（第一次是 dompurify 守卫断言 + `MobileProductionOrderScanPage` 超时，守卫断言修正后第二次是 `remoteEmployeeSelect` + 另一个超时），失败的文件单独运行均通过，判断为覆盖率模式下负载导致的偶发超时。

- **类别**：变更 / 依赖
- **范围**：`package.json`、`bun.lock`
- **摘要**：依赖升级第 3 批：antd 6.5.3 → 6.6.6（继续精确锁定）、@ant-design/cli → 6.6.6。antd 6.6.6 依赖 `@rc-component/util@^1.13.0`，但 bun 把顶层那份留在 1.12.0、只在 `antd/node_modules` 下另装 1.14.0；而 `vite.config.ts` 用 alias + dedupe 强制所有包使用顶层副本，导致构建报 79 个 `MISSING_EXPORT`（如 `isReactRenderable`）。执行 `bun update @rc-component/util` 把顶层副本升到 1.14.0（所有依赖方的版本范围均为 ^1.x，均满足），重复副本随之消失，package.json 无额外改动。
- **构建产物变化**：vendor-antd-core gzip 241.7 → 243.1 KB，首屏 JS 总量 571.3 → 573.0 KB。
- **验证**：`bun run typecheck` 通过；`bun lint` 0 问题；`bun run test` 178 文件 / 800 项全部通过；`bun run build`、`bun run check:bundle`（入口 gzip 31.1 KB）通过；`bunx antd lint src` 共 125 条，与用 6.5.3 规则跑出的结果逐类一致，6.6 没有新增废弃告警（这 125 条均为既有问题，本次未处理）。未在浏览器中逐页验证样式。
- **后续注意**：以后升级 antd 时，如果构建报 `@rc-component/util` 缺少导出，先检查顶层副本版本，原因是 `vite.config.ts` 的 alias / dedupe。

- **类别**：变更 / 依赖
- **范围**：`package.json`、`bun.lock`
- **摘要**：依赖升级第 2 批：react / react-dom 19.2.8 → 19.3.0，@types/react / @types/react-dom → 19.3.0，四者同步升级。
- **构建产物变化**：vendor-react chunk gzip 147.6 KB → 160.1 KB，首屏 JS 总量 558.8 KB → 571.3 KB（+12.5 KB，约 +2%）。已确认打包的是生产版（无开发版标记），增量来自 react-dom 19.3 本身。如需回退，单独 revert 本提交即可。
- **验证**：`bun run typecheck` 通过；`bun lint` 0 问题；`bun run test` 178 文件 / 800 项全部通过；`bun run build`、`bun run check:bundle`（入口 gzip 31.1 KB）通过。未在浏览器中逐页验证。

- **类别**：变更 / 依赖
- **范围**：`package.json`、`bun.lock`
- **摘要**：依赖升级第 1 批（补丁 / 小版本，semver 兼容）。生产依赖：@ant-design/icons 6.3.4、@supabase/supabase-js 2.117.3、@tanstack/react-query 5.104.2、dayjs 1.11.23、immer 11.1.21、jszip 3.10.2、pinyin-pro 3.29.5、react-router-dom 7.18.4、zustand 5.0.15；开发依赖：@tanstack/react-query-devtools 5.104.2、@testing-library/jest-dom 7.0.1、@testing-library/react 16.3.3、@testing-library/user-event 14.6.8、@types/node 26.6.5、@vitejs/plugin-react 6.1.2、eslint 10.12.0、eslint-plugin-react-refresh 0.5.7、globals 17.13.0、jsdom 30.1.2、postcss 8.5.30、prettier 3.9.10、supabase 2.120.0、typescript-eslint 8.71.2、vite 8.3.4、vitest / @vitest/coverage-v8 4.1.11。`bun outdated` 里 typescript 6.0.3→7.0.2 属于误报（`typescript` 有意指向 TS6，TS7 由 `@typescript/native` 提供），未改动；vitest 5 为大版本，另行处理。
- **构建产物变化**：入口 chunk gzip 26.0 KB → 31.1 KB。逐个回退定位到 rolldown 1.2.2 → 1.2.13（vite 的间接依赖，单独回退 vite / @vitejs/plugin-react 均不影响）：新版把 contexts、queryClient、apiPermissions、access 等小共享 chunk 合并进入口。按 manifest 统计首屏 JS 总量 560.3 KB → 558.8 KB、请求数 15 → 11，不是退化。
- **验证**：`bun run typecheck` 通过；`bun lint` 0 问题；`bun run test` 首次 178 文件 / 800 项中 799 项通过，失败的是已知偶发用例 `remoteEmployeeSelect.vitest.tsx`，单独运行通过，全量复跑 800/800 通过；`bun run build`、`bun run check:bundle` 通过。未在浏览器中逐页验证。

- **类别**：重构 / 路由
- **范围**：`src/routes/router.tsx`；新增 `src/routes/routeHelpers.tsx`、`src/routes/modules/*Routes.ts`（system、syney、workshop、production、tooling、inventory〔优迈 + 金坛〕、process〔别墅梯 + 包装〕）、`src/routes/router.vitest.ts`
- **摘要**：`router.tsx` 原有 953 行，70 个页面路由都重复写一遍 `Suspense` + `PermissionProtectedRoute` 包装。新增 `permissionRoute(path, permissionKey, Page)`、`redirectRoute`、`publicRoute` 三个辅助函数，路由按业务域拆到 `modules/` 下，`router.tsx` 只负责组合（约 75 行，路由相关文件合计约 520 行）。`permissionRoute` 额外在路由 `handle` 上记录 `permission`，便于测试和后续按路由读取权限。纯重构，路由行为不变。
- **测试**：新增 `router.vitest.ts`：布局内路由路径不重复；`PAGE_PERMISSION_ROUTES` 中每一项都存在同路径、同权限 key 的路由。已人为改错一个权限 key，确认该测试会失败。
- **验证**：重构前后各导出一次完整路由树快照（路径、errorElement、元素树、守卫的 permissionKey、懒加载页面组件），81 条路由逐行比对完全一致（临时脚本，已删除）。`bun run typecheck` 通过；`bunx eslint .` 0 问题；Vitest 178 个文件 / 800 项中 799 项通过，失败的是已知偶发超时用例 `ProductionOrderForm.vitest.tsx`，单独运行通过；`bun run build`、`check:bundle`（入口 gzip 26.0 KB）通过。未在浏览器中逐页点击验证。

## 2026-10-14

- **类别**：优化 / 服务层 / 配置
- **范围**：`src/services/supabase.ts`、`src/services/publicSupabase.ts`、`src/services/supabaseFetch.ts`（注释）、`src/config/queryClient.ts`；新增 `src/services/supabaseClients.vitest.ts`
- **摘要**：GET 查询遇到网络错误时原来有三层重试叠加：`createRetryingFetch` 3 次 × postgrest-js 2.112 内置重试 4 次（间隔 1s/2s/4s）× React Query 3 次，最坏 36 次请求、约 40 秒后用户才看到错误。① 两个 Supabase 客户端设置 `db: { retry: false }`，关闭 postgrest-js 内置重试，网络错误重试由 `createRetryingFetch` 负责。② React Query 对网络类错误（复用 `getErrorDisplayInfo` 的 `network` 分类）只再重试 1 次，同时兜底不经过 fetch 重试的 RPC/POST 查询；其他临时错误仍最多重试 2 次。最坏情况变为 6 次请求、约 4 秒。③ 修正上一条记录中 `isNonRetryableError` 的过度判断：`PGRST0xx`（连接失败、schema 缓存未加载等 503/504 临时错误）恢复为可重试，弥补关闭 postgrest-js 内置 503 重试后的空缺。
- **测试**：`queryClient.vitest.ts` 新增网络错误只重试 1 次、`PGRST002/003` 可重试的用例；新增 `supabaseClients.vitest.ts`，断言两个客户端都关闭了 `db.retry` 并注入了自定义 fetch。
- **验证**：`bun run typecheck` 通过；`bunx eslint .` 0 问题；Vitest 177 个文件 / 798 项全部通过。首次 `bun run test` 全量运行时 `ProductionOrderForm.vitest.tsx`、`remoteEmployeeSelect.vitest.tsx` 各 1 项超时失败，单独运行均通过，第二次全量运行全部通过，属于负载下的偶发超时，与本次改动无关。未在真实弱网环境下实测。

## 2026-10-14

- **类别**：优化 / 构建产物
- **范围**：新增 `src/utils/excelExport.worker.ts`、`src/utils/excelExportWorker.ts`；改写 `src/utils/productionOrderExcel.ts`、`src/utils/productionDailyReportExcel.ts`；删除 `productionOrderExcel.worker.ts`、`productionDailyReportExcel.worker.ts`
- **摘要**：原来生产工单导出和生产日报表导出各用一个 Worker，每个都完整打包了一份 `xlsx-js-style`（各约 852 KB）。现在合并为一个共享 Worker，按 `kind`（`productionOrder` / `productionDailyReport`）分派；启动 Worker 和下载文件的重复代码收进 `excelExportWorker.ts`。主线程兜底路径改为动态 `import()` 生成工作簿的模块，Worker 正常时主线程不再额外下载一份 xlsx（约 863 KB）。对外导出函数名、调用方式、文件名规则和 Worker 失败回退主线程的行为都不变。
- **验证**：`bun run typecheck` 通过；`bunx eslint .` 0 问题；`bun run build` 产物中两个 852 KB 的 Worker 变为一个 `excelExport.worker` 878 KB，`check:bundle` 通过（入口 gzip 26.2 KB）；`bun run test` 脚本测试 0 失败，Vitest 794/795 通过，失败的 `ProductionOrderForm.vitest.tsx` 是已记录的偶发超时用例，与本次改动无关，单独运行 4 项全部通过。未在浏览器中实际点导出验证下载文件。

## 2026-10-14

- **类别**：优化 / 配置 / 依赖 / 仓库卫生
- **范围**：`src/config/queryClient.ts`（+ 测试）、`src/features/workshop/OrderStatusDashboard/`（新增 `dashboardTableCells.tsx`）、`src/features/precision-finishing-cutting/index.tsx`、`src/features/tooling/ToolingData/index.tsx`、4 处扫码图标、`package.json`/`bun.lock`、`.gitignore`
- **摘要**：① React Query 默认配置：查询失败只有在没有缓存数据时才抛到路由错误边界，后台刷新失败不会再整页变成错误页；权限、参数、约束类确定性错误（HTTP 4xx，408/429 除外；`PGRST*`；SQLSTATE 22/23/42 类，如 `42501`）不再重试；`refetchOnReconnect` 改为 `true`，网络恢复后自动刷新过期数据。② ESLint 15 条警告清零：两个 `useCallback` 补上 `message` 依赖；`dashboardRenderUtils.tsx` 不再转发导出 `Text`/`Title`（调用方改为本地解构 `Typography`），可拖拽表头单元格和紧凑单元格两个组件拆到 `dashboardTableCells.tsx`。③ 仅 4 处使用的 `react-icons` `BiScan` 换成 heroicons `ViewfinderCircleIcon`，移除 `react-icons` 依赖。④ `*.tsbuildinfo` 加入 `.gitignore` 并取消跟踪。
- **测试**：`src/config/queryClient.vitest.ts` 新增 3 项（不重试的错误、错误边界抛出条件、408/429/网络错误仍可重试）。
- **验证**：`bun run typecheck` 通过；`bunx eslint .` 0 错误 0 警告；`bun run test` 脚本测试 0 失败，176 个 Vitest 文件 / 795 项全部通过；`bun run build`、`bun run check:bundle`（入口 gzip 26.2 KB）通过。未在浏览器中手动验证扫码图标显示和断网恢复刷新。

## 2026-10-14

- **类别**：文档 / 部署
- **范围**：`aliyun-fc/syney-store-report/README.md`、`aliyun-fc/supabase-proxy/README.md` 最小实例数建议
- **摘要**：用量明细显示 `syney-store-report` 10/1–10/14 每小时都有出账（含国庆凌晨），原因是控制台最小实例数 ≥ 1，实例常驻，闲置时内存仍计费。该函数只在手动拉取/打印入库单时调用，README 补充「最小实例数设为 0」及原因。`supabase-proxy` README 原写「预留实例建议 1 个」，改为写清 0（无请求不计费、有冷启动）与 1（无冷启动、7×24 计费）的取舍与费用估算。
- **验证**：仅文档改动，未运行测试；`bunx prettier --check`：`CHANGELOG.MD`、`supabase-proxy/README.md` 通过，`syney-store-report/README.md` 有格式告警，但改动前就已存在，未处理。控制台最小实例数由用户手动调整。

## 2026-10-14

- **类别**：修复 / 页面
- **范围**：`src/features/syney/ReportDetail/index.tsx` 入库单详情前端分页
- **摘要**：详情页把全部明细传给 `DetailTable`，未按当前页切片：pageSize=10、共 14 条时第 1 页显示全部 14 条，第 2 页仍是这 14 条但序号按页偏移成 11–24；"当前页小计"也合计了全部数据。pageSize=20 时只有一页，问题不显现。改为按 `page`/`pageSize` 切片后再传入表格（与 `PoDetail` 写法一致）；明细条数、选中金额、编辑行查找仍基于全部数据。
- **验证**：`bun run typecheck` 通过；`bunx eslint src/features/syney/ReportDetail` 0 问题。未在浏览器中实际翻页验证。

## 2026-10-13

- **类别**：修复 / 服务层 / 部署
- **范围**：新增 `aliyun-fc/supabase-proxy/`（FC Web 函数反代）、`scripts/package-supabase-proxy-fc.mjs`、`src/services/supabaseFetch.ts`；修改 `src/utils/env.ts`、`src/services/supabase.ts`、`src/services/publicSupabase.ts`、`package.json`、`.env.example`、`src/services/CLAUDE.md`
- **摘要**：中国移动网络访问 `*.supabase.co`（Cloudflare 前置、新加坡区域）偶发 `Failed to fetch`。① 新增阿里云 FC 香港区域透明反代：只放行 `/rest/v1/`、`/auth/v1/`、`/storage/v1/`、`/functions/v1/`，流式转发请求/响应并剥离 hop-by-hop 头，可选 `ALLOWED_ORIGINS` 白名单，上游失败返回 502，不新增鉴权（仍由 anon key + JWT + RLS 负责）；`bun run fc:package:supabase-proxy` 打包。② 前端新增可选 `VITE_REACT_APP_SUPABASE_PROXY_URL`，配置后两个 Supabase 客户端改走代理；登录态 `storageKey` 固定按 `VITE_REACT_APP_SUPABASE_URL` 的 project ref 生成（与 supabase-js 默认规则一致），切换或撤销代理不会掉登录。未配置时行为与原来一致（直连）。③ 两个客户端注入 `createRetryingFetch`：fetch 抛出网络错误时对 GET/HEAD 按 300ms/1000ms 重试 2 次；HTTP 错误响应、写操作与 RPC（POST）、已取消的请求不重试；token 刷新沿用 auth-js 自带的网络错误重试。
- **测试**：新增 `aliyun-fc/supabase-proxy/server.test.js`（7 项，含本地上游端到端转发、路径/Origin 拦截、上游失败 502，已纳入 `bun run test` 的 node 脚本测试）、`src/services/supabaseFetch.vitest.ts`（9 项）、`src/utils/env.vitest.ts`（4 项）。
- **验证**：`bun run typecheck` 通过；改动文件 `bunx eslint` 0 问题（`bun lint` 余 15 条警告均在无关的既有文件）；`bun run test` 38 项脚本测试 + 176 个 Vitest 文件 / 792 项全部通过（首次全量运行时 `ProductionOrderForm.vitest.tsx` 1 项失败，单独运行与第二次全量运行均通过，与本次改动无关）；`bun run build`、`bun run check:bundle`（入口 gzip 27.1 KB）通过；`bun run fc:package:supabase-proxy` 打包成功。本地启动代理对接真实项目：`/auth/v1/health` 200、REST 查询响应与直连一致、CORS 预检透传、非白名单路径 404。未部署到阿里云 FC，未在中国移动网络实测，未在浏览器中经代理登录验证。

## 2026-10-13

- **类别**：修复 / 页面
- **范围**：`src/features/production-order/MobileProductionOrderScanPage.tsx` 编辑模式机器编号带入
- **摘要**：编辑机器编号为「无」（`machine_equipment_id` 为 `null`）的工序明细时，原代码 `editingItem.machine_equipment_id ?? undefined` 把 `null` 转成「未选择」，页面显示「请选择机器编号」，直接保存会被拦截提示「请选择机器编号」，必须重新选一次「无」。改为原样带入 `null`（页面以 `null` 表示「无」、`undefined` 表示未选择，与新建选「无」及桌面端表单保存 `?? null` 的口径一致）。仅影响编辑已有明细的带入，新建与提交逻辑不变。
- **测试**：`MobileProductionOrderScanPage.vitest.tsx` 新增 1 项「编辑机器编号为「无」的明细时显示「无」，可直接保存」，修复前该用例失败、修复后通过。
- **验证**：`bun run typecheck` 通过；`bunx eslint src/features/production-order` 0 问题；该测试文件 4 项通过；`bun run test` 31 项脚本测试 + 174 个 Vitest 文件 / 779 项全部通过；`bun run build` 通过；`bun run check:bundle` 通过（入口 gzip 27.1 KB）。未在手机端浏览器实际编辑明细验证。

## 2026-10-13

- **类别**：重构 / 页面 / UI
- **范围**：`src/features/villa-lift/OrderList/index.tsx`（832 行）拆分；新增 `index.vitest.tsx`
- **摘要**：拆出 `VillaLiftOrderItemsModal.tsx`（原文件内 `ItemsModal` 明细编辑子弹窗，改名）、`useVillaLiftOrderBatchActions.ts`（批量删除、结案、反结案与标记完成日期，三个批量 mutation 移入）、`useVillaLiftOrderSearch.ts`（客户/项目/产品非受控输入框、三组日期范围、已提交筛选值与日期字符串、搜索/重置/切换页签）、`VillaLiftOrderToolbar.tsx`（新建、批量操作、搜索条件与导出按钮，权限开关以 `permissions` 对象传入）。`index.tsx` 保留权限、URL 状态、订单/明细弹窗状态、列表查询、新建/编辑/提交、导出提示（原内联 onClick 改为 `handleExportExcel`，函数体不变）、表格与分页，降至约 360 行。代码用脚本按原行号搬运，经忽略首尾空白后与 Prettier 格式化后的原文件逐行比对，差异仅为 import 拆分、props 改名（`selectedRowKeys.length` → `selectedCount` 等）、因缩进变浅合并的折行与原子弹窗分隔注释。批量操作 hook 的 `useCallback` 依赖补入作为参数传入的 `setSelectedRowKeys`（state setter 引用稳定，行为不变）。
- **测试**：新增 `index.vitest.tsx`（4 项），覆盖选中后显示批量按钮并批量结案、标记喷涂完成写入当天日期、搜索按输入值查询且切换已结案页签清空筛选、导出当前列表并提示条数；同一组测试临时指向拆分前的原组件也全部通过（临时文件已删除）。此前该页面没有测试。
- **验证**：`bun run typecheck` 通过；`bunx eslint src/features/villa-lift/OrderList` 0 问题；`bun run test` 31 项脚本测试 + 174 个 Vitest 文件 / 778 项全部通过；`bun run build` 通过；`bun run check:bundle` 通过（入口 gzip 27.1 KB）。未做浏览器端到端验证。

## 2026-10-13

- **类别**：重构 / 服务层
- **范围**：`src/services/apiProductionOrders.ts`（832 行）拆分为四个文件；新增 `apiProductionOrders.vitest.ts`
- **摘要**：拆出 `apiProductionOrderTypes.ts`（班别、工单行/新增/更新、带员工、列表项、导出、筛选、导出进度、按项目号生产明细类型）、`apiProductionOrderExportData.ts`（前端 Excel 导出取数：导出 select、按 ID 分批、按筛选分页取 ID、分块导出与进度回调、排序；与既有服务端导出任务文件 `apiProductionOrderExport.ts` 区分）、`apiProductionOrderProjectItems.ts`（`getProductionItemsByProjectNo` 按项目号分页查询明细并带出工单日期/班别/员工）。原文件保留列表（含正工时/合格工时/效率汇总）、详情、增删改、批量更新与当天工单查询，`export *` 重新导出类型，并显式重新导出 5 个导出函数/常量与 `getProductionItemsByProjectNo`，29 个引用方（含 Excel worker 的类型导入）与两处 `vi.mock('@/services/apiProductionOrders')` 均未改动。列表与导出取数中重复的筛选逻辑本次未合并，保持原样。函数体按行号原样搬运，经与 Prettier 格式化后的原文件逐行比对：原文件代码行全部保留，新增内容只有 import/export 行。
- **测试**：新增 `apiProductionOrders.vitest.ts`（3 项，链式 supabase mock），覆盖列表工时/效率汇总与标准工时为 0 的合格明细标记、分块导出去重排序与进度回调、按项目号明细的工单字段带出；此前该服务没有直接的单元测试。
- **验证**：`bun run typecheck` 通过；四个服务文件 `bunx eslint` 0 问题；`bun run test` 31 项脚本测试 + 173 个 Vitest 文件 / 774 项全部通过；`bun run build` 通过；`bun run check:bundle` 通过（入口 gzip 27.1 KB）。未做浏览器端到端验证（未实际导出工单 Excel）。

## 2026-10-13

- **类别**：重构 / 页面 / UI
- **范围**：`src/features/production-order/MobileProductionOrderScanPage.tsx`（842 行）拆分；新增 `MobileProductionOrderScanPage.vitest.tsx`
- **摘要**：拆出 `mobileProductionOrderScanTypes.ts`（弹层类型、项目号数据、路由 state 类型、`formatDisplayValue`）、`useMobileProductionOrderScanForm.ts`（项目号/工序/机器与 10 个数量、外协、调机、备注字段 state 及 `resetForm`）、`useMobileProductionOrderScanOptions.tsx`（项目号/机器查询、工序匹配查询与项目号/工序/机器选项、当前机器显示文本）、`MobileProductionOrderScanHeader.tsx`（标题、扫码按钮、录入日期与员工）、`MobileProductionOrderScanBasicInfo.tsx`（项目号/型号/工序/机器选择区）、`MobileProductionOrderScanQuantitySections.tsx`（数量明细、调机与外协、备注）。页面保留员工端权限判断、扫码/编辑带入、提交（含当天工单查找/创建与缓存失效）、底部按钮与三个选择弹层，降至约 450 行。代码用脚本按原行号搬运，经忽略首尾空白后与 Prettier 格式化后的原文件逐行比对，差异仅为 import 拆分、因缩进变浅合并的折行与两个 `useEffect` 依赖数组；两个 `useEffect` 依赖补入从表单 hook 取得的 state setter（引用稳定，不会多触发）。
- **测试**：新增 `MobileProductionOrderScanPage.vitest.tsx`（3 项），覆盖非员工端提示、编辑模式带出原明细并保存后调用更新与返回、新建时项目号/工序/机器/来料数量的依次校验；同一组测试临时指向拆分前的原组件也全部通过（临时文件已删除）。此前该页面没有测试。
- **发现但未修改**：编辑模式带入明细时 `setMachineEquipmentId(editingItem.machine_equipment_id ?? undefined)` 会把「机器编号为无（null）」的明细变成「未选择」，保存时提示「请选择机器编号」需重新选「无」；原代码即如此，本次重构保持不变，待确认是否需要修复。
- **验证**：`bun run typecheck` 通过；`bunx eslint src/features/production-order` 0 问题；`bun run test` 31 项脚本测试 + 172 个 Vitest 文件 / 771 项全部通过；`bun run build` 通过；`bun run check:bundle` 通过（入口 gzip 27.1 KB）。未做手机端浏览器端到端验证。

## 2026-10-13

- **类别**：重构 / 页面 / UI
- **范围**：`src/features/workshop/EmployeeList/index.tsx`（859 行）拆分；新增 `index.vitest.tsx`
- **摘要**：拆出 `useEmployeeAuthAccountActions.ts`（为现有员工开通账号、重置密码、解绑、重新绑定的弹窗状态、表单 ref、mutation 与回调，三个弹窗的取消逻辑收为 `handleCancel*`）、`useEmployeeBatchAuthAccounts.tsx`（批量开通账号确认与逐个创建、失败汇总弹窗）、`useEmployeeDelete.tsx`（删除前生产工单引用检查与确认删除）、`EmployeeToolbar.tsx`（工具栏与搜索）、`EmployeeAccountModals.tsx`（三个账号弹窗）。`index.tsx` 保留分页/搜索/选择状态、员工新建/编辑表单与提交（新建时同时开通账号复用 hook 返回的 `createEmployeeAuthMutation`）、表格与分页，降至约 255 行。代码用脚本按原行号搬运，经忽略首尾空白后与 Prettier 格式化后的原文件逐行比对，差异仅为 import 拆分、props 改名、弹窗取消回调改为 hook 函数及依赖数组。三个 hook 的 `useCallback` 依赖补入作为参数传入的 `setSelectedRowKeys`（state setter 引用稳定，行为不变）。
- **测试**：新增 `index.vitest.tsx`（4 项），覆盖未选择时解绑/批量开通的提示、未绑定员工可打开开通弹窗但不能重置密码、已绑定员工不能重复开通且解绑弹出确认；同一组测试临时指向拆分前的原组件也全部通过，确认行为一致（临时文件已删除）。此前该页面没有测试。
- **验证**：`bun run typecheck` 通过；`bunx eslint src/features/workshop/EmployeeList` 0 问题；目录 `bunx vitest run` 4 项通过；`bun run test` 31 项脚本测试 + 171 个 Vitest 文件 / 768 项全部通过；`bun run build` 通过；`bun run check:bundle` 通过（入口 gzip 27.1 KB）。未做浏览器端到端验证（未实际开通/解绑账号）。

## 2026-10-13

- **类别**：重构 / 页面 / UI
- **范围**：`src/features/workshop/OrderList/WorkshopOrderProductionStats.tsx`（865 行）拆分；新增 `WorkshopOrderProductionStats.vitest.tsx`
- **摘要**：拆出 `workshopOrderProductionStatsColumns.tsx`（工序颜色、`getOperationColor`、生产记录列定义 `recordColumns`、`OperationSummary` 类型）、`WorkshopOrderOperationRecordsTable.tsx`（单个工序的记录表与不良合计行，原内联在页签 `children` 中）、`WorkshopOrderInfoHeader.tsx`（原文件内 `OrderInfoHeader`：结案提醒、订单基础信息、出库进度、车间流转，改名为 `WorkshopOrderInfoHeader`）。主组件保留工序分组、未选中/加载中/无记录状态与页签，降至约 245 行；`index.tsx` 引用与 `index.vitest.tsx` 的 mock 未改动。代码用脚本按原行号搬运，经忽略首尾空白后与 Prettier 格式化后的原文件逐行比对，差异仅为组件改名、antd 导入拆分与记录表改为组件调用。
- **测试**：新增 `WorkshopOrderProductionStats.vitest.tsx`（3 项），覆盖未选中订单提示、按工序分组的合格汇总与合计行、出库已满时结案提醒并回调「已结案」；此前该组件在测试中一直被 mock，没有渲染覆盖。
- **验证**：`bun run typecheck` 通过；`bunx eslint src/features/workshop/OrderList` 0 问题；目录 `bunx vitest run` 6 文件 13 项通过；`bun run test` 31 项脚本测试 + 170 个 Vitest 文件 / 764 项全部通过；`bun run build` 通过；`bun run check:bundle` 通过（入口 gzip 27.1 KB）。未做浏览器端到端验证。

## 2026-10-13

- **类别**：重构 / 服务层
- **范围**：`src/services/apiPrecisionCuttingTransfers.ts`（883 行）拆分为三个文件；新增 `apiPrecisionCuttingTransfersCalculations.vitest.ts`
- **摘要**：拆出 `apiPrecisionCuttingTransfersTypes.ts`（车间/审核/接收人/操作人常量与精切转移行、新增、更新、筛选、统计、导出类型）与 `apiPrecisionCuttingTransfersCalculations.ts`（固定操作人名单校验、筛选条件拼装、转移数量/不良数/长料长度与数量校验、新增/更新数据规整、`roundTo`、`chunkArray`）。原文件保留 Supabase 取数与增删改（列表、详情、按项目号生产明细映射、导出含不良重量、数量统计、增删改、项目比重查询），`export *` 重新导出类型与常量，11 个引用方与 `permissions.vitest.tsx` 的模块 mock 均未改动。函数体按行号原样搬运，经与 Prettier 格式化后的原文件逐行比对：原文件代码行全部保留，新增内容只有 import/export 行。
- **测试**：新增 `apiPrecisionCuttingTransfersCalculations.vitest.ts`（5 项），覆盖新增数据规整与默认值、操作人名单/不良数/长料校验中文错误、更新数据只规整传入字段、筛选条件转查询调用、分块与保留小数；此前这些函数没有直接的单元测试。
- **验证**：`bun run typecheck` 通过；三个服务文件 `bunx eslint` 0 问题；精切转移与车间订单相关 `bunx vitest run` 8 文件 21 项通过；`bun run test` 31 项脚本测试 + 169 个 Vitest 文件 / 761 项全部通过；`bun run build` 通过；`bun run check:bundle` 通过（入口 gzip 27.1 KB）。未做浏览器端到端验证。

## 2026-10-13

- **类别**：重构 / 工具函数
- **范围**：`src/utils/excelUtils.ts`（888 行）拆分为四个文件；新增 `syneyExcelOrderInference.vitest.ts`
- **摘要**：拆出 `excelUtilsTypes.ts`（`ExcelData`、`ExcelRow`、`ValidationResult`、`TransformedOrderData`，`excelUtils.ts` 以 `export type *` 重新导出）、`excelZip64.ts`（ZIP64 常量与 `normalizeZip64ExcelBuffer` 本地文件头/中央目录大小回填）、`syneyExcelOrderInference.ts`（西尼采购单按生产编号推断规格、后备规格推断、后板商标提取、前/后/中板工艺要求提取）。`excelUtils.ts` 保留 xlsx 解析与有效区域计算、数据校验、Excel 日期转换、订单数据转换与导入流程。`@utils/excelUtils` 的类型导入与 `ExcelUpload.tsx` 的动态 import 均未改动；构建后三个新模块仍只打进 `excelUtils` 懒加载 chunk，入口包不含。函数体按行号原样搬运，经与 Prettier 格式化后的原文件逐行比对，差异仅为 `inferConsistentSpecFromRows` 加 `export` 后签名折行。
- **测试**：新增 `syneyExcelOrderInference.vitest.ts`（6 项），覆盖后板商标提取、工艺要求否定词排除与汇总、后备规格推断、按前沿板件号与中板规格推断、非 ZIP 数据原样返回、ZIP64 本地文件头大小回填；此前推断规则仅经 `transformToOrderData` 1 项间接覆盖，ZIP64 处理无测试。
- **验证**：`bun run typecheck` 通过；四个文件 `bunx eslint` 0 问题；Excel 与采购单相关 `bunx vitest run` 7 文件 64 项通过（含两处懒加载守卫）；`bun run test` 31 项脚本测试 + 168 个 Vitest 文件 / 756 项全部通过；`bun run build` 通过；`bun run check:bundle` 通过（入口 gzip 27.1 KB）。未做浏览器端到端验证（未实际上传采购单 Excel）。

## 2026-10-13

- **类别**：重构 / 服务层
- **范围**：`src/services/apiWorkshopOrders.ts`（906 行）拆分为四个文件；新增 `apiWorkshopOrdersCalculations.vitest.ts`
- **摘要**：拆出 `apiWorkshopOrdersCalculations.ts`（被引用项目号文案、重复项目号查找、文本/数字规整、简图存储路径、订单输入规整与有效内容校验、`buildSalesOrderPayload` 新建/更新数据、`buildWorkshopOrderStatusUpdateValues`）、`apiWorkshopOrderDeleteBlockers.ts`（`WorkshopOrderDeleteBlocker`、删除前生产/挤压明细引用检查 `getWorkshopOrderDeleteBlockers` 与 `assertWorkshopOrdersNotReferenced`）、`apiWorkshopOrderSketches.ts`（订单简图存储桶上传/删除/下载）。原文件保留订单列表（含出库汇总与可结案排序）、选项、详情、项目号查重与增删改，并重新导出 `findDuplicateProjectNos`、`buildWorkshopOrderStatusUpdateValues`、`getWorkshopOrderDeleteBlockers`、`WorkshopOrderDeleteBlocker`、`downloadWorkshopOrderSketchFile`，引用方与 `vi.mock('@/services/apiWorkshopOrders')` 的测试均未改动。`SalesOrderInsert/Update` 内部类型随 payload 构造移入计算文件，未对外导出。函数体按行号原样搬运；原文件此前未完全经过 Prettier，搬运后统一格式化，经与 Prettier 格式化后的原文件逐行比对，差异仅为两处函数签名因加 `export` 折行。
- **测试**：新增 `apiWorkshopOrdersCalculations.vitest.ts`（4 项），覆盖订单输入规整、无有效内容报错、新建/更新 payload 的 status 与 closed_at 写入规则、被引用项目号文案省略；既有 `apiWorkshopOrders.vitest.ts`、`apiWorkshopOrderOptions.vitest.ts` 不改动仍通过。
- **验证**：`bun run typecheck` 通过；四个服务文件 `bunx eslint` 0 问题；`bun run test` 31 项脚本测试 + 167 个 Vitest 文件 / 750 项全部通过；`bun run build` 通过；`bun run check:bundle` 通过（入口 gzip 27.1 KB）。中途按目录并行运行时 `ProductionOrderForm.vitest.tsx` 有 1 项因机器负载超时（单项 17 秒，导入阶段 44 秒），该目录本轮未改动，单独重跑 4 项通过，随后全量运行全部通过。未做浏览器端到端验证。

## 2026-10-13

- **类别**：重构 / 服务层
- **范围**：`src/services/apiMaterialTransfers.ts`（951 行）拆分为三个文件；新增 `apiMaterialTransfersCalculations.vitest.ts`
- **摘要**：拆出 `apiMaterialTransfersTypes.ts`（车间/审核/接收人常量、物料转移行/新增/更新/筛选/统计类型、`TransferWorkshopStat`、`ProjectTransferStats`、`MaterialTransferOrderProgress`）与 `apiMaterialTransfersCalculations.ts`（`applyMaterialTransferFilters` 筛选条件拼装、转移数量与操作人校验、新增/更新数据规整、`computeOrderProgress`、`buildOrderProgressMap`）。原文件保留 Supabase 取数与增删改（项目号/型号/长度选项、列表与订单外观补充、详情、导出、数量统计、增删改、按项目号统计与批量聚合），`export *` 重新导出类型与常量，并显式重新导出 `computeOrderProgress`、`buildOrderProgressMap`，15 个引用方与测试的导入路径均未改动。函数体按行号原样搬运，经逐行比对：原文件代码行全部保留，新增内容只有 import/export 行。
- **测试**：新增 `apiMaterialTransfersCalculations.vitest.ts`（5 项），覆盖新增数据去空格与操作人去重、数量/操作人校验中文错误、更新数据只规整传入字段、筛选条件转查询调用、订单进度合并；此前这些函数没有直接的单元测试。
- **验证**：`bun run typecheck` 通过；三个服务文件 `bunx eslint` 0 问题；物料转移相关 `bunx vitest run` 4 文件 14 项通过；`bun run test` 31 项脚本测试 + 166 个 Vitest 文件 / 746 项全部通过；`bun run build` 通过；`bun run check:bundle` 通过（入口 gzip 27.1 KB）。未做浏览器端到端验证。

## 2026-10-13

- **类别**：重构 / 页面 / UI
- **范围**：`src/features/workshop/OrderList/index.tsx`（970 行）拆分；新增 `WorkshopOrderControls.vitest.tsx`
- **摘要**：拆出 `types.ts`（`WorkshopOrder`、`WorkshopOrderProcessSchedule`、`WorkshopOrderProcessScheduleStatus`，`index.tsx` 以 `export type` 重新导出，外部 10 处 `@/features/workshop/OrderList` 与目录内 `./index` 的类型导入均未改动）、`useWorkshopOrderDelete.tsx`（删除前关联校验弹窗与确认删除，删除 mutation 移入）、`useWorkshopOrderStatusActions.ts`（单条结案/改回生产中与批量状态修改，批量状态 mutation 移入）、`WorkshopOrderStatusTabs.tsx`（生产中/已结案页签与数量徽标）、`WorkshopOrderToolbar.tsx`（新增/编辑/批量状态/删除/打印/导出按钮与已选数量）、`WorkshopOrderSearchPanel.tsx`（筛选条件面板）。`index.tsx` 保留 URL 与筛选状态、列表查询、打印/导出/新建/编辑/提交/表格筛选回调、上下分栏表格与生产统计、表单弹窗，降至约 550 行。函数体与 JSX 用脚本按原行号搬运，仅替换为 props；经逐行比对，原文件中仅 props 改名涉及的行不同。两个 hook 的 `useCallback` 依赖补入作为参数传入的 `setSelectedRowKeys`/`setActiveOrder`（state setter 引用稳定，行为不变）。
- **测试**：新增 `WorkshopOrderControls.vitest.tsx`（4 项），覆盖批量改为生产中/批量结案回调、无状态权限时隐藏批量按钮与导出回调、未选中时导出禁用、状态页签数量徽标与切换回调；既有 `index.vitest.tsx` 的布局与按钮权限 key 断言不改动仍通过。
- **验证**：`bun run typecheck` 通过；`bunx eslint src/features/workshop/OrderList` 0 问题；目录 `bunx vitest run` 通过；`bun run test` 31 项脚本测试 + 165 个 Vitest 文件 / 741 项全部通过；`bun run build` 通过；`bun run check:bundle` 通过（入口 gzip 27.1 KB）。未做浏览器端到端验证。

## 2026-10-13

- **类别**：重构 / 页面 / UI
- **范围**：`src/features/quality/ReworkRepair/index.tsx`（1004 行）拆分；新增 `ReworkRepairControls.vitest.tsx`
- **摘要**：拆出 `reworkRepairFormUtils.ts`（流程阶段类型与配置 `WORKFLOW_STAGES` 及按 key/状态索引、表单字段类型、默认表单值、URL 参数解析、订单带出文本、`toFormValues`/`buildPayload`）、`ReworkRepairStageFields.tsx`（车间/生产部/技术部/质量部四个 `memo` 字段分组组件）、`ReworkRepairToolbar.tsx`（新建/处理/删除按钮）、`ReworkRepairFormModal.tsx`（按处理阶段切换字段分组的表单弹窗，`form` 仍由父组件持有）。`index.tsx` 保留 URL 参数、列表与选择状态、新建/处理/删除/提交/页签切换/搜索回调、项目号带出与编号回填，降至约 400 行。工具函数、字段组件与页面逻辑用脚本按原行号搬运；工具栏与弹窗 JSX 经替换回原变量名后与原文件逐行比对一致。
- **测试**：新增 `ReworkRepairControls.vitest.tsx`（4 项），覆盖车间页签新建/处理回调、非车间页签隐藏新建并显示阶段文案、弹窗按阶段渲染字段分组、`buildPayload` 去空格与日期格式化；此前该页面没有渲染测试。
- **验证**：`bun run typecheck` 通过；`bunx eslint src/features/quality/ReworkRepair` 0 问题；目录及 `keyboardTableIntegration.vitest.ts` `bunx vitest run` 2 文件 33 项通过；`bun run test` 31 项脚本测试 + 164 个 Vitest 文件 / 737 项全部通过；`bun run build` 通过；`bun run check:bundle` 通过（入口 gzip 27.1 KB）。未做浏览器端到端验证。

## 2026-10-13

- **类别**：重构 / 服务层
- **范围**：`src/services/apiProductionScheduling.ts`（1073 行）拆分为三个文件；新增 `apiProductionSchedulingCalculations.vitest.ts`
- **摘要**：拆出 `apiProductionSchedulingTypes.ts`（`ProductionSchedulingFilters`、`ProductionSchedulingOrder`、`ProductionSchedulingOrderUpdate` 等公开类型、`PRODUCTION_SCHEDULING_PROCESS_OPTIONS` 工序常量，以及取数与计算共用的 `ProcessStandardCapacityRow`）与 `apiProductionSchedulingCalculations.ts`（文本/数量规整、工序解析、工序排程初始化与按工艺流程对齐、已排数量、标准产能匹配、排程行展开等纯函数）。原文件保留 Supabase 取数与保存（已加工数量、转移汇总、标准产能分页取数、筛选查询、订单列表、长度选项、保存排产），`export *` 重新导出类型，并显式重新导出原有 6 个公开工序函数，7 个引用方导入路径均未改动。仅在取数/保存中使用的内部类型与分页常量留在原文件，不对外暴露。函数体按行号原样搬运，经逐行比对：原文件代码行全部保留，新增内容只有 import/export 行。
- **测试**：新增 `apiProductionSchedulingCalculations.vitest.ts`（4 项），覆盖工序编号/名称解析（含"自动切"归为切割）、已排不足时补余排记录、订单已排数量取各工序最大值、百分比计算；此前该服务没有单元测试。
- **验证**：`bun run typecheck` 通过；三个服务文件 `bunx eslint` 0 问题；相关 `bunx vitest run` 3 文件 9 项通过；`bun run test` 31 项脚本测试 + 163 个 Vitest 文件 / 733 项全部通过；`bun run build` 通过；`bun run check:bundle` 通过（入口 gzip 27.1 KB）。未做浏览器端到端验证。

## 2026-10-13

- **类别**：重构 / 页面 / UI
- **范围**：`src/features/workshop/ProductionScheduling/index.tsx`（1122 行）拆分；新增 `ProductionSchedulingControls.vitest.tsx`
- **摘要**：拆出 `productionSchedulingUtils.tsx`（搜索/排产表单类型、默认筛选与分页常量、进度选项与快速筛选标签、渲染函数、进度计算、订单日期解析、表单初始值与保存 payload、汇总统计）、`productionSchedulingColumns.tsx`（`makeOrderColumns` 列定义）、`ProductionSchedulingHeader.tsx`（标题与进度快速筛选标签）、`ProductionSchedulingSearchBar.tsx`（搜索表单）、`ProductionSchedulingSummaryBar.tsx`（汇总统计、导出与刷新）、`ProductionSchedulingEditModal.tsx`（排产编辑弹窗，`schedulingForm` 仍由父组件持有）。`index.tsx` 保留筛选/分页/选择状态、查询与保存、导出（Excel 动态 import 与预加载仍在页面内，`lazyDocumentModules.vitest.ts` 无需改动）、紧凑行表格与分页，降至约 340 行。函数体与 JSX 原样搬运，仅替换为 props；快速筛选标签的点击逻辑原样收进 `handleProgressStatusChange`，原组件内每次渲染重建的 `PROGRESS_STATUS_TAGS` 改为模块常量。
- **测试**：新增 `ProductionSchedulingControls.vitest.tsx`（4 项），覆盖快速筛选标签回调、搜索栏提交值与重置、汇总条选中导出/刷新、编辑弹窗保存/取消；此前该页面没有渲染测试。
- **验证**：`bun run typecheck` 通过；`bunx eslint src/features/workshop/ProductionScheduling` 0 问题；Prettier 检查通过；目录及相关守卫测试 `bunx vitest run` 4 文件 60 项通过；`bun run test` 31 项脚本测试 + 162 个 Vitest 文件 / 729 项全部通过；`bun run build` 通过；`bun run check:bundle` 通过（入口 gzip 27.1 KB）。未做浏览器端到端验证。

## 2026-10-13

- **类别**：重构 / 页面 / UI
- **范围**：`src/features/production-order/index.tsx`（1295 行）拆分；`src/features/lazyDocumentModules.vitest.ts` 守卫路径更新；新增 `ProductionOrderManagementControls.vitest.tsx`
- **摘要**：拆出三个 hook：`useProductionOrderManagementAccess.ts`（管理锁定/解锁、改密码状态与回调、员工视图自动锁定效果）、`useProductionOrderExport.ts`（工单导出与夜宵明细导出、Excel 动态加载与预加载）、`useProductionOrderSubmit.ts`（工单创建/编辑提交，含工序同步 `syncOrderItemsSequentially`，原 5 个 mutation 移入该 hook）；拆出三个组件：`ProductionOrderManagementLock.tsx`（管理锁定界面）、`ProductionOrderManagementPasswordModal.tsx`（改密码弹窗，原页面内两处重复实现合并为一份）、`ProductionOrderAdminToolbar.tsx`（管理工具栏）；`productionOrderPageUtils.ts` 承载表单类型与 `isAuditedRecord`。页面保留筛选、表格、分页、批量审核、删除与详情弹窗，降至约 590 行。函数体与 JSX 原样搬运，仅替换为 props/hook 返回值；导出 `useCallback` 依赖补入 `setSelectedRowKeys`。`lazyDocumentModules.vitest.ts` 中两条工单 Excel 动态 import 的源文件改为 `useProductionOrderExport.ts`，预加载触发断言指向 `ProductionOrderAdminToolbar.tsx`（断言条数与语义不变）。
- **测试**：新增 `ProductionOrderManagementControls.vitest.tsx`（4 项），覆盖锁定界面修改密码按钮、提交管理密码回调 `onUnlock`、工具栏批量审核/反审核/锁定、工具栏修改密码按钮；此前这些回调连接没有渲染覆盖。
- **验证**：`bun run typecheck` 通过；`bunx eslint src/features/production-order src/features/lazyDocumentModules.vitest.ts` 0 错误 0 警告；目录内 `bunx vitest run` 11 项通过（既有 3 项 + 表单 4 项 + 管理控件 4 项）；`bun run test` 31 项脚本测试 + 161 个 Vitest 文件 / 725 项通过（期间有两次全量运行失败：一次为守卫路径未更新，已修复；另一次偶发失败未能定位到具体用例，此后三次完整运行均通过）；`bun run build` 通过；`bun run check:bundle` 通过（入口 gzip 27.1 KB）。未做浏览器端到端验证。

## 2026-10-13

- **类别**：重构 / 页面 / UI
- **范围**：`src/features/production-order/ProductionOrderForm.tsx`（1364 行）拆分；新增 `ProductionOrderForm.vitest.tsx`
- **摘要**：拆出 `productionOrderFormTypes.ts`（`ProductionOrderFormProps`、`OrderItem`、`ProjectNoData`、匹配等级标签/颜色、工序表单初始值）、`ProductionOrderFormBaseFields.tsx`（日期、操作人、班别、工时、备注等基础字段）、`ProductionOrderFormItemsMobileList.tsx`（紧凑模式工序卡片列表）、`ProductionOrderFormItemsTable.tsx`（桌面模式工序表格，列定义原样保留）、`ProductionOrderFormItemModal.tsx`（添加/编辑工序弹窗，`itemForm` 仍由父组件持有）。父组件保留订单表单状态、工序增删改回调与主 `Form`，降至约 500 行；删除工序统一经 `handleDeleteItem`，桌面表格与移动端的删除确认方式保持原有差异。新建组件命名统一加 `ProductionOrderForm` 前缀，避免与同目录既有的 `ProductionOrderItem*` 文件混淆。
- **测试**：新增 `ProductionOrderForm.vitest.tsx`（4 项），覆盖桌面模式基础字段与添加弹窗、编辑弹窗、删除工序后行移除、紧凑模式移动端添加；此前该表单在测试中一直被 mock，拆分后的回调连接没有真正的渲染覆盖。
- **验证**：`bun run typecheck` 通过；`bunx eslint src/features/production-order` 0 问题；`bunx vitest run` 目录内 4 项新增 + 3 项既有通过；`bun run test` 31 项脚本测试 + 160 个 Vitest 文件 / 721 项全部通过；`bun run build` 通过；`bun run check:bundle` 通过（入口 gzip 27.1 KB）。未做浏览器端到端验证。

## 2026-10-13

- **类别**：重构 / 页面 / UI
- **范围**：`src/features/workshop/OrderStatusDashboard/index.tsx`（1231 行）拆分；`src/features/lazyDocumentModules.vitest.ts` 守卫路径更新
- **摘要**：拆出 `dashboardColumns.tsx`（`createOrderStatusDashboardColumns` 纯函数，承接原 270 行列定义 useMemo，常量 `STATUS_COLOR` 与岗位列顺序一并迁入）、`OrderStatusDashboardHeader.tsx`（标题与「看板/导出/刷新」按钮区）、`OrderStatusDashboardSearchBar.tsx`（搜索表单区）、`useOrderStatusDashboardExport.ts`（导出当前筛选结果逻辑与 Excel 动态加载、悬停/聚焦预加载）；`index.tsx` 保留 URL 参数状态、表格、分页、弹窗与结案逻辑，降至约 550 行。JSX 与回调以原样搬运，仅替换为 props 名称；导出的 `total` 判断保持 `data?.total` 语义。`lazyDocumentModules.vitest.ts` 中该页动态 import 的源文件改为 hook 文件，并新增 `PRELOAD_TRIGGER_FILES` 映射，使悬停/聚焦预加载断言指向 Header 组件，断言条数与语义不变。
- **验证**：`bun run typecheck` 通过；改动目录 `bunx eslint` 0 错误（剩余 13 条 warning 均来自未改动的 `dashboardRenderUtils.tsx`）；目录相关 `bunx vitest run` 8 文件 26 项通过；`bun run test` 31 项脚本测试 + 159 个 Vitest 文件 / 717 项全部通过（首次全量运行时 `lazyDocumentModules.vitest.ts` 因源文件路径变更失败，已修正后通过）；`bun run build` 通过；`bun run check:bundle` 通过（入口 gzip 27.1 KB）。未做浏览器端到端验证（列表、弹窗、导出、结案未在页面上手动点击）。

## 2026-10-13

- **类别**：重构 / 服务层
- **范围**：`src/services/apiOrderStatusDashboard.ts`（1398 行）拆分为三个文件
- **摘要**：拆出 `apiOrderStatusDashboardTypes.ts`（类型、常量、REWORK 状态颜色/标签、EMPTY KPIs）与 `apiOrderStatusDashboardCalculations.ts`（工序匹配索引、生产/包装明细、返工汇总、岗位列等纯计算函数）；原文件仅保留请求函数（`getAllProcessStandardJobRows`、`getPackagingWorkOrderRowsByProjectNos`、`getOrderStatusDashboard`、`getOrderStatusDashboardForExport`），并 `export *` 重新导出类型与原有公开函数，6 个引用方与测试的导入路径均未改动。函数体按行号原样搬运，业务逻辑未改，仅经过 Prettier 格式化。
- **验证**：`bun run typecheck` 通过；目标文件 `bunx eslint` 无输出；`bunx vitest run` 覆盖订单现状看板相关 4 个测试文件 20 项通过；`bun run test` 31 项脚本测试 + 159 个 Vitest 文件 / 717 项全部通过；`bun run build` 通过；`bun run check:bundle` 通过（入口 gzip 27.1 KB）。未做浏览器端到端验证。

## 2026-10-12

- **类别**：页面 / UI
- **范围**：优迈货品资料加「复制新增」（参考刀具资料，全字段原样带出、全部可改）
- **摘要**：`youmai/ProductData/index.tsx` 仿照 `tooling/ToolingData/index.tsx`：新增 `isCopyCreate` 状态与 `handleCopyCreate`（非单选提示「请选择一条数据进行复制新增」）、工具栏编辑按钮后加 `DocumentDuplicateIcon`「复制新增」按钮（`YOUMAI_MANAGE_PERMISSION_KEY` + 查看员守卫）、Modal 标题「复制新增优迈货品资料」、表单 `initialValues` 改为 `(isEdit || isCopyCreate) && editingRecord`、提交沿用创建分支与既有物料编码唯一中文校验（`material_code` 保留原值由用户改）。表单组件未动。新增 `ProductData/index.vitest.tsx`（单选校验 + 标题/initialValues + 只调 create 不调 update）。
- **验证**：`bun run typecheck` 通过；目标文件 `bunx vitest run` 2 项通过；目标 2 文件 `bunx eslint` 无输出；改动文件 Prettier 格式化；`bun run test` 31 项脚本测试 + 159 个 Vitest 文件 / 717 项全部通过（较上轮 +1 文件 / +2 项）；未跑 `bun run build`；未做浏览器登录后端到端操作验证。

## 2026-10-09

- **类别**：页面 / UI
- **范围**：金檀木业素材资料、型材资料、配件资料加「查看」行详情抽屉与快捷新建入库/出库（参考刀具资料抽屉）
- **摘要**：三张资料表（`JintanParts/Profiles/MaterialsDataTable.tsx`）加右侧「库存/出入库」查看列（有任一库存/出入库权限才渲染，`scroll.x` 补 120）；三页 `index.tsx` 加 `detailRecord` 与 `canOpenDetail` 并挂载抽屉。新建 `Jintan*DataDetailDrawer.tsx`（资料头 + 当前库存摘要/错误重试 + 快捷新建入库/出库 + 入库/出库记录 Tabs，成功留在抽屉内刷新，无审核、建单直接更新库存）与 `Jintan*StockRecordsTabs.tsx`（数量/备注/创建时间，10 条分页）及 `useJintan*DataDetail.ts`（库存详情 + 出入库记录，键挂在库存/出入库根下以沿用 mutation 失效链）。服务层：3 个 `getJintan*InventoryByDataId`（`maybeSingle`，缺行返回 null，抽屉内提示暂不能建单）与 6 个出入库列表函数加可选 `inventoryId` + `signal` 筛选；`queryKeys.ts` 加 3 个 `detail` 与 6 个 `byInventory` 键。6 个出入库表单加 `quickInventory` 快捷锁定模式（隐藏选择器、出库保留 `≤当前库存` 上限校验），原独立页面表单行为不变。测试：3 个 `index.vitest` 各 +1 查看打开用例，新增 3 个抽屉 `vitest`（头/库存/Tab + 快捷建单走 create）。
- **验证**：`bun run typecheck` 通过；目标 6 文件 `bunx vitest run` 18 项通过；改动目录 `bunx eslint` 0 错误 0 警告；改动文件 Prettier 格式化；`bun run test` 31 项脚本测试 + 158 个 Vitest 文件 / 715 项全部通过（较上轮 +3 文件 / +12 项）；`bun run build` 通过；`git diff --check` 无问题。未做浏览器登录后端到端操作验证，前端尚未发布。

## 2026-10-09

- **类别**：页面 / UI
- **范围**：金檀木业素材资料、型材资料、配件资料加「复制新增」（参考刀具资料，全字段原样带出、全部可改）
- **摘要**：三页 `PartsData/ProfilesData/MaterialsData/index.tsx` 同构仿照 `ToolingData/index.tsx`：新增 `isCopyCreate` 状态与 `handleCopyCreate`（非单选提示「请选择一条数据进行复制新增」）、工具栏编辑按钮后加 `DocumentDuplicateIcon`「复制新增」按钮（同页权限键 + 查看员守卫）、Modal 标题「复制新增金檀木业××资料」、表单 `initialValues` 改为 `(isEdit || isCopyCreate) && editingRecord`、提交沿用创建分支与既有唯一键中文校验（配件名称+规格、型材/素材型号+名称+规格）。表单组件未加禁用，按确认口径全部可改。新增三页 `index.vitest.tsx`（单选校验 + 标题/initialValues + 只调 create 不调 update）。
- **验证**：`bun run typecheck` 通过；目标 4 文件 `bunx vitest run` 8 项通过；`bunx eslint` 目标 6 文件 0 问题；改动文件 Prettier 格式化；`bun run test` 31 项脚本测试 + 155 个 Vitest 文件 / 703 项全部通过（较上轮 +3 文件 / +6 项）；`bun run build` 通过。未做浏览器登录后端到端操作验证，前端尚未发布。

## 2026-10-08

- **类别**：新建 / 页面 / 数据库
- **范围**：金檀木业配件出库免登录扫码登记（仿刀具出库 H5），仅配件出库、复用现有三字段
- **摘要**：新增固定二维码公开页 `/h5/jintan-parts-stock-out`，扫码后无需登录即可选择配件、填写出库数量和备注并提交，提交后由数据库触发器自动扣减库存、超库存报错。数据库新增迁移 `20261008030000_allow_public_jintan_parts_stock_out.sql`：给 anon 开库存表 SELECT 与出库表 INSERT（`grant select/insert`），新增两条 RLS 策略（库存公开读全行、出库公开插入校验 `inventory_id 非空、quantity > 0、备注 ≤500 字`）；不改表结构，库存扣减复用已有 `security definer` 触发器。前端仿刀具出库全套：`jintanPartsStockOutPublicQr.ts`（路径与取值）、`JintanPartsStockOutPublicPage.tsx`（移动端卡片 + 底部 sticky 确认登记 + 成功继续登记，数量做当前库存上限校验）、`usePrintJintanPartsStockOutPublicQrPoster.tsx`（A4 海报打印）；PC 出库页工具栏加「打印二维码」按钮（同权限键管控）；`lazyPages.ts` + `router.tsx` 注册免登录公开路由。服务层 `apiJintanPartsInventory.ts` / `apiJintanPartsStockOut.ts` 拆出 `*WithClient` 并新增 `getPublicJintanPartsInventoryOptions` / `createPublicJintanPartsStockOut`（走 `publicSupabase`）；`queryKeys.ts` 加 `partsInventory.publicOptions`；hooks 加 `usePublicJintanPartsInventoryOptions` / `useCreatePublicJintanPartsStockOut`。PC 端原有表单与权限逻辑未动。
- **验证**：`bun run typecheck` 通过；`bun run test` 31 项脚本测试 + 152 个 Vitest 文件 / 697 项全部通过（新增 QR 常量 2 项 + 公开 mutation 缓存 1 项）；目标文件 `bunx eslint` 0 问题；改动文件 Prettier 格式化；`bun run build` 通过（新 chunk `JintanPartsStockOutPublicPage` 7.42 kB）；`bun run check:bundle` 通过（入口 gzip 26.9 KB）；`bun run db:push:dry-run` 仅列出本迁移。正式 `bun run db:push` 待用户在交互终端执行（推送脚本含 SQL 指纹三次确认门槛，非交互调用会被拦截），推送后需真机扫码走一遍正常提交与超库存报错。无 `database.types.ts` 变更（无表结构改动）。
- **推送结果（2026-10-08 补记）**：用户在交互终端推送成功。只读复查（`bun run db:query`）：两条新策略均存在（库存表 SELECT / 出库表 INSERT，角色均为 `{anon,authenticated}`），出库表 anon INSERT 授权已生效；`bun run db:push:dry-run` 显示 `Remote database is up to date`；推送后跑 `bun run db:types`，`database.types.ts` 无变化（本次仅策略与授权变更、无表结构改动，符合预期）。剩余待真机扫码走一遍正常提交与超库存报错。

## 2026-10-08

- **类别**：数据 / 数据库
- **范围**：金檀木业配件出库流水补录（来源：《金檀木业配件资料_37条_2026-10-06_10-56-32 - 副本.xlsx》出库列），库存不动
- **摘要**：按用户确认口径（仅 20 行有出库数的行记流水，28 行空白=无出库不建记录；库存最终不动）新增数据迁移 `20261008020000_seed_jintan_parts_stock_out_20261006_excel.sql`。库内出库原为 0 条。20 行出库数由公式求值：转轴固定座 1、固定轴套 29、4mm 扳手 2、5mm 扳手 1、圆头 M8*25 18、沉头 M6*16 46 / M6*25 28 / M8*25 4、十字圆头 168、垫片 22/6、手摇机 1、连接杆套件 1、膨胀螺栓 32、衬套 20/3、防松 M6 3 / M8 34、圆头 M6*25 5、防松 M10 1，合计 425（出库表 `quantity > 0` 约束，空白行只能跳过）。机制：出库 BEFORE INSERT 触发器必然扣减库存，本迁移同事务内等额补回，触发器全程保持启用；迁移前对全库库存做快照，终态逐行比对保证零变化。单个 DO 块实现幂等：20 行已存在则 NOTICE 跳过、部分存在则报错；前置断言（行数/全匹配/足额）与终态断言（出库 20 行合计 425、库存快照一致），失败整体回滚。备注与表格一致留空，快照由触发器从库存行填写。无 schema 变更，无需 `db:types`。
- **验证**：生成器自检通过（20 行、键唯一且全在 48 行库存内、逐行足额、合计 425）；迁移文件已逐行读审；`bun run db:push:dry-run` 仅列出本迁移且远端连接正常。正式 `bun run db:push` 与推送后数据复查待用户在交互终端执行（推送脚本含 SQL 指纹三次确认门槛，非交互调用会被拦截）。
- **推送结果（2026-10-08 补记）**：用户在交互终端推送成功。只读复查（`bun run db:query`）：出库 20 行合计 425，库存 48 行合计 17197 与推送前一致、零变化；`bun run db:push:dry-run` 显示 `Remote database is up to date`（首次 dry-run 撞上临时登录密码失效，重试通过，属工具层瞬态问题）。无 schema 变更，未跑 `db:types`。

## 2026-10-08

- **类别**：数据 / 数据库
- **范围**：金檀木业型材库存数据更新（来源：《金檀木业型材库存_49条_2026-10-08_10-01-36.xlsx》，实际 57 行）
- **摘要**：按用户确认口径（57 行全量覆盖数量/备注；4 格公式按求值入库；8 个新品自动补型材资料）新增数据迁移 `20261008010000_seed_jintan_profiles_inventory_20261008_excel.sql`。文件名“49条”为旧数，表格实际 57 个不同自然键（编号 1–49 有复用：#28×3、#32×2、#33×3、#48×3、#49×2，但型号+名称+规格无重复）。迁移用临时表暂存表格：A. 从暂存表 `INSERT … ON CONFLICT (profile_model, profile_name, specification) DO NOTHING` 补 8 个新品资料（水槽 2227/2229、YDG222-179/手摇机固定座/80、百叶片左/右、盖板 1/2/3 孔；INSERT 触发器自动建 0 库存行）；B. 兜底补 0 库存行；C. 前置断言 57 行全部匹配到库存行；D. 全量更新数量/备注（快照字段以型材资料为准不覆盖）；E. 事后复核一致，否则整体回滚。公式求值：百叶片左 333、百叶片右 392、盖板 1 孔 801、盖板 2 孔 521；数字型规格按文本入库（'2227'/'2229'/'80'/'0'）；备注全空。表格总量 3426（库内原 49 行合计 94；入库 0 条、出库 51 条为凉亭历史，不动）。迁移由表格提取脚本逐行生成（非手工转录），生成器已与库内 49 行键集合交叉核对（全命中、新品恰为预期 8 个）。无 schema 变更，无需 `db:types`。
- **验证**：生成器自检通过（57 行、自然键唯一、库内 49 键全命中、新品 8 个吻合、公式 333/392/521/801、总量 3426）；迁移文件已逐行读审；`bun run db:push:dry-run` 仅列出本迁移且远端连接正常。正式 `bun run db:push` 与推送后数据复查待用户在交互终端执行（推送脚本含 SQL 指纹三次确认门槛，非交互调用会被拦截）。
- **推送结果（2026-10-08 补记）**：用户在交互终端推送成功。只读复查（`bun run db:query`）：57 行逐行核对不符数为 0，对应库存总量 3426 与表格一致（其中一次总量查询撞上 CLI 登录角色并发竞态 `tuple concurrently updated`，串行重跑后通过，属工具层瞬态问题）；`bun run db:push:dry-run` 显示 `Remote database is up to date`。无 schema 变更，未跑 `db:types`。

## 2026-10-08

- **类别**：数据 / 数据库
- **范围**：金檀木业配件库存数据补录（来源：《金檀木业配件资料_37条_2026-10-06_10-56-32.xlsx》，实际 48 行）
- **摘要**：按用户确认口径（空库存数量按 0 入库；缺失新品自动补配件资料；全量覆盖数量/备注）新增数据迁移 `20261008000000_seed_jintan_parts_inventory_20261006_excel.sql`。迁移用临时表暂存表格 48 行：A. 从暂存表 `INSERT … ON CONFLICT (part_name, specification) DO NOTHING` 补 11 个新品资料（内六角圆头 M6*20/M6*25/M8*35/M5*18、十字平头 M6*16、防松螺母 M10、衬套 φ8*10*22、轴套 φ8*10*8、无规格轴套、水槽折弯件、水槽焊接铝片；INSERT 触发器自动建 0 库存行）；B. 兜底补 0 库存行；C. 前置断言 48 行全部匹配到库存行；D. 按表格全量更新数量/备注（快照字段以配件资料为准不覆盖）；E. 事后复核数量/备注一致，否则整体回滚。5 行空数量按 0 计（手摇杆 1.5m、毛巾、纸箱、线手套、转轴销 φ14*31），表格库存总量 17197。迁移由表格提取脚本逐行生成（非手工转录），Excel 规格中的 `φ`（U+03C6）已与既有 seed 逐字节核对一致。无 schema 变更，无需 `db:types`。
- **验证**：生成器自检通过（48 行、名称+规格唯一、与 seed 差集恰为 11 新品、总量 17197）；迁移文件已逐行读审；`bun run db:push:dry-run` 仅列出本迁移且远端连接正常。正式 `bun run db:push` 与推送后数据复查待用户在交互终端执行（推送脚本含 SQL 指纹三次确认门槛，非交互调用会被拦截）。
- **推送结果（2026-10-08 补记）**：用户在交互终端推送成功。只读复查（`bun run db:query`）：48 行逐行核对不符数为 0，48 行对应库存总量 17197 与表格一致；`bun run db:push:dry-run` 显示 `Remote database is up to date`。无 schema 变更，未跑 `db:types`。

## 2026-10-06

- **类别**：UI / 导航菜单
- **范围**：金檀木业导航菜单按「配件 / 型材 / 素材」分为三个子分组
- **摘要**：按用户确认口径（子项保留完整名称；分组不设独立权限、按子项权限自动显隐；页签/标题保持「金檀木业 / ××」现状）将金檀木业原 12 个平铺页面项重构为三级菜单：`jintan-parts`「配件」/ `jintan-profiles`「型材」/ `jintan-materials`「素材」各 4 项，叶子 key/label/permission、路由、权限注册与 `routeLabels.ts` 全部未改。把菜单定义与过滤/查找纯函数（`MenuItemDef`、`allMenuItems`、`filterMenuByPermissions`、`findAncestorMenuKeys`）从 `MainMenu.tsx` 抽出到新文件 `src/ui/mainMenuItems.tsx`，`MainMenu.tsx` 仅保留组件（消除 react-refresh/only-export-components 告警并便于单测）。原只查一层的 `findParentMenuKey` 改为递归 `findAncestorMenuKeys` 返回祖先 key 链（如 `jintan-parts-data` → `['jintan','jintan-parts']`），组件初始 `openKeys` 与路径变化 effect 同步展开整条链，保证直接刷新/打开子页面时「金檀木业 + 对应分组」自动展开。新增 `src/ui/MainMenu.vitest.tsx`（7 项：分组顺序与 12 项、仅素材权限只显示素材组、无权限/缺 nav:jintan 整组隐藏、三级祖先链、未知 key 空数组）。
- **验证**：菜单 12 个叶子 key 与 `pagePermissionRoutes.ts` 路径/权限逐项核对一致（路由入口检查）。`bun run typecheck` 通过；`bun run test` 31 项脚本测试 + 151 个 Vitest 文件 / 694 项全部通过（较上轮 +1 文件 / +7 项 = 本次菜单单测）；`bun lint` 0 错误 / 15 个既有警告（均在未改文件，本次改动文件 0 告警）；`bun run build` 通过；`bun run check:bundle` 通过（入口 gzip 26.8 KB）；`git diff --check` 无问题。未做浏览器登录后端到端点击验证（前端未发布），多级展开链与权限边界已由单测覆盖。

## 2026-10-06

- **类别**：新建 / 页面 / 数据库
- **范围**：金檀木业「素材资料 / 素材库存 / 素材入库 / 素材出库」四模块与素材数据表
- **摘要**：按用户确认口径（仿照型材模块全套 4 页；字段=型号/名称/规格/材质/备注，唯一键=型号+名称+规格；空模块无初始数据，库存行由触发器在素材资料新增时自动建 0 行，后续用 Excel 导入）新增素材模块。数据库新增 5 个迁移：`jintan_materials_data` / `jintan_materials_inventory` / `jintan_materials_stock_in` / `jintan_materials_stock_out` 四表（资料→库存同步触发器、出入库同事务联动触发器、10 条 RLS 策略含出入库页对库存表只读、14 条约束、3 个函数、索引与 updated_at/查看员防 DML 触发器）与 4 条页面权限种子（`page:jintan-materials-*`，admin 由既有触发器自动授权）。前端仿照型材模块新增 4 个页面（资料 CRUD/多选删除/模板导入导出，库存编辑/模板导入导出，入库、出库新增/改备注/删除）：新建 `src/features/jintan/MaterialsData|MaterialsInventory|MaterialsStockIn|MaterialsStockOut` 共 27 个文件、4 个服务 `apiJintanMaterials*.ts`、2 个 Excel 工具 `jintanMaterials*Excel.ts`（模板/解析/导出，文件名与标题为「金檀木业素材××」）及配套测试；同步更新 `jintan/permissions.ts`（+4 权限键与定义）、`jintan/queryKeys.ts`（+4 键组含 options）、`lazyPages.ts`、`router.tsx`、`routeLabels.ts`、`pagePermissionRoutes.ts`、`MainMenu.tsx`（型材出库后追加 4 项）、`lazyDocumentModules.vitest.ts`（+4 条懒加载登记）。英文标识统一为 materials（表 `jintan_materials_*`、路由 `/jintan-materials-*`）。既有历史文件保持最小 diff，未做无关格式重排。
- **验证**：`bun run db:push:dry-run` 仅列出 5 个迁移；用户本人在交互终端确认后推送成功；`bun run db:types` 自动生成新表类型（+174 行，仅新增）；只读复查（information_schema / pg_policies / pg_constraint / pg_proc / permissions / role_permissions）：四表结构与列、10 条策略、24 项触发器、14 条约束、3 个函数、4 条权限及 admin 自动授权全部与设计一致，四表 0 行；复查 dry-run 为 `Remote database is up to date`。`bun run test` 31 项脚本测试 + 150 个 Vitest 文件 / 687 项全部通过（较上轮 +9 文件 / +44 项：素材 Excel 13、服务 12、表单 10、缓存 5、懒加载登记 4）；`bun run typecheck`、`bun run build`、`bun run check:bundle`（入口 gzip 26.8 KB）通过；`bun lint` 0 错误 / 15 个既有警告（未改文件）；`bunx antd lint` 素材资料、库存各 1 条与既有模块同源的 Upload 受控告警，入库/出库 0 问题；新建文件已 Prettier 格式化；`git diff --check` 无问题。未做浏览器登录后端到端操作验证，前端尚未发布。

## 2026-10-05

- **类别**：页面 / UI
- **范围**：刀具菜单组前端表格补「创建时间」数据列（刀具资料 / 刀具库存 / 刀具入库 / 刀具出库 / 刀具资料详情抽屉「出库记录」Tab）
- **摘要**：按用户确认口径（范围=仅刀具菜单组，不含工装管理；格式=跟随各表现有「更新时间」）在「更新时间」之前插入 `created_at` 列：`ToolingDataTable.tsx`、`ToolingStockInTable.tsx` 沿用本表「全列排序+筛选」约定（sorter + filters + filterSearch + onFilter + `toLocaleString('zh-CN')`，宽 180）；`ToolingInventoryTable.tsx`、`ToolingStockOutTable.tsx` 与本表「更新时间」同款纯渲染（宽 180/170）；`ToolingStockRecordsTabs.tsx` 详情抽屉「出库记录」Tab 补 170 宽创建时间列（「入库记录」Tab 原本已有）。各表 `scroll.x` 随新增列宽同步 +180/+170（资料 1480→1660、含操作列 1600→1780；库存 1680→1860；入库 1570→1750；出库 2260→2430；抽屉出库 Tab 1040→1210）。同步更新 `ToolingDataTable.vitest.tsx`（2 处）与 `ToolingStockInTable.vitest.tsx` 的列清单断言。无服务层/类型/数据库改动（`created_at` 已在各类型与 `select('*')` 返回中）。
- **验证**：`bunx antd info Table --format json` 核对列 props；`bun run typecheck` 通过；`bunx antd lint src/features/tooling --format json` 仅 3 条既有 Upload 受控告警（均在未改文件）；`bun run test` 31 项脚本测试 + 141 个 Vitest 文件 / 643 项全部通过（目标用例 4 文件 / 8 项先单独复跑通过，较上轮总数不变，仅改列断言）；`bun lint` 0 错误 / 15 个既有警告（未改文件）；`bun run build` 通过；`bun run check:bundle` 通过（入口 gzip 26.5 KB）；改动文件经 Prettier 格式化（`ToolingStockInTable.tsx` / `ToolingStockOutTable.tsx` 顺带归一 2 处既有超长行），`git diff --check` 无问题。未做浏览器登录后的端到端页面回归，前端改动仍在工作区、尚未发布。

## 2026-10-05

- **类别**：数据 / 数据库
- **范围**：金檀木业型材「凉亭」初始库存与出库数据填充（来源：桌面《凉亭.xlsx》Sheet1）
- **摘要**：新增数据迁移 `20261005135441_seed_jintan_profiles_liangting_inventory_stock_out.sql`，覆盖表格内 37 个型材（35 条 + 已补建的 YDJ222-159-3、YDT-026）。按用户确认口径：目标结余 = 表格入库（合计 83）；已录入的出库按同一表格计入，本次补录差额 = 表格出库 − 已录出库；库存设为「表格入库 + 补录出库」，出库由数据库触发器同事务扣减。迁移用临时表动态统计已录出库并做三重断言（库存行全部匹配、已录出库不得超过表格出库、结余与累计出库校验），失败整体回滚、重复执行不会重复扣减。预检发现用户已手工录入 14 条出库（其中 11 条恰为表格出库的一半，3 条为表格外的 155-1/173/175-1），按「保留已有、差额补录」处理，表格外型材与其库存保持不动；`水槽配件 YDJ222-159-2` 库存按公式重置。共补录出库 37 条 / 493，出库累计 51 条 / 556，37 个型材结余合计 83，全系统库存合计 94；未录入任何入库数据。
- **验证**：`bun run db:push:dry-run` 仅列出该迁移；用户本人在交互终端三次确认后推送成功。只读复查：37/37 个型材结余等于表格入库、匹配数与期望数一致、无缺失；出库流水 51 条 / 556（旧记录 14 条/63 + 本次 37 条/493）；入库 0 条；表格外 155-1/173/175-1 库存保持 3/4/4；库存行 49 条、合计 94。`git diff --check` 无问题。未做浏览器页面端操作验证（数据层面已完整核对）。

## 2026-10-05

- **类别**：新建 / 页面 / 数据库
- **范围**：金檀木业「型材资料 / 型材库存 / 型材入库 / 型材出库」四模块与型材数据表
- **摘要**：依据用户提供的《金檀木业样品清单.xlsx》4 张 BOM 表（140U2米 / 140U3米 / 220U150立柱3米 / 220U120立柱3米），按「材质为 6063铝合金且名称非空、型号+名称+规格去重」提取 47 条型材数据（含 6 条无型号件；5 张库存样式表与 2 条无名称记录未导入）；新增 `jintan_profiles_data` / `jintan_profiles_inventory` / `jintan_profiles_stock_in` / `jintan_profiles_stock_out` 四表、资料→库存同步触发器、出入库同事务联动触发器、RLS 策略（含出入库页对库存表的只读策略）及 4 个页面权限种子；前端仿照配件模块新增 4 个页面（资料 CRUD/多选删除/模板导入导出，库存编辑/模板导入导出，入库、出库新增/改备注/删除），服务层、Query 键、路由、菜单、路由标签、懒加载文档登记与测试同步补齐；型材每套用量不落库，保留在 Excel 原表。
- **经用户确认的取舍**：范围=仅 6063铝合金 行；字段=型号/名称/规格/材质/备注（不含采购厂家）；库存初始=全部 0；Excel=提供模板/导入/导出，与配件模块完全对齐。
- **验证**：`bun run db:push:dry-run` 列出 7 个迁移；用户本人在交互终端三次确认后执行推送成功；`bun run db:types` 自动生成新表类型（+174 行，仅新增），`bun run typecheck`、`bun run build`、`bun run check:bundle`（入口 gzip 26.5 KB）通过。数据库只读复查：型材资料 47 / 库存 47 / 出入库流水 0；10 条 RLS 策略、全套触发器与 14 条约束、9 条金檀权限（含 4 条型材）均与设计一致。`bun run test` 31 项脚本测试 + 141 个 Vitest 文件 / 643 项测试全部通过（较上轮 +9 文件 / +44 项：型材 Excel 13、服务 12、表单 10、缓存 5、懒加载登记 4）；`bun lint` 0 错误 / 15 个既有警告；`bunx antd lint` 型材资料、库存各 1 条与 8 个既有模块同源的 Upload 受控告警，入库/出库 0 问题；新建文件已 Prettier 格式化；`git diff --check` 无问题。未做浏览器登录后端到端操作验证，前端尚未发布。

## 2026-10-05

- **类别**：新建 / 页面 / 数据库
- **范围**：金檀木业「配件出库」与出入库共享库存选项
- **摘要**：新增出库流水页、服务层、Query 键与数据库迁移；出库通过带库存条件的原子更新扣减，库存不足时流水和库存一起回滚，删除流水回补库存；只允许编辑备注，有出库历史的配件不可删除。入库和出库共用库存选项查询及缓存，库存调整和出入库操作均刷新两页选件库存。新增服务、表单、缓存及事务/并发验证脚本。
- **验证**：`bun run test` 通过 31 项脚本测试 + 132 个 Vitest 文件 / 599 项测试；新增出库服务、表单及共享缓存共 15 项。`bun lint` 0 错误 / 15 个既有警告，出库目录 Ant Design 检查 0 问题。用户终端执行迁移后复查为最新；`bun run db:types` 自动生成新表类型，类型检查、构建通过。真实数据库并发测试（专用测试配件库存 10、两个同时出库 7 的请求）一成一败，复查库存 3、流水 1 条；新表启用 RLS，2 条策略及 3 个触发器生效。事务规则/权限验证与专用测试配件清理脚本由用户确认已执行，随后数据库只读复查确认测试配件、库存、出库流水残留均为 0（未直接获取用户终端断言输出）。`git diff --check` 无问题。未做浏览器登录端到端验证，前端尚未发布。

## 2026-10-05

- **类别**：新建 / 页面 / 数据库
- **范围**：金檀木业「配件入库」流水与库存联动
- **摘要**：新增 `jintan_parts_stock_in` 入库表与数据库触发器，新增时原子增加库存、删除时在库存充足时原子回退，创建后只允许改备注；关联库存外键阻止删除有入库历史的配件资料。入库记录保存配件资料快照，新增库存只读权限供入库页选件；页面提供搜索分页、配件资料四列、入库数量/备注/时间及新增、改备注、删除操作。新增服务层、Query 缓存失效联动、自动生成数据库类型，以及事务回滚验证 SQL。
- **验证**：迁移预演及两次迁移执行成功，远端复查为最新；`bun run db:types` 自动生成新表类型。数据库只读检查确认新表 RLS、2 条策略、3 个触发器、库存只读策略、默认值及 RESTRICT 外键；事务回滚脚本由用户确认已执行，随后复查测试残留为 0（未直接获取用户终端的断言输出）。`bun run test` 最终通过 31 项脚本测试 + 128 个 Vitest 文件 / 584 项测试，其中本次新增服务、缓存、表单共 12 项；中途一次未改动的包装工单人员选择测试失败，单独复跑与完整复跑均通过。`bun run typecheck`、`bun run build` 通过；`bun lint` 0 错误 / 15 个既有警告；`bunx antd lint src/features/jintan/PartsStockIn --format json` 0 问题。未做浏览器登录后的端到端操作验证，前端尚未发布。
