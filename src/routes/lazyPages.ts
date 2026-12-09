import { lazy } from 'react'

export const AppLayout = lazy(() => import('@ui/AppLayout'))
export const Dashboard = lazy(() => import('@pages/Dashboard'))
export const Login = lazy(() => import('@pages/Login'))
export const PageNotFound = lazy(() => import('@pages/PageNotFound'))
export const AccessDenied = lazy(() => import('@pages/AccessDenied'))
export const EmployeeMobileChangePasswordPage = lazy(
  () => import('@ui/EmployeeMobileChangePasswordPage'),
)

export const SyneySpecList = lazy(() => import('@features/syney/SpecList'))
export const SyneyStoreReportList = lazy(
  () => import('@features/syney/ReportList'),
)
export const SyneyStoreReportDetail = lazy(
  () => import('@features/syney/ReportDetail'),
)
export const SyneyPoList = lazy(() => import('@features/syney/PoList'))
export const SyneySetting = lazy(() => import('@features/syney/Setting'))
export const SafePartSettingPage = lazy(
  () => import('@features/syney/SafePartSetting'),
)
export const SyneyPoDetail = lazy(() => import('@features/syney/PoDetail'))

export const WorkshopOrderProduction = lazy(
  () => import('@pages/WorkshopOrderProduction'),
)
export const WorkshopOrderQrDetail = lazy(
  () => import('@pages/WorkshopOrderQrDetail'),
)
export const EmployeeList = lazy(
  () => import('@features/workshop/EmployeeList'),
)
export const StandardTimeList = lazy(
  () => import('@features/workshop/StandardTimeList'),
)
export const OrderStatusDashboard = lazy(
  () => import('@features/workshop/OrderStatusDashboard'),
)
export const ProductionScheduling = lazy(
  () => import('@features/workshop/ProductionScheduling'),
)
export const JobBaseSetting = lazy(
  () => import('@features/workshop/JobBaseSetting'),
)
export const ToolingData = lazy(() => import('@features/tooling/ToolingData'))
export const ToolingInventory = lazy(
  () => import('@features/tooling/ToolingInventory'),
)
export const ToolingStockIn = lazy(
  () => import('@features/tooling/ToolingStockIn'),
)
export const ToolingStockOut = lazy(
  () => import('@features/tooling/ToolingStockOut'),
)
export const ToolingStockOutPublicPage = lazy(
  () => import('@features/tooling/ToolingStockOut/ToolingStockOutPublicPage'),
)
export const FixtureDataPage = lazy(
  () => import('@features/tooling-fixture/FixtureDataPage'),
)
export const FixtureRecordsPage = lazy(
  () => import('@features/tooling-fixture/FixtureRecordsPage'),
)
export const ToolingFixturePublicPage = lazy(
  () => import('@features/tooling-fixture/ToolingFixturePublicPage'),
)
export const LaborProtectionData = lazy(
  () => import('@features/labor-protection/LaborProtectionData'),
)
export const LaborProtectionRequisition = lazy(
  () => import('@features/labor-protection/LaborProtectionRequisition'),
)
export const LaborProtectionPublicRequisitionPage = lazy(
  () =>
    import('@features/labor-protection/LaborProtectionRequisition/LaborProtectionPublicRequisitionPage'),
)
export const YoumaiProductData = lazy(
  () => import('@features/youmai/ProductData'),
)
export const YoumaiFinishedGoodsInventory = lazy(
  () => import('@features/youmai/FinishedGoodsInventory'),
)
export const YoumaiFinishedGoodsStockIn = lazy(
  () => import('@features/youmai/FinishedGoodsStockIn'),
)
export const YoumaiFinishedGoodsStockOut = lazy(
  () => import('@features/youmai/FinishedGoodsStockOut'),
)
export const YoumaiRawMaterialInventory = lazy(
  () => import('@features/youmai/RawMaterialInventory'),
)
export const YoumaiRawMaterialStockIn = lazy(
  () => import('@features/youmai/RawMaterialStockIn'),
)
export const YoumaiRawMaterialStockOut = lazy(
  () => import('@features/youmai/RawMaterialStockOut'),
)
export const MachineEquipmentMaintenance = lazy(
  () => import('@features/workshop/MachineEquipmentMaintenance'),
)
export const MaterialTransfer = lazy(
  () => import('@features/material-transfer'),
)
export const PrecisionFinishingCutting = lazy(
  () => import('@features/precision-finishing-cutting'),
)
export const PrecisionCuttingTransfer = lazy(
  () => import('@features/precision-cutting-transfer'),
)
export const ScanHub = lazy(
  () => import('@features/production-order/MobileScanHubPage'),
)
export const ProductionOrder = lazy(() => import('@features/production-order'))
export const ProductionOrderScan = lazy(
  () => import('@features/production-order/MobileProductionOrderScanPage'),
)
export const MobileProductionOrderCreate = lazy(
  () => import('@features/production-order/MobileProductionOrderCreatePage'),
)
export const MobileProductionOrderDetail = lazy(
  () => import('@features/production-order/MobileProductionOrderDetailPage'),
)
export const MobileProductionOrderEdit = lazy(
  () => import('@features/production-order/MobileProductionOrderEditPage'),
)
export const MaterialTransferScan = lazy(
  () => import('@features/material-transfer/MobileMaterialTransferScanPage'),
)
export const PrecisionFinishingCuttingScan = lazy(
  () =>
    import('@features/precision-finishing-cutting/MobilePrecisionFinishingCuttingScanPage'),
)
export const ProductionDailyReport = lazy(
  () => import('@features/production-report'),
)
export const QualityReworkRepair = lazy(
  () => import('@features/quality/ReworkRepair'),
)
export const QualityIssueRecord = lazy(
  () => import('@features/quality/IssueRecord'),
)
export const MachineRuntime = lazy(() => import('@features/machine-runtime'))
export const AttendanceDetail = lazy(
  () => import('@features/attendance/AttendanceDetail'),
)
export const AttendanceStats = lazy(
  () => import('@features/attendance/AttendanceStats'),
)
export const AccessManagement = lazy(
  () => import('@features/access-management'),
)

