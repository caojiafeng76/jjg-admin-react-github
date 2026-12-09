import type { ProductionSchedulingOrder } from '@/services/apiProductionScheduling'

import { buildExcelInWorker, downloadExcelBuffer } from './excelExportWorker'

export async function exportProductionScheduledPlanToExcel(
  orders: ProductionSchedulingOrder[],
): Promise<void> {
  try {
    const result = await buildExcelInWorker(
      { kind: 'productionScheduledPlan', orders },
      '订单排产计划表导出任务启动失败',
    )
    downloadExcelBuffer(result.buffer, result.filename)
    return
  }
  catch {
    // 回退到主线程导出，避免 Worker 异常时功能不可用。
  }

  // 仅在回退时才在主线程加载 xlsx，避免与 Worker 重复下载
  const {
    buildProductionScheduledPlanExcelBuffer,
    getProductionScheduledPlanExportFilename,
  } = await import('./productionSchedulingPlanExcelWorkbook')
  downloadExcelBuffer(
    buildProductionScheduledPlanExcelBuffer(orders),
    getProductionScheduledPlanExportFilename(),
  )
}
