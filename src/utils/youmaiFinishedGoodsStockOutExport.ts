import type { YoumaiFinishedGoodsStockOut } from '@/services/apiYoumaiFinishedGoodsStockOut'

import { buildExcelInWorker, downloadExcelBuffer } from '@/utils/excelExportWorker'

export async function exportYoumaiFinishedGoodsStockOutToExcel(
  items: YoumaiFinishedGoodsStockOut[],
): Promise<void> {
  try {
    const result = await buildExcelInWorker(
      { kind: 'youmaiFinishedGoodsStockOut', items },
      '优迈成品出库导出任务启动失败',
    )
    downloadExcelBuffer(result.buffer, result.filename)
    return
  }
  catch {
    // 回退到主线程导出，避免 Worker 异常时功能不可用。
  }

  // 仅在回退时才在主线程加载 xlsx 与 jszip，避免与 Worker 重复下载
  const {
    buildWorkbookBuffer,
    getYoumaiFinishedGoodsStockOutExportFilename,
  } = await import('./youmaiFinishedGoodsStockOutWorkbook')
  const buffer = await buildWorkbookBuffer(items)
  downloadExcelBuffer(
    buffer,
    getYoumaiFinishedGoodsStockOutExportFilename(items.length),
  )
}
