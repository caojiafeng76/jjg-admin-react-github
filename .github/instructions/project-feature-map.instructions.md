---
applyTo: "src/features/**,src/routes/**,src/ui/MainMenu.tsx,src/ui/mainMenuItems.tsx,src/ui/AppHeader.tsx,src/config/permissionRegistry.ts,src/config/access.ts,src/services/**"
---

# 项目功能域地图

修改列表、表单、详情、搜索、导入导出、路由、菜单、权限或服务层时，先用下表定位业务域，再检查同一行列出的入口链路是否需要同步。

## 固定入口

- 登录后页面由 `src/routes/lazyPages.ts` 和 `src/routes/modules/*Routes.ts` 注册，库存模块的 `samePermissionRoute` 会生成同名 `page:*` 权限。`src/routes/router.tsx` 汇总模块并单独注册公开路由。
- 权限路由核对 `src/routes/routeHelpers.tsx`、`src/routes/RouteGuards.tsx` 与 `src/routes/pagePermissionRoutes.ts`。新增可作为首页的静态页面时同步检查 `src/routes/pageHome.ts`，动态路径和公开页按实际用途判断。
- `dashboard` 和 `employee/change-password` 在 `src/routes/modules/systemRoutes.ts`。订单详情等带参数的路由还需验证直接打开和权限拒绝。
- 路由中文标签：`src/routes/routeLabels.ts`
- 菜单与页头见 `src/ui/mainMenuItems.tsx`、`src/ui/MainMenu.tsx`、`src/ui/AppHeader.tsx`，预加载见 `src/routes/routePreloaders.ts`。
- 权限汇总：`src/config/permissionRegistry.ts`
- 权限判断：`src/config/access.ts`
- 服务层：`src/services/api*.ts`
- feature 权限定义通常在 `src/features/<domain>/permissions.ts`，按 `permissionRegistry.ts` 的实际导入核对。工装与刀具共用 `src/features/tooling/permissions.ts`。

## 业务域速查

