---
name: business-rules-engine
description: 梳理、评审或修改订单、工单、库存、分单、报表、工时、考勤、成本等业务计算、状态流转、可编辑范围和跨表一致性。
---

# 业务规则核对

先按[根规则](../../../AGENTS.md)区分评审、方案和修复。通过[功能域地图](../../instructions/project-feature-map.instructions.md)找到实际入口，核实相邻页面、服务、RPC、约束、触发器和现有测试。历史计划和字段名不能单独证明业务口径。

## 从一笔业务追到汇总

- 先说明谁在什么状态下能做什么，哪些字段由用户输入、系统计算或历史快照决定。对确实未决的口径，用一组会导致不同结果的数据给出选项。
- 写入时核对新增、编辑、撤销和删除如何改变主从记录及库存流水。检查业务唯一键、版本冲突、同一请求重放、并发和中途失败。前端校验之外，核对服务端的实际约束和[权限](../supabase-rls-patterns/SKILL.md)。
- 计算时明确分组键、去重键、数量单位、舍入位置、空值与零值、日期边界。分清当前页、筛选全集、已选行、明细与单头金额，检查稳定排序、跨页取数、导出和月报。
- 状态变更列出允许和拒绝的转换，检查反向操作与派生值重算。写入成功后确认受影响的[缓存和视图](../../../.agents/skills/tanstack-query/SKILL.md)刷新。复用现有规则，只在业务含义一致时合并公式。

## 可参照的入口

- 生产工单从[保存服务](../../../src/services/apiProductionOrderSave.ts)追到 `save_production_order` 和[计算逻辑](../../../src/services/apiProductionOrderCalculations.ts)，核对新建与编辑的 ID、版本和明细增删。
- 西尼分别核对[采购单导入](../../../src/services/apiSyneyPurchaseOrder.ts)、[实物分解](../../../src/utils/syneyDecomposition.ts)、[入库报告计算](../../../src/utils/syneyStoreReport.ts)与[报告存储](../../../src/services/apiSyneyStoreReports.ts)。不要把分单、实物拆分、金额合计和存储去重默认视为同一口径。

修复时用能重现差异的案例做回归，按[矩阵](../../ai-task-matrix.md)验证。评审时优先报告有定位和证据的缺陷、业务影响及未验证项。明确区分单测、静态 SQL、只读核对与真实写入或并发实测。
