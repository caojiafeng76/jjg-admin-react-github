---
name: supabase-bulk-operations
description: JJG 的 Excel 导入、批量写入、upsert、补录、去重、历史数据修复与幂等重试。区分应用导入、一次性数据修复和结构迁移。
---

# 批量操作与数据修复

先按[根规则](../../../AGENTS.md)确认任务是审查、生成脚本还是执行。仅评审时只读，明确要求生成 SQL 时提供可检查的草稿。应用导入功能不需要默认附带一次性写库脚本。

## 选入口

- **应用导入**从[导入弹窗](../../../src/ui/ExcelImportModal.tsx)、目标模块的解析和预览、mutation 追到服务、RPC 及数据库约束。可参考[金檀配件](../../../src/services/apiJintanPartsData.ts)的批内查重和[西尼采购单](../../../src/services/apiSyneyPurchaseOrder.ts)的导入 RPC，按当前业务选择。
- **一次性修复**参考 `docs/sql-drafts/`，历史导入材料见 `docs/imports/`。先预览影响范围，再按[数据库保护流程](../../../docs/Supabase数据库脚本执行说明.md)由用户本人在交互终端执行 `bun run db:query -- --write --file <sql-file>`。不得用直接连接、MCP 或其他脚本代替确认。
- **结构和长期约束**在 `supabase/migrations/` 新增 migration，按[Supabase 规则](../../../.agents/skills/supabase/SKILL.md)预演和执行。迁移预演无法验证数据修复的行数与结果。

## 核对重点

1. 明确字段归一化、业务唯一键、数据库约束和重复行处理。分别检查批内、库内、并发冲突和重复提交。禁止将应报错或只新增的流程擅自改成覆盖更新。
2. 用只读查询或本地小样本核对候选行、冲突和预期前后差异。批量查询检查分页上限、顺序及 `.in()` 分块，复用 [chunkedQuery.ts](../../../src/services/chunkedQuery.ts)。避免把部分结果当作完整数据。
3. 对主从表、流水、库存、历史快照、触发器及月报核对处理顺序和影响。明确事务边界、失败补偿、重试依据和回退条件。多次 API 调用不保证整体原子性。
4. 按[矩阵](../../ai-task-matrix.md)验证空行、格式错误、重复、边界批次、部分失败、回执丢失及重试，核对成功数量、合计与缓存刷新。未实际执行时只报告已验证的范围。
