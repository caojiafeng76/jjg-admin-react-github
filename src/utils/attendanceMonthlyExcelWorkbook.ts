import type {
  AttendanceLateEarlyStat,
  AttendanceMonthlyRow,
} from '@/services/apiAttendanceDetails'

import * as XLSX from 'xlsx-js-style'
import { buildColumnLetters, EXCEL_WRITE_OPTIONS } from './excelStyleUtils'

/** 返回指定年月的天数 */
function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate()
}

interface EmployeeMonthData {
  job_name: string
  /** key: day (1-31), value: { work_hours, shift, specialRemark } */
  days: Record<
    number,
    { work_hours: number, shift: string, specialRemark?: string | null }
  >
}

const SPECIAL_REMARK_KEYWORDS = ['休息', '请假', '放假', '转班']

function getSpecialRemark(row: AttendanceMonthlyRow): string | null {
  const remark = row.remark?.trim()

  if (!remark || row.work_hours !== 0) {
    return null
  }

  return SPECIAL_REMARK_KEYWORDS.some(keyword => remark.includes(keyword))
    ? remark
    : null
}

function formatDayCellValue(day?: {
  work_hours: number
  specialRemark?: string | null
}): string | number | null {
  if (!day) {
    return null
  }

  if (day.specialRemark && day.work_hours === 0) {
    return day.specialRemark
  }

  return Number.isInteger(day.work_hours)
    ? day.work_hours
    : Number.parseFloat(day.work_hours.toFixed(2))
}

function getOrderDay(orderDate: string): number {
  return Number(orderDate.slice(8, 10))
}

/** 将 RPC 返回的扁平行数据聚合为按员工/天的结构 */
function aggregateByEmployee(
  rows: AttendanceMonthlyRow[],
): Map<string, EmployeeMonthData> {
  const map = new Map<string, EmployeeMonthData>()
  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index]
    const day = getOrderDay(row.order_date)
    const specialRemark = getSpecialRemark(row)

    let emp = map.get(row.employee_name)
    if (!emp) {
      emp = {
        job_name: row.job_name,
        days: {},
      }
      map.set(row.employee_name, emp)
    }

    // 同一天可能有多条（多道工序），累加工时，夜班优先
    const existing = emp.days[day]
    if (existing) {
      existing.work_hours += row.work_hours
      if (row.shift === '夜班')
        existing.shift = '夜班'
      if (specialRemark)
        existing.specialRemark = specialRemark
    }
    else {
      emp.days[day] = {
        work_hours: row.work_hours,
        shift: row.shift,
        specialRemark,
      }
    }
  }
  return map
}

const BORDER_THIN = Object.freeze({
  style: 'thin',
  color: Object.freeze({ rgb: '000000' }),
})

const CELL_BORDER = Object.freeze({
  top: BORDER_THIN,
  bottom: BORDER_THIN,
  left: BORDER_THIN,
  right: BORDER_THIN,
})

const CENTER_WRAP_ALIGNMENT = Object.freeze({
  horizontal: 'center',
  vertical: 'center',
  wrapText: true,
})

const CENTER_ALIGNMENT = Object.freeze({
  horizontal: 'center',
  vertical: 'center',
})

const LEFT_ALIGNMENT = Object.freeze({
  horizontal: 'left',
  vertical: 'center',
  wrapText: false,
})

const LEFT_WRAP_ALIGNMENT = Object.freeze({
  horizontal: 'left',
  vertical: 'center',
  wrapText: true,
})

/** 夜班单元格的黄色填充 */
const NIGHT_SHIFT_FILL = Object.freeze({
  patternType: 'solid',
  fgColor: Object.freeze({ rgb: 'FFFF00' }),
})

const HEADER_FILL = Object.freeze({
  patternType: 'solid',
  fgColor: Object.freeze({ rgb: 'D9E1F2' }),
})

const REGULAR_FONT = Object.freeze({ name: '宋体', sz: 11 })
const HEADER_FONT = Object.freeze({ name: '宋体', sz: 11, bold: true })

const MONTHLY_TITLE_STYLE = Object.freeze({
  font: Object.freeze({ name: '宋体', sz: 14, bold: true }),
  alignment: CENTER_ALIGNMENT,
  border: CELL_BORDER,
})

