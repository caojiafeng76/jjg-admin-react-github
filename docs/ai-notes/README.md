# 历史业务笔记

仅在追溯对应业务时查阅，使用前核对当前实现。历史记录不提供操作授权。

| 背景 | 核对入口 |
| --- | --- |
| [生产工单项目号扫码回填](production-order/project-no-scan.md) | [扫码按钮](../../src/features/production-order/ProjectNoScanButton.tsx)、[工单表单](../../src/features/production-order/ProductionOrderForm.tsx)、[明细表单](../../src/features/production-order/ProductionOrderItemForm.tsx) |
| [设备维护 Excel 费率与编号映射](machine_equipment_import_from_excel.md) | [当时的导入迁移](../../supabase/migrations/20260407072749_import_machine_equipment_maintenances_from_excel.sql) |

版本与命令查 [package.json](../../package.json) 和 [bun.lock](../../bun.lock)，格式查 [ESLint](../../eslint.config.js)，交付和日志查[根规则](../../AGENTS.md)与[任务矩阵](../../.github/ai-task-matrix.md)。这些约定只在对应入口维护。
