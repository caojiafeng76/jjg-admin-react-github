import type { ProductionOrderForExport } from '@/services/apiProductionOrders'

import {
  buildColumnLetters,
  EXCEL_WRITE_OPTIONS,
  formatLocalDateYmd,
  setColumnWidths,
  withStyleNumberFormat,
} from '@utils/excelStyleUtils'
import XLSX from 'xlsx-js-style'

const NIGHT_SNACK_SHEET_NAME = '夜宵明细表'
const NIGHT_SNACK_HEADERS = [
  '编号',
  '岗位',
  '姓名',
  '夜班',
  '标准',
  '合计',
  '备注',
] as const
const NIGHT_SNACK_STANDARD_AMOUNT = 10
const NIGHT_SNACK_EXCLUDED_REMARK_KEYWORDS = ['休息', '请假', '放假', '转班']
const NIGHT_SNACK_COL_LETTERS = buildColumnLetters(NIGHT_SNACK_HEADERS.length)

function createNightSnackSheetStyles() {
  const borderSide = {
    style: 'thin',
    color: { rgb: '000000' },
  }
  const border = {
    top: borderSide,
    bottom: borderSide,
    left: borderSide,
    right: borderSide,
  }
  const alignment = {
    horizontal: 'center',
    vertical: 'center',
  }

  return {
    titleStyle: {
      alignment,
      font: { name: '宋体', sz: 16, bold: true },
      border,
    },
    bodyStyle: {
      alignment,
      font: { name: '宋体', sz: 11, bold: false },
      border,
    },
  }
}

type NightSnackRow = Array<string | number>

interface NightSnackEmployeeGroup {
  employeeName: string
  jobName: string
  hasJobName: boolean
  nightShiftCount: number
}

export interface ProductionOrderNightSnackExportResult {
  employeeCount: number
  nightShiftCount: number
}

function normalizeNumber(value: number | null | undefined) {
  return Number(value || 0)
}

function shouldCountNightSnackOrder(order: ProductionOrderForExport) {
  if (order.shift !== '夜班') {
    return false
  }

  if (normalizeNumber(order.work_hours) !== 0) {
    return true
  }

  const remark = order.remark?.trim()

  if (!remark) {
    return true
  }

  return !NIGHT_SNACK_EXCLUDED_REMARK_KEYWORDS.some(keyword =>
    remark.includes(keyword),
  )
}

function getReportMonthParts(minOrderDate: string) {
  const fallbackDate = formatLocalDateYmd()
  const [year, month] = (minOrderDate || fallbackDate).split('-')

  return {
    year,
    month: Number(month),
  }
}

function buildNightSnackRows(
  orders: ProductionOrderForExport[],
  statistician: string,
) {
  const groupMap = new Map<string, NightSnackEmployeeGroup>()
  let minOrderDate = ''

  for (let index = 0; index < orders.length; index += 1) {
    const order = orders[index]
    if (!shouldCountNightSnackOrder(order)) {
      continue
    }

    if (order.order_date && (!minOrderDate || order.order_date < minOrderDate)) {
      minOrderDate = order.order_date
    }

    const employeeName = order.employee?.name || '未分配员工'
    const employeeId = order.employee?.id || order.employee_id || ''
    const groupKey = employeeId || `name:${employeeName}`

    let group = groupMap.get(groupKey)
    if (!group) {
      group = {
        employeeName,
        jobName: '',
        hasJobName: false,
        nightShiftCount: 0,
      }
      groupMap.set(groupKey, group)
    }

    if (!group.jobName && order.employee?.job_name) {
      group.jobName = order.employee.job_name
      group.hasJobName = Boolean(order.employee.job_name.trim())
    }

    group.nightShiftCount += 1
  }

  const employeeGroups = Array.from(groupMap.values()).sort((left, right) => {
    if (left.hasJobName === right.hasJobName) {
      return 0
    }
    return left.hasJobName ? 1 : -1
  })

  const { year, month } = getReportMonthParts(minOrderDate)
  const reportTitle = `精加工${year}-${month}月份夜宵明细表`
  const nextMonth = month === 12 ? 1 : month + 1
  const signatureDate = `${nextMonth}月1日`
  const filename = `${reportTitle}.xlsx`

  const rows: NightSnackRow[] = [
    [reportTitle],
    [...NIGHT_SNACK_HEADERS],
  ]
  let nightShiftTotal = 0

  employeeGroups.forEach((group, index) => {
    nightShiftTotal += group.nightShiftCount
    rows.push([
      index + 1,
      group.jobName,
      group.employeeName,
      group.nightShiftCount,
      NIGHT_SNACK_STANDARD_AMOUNT,
      group.nightShiftCount * NIGHT_SNACK_STANDARD_AMOUNT,
      '',
    ])
  })

  rows.push([
    employeeGroups.length + 1,
    '合计',
    '',
    nightShiftTotal,
    NIGHT_SNACK_STANDARD_AMOUNT,
    nightShiftTotal * NIGHT_SNACK_STANDARD_AMOUNT,
    '',
  ])
  rows.push(['统计:', statistician, '', '审核:', '', '', ''])
  rows.push([
    '日期:',
    signatureDate,
    '',
    '日期:',
    '',
    '',
    '',
  ])

  return {
    employeeCount: employeeGroups.length,
    filename,
    nightShiftCount: nightShiftTotal,
    rows,
  }
}