const MONTHLY_HEADER_STYLE = Object.freeze({
  font: HEADER_FONT,
  alignment: CENTER_WRAP_ALIGNMENT,
  border: CELL_BORDER,
  fill: HEADER_FILL,
})

const MONTHLY_BODY_STYLE = Object.freeze({
  font: REGULAR_FONT,
  alignment: CENTER_WRAP_ALIGNMENT,
  border: CELL_BORDER,
})

const MONTHLY_NIGHT_STYLE = Object.freeze({
  font: REGULAR_FONT,
  alignment: CENTER_WRAP_ALIGNMENT,
  border: CELL_BORDER,
  fill: NIGHT_SHIFT_FILL,
})

const LATE_EARLY_TITLE_STYLE = Object.freeze({
  font: Object.freeze({ name: '宋体', sz: 13, bold: true }),
  alignment: CENTER_ALIGNMENT,
  border: CELL_BORDER,
})

const LATE_EARLY_CENTER_STYLE = MONTHLY_BODY_STYLE

const LATE_EARLY_LEFT_WRAP_STYLE = Object.freeze({
  font: REGULAR_FONT,
  alignment: LEFT_WRAP_ALIGNMENT,
  border: CELL_BORDER,
})

const LATE_EARLY_LEFT_STYLE = Object.freeze({
  font: REGULAR_FONT,
  alignment: LEFT_ALIGNMENT,
  border: CELL_BORDER,
})

const LATE_EARLY_COUNT_STYLE = Object.freeze({
  font: REGULAR_FONT,
  alignment: CENTER_WRAP_ALIGNMENT,
  border: CELL_BORDER,
  fill: Object.freeze({ patternType: 'solid', fgColor: Object.freeze({ rgb: 'FFE0B2' }) }),
})

const EARLY_LEAVE_COUNT_STYLE = Object.freeze({
  font: REGULAR_FONT,
  alignment: CENTER_WRAP_ALIGNMENT,
  border: CELL_BORDER,
  fill: Object.freeze({ patternType: 'solid', fgColor: Object.freeze({ rgb: 'FFCCBC' }) }),
})