export const ExtrusionProduction = lazy(
  () => import('@features/extrusion-production'),
)

export const ExtrusionProductionDailyReport = lazy(
  () => import('@features/extrusion-production-daily-report'),
)

export const VillaLiftOrderList = lazy(
  () => import('@features/villa-lift/OrderList'),
)

export const VillaLiftCuttingProcess = lazy(
  () => import('@features/villa-lift/CuttingProcess'),
)

export const VillaLiftFinishingProcess = lazy(
  () => import('@features/villa-lift/FinishingProcess'),
)

export const PackagingEmployeeList = lazy(
  () => import('@features/packaging-process/EmployeeList'),
)

export const PackagingStandardTimeList = lazy(
  () => import('@features/packaging-process/StandardTimeList'),
)

export const PackagingWorkOrderList = lazy(
  () => import('@features/packaging-process/WorkOrderList'),
)

export const JintanPartsData = lazy(() => import('@features/jintan/PartsData'))
export const JintanPartsInventory = lazy(
  () => import('@features/jintan/PartsInventory'),
)
export const JintanPartsStockIn = lazy(
  () => import('@features/jintan/PartsStockIn'),
)
export const JintanPartsStockOut = lazy(
  () => import('@features/jintan/PartsStockOut'),
)
export const JintanPartsStockOutPublicPage = lazy(
  () => import('@features/jintan/PartsStockOut/JintanPartsStockOutPublicPage'),
)
export const JintanProfilesData = lazy(
  () => import('@features/jintan/ProfilesData'),
)
export const JintanProfilesInventory = lazy(
  () => import('@features/jintan/ProfilesInventory'),
)
export const JintanProfilesStockIn = lazy(
  () => import('@features/jintan/ProfilesStockIn'),
)
export const JintanProfilesStockOut = lazy(
  () => import('@features/jintan/ProfilesStockOut'),
)
export const JintanMaterialsData = lazy(
  () => import('@features/jintan/MaterialsData'),
)
export const JintanMaterialsInventory = lazy(
  () => import('@features/jintan/MaterialsInventory'),
)
export const JintanMaterialsStockIn = lazy(
  () => import('@features/jintan/MaterialsStockIn'),
)
export const JintanMaterialsStockOut = lazy(
  () => import('@features/jintan/MaterialsStockOut'),
)
export const JintanMonthlyReport = lazy(
  () => import('@features/jintan/MonthlyReport'),
)

export const SyneyMaterialsData = lazy(
  () => import('@features/syney-materials/Data'),
)
export const SyneyMaterialsStockIn = lazy(
  () => import('@features/syney-materials/StockIn'),
)
export const SyneyMaterialsStockOut = lazy(
  () => import('@features/syney-materials/StockOut'),
)
export const SyneyMaterialsInventory = lazy(
  () => import('@features/syney-materials/Inventory'),
)
export const SyneyMaterialsMonthlyReport = lazy(
  () => import('@features/syney-materials/MonthlyReport'),
)

export const WorkshopMiscMaterialsData = lazy(
  () => import('@features/workshop-misc-materials/Data'),
)
export const WorkshopMiscMaterialsStockIn = lazy(
  () => import('@features/workshop-misc-materials/StockIn'),
)
export const WorkshopMiscMaterialsStockOut = lazy(
  () => import('@features/workshop-misc-materials/StockOut'),
)
export const WorkshopMiscMaterialsInventory = lazy(
  () => import('@features/workshop-misc-materials/Inventory'),
)
export const WorkshopMiscMaterialsMonthlyReport = lazy(
  () => import('@features/workshop-misc-materials/MonthlyReport'),
)
