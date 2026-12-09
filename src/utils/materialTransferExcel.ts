import type {
  MaterialTransferOrderProgress,
  MaterialTransferWithEmployee,
} from '@/services/apiMaterialTransfers'

import { buildExcelInWorker, downloadExcelBuffer } from './excelExportWorker'

export async function exportMaterialTransfersToExcel(
  records: MaterialTransferWithEmployee[],
  orderProgressMap: Map<string, MaterialTransferOrderProgress> = new Map(),
): Promise<void> {
  const orderProgressEntries = Array.from(orderProgressMap.entries())

  try {
    const result = await buildExcelInWorker(
      { kind: 'materialTransfer', records, orderProgressEntries },
      '物料转移单导出任务启动失败',
    )
    downloadExcelBuffer(result.buffer, result.filename)
    return
  }
  catch {
    // 回退到主线程导出，避免 Worker 异常时功能不可用。
  }

  // 仅在回退时才在主线程加载 xlsx，避免与 Worker 重复下载
  const {
    buildMaterialTransfersExcelBuffer,
    getMaterialTransfersExportFilename,
  } = await import('./materialTransferExcelWorkbook')
  downloadExcelBuffer(
    buildMaterialTransfersExcelBuffer(records, orderProgressEntries),
    getMaterialTransfersExportFilename(),
  )
}