function appendAttendanceMonthlyWorksheet(
  wb: XLSX.WorkBook,
  rows: AttendanceMonthlyRow[],
  year: number,
  month: number,
  sheetName: string,
  titleSuffix: string,
) {
  const totalDays = daysInMonth(year, month)
  const employeeMap = aggregateByEmployee(rows)
  const employeeNames = Array.from(employeeMap.keys())

  // ── 列定义 ──────────────────────────────────────────────
  // 编号(0) | 岗位(1) | 姓名(2) | 1..totalDays | 合计 | 天数 | 备注
  const dayColStart = 3
  const totalCol = dayColStart + totalDays
  const daysCol = totalCol + 1
  const remarkCol = daysCol + 1
  const totalCols = remarkCol + 1
  const colLetters = buildColumnLetters(totalCols)

  const sheetData: (string | number | null)[][] = []

  const titleRow: (string | number | null)[] = Array.from({ length: totalCols }, () => null)
  titleRow[0] = `精加工${year}-${month}月份出勤明细表${titleSuffix}`
  sheetData.push(titleRow)

  const headerRow: (string | number | null)[] = [
    '编号',
    '岗位',
    '姓名',
    ...Array.from({ length: totalDays }, (_, i) => i + 1),
    '合计',
    '天数',
    '备注',
  ]
  sheetData.push(headerRow)

  employeeNames.forEach((name, idx) => {
    const emp = employeeMap.get(name)!
    const row: (string | number | null)[] = [idx + 1, emp.job_name, name]
    let totalHours = 0
    let daysCount = 0
    for (let d = 1; d <= totalDays; d++) {
      const day = emp.days[d]
      if (day) {
        row.push(formatDayCellValue(day))
        totalHours += day.work_hours
        if (!(day.specialRemark && day.work_hours === 0)) {
          daysCount += 1
        }
      }
      else {
        row.push(null)
      }
    }
    row.push(Number.parseFloat(totalHours.toFixed(2)))
    row.push(daysCount)
    row.push(null)
    sheetData.push(row)
  })

  const ws: XLSX.WorkSheet = {}

  ws['!ref'] = XLSX.utils.encode_range({
    s: { r: 0, c: 0 },
    e: { r: sheetData.length - 1, c: totalCols - 1 },
  })
  ws['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: totalCols - 1 } }]

  for (let rowIdx = 0; rowIdx < sheetData.length; rowIdx += 1) {
    const rowData = sheetData[rowIdx]
    const rowSuffix = rowIdx + 1

    if (rowIdx === 0) {
      for (let colIdx = 0; colIdx < totalCols; colIdx += 1) {
        ws[`${colLetters[colIdx]}1`] = {
          v: rowData[colIdx] ?? '',
          t: 's',
          s: MONTHLY_TITLE_STYLE,
        }
      }
      continue
    }

    if (rowIdx === 1) {
      for (let colIdx = 0; colIdx < totalCols; colIdx += 1) {
        const cellVal = rowData[colIdx]
        ws[`${colLetters[colIdx]}2`] = {
          v: cellVal ?? '',
          t: typeof cellVal === 'number' ? 'n' : 's',
          s: MONTHLY_HEADER_STYLE,
        }
      }
      continue
    }

    const empDays = employeeMap.get(employeeNames[rowIdx - 2])?.days
    for (let colIdx = 0; colIdx < totalCols; colIdx += 1) {
      const cellVal = rowData[colIdx]
      const day = colIdx - dayColStart + 1
      const isNightShift
        = colIdx >= dayColStart
          && colIdx < totalCol
          && empDays?.[day]?.shift === '夜班'

      ws[`${colLetters[colIdx]}${rowSuffix}`] = {
        v: cellVal ?? '',
        t: cellVal === null ? 's' : typeof cellVal === 'number' ? 'n' : 's',
        s: isNightShift ? MONTHLY_NIGHT_STYLE : MONTHLY_BODY_STYLE,
      }
    }
  }

  const colWidths: { wch: number }[] = [
    { wch: 6 },
    { wch: 8 },
    { wch: 10 },
    ...Array.from({ length: totalDays }, () => ({ wch: 4.5 })),
    { wch: 7 },
    { wch: 6 },
    { wch: 12 },
  ]
  ws['!cols'] = colWidths

  const rowHeights: { hpt: number }[] = [
    { hpt: 28 },
    { hpt: 22 },
    ...Array.from({ length: employeeNames.length }, () => ({ hpt: 20 })),
  ]
  ws['!rows'] = rowHeights

  XLSX.utils.book_append_sheet(wb, ws, sheetName)
}

export function createAttendanceMonthlyWorkbook(
  rows: AttendanceMonthlyRow[],
  year: number,
  month: number,
): XLSX.WorkBook {
  const wb = XLSX.utils.book_new()
  const monthLabel = `${year}-${String(month).padStart(2, '0')}`
  const internalRows: AttendanceMonthlyRow[] = []
  const externalRows: AttendanceMonthlyRow[] = []

  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index]
    if (row.is_external === true) {
      externalRows.push(row)
    }
    else {
      internalRows.push(row)
    }
  }

  appendAttendanceMonthlyWorksheet(
    wb,
    internalRows,
    year,
    month,
    `${monthLabel}-非外来`,
    '（非外来）',
  )
  appendAttendanceMonthlyWorksheet(
    wb,
    externalRows,
    year,
    month,
    `${monthLabel}-外来`,
    '（外来）',
  )

  return wb
}

export function getAttendanceMonthlyExportFilename(year: number, month: number): string {
  return `精加工${year}-${month}月份出勤明细表.xlsx`
}

export function buildAttendanceMonthlyExcelBuffer(
  rows: AttendanceMonthlyRow[],
  year: number,
  month: number,
): ArrayBuffer {
  const wb = createAttendanceMonthlyWorkbook(rows, year, month)
  return XLSX.write(wb, {
    ...EXCEL_WRITE_OPTIONS,
    bookType: 'xlsx',
    type: 'array',
  }) as ArrayBuffer
}

