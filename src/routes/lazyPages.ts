import type { ComponentType, LazyExoticComponent } from 'react'
import { lazy } from 'react'

export interface PreloadableLazyComponent<
  T extends ComponentType<any> = ComponentType<any>,
> extends LazyExoticComponent<T> {
  preload: () => Promise<{ default: T }>
}

function lazyWithPreload<T extends ComponentType<any>>(
  loader: () => Promise<{ default: T }>,
): PreloadableLazyComponent<T> {
  let promise: Promise<{ default: T }> | null = null
  const loadOnce = () => {
    promise ??= loader()
    return promise
  }

  const Component = lazy(loadOnce) as PreloadableLazyComponent<T>
  Component.preload = loadOnce
  return Component
}

export const AppLayout = lazyWithPreload(() => import('@ui/AppLayout'))
export const Dashboard = lazyWithPreload(() => import('@pages/Dashboard'))
export const Login = lazyWithPreload(() => import('@pages/Login'))
export const PageNotFound = lazyWithPreload(() => import('@pages/PageNotFound'))
export const AccessDenied = lazyWithPreload(() => import('@pages/AccessDenied'))
export const EmployeeMobileChangePasswordPage = lazyWithPreload(
  () => import('@ui/EmployeeMobileChangePasswordPage'),
)

export const SyneySpecList = lazyWithPreload(() => import('@features/syney/SpecList'))
export const SyneyStoreReportList = lazyWithPreload(
  () => import('@features/syney/ReportList'),
)
export const SyneyStoreReportDetail = lazyWithPreload(
  () => import('@features/syney/ReportDetail'),
)
export const SyneyPoList = lazyWithPreload(() => import('@features/syney/PoList'))
export const SyneySetting = lazyWithPreload(() => import('@features/syney/Setting'))
export const SafePartSettingPage = lazyWithPreload(
  () => import('@features/syney/SafePartSetting'),
)
export const SyneyPoDetail = lazyWithPreload(() => import('@features/syney/PoDetail'))

export const WorkshopOrderProduction = lazyWithPreload(
  () => import('@pages/WorkshopOrderProduction'),
)
export const WorkshopOrderQrDetail = lazyWithPreload(
  () => import('@pages/WorkshopOrderQrDetail'),
)
export const EmployeeList = lazyWithPreload(
  () => import('@features/workshop/EmployeeList'),
)
export const StandardTimeList = lazyWithPreload(
  () => import('@features/workshop/StandardTimeList'),
)
export const OrderStatusDashboard = lazyWithPreload(
  () => import('@features/workshop/OrderStatusDashboard'),
)
export const ProductionScheduling = lazyWithPreload(
  () => import('@features/workshop/ProductionScheduling'),
)
export const JobBaseSetting = lazyWithPreload(
  () => import('@features/workshop/JobBaseSetting'),
)
export const ToolingData = lazyWithPreload(() => import('@features/tooling/ToolingData'))
export const ToolingInventory = lazyWithPreload(
  () => import('@features/tooling/ToolingInventory'),
)
export const ToolingStockIn = lazyWithPreload(
  () => import('@features/tooling/ToolingStockIn'),
)
export const ToolingStockOut = lazyWithPreload(
  () => import('@features/tooling/ToolingStockOut'),
)
export const ToolingStockOutPublicPage = lazyWithPreload(
  () => import('@features/tooling/ToolingStockOut/ToolingStockOutPublicPage'),
)
export const FixtureDataPage = lazyWithPreload(
  () => import('@features/tooling-fixture/FixtureDataPage'),
)
export const FixtureRecordsPage = lazyWithPreload(
  () => import('@features/tooling-fixture/FixtureRecordsPage'),
)
export const ToolingFixturePublicPage = lazyWithPreload(
  () => import('@features/tooling-fixture/ToolingFixturePublicPage'),
)
export const LaborProtectionData = lazyWithPreload(
  () => import('@features/labor-protection/LaborProtectionData'),
)
export const LaborProtectionRequisition = lazyWithPreload(
  () => import('@features/labor-protection/LaborProtectionRequisition'),
)
export const LaborProtectionPublicRequisitionPage = lazyWithPreload(
  () =>
    import('@features/labor-protection/LaborProtectionRequisition/LaborProtectionPublicRequisitionPage'),
)
export const YoumaiProductData = lazyWithPreload(
  () => import('@features/youmai/ProductData'),
)
export const YoumaiFinishedGoodsInventory = lazyWithPreload(
  () => import('@features/youmai/FinishedGoodsInventory'),
)
export const YoumaiFinishedGoodsStockIn = lazyWithPreload(
  () => import('@features/youmai/FinishedGoodsStockIn'),
)
export const YoumaiFinishedGoodsStockOut = lazyWithPreload(
  () => import('@features/youmai/FinishedGoodsStockOut'),
)
export const YoumaiRawMaterialInventory = lazyWithPreload(
  () => import('@features/youmai/RawMaterialInventory'),
)
export const YoumaiRawMaterialStockIn = lazyWithPreload(
  () => import('@features/youmai/RawMaterialStockIn'),
)
export const YoumaiRawMaterialStockOut = lazyWithPreload(
  () => import('@features/youmai/RawMaterialStockOut'),
)
export const MachineEquipmentMaintenance = lazyWithPreload(
  () => import('@features/workshop/MachineEquipmentMaintenance'),
)
export const MaterialTransfer = lazyWithPreload(
  () => import('@features/material-transfer'),
)
export const PrecisionFinishingCutting = lazyWithPreload(
  () => import('@features/precision-finishing-cutting'),
)
export const PrecisionCuttingTransfer = lazyWithPreload(
  () => import('@features/precision-cutting-transfer'),
)
export const ScanHub = lazyWithPreload(
  () => import('@features/production-order/MobileScanHubPage'),
)
export const ProductionOrder = lazyWithPreload(() => import('@features/production-order'))
export const ProductionOrderScan = lazyWithPreload(
  () => import('@features/production-order/MobileProductionOrderScanPage'),
)
export const MobileProductionOrderCreate = lazyWithPreload(
  () => import('@features/production-order/MobileProductionOrderCreatePage'),
)
export const MobileProductionOrderDetail = lazyWithPreload(
  () => import('@features/production-order/MobileProductionOrderDetailPage'),
)
export const MobileProductionOrderEdit = lazyWithPreload(
  () => import('@features/production-order/MobileProductionOrderEditPage'),
)
export const MaterialTransferScan = lazyWithPreload(
  () => import('@features/material-transfer/MobileMaterialTransferScanPage'),
)
export const PrecisionFinishingCuttingScan = lazyWithPreload(
  () =>
    import('@features/precision-finishing-cutting/MobilePrecisionFinishingCuttingScanPage'),
)
export const ProductionDailyReport = lazyWithPreload(
  () => import('@features/production-report'),
)
export const QualityReworkRepair = lazyWithPreload(
  () => import('@features/quality/ReworkRepair'),
)
export const QualityIssueRecord = lazyWithPreload(
  () => import('@features/quality/IssueRecord'),
)
export const MachineRuntime = lazyWithPreload(() => import('@features/machine-runtime'))
export const AttendanceDetail = lazyWithPreload(
  () => import('@features/attendance/AttendanceDetail'),
)
export const AttendanceStats = lazyWithPreload(
  () => import('@features/attendance/AttendanceStats'),
)
export const AccessManagement = lazyWithPreload(
  () => import('@features/access-management'),
)

