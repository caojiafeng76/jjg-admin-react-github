import type { YoumaiDelayApplicationFormInput } from './youmaiDelayApplicationConstants'
import type {
  AttendanceLateEarlyStat,
  AttendanceMonthlyRow,
} from '@/services/apiAttendanceDetails'
import type {
  MaterialTransferOrderProgress,
  MaterialTransferWithEmployee,
} from '@/services/apiMaterialTransfers'
import type {
  OrderStatusDashboardItem,
  OrderStatusJobColumn,
} from '@/services/apiOrderStatusDashboard'
import type { PackagingWorkOrder } from '@/services/apiPackagingWorkOrders'
import type {
  ProductionDailyReportRow,
} from '@/services/apiProductionDailyReport'
import type { ProductionOrderForExport } from '@/services/apiProductionOrders'
import type { ProductionSchedulingOrder } from '@/services/apiProductionScheduling'
import type { QualityIssueRecord } from '@/services/apiQualityIssueRecords'
import type { StandardTime } from '@/services/apiStandardTimes'
import type { YoumaiFinishedGoodsStockOut } from '@/services/apiYoumaiFinishedGoodsStockOut'

export interface OrderStatusDashboardExportWorkerOptions {
  exportedAtMs?: number
  tabLabel?: string
}

export interface AttendanceLateEarlyDateRange {
  startDate?: string
  endDate?: string
}

export interface PackagingWorkOrdersExportSearchParams {
  startDate?: string
  endDate?: string
}

export type ExcelExportWorkerRequest
  = | { kind: 'productionOrder', orders: ProductionOrderForExport[] }
    | { kind: 'productionDailyReport', rows: ProductionDailyReportRow[] }
    | {
      kind: 'orderStatusDashboard'
      rows: readonly OrderStatusDashboardItem[]
      jobColumns: readonly OrderStatusJobColumn[]
      startIndex?: number
      options?: OrderStatusDashboardExportWorkerOptions
    }
    | {
      kind: 'attendanceMonthly'
      rows: AttendanceMonthlyRow[]
      year: number
      month: number
    }
    | {
      kind: 'attendanceLateEarly'
      data: AttendanceLateEarlyStat[]
      dateRange?: AttendanceLateEarlyDateRange
    }
    | { kind: 'costAccounting', records: StandardTime[] }
    | { kind: 'productionScheduledPlan', orders: ProductionSchedulingOrder[] }
    | {
      kind: 'materialTransfer'
      records: MaterialTransferWithEmployee[]
      orderProgressEntries?: Array<[string, MaterialTransferOrderProgress]>
    }
    | {
      kind: 'youmaiFinishedGoodsStockOut'
      items: YoumaiFinishedGoodsStockOut[]
    }
    | {
      kind: 'youmaiDelayApplication'
      items: YoumaiFinishedGoodsStockOut[]
      input: YoumaiDelayApplicationFormInput
    }
    | {
      kind: 'packagingWorkOrders'
      orders: PackagingWorkOrder[]
      searchParams?: PackagingWorkOrdersExportSearchParams
    }
    | {
      kind: 'qualityIssueRecords'
      records: QualityIssueRecord[]
    }

export interface ExcelExportWorkerResult {
  buffer: ArrayBuffer
  filename: string
}

export type ExcelExportWorkerResponse
  = ExcelExportWorkerResult | { error: string }

export function downloadExcelBuffer(buffer: ArrayBuffer, filename: string) {
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')

  link.href = url
  link.download = filename
  link.click()

  setTimeout(() => {
    URL.revokeObjectURL(url)
  }, 0)
}

/**
 * 在共享的 Excel Worker 中生成工作簿；环境不支持 Worker 或 Worker 失败时 reject，
 * 由调用方回退到主线程生成。
 */
export function buildExcelInWorker(
  request: ExcelExportWorkerRequest,
  startErrorMessage: string,
) {
  return new Promise<ExcelExportWorkerResult>((resolve, reject) => {
    if (typeof Worker === 'undefined') {
      reject(new Error('当前环境不支持 Worker'))
      return
    }

    const worker = new Worker(
      new URL('./excelExport.worker.ts', import.meta.url),
      { type: 'module' },
    )

    worker.onmessage = (event: MessageEvent<ExcelExportWorkerResponse>) => {
      worker.terminate()

      if ('error' in event.data) {
        reject(new Error(event.data.error))
        return
      }

      resolve(event.data)
    }

    worker.onerror = () => {
      worker.terminate()
      reject(new Error(startErrorMessage))
    }

    worker.postMessage(request)
  })
}
