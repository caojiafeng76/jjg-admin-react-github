import type {
  AttendanceLateEarlyStat,
  AttendanceMonthlyRow,
} from '@/services/apiAttendanceDetails'

import { buildExcelInWorker, downloadExcelBuffer } from './excelExportWorker'

/**
 * 导出月度考勤明细表 Excel
 * @param rows   RPC 返回的原始数据
 * @param year   年份
 * @param month  月份 (1-12)
 */
export async function exportAttendanceMonthlyExcel(
  rows: AttendanceMonthlyRow[],
  year: number,
  month: number,
): Promise<void> {
  try {
    const result = await buildExcelInWorker(
      { kind: 'attendanceMonthly', rows, year, month },
      '考勤月报导出任务启动失败',
    )
    downloadExcelBuffer(result.buffer, result.filename)
    return
  }
  catch {
    // 回退到主线程导出，避免 Worker 异常时功能不可用。
  }

  // 仅在回退时才在主线程加载 xlsx，避免与 Worker 重复下载
  const {
    buildAttendanceMonthlyExcelBuffer,
    getAttendanceMonthlyExportFilename,
  } = await import('./attendanceMonthlyExcelWorkbook')
  downloadExcelBuffer(
    buildAttendanceMonthlyExcelBuffer(rows, year, month),
    getAttendanceMonthlyExportFilename(year, month),
  )
}

/**
 * 导出迟到/早退统计表 Excel
 * @param data   RPC 返回的迟到/早退统计数据
 * @param dateRange 用于标题显示的日期范围（可选）
 * @param dateRange.startDate 起始日期（可选）
 * @param dateRange.endDate 结束日期（可选）
 */
export async function exportAttendanceLateEarlyExcel(
  data: AttendanceLateEarlyStat[],
  dateRange?: { startDate?: string, endDate?: string },
): Promise<void> {
  try {
    const result = await buildExcelInWorker(
      { kind: 'attendanceLateEarly', data, dateRange },
      '迟到/早退统计导出任务启动失败',
    )
    downloadExcelBuffer(result.buffer, result.filename)
    return
  }
  catch {
    // 回退到主线程导出，避免 Worker 异常时功能不可用。
  }

  // 仅在回退时才在主线程加载 xlsx，避免与 Worker 重复下载
  const {
    buildAttendanceLateEarlyExcelBuffer,
    getAttendanceLateEarlyExportFilename,
  } = await import('./attendanceMonthlyExcelWorkbook')
  downloadExcelBuffer(
    buildAttendanceLateEarlyExcelBuffer(data, dateRange),
    getAttendanceLateEarlyExportFilename(dateRange),
  )
}
