import type {
  OrderStatusDashboardItem,
  OrderStatusJobColumn,
} from '@/services/apiOrderStatusDashboard'

import { buildExcelInWorker, downloadExcelBuffer } from './excelExportWorker'

export interface ExportOrderStatusDashboardOptions {
  exportedAt?: Date
  tabLabel?: string
}

export async function exportOrderStatusDashboardToExcel(
  rows: readonly OrderStatusDashboardItem[],
  jobColumns: readonly OrderStatusJobColumn[],
  startIndex = 0,
  options: ExportOrderStatusDashboardOptions = {},
): Promise<void> {
  if (rows.length === 0)
    return

  const exportedAt = options.exportedAt ?? new Date()

  try {
    const result = await buildExcelInWorker(
      {
        kind: 'orderStatusDashboard',
        rows,
        jobColumns,
        startIndex,
        options: {
          exportedAtMs: exportedAt.getTime(),
          tabLabel: options.tabLabel,
        },
      },
      '订单现状导出任务启动失败',
    )
    downloadExcelBuffer(result.buffer, result.filename)
    return
  }
  catch {
    // 回退到主线程导出，避免 Worker 异常时功能不可用。
  }

  // 仅在回退时才在主线程加载 xlsx，避免与 Worker 重复下载
  const {
    buildOrderStatusDashboardExcelBuffer,
    getOrderStatusDashboardExportFilename,
  } = await import('./orderStatusDashboardExcelWorkbook')
  downloadExcelBuffer(
    buildOrderStatusDashboardExcelBuffer(rows, jobColumns, startIndex, {
      ...options,
      exportedAt,
    }),
    getOrderStatusDashboardExportFilename(rows.length, exportedAt),
  )
}
