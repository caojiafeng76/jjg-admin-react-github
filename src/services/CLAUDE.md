# Services 数据访问层

遵循[根规则](../../AGENTS.md)和[任务矩阵](../../.github/ai-task-matrix.md)。先通过[功能域地图](../../.github/instructions/project-feature-map.instructions.md)定位实际服务、调用方和测试。权限及写入核实当前迁移和函数契约。

## 客户端和错误处理

- [supabase.ts](supabase.ts) 创建登录态客户端，[publicSupabase.ts](publicSupabase.ts) 用于公开场景。[环境校验](../utils/env.ts) 管理项目 URL、前端公开密钥、代理和登录态存储键。排查时使用脱敏的状态码和错误码，不输出会话、凭据或完整请求头。
- [supabaseFetch.ts](supabaseFetch.ts) 处理 GET/HEAD 网络错误重试。客户端已关闭 PostgREST 内置重试。写入和 POST RPC 不在该层自动重放。检查 [QueryClient](../config/queryClient.ts) 和调用端是否另有重试。
- 服务抛出 `handleApiError` 转换的错误，保留可识别的业务冲突、错误码和取消语义。由调用处按[查询与写入规范](../../.agents/skills/tanstack-query/SKILL.md)反馈。
- [database.types.ts](database.types.ts) 只由 `bun run db:types` 从已核对的远程来源生成。禁止手改。业务类型查 [types.ts](types.ts) 及模块类型，生成声明和 SQL 不一致时核实真实签名、可空性、默认值与权限。

## 查询和批量操作

- 列表筛选注意转义、稳定排序、页码及总数。PostgREST 的 `range(from, to)` 含终点，按页读取时使用 `from = (page - 1) * pageSize` 和 `to = from + pageSize - 1`。全量查询需持续翻页，复用 [chunkedQuery.ts](chunkedQuery.ts) 或同域已有实现。逐页传递 `AbortSignal`。
- 核对多表写入的事务、幂等、冲突和失败恢复。并发请求不能代替数据库事务。参考[批量操作](../../.github/skills/supabase-bulk-operations/SKILL.md)和[业务规则](../../.github/skills/business-rules-engine/SKILL.md)。

## 西尼入口

| 业务 | 当前服务 |
| --- | --- |
| 规格列表、全量分页和维护 | [apiSyneySpecs.ts](apiSyneySpecs.ts) |
| 采购单导入与查重 | [apiSyneyPurchaseOrder.ts](apiSyneyPurchaseOrder.ts)，导入调用 `import_syney_purchase_order` |
| 采购单列表、详情及明细更新 | [apiSyneyPos.ts](apiSyneyPos.ts)，明细更新调用 `update_syney_po_items` |
| 入库报告列表、详情、创建和删除 | [apiSyneyStoreReports.ts](apiSyneyStoreReports.ts)，区分单头与明细 |
| 序列号 | [apiSyneySerialNo.ts](apiSyneySerialNo.ts) |

业务改动同步核对模块的 [Query Key](../features/syney/queryKeys.ts)、页面显示和导出。
