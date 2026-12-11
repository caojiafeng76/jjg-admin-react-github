import type { QualityIssueRecord } from '@/services/apiQualityIssueRecords'

import { buildExcelInWorker, downloadExcelBuffer } from './excelExportWorker'

export async function exportQualityIssueRecordsToExcel(
  records: QualityIssueRecord[],
): Promise<void> {
  try {
    const result = await buildExcelInWorker(
      {
        kind: 'qualityIssueRecords',
        records,
      },
      '质量问题记录导出任务启动失败',
    )
    downloadExcelBuffer(result.buffer, result.filename)
    return
  }
  catch {
    // 回退到主线程导出，避免 Worker 异常时功能不可用。
  }

  // 仅在回退时才在主线程加载 xlsx，避免与 Worker 重复下载
  const {
    buildQualityIssueRecordsExcelBuffer,
    getQualityIssueRecordsExportFilename,
  } = await import('./qualityIssueRecordExcelWorkbook')
  downloadExcelBuffer(
    buildQualityIssueRecordsExcelBuffer(records),
    getQualityIssueRecordsExportFilename(records.length),
  )
}