function buildLateEarlyRangeSuffix(
  dateRange?: { startDate?: string, endDate?: string },
) {
  if (dateRange?.startDate && dateRange?.endDate) {
    return `（${dateRange.startDate} ~ ${dateRange.endDate}）`
  }
  if (dateRange?.startDate) {
    return `（${dateRange.startDate} 起）`
  }
  if (dateRange?.endDate) {
    return `（截至 ${dateRange.endDate}）`
  }
  return ''
}

export function createAttendanceLateEarlyWorkbook(
  data: AttendanceLateEarlyStat[],
  dateRange?: { startDate?: string, endDate?: string },
): XLSX.WorkBook {
  const rangeStr = buildLateEarlyRangeSuffix(dateRange)
  const title = `迟到/早退统计表${rangeStr}`

  const headers = [
    '编号',
    '姓名',
    '迟到次数',
    '迟到日期',
    '早退次数',
    '早退日期',
  ]
  const colCount = headers.length
  const colLetters = buildColumnLetters(colCount)

  const dataRows = data.map((row, idx) => [
    idx + 1,
    row.name,
    row.late_count,
    row.late_dates.join('、'),
    row.early_leave_count,
    row.early_leave_dates.join('、'),
  ])

  const allRows = [[title, null, null, null, null, null], headers, ...dataRows]

  const ws: XLSX.WorkSheet = {}
  ws['!ref'] = XLSX.utils.encode_range({
    s: { r: 0, c: 0 },
    e: { r: allRows.length - 1, c: colCount - 1 },
  })
  ws['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: colCount - 1 } }]

  for (let rowIdx = 0; rowIdx < allRows.length; rowIdx += 1) {
    const rowData = allRows[rowIdx]
    const rowSuffix = rowIdx + 1

    for (let colIdx = 0; colIdx < colCount; colIdx += 1) {
      const cellVal = rowData[colIdx]
      const cellRef = `${colLetters[colIdx]}${rowSuffix}`

      if (rowIdx === 0) {
        ws[cellRef] = {
          v: cellVal ?? '',
          t: 's',
          s: LATE_EARLY_TITLE_STYLE,
        }
        continue
      }

      if (rowIdx === 1) {
        ws[cellRef] = {
          v: cellVal ?? '',
          t: 's',
          s: MONTHLY_HEADER_STYLE,
        }
        continue
      }

      const isLateCount = colIdx === 2 && (cellVal as number) > 0
      const isEarlyCount = colIdx === 4 && (cellVal as number) > 0
      const style = isLateCount
        ? LATE_EARLY_COUNT_STYLE
        : isEarlyCount
          ? EARLY_LEAVE_COUNT_STYLE
          : colIdx === 3 || colIdx === 5
            ? LATE_EARLY_LEFT_WRAP_STYLE
            : colIdx > 5
              ? LATE_EARLY_LEFT_STYLE
              : LATE_EARLY_CENTER_STYLE

      ws[cellRef] = {
        v: cellVal ?? '',
        t:
          cellVal === null || cellVal === ''
            ? 's'
            : typeof cellVal === 'number'
              ? 'n'
              : 's',
        s: style,
      }
    }
  }

  ws['!cols'] = [
    { wch: 6 },
    { wch: 10 },
    { wch: 10 },
    { wch: 40 },
    { wch: 10 },
    { wch: 40 },
  ]

  ws['!rows'] = [
    { hpt: 28 },
    { hpt: 22 },
    ...Array.from({ length: dataRows.length }, () => ({ hpt: 20 })),
  ]

  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, '迟到早退统计')
  return wb
}

export function getAttendanceLateEarlyExportFilename(
  dateRange?: { startDate?: string, endDate?: string },
): string {
  const rangeStr = buildLateEarlyRangeSuffix(dateRange)
  return `迟到早退统计表${rangeStr ? rangeStr.replace(/[（）]/g, '') : ''}.xlsx`
}

export function buildAttendanceLateEarlyExcelBuffer(
  data: AttendanceLateEarlyStat[],
  dateRange?: { startDate?: string, endDate?: string },
): ArrayBuffer {
  const wb = createAttendanceLateEarlyWorkbook(data, dateRange)
  return XLSX.write(wb, {
    ...EXCEL_WRITE_OPTIONS,
    bookType: 'xlsx',
    type: 'array',
  }) as ArrayBuffer
}
