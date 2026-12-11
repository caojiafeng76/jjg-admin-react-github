import type { PackagingWorkOrderSearchParams } from '@/services/apiPackagingWorkOrders'
import {
  getAllPackagingWorkOrders,
} from '@/services/apiPackagingWorkOrders'
import { buildExcelInWorker, downloadExcelBuffer } from '@/utils/excelExportWorker'
import {
  buildPackagingWorkOrdersExcelBuffer,
  resolveExportDateRangeLabel,
} from '@/utils/packagingWorkOrdersExcelWorkbook'

interface ExportInput {
  searchParams: PackagingWorkOrderSearchParams
}

export {
  buildPackagingWorkOrdersExcelBuffer as buildWorkbook,
  resolveExportDateRangeLabel,
}

export async function exportWorkOrdersAsExcel({
  searchParams,
}: ExportInput): Promise<boolean> {
  const orders = await getAllPackagingWorkOrders({ searchParams })

  if (!orders.length) {
    return false
  }

  try {
    const result = await buildExcelInWorker(
      {
        kind: 'packagingWorkOrders',
        orders,
        searchParams: {
          startDate: searchParams.startDate,
          endDate: searchParams.endDate,
        },
      },
      '包装生产工单导出任务启动失败',
    )
    downloadExcelBuffer(result.buffer, result.filename)
    return true
  }
  catch {
    // 回退到主线程导出，避免 Worker 异常时功能不可用。
  }

  const {
    buildPackagingWorkOrdersExcelBuffer: buildFallbackBuffer,
    getPackagingWorkOrdersExportFilename,
  } = await import('@/utils/packagingWorkOrdersExcelWorkbook')
  downloadExcelBuffer(
    buildFallbackBuffer(orders),
    getPackagingWorkOrdersExportFilename(orders, searchParams),
  )
  return true
}