function applyNightSnackSheetStyles(
  worksheet: XLSX.WorkSheet,
  rows: NightSnackRow[],
) {
  setColumnWidths(worksheet, [10, 12, 16, 10, 10, 14, 18])
  worksheet['!rows'] = rows.map((_, index) => ({ hpt: index === 0 ? 26 : 22 }))
  worksheet['!merges'] = [
    {
      s: { r: 0, c: 0 },
      e: { r: 0, c: NIGHT_SNACK_HEADERS.length - 1 },
    },
  ]

  const rowCount = rows.length
  const colCount = NIGHT_SNACK_HEADERS.length
  const styles = createNightSnackSheetStyles()

  for (let row = 0; row < rowCount; row += 1) {
    const rowSuffix = row + 1
    const baseStyle = row === 0 ? styles.titleStyle : styles.bodyStyle

    for (let column = 0; column < colCount; column += 1) {
      const cellRef = `${NIGHT_SNACK_COL_LETTERS[column]}${rowSuffix}`
      let cell = worksheet[cellRef]
      if (!cell) {
        cell = { v: '' }
        worksheet[cellRef] = cell
      }

      if (
        column >= 3
        && column <= 5
        && row >= 2
        && typeof cell.v === 'number'
      ) {
        cell.z = '0'
        cell.s = withStyleNumberFormat(baseStyle, '0')
      }
      else {
        cell.s = baseStyle
      }
    }
  }
}

function downloadExcel(buffer: ArrayBuffer, filename: string) {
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

export function createProductionOrderNightSnackWorkbook(
  orders: ProductionOrderForExport[],
  options: { statistician?: string } = {},
) {
  const { employeeCount, filename, nightShiftCount, rows }
    = buildNightSnackRows(orders, options.statistician || '')

  if (nightShiftCount === 0) {
    return {
      employeeCount,
      filename,
      nightShiftCount,
      workbook: null as XLSX.WorkBook | null,
    }
  }

  const workbook = XLSX.utils.book_new()
  const worksheet = XLSX.utils.aoa_to_sheet(rows)

  applyNightSnackSheetStyles(worksheet, rows)
  XLSX.utils.book_append_sheet(workbook, worksheet, NIGHT_SNACK_SHEET_NAME)

  return {
    employeeCount,
    filename,
    nightShiftCount,
    workbook,
  }
}

export function exportProductionOrderNightSnackDetailsToExcel(
  orders: ProductionOrderForExport[],
  options: { statistician?: string } = {},
): ProductionOrderNightSnackExportResult {
  const { employeeCount, filename, nightShiftCount, workbook }
    = createProductionOrderNightSnackWorkbook(orders, options)

  if (nightShiftCount === 0 || !workbook) {
    return { employeeCount, nightShiftCount }
  }

  const buffer = XLSX.write(workbook, {
    ...EXCEL_WRITE_OPTIONS,
    bookType: 'xlsx',
    type: 'array',
  }) as ArrayBuffer

  downloadExcel(buffer, filename)

  return { employeeCount, nightShiftCount }
}