| Feature 目录 | 中文业务域 | 主要路由 | 常见服务层/表核对点 |
| --- | --- | --- | --- |
| `syney` | 西尼 | `syney-po-list`, `syney-po-list/:PoId`, `syney-store-report-list`, `syney-store-report-list/:reportNo`, `syney-spec-list`, `syney-safe-part-setting`, `syney-setting` | `apiSyney*.ts`; `syney-pos`, `syney-po-items`, `syney-specs`, `syney-store-reports`, `syney-store-report-items`, `syney_safe_part_settings`, `syney-serial-no` |
| `syney-materials` | 西尼材料库存 | `syney-materials-data`, `syney-materials-stock-in`, `syney-materials-stock-out`, `syney-materials-inventory`, `syney-materials-monthly-report` | `apiSyneyMaterials*.ts`; `syney_materials_data`, `syney_materials_inventory`, `syney_materials_stock_in`, `syney_materials_stock_out`, `syney_materials_inventory_adjustments` |
| `workshop-misc-materials` | 车间杂项材料库存 | `workshop-misc-materials-data`, `workshop-misc-materials-stock-in`, `workshop-misc-materials-stock-out`, `workshop-misc-materials-inventory`, `workshop-misc-materials-monthly-report` | `apiWorkshopMiscMaterials*.ts`; `workshop_misc_materials_data`, `workshop_misc_materials_inventory`, `workshop_misc_materials_stock_in`, `workshop_misc_materials_stock_out`, `workshop_misc_materials_inventory_adjustments` |
| `workshop` | 基础资料 / 车间订单 | `workshop-order-list`, `workshop-order-list/qr/:orderId`, `production-scheduling`, `order-scheduling`, `employee-list`, `standard-time-list`, `job-base-setting`, `machine-equipment-maintenance` | `apiWorkshopOrders.ts`, `apiEmployees.ts`, `apiStandardTimes.ts`, `apiJobBaseSettings.ts`; `sales_orders`, `employees`, `process_standards`, `job_base_settings`, `machine_equipment_maintenances` |
| `production-order` | 生产工单 | `scan`, `production-order`, `production-order/create`, `production-order/scan`, `production-order/:orderId`, `production-order/:orderId/edit` | `apiProductionOrders.ts`, `apiProductionOrderItems.ts`, `apiProductionOrderSave.ts`; `production_orders`, `production_order_items` |
| `material-transfer` | 物料转移单 | `material-transfer`, `material-transfer/scan` | `apiMaterialTransfers.ts`; `material_transfers` |
| `precision-finishing-cutting` | 精加工切割单 | `precision-finishing-cutting`, `precision-finishing-cutting/scan` | `apiPrecisionFinishingCuttings.ts`，`precision_finishing_cuttings`, `sales_orders` |
| `precision-cutting-transfer` | 精切转移单 | `precision-cutting-transfer` | `apiPrecisionCuttingTransfers.ts`，`precision_cutting_transfers`, `sales_orders` |
| `production-report` | 生产日报表 | `production-daily-report` | `apiProductionDailyReport.ts`; `production_order_items`, `sales_orders` |
| `extrusion-production` | 挤压生产单 | `extrusion-production-order` | `apiExtrusionProductions.ts`; `extrusion_productions`, `extrusion_production_items`, `sales_orders` |
| `extrusion-production-daily-report` | 挤压生产日报表 | `extrusion-production-daily-report` | `apiExtrusionProductionDailyReport.ts`; `extrusion_production_items` |
| `quality` | 质量 | `quality-rework-repair`, `quality-issue-record` | `apiQualityReworkRepair.ts`, `apiQualityIssueRecords.ts`; 先核对服务层实际表名和关联 `sales_orders` |
| `machine-runtime` | 设备运行时间 | `machine-runtime` | `apiMachineRuntime.ts`; `v_machine_runtime_items`, `machine_equipment_maintenances` |
| `tooling` | 刀具 | `tooling-data`, `tooling-inventory`, `tooling-stock-in`, `tooling-stock-out`，另有刀具出库公开扫码页 | `apiTooling*.ts`; `tooling_data`, `tooling_inventory`, `tooling_stock_in`, `tooling_stock_out` |
| `tooling-fixture` | 工装 | `fixture-data`, `fixture-records`，公开扫码入口见 feature 路径常量 | `apiToolingFixture*.ts`，`tooling_fixtures`, `tooling_fixture_usage_records` |
| `jintan` | 金檀配件、型材、材料、月报 | `jintan-parts-*`, `jintan-profiles-*`, `jintan-materials-*`, `jintan-monthly-report`，另有配件出库公开扫码页 | `apiJintan*.ts`，`jintan_parts_*`, `jintan_profiles_*`, `jintan_materials_*`, `jintan_inventory_adjustments` |
| `packaging-process` | 包装工序 | `packaging-process-employee-list`, `packaging-process-standard-time-list`, `packaging-process-work-order-list` | `apiPackaging*.ts`，`packaging_employees`, `packaging_standard_times`, `packaging_work_orders` |
| `labor-protection` | 劳保 | `labor-protection-data`, `labor-protection-requisition`; public QR path 常量在 feature 内 | `apiLaborProtection*.ts`，`labor_protection_data`, `labor_protection_requisitions` |
| `youmai` | 优迈 | `youmai-product-data`, `youmai-finished-goods-inventory`, `youmai-finished-goods-stock-in`, `youmai-finished-goods-stock-out`, `youmai-raw-material-inventory`, `youmai-raw-material-stock-in`, `youmai-raw-material-stock-out` | `apiYoumai*.ts`; `youmai_*` 库存/出入库/产品资料表 |
| `attendance` | 考勤 | `attendance-detail`, `attendance-summary` | `apiAttendanceDetails.ts`; `attendance_details`, `employees`, `production_orders` 等统计关联表 |
| `villa-lift` | 别墅梯 | `villa-lift-order-list`, `villa-lift-cutting-process`, `villa-lift-processing` | `apiVillaLift*.ts`; `villa_lift_orders`, `villa_lift_order_items`, `villa_lift_cutting_records`, `villa_lift_finishing_records` |
| `access-management` | 权限管理 | `access-management` | `apiPermissions.ts`, `apiRoles.ts`; `permissions`, `roles`, `role_permissions`, `user_permission_overrides` |

## 同步检查规则

- 改路由、菜单、页面标题、权限或角色判断：按上方固定入口核对关联注册和导航，验证服务端或 RLS 鉴权。`router.vitest.ts` 检查已登记映射能匹配路由，仍需核对新增页面是否漏登。
- 改列表、表单、详情、搜索、表格列、导入导出字段：同步检查 feature 组件、hooks、服务层、类型、查询参数、表格列、表单项、详情展示和导出字段。
- 改 Query / Mutation / queryKey / invalidateQueries：同步检查相关 hook、调用点和失效键，确认“请求成功后界面会刷新”。
- 改状态流转、数量、工时、成本、时长计算：同步检查写入入口、展示入口、汇总入口和测试覆盖，避免同一业务口径分裂。