export const ExtrusionProduction = lazyWithPreload(
  () => import('@features/extrusion-production'),
)

export const ExtrusionProductionDailyReport = lazyWithPreload(
  () => import('@features/extrusion-production-daily-report'),
)

export const VillaLiftOrderList = lazyWithPreload(
  () => import('@features/villa-lift/OrderList'),
)

export const VillaLiftCuttingProcess = lazyWithPreload(
  () => import('@features/villa-lift/CuttingProcess'),
)

export const VillaLiftFinishingProcess = lazyWithPreload(
  () => import('@features/villa-lift/FinishingProcess'),
)

export const PackagingEmployeeList = lazyWithPreload(
  () => import('@features/packaging-process/EmployeeList'),
)

export const PackagingStandardTimeList = lazyWithPreload(
  () => import('@features/packaging-process/StandardTimeList'),
)

export const PackagingWorkOrderList = lazyWithPreload(
  () => import('@features/packaging-process/WorkOrderList'),
)

export const JintanPartsData = lazyWithPreload(() => import('@features/jintan/PartsData'))
export const JintanPartsInventory = lazyWithPreload(
  () => import('@features/jintan/PartsInventory'),
)
export const JintanPartsStockIn = lazyWithPreload(
  () => import('@features/jintan/PartsStockIn'),
)
export const JintanPartsStockOut = lazyWithPreload(
  () => import('@features/jintan/PartsStockOut'),
)
export const JintanPartsStockOutPublicPage = lazyWithPreload(
  () => import('@features/jintan/PartsStockOut/JintanPartsStockOutPublicPage'),
)
export const JintanProfilesData = lazyWithPreload(
  () => import('@features/jintan/ProfilesData'),
)
export const JintanProfilesInventory = lazyWithPreload(
  () => import('@features/jintan/ProfilesInventory'),
)
export const JintanProfilesStockIn = lazyWithPreload(
  () => import('@features/jintan/ProfilesStockIn'),
)
export const JintanProfilesStockOut = lazyWithPreload(
  () => import('@features/jintan/ProfilesStockOut'),
)
export const JintanMaterialsData = lazyWithPreload(
  () => import('@features/jintan/MaterialsData'),
)
export const JintanMaterialsInventory = lazyWithPreload(
  () => import('@features/jintan/MaterialsInventory'),
)
export const JintanMaterialsStockIn = lazyWithPreload(
  () => import('@features/jintan/MaterialsStockIn'),
)
export const JintanMaterialsStockOut = lazyWithPreload(
  () => import('@features/jintan/MaterialsStockOut'),
)
export const JintanMonthlyReport = lazyWithPreload(
  () => import('@features/jintan/MonthlyReport'),
)

export const SyneyMaterialsData = lazyWithPreload(
  () => import('@features/syney-materials/Data'),
)
export const SyneyMaterialsStockIn = lazyWithPreload(
  () => import('@features/syney-materials/StockIn'),
)
export const SyneyMaterialsStockOut = lazyWithPreload(
  () => import('@features/syney-materials/StockOut'),
)
export const SyneyMaterialsInventory = lazyWithPreload(
  () => import('@features/syney-materials/Inventory'),
)
export const SyneyMaterialsMonthlyReport = lazyWithPreload(
  () => import('@features/syney-materials/MonthlyReport'),
)

export const WorkshopMiscMaterialsData = lazyWithPreload(
  () => import('@features/workshop-misc-materials/Data'),
)
export const WorkshopMiscMaterialsStockIn = lazyWithPreload(
  () => import('@features/workshop-misc-materials/StockIn'),
)
export const WorkshopMiscMaterialsStockOut = lazyWithPreload(
  () => import('@features/workshop-misc-materials/StockOut'),
)
export const WorkshopMiscMaterialsInventory = lazyWithPreload(
  () => import('@features/workshop-misc-materials/Inventory'),
)
export const WorkshopMiscMaterialsMonthlyReport = lazyWithPreload(
  () => import('@features/workshop-misc-materials/MonthlyReport'),
)
