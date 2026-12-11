import XLSX from 'npm:xlsx-js-style@1.2.0'
import {
  applyCellNumberFormat,
  autoFitColumnWidths,
  formatChinaDateYmd,
  getColumnLetter,
  setRowHeight,
  withStyleNumberFormat,
} from './production-daily-report-excel-style.ts'

export interface ProductionOrderExportEmployee {
  id?: string | null
  name?: string | null
  job_name?: string | null
  hourly_wage?: number | null
  coefficient?: number | null
  is_external?: boolean | null
}

export interface ProductionOrderExportItem {
  id: string
  data_category?: string | null
  project_no: string
  product_model?: string | null
  customer_model?: string | null
  length_mm?: number | null
  operation: string
  standard_seconds?: number | null
  incoming_qualified_quantity?: number | null
  qualified_quantity?: number | null
  qualified_hours?: number | null
  defect_quantity_1?: number | null
  defect_quantity_2?: number | null
  defect_hours?: number | null
  remark?: string | null
}

export interface ProductionOrderForExportRecord {
  id: string
  employee_id?: string | null
  created_at: string
  order_date: string
  work_hours?: number | null
  extra_qualified_hours?: number | null
  total_qualified_hours?: number | null
  efficiency?: number | null
  shift?: string | null
  remark?: string | null
  employee?: ProductionOrderExportEmployee | null
  items: ProductionOrderExportItem[]
}

const EXCEL_WRITE_OPTIONS = {
  cellStyles: true,
}

const EXPORT_HEADERS = [
  '日期',
  '出勤工时',
  '正工工时(h)',
  '零工工时(h)',
  '总工时(h)',
  '工时效率',
  '班别',
  '数据类别',
  '项目号',
  '产品型号',
  '长度(mm)',
  '工序',
  '单件标准工时(S/支)',
  '来料接收数',
  '成品合格产量（支数）',
  '工序工时(h)',
  '个人不良产量（支数）',
  '减分工时(h)',
  '备注',
] as const

const INTERNAL_SUMMARY_SHEET_NAME = '汇总表-非外来'
const EXTERNAL_SUMMARY_SHEET_NAME = '汇总表-外来'
const SUMMARY_TITLE = '精加工车间员工工时汇总表'
const SUMMARY_HEADERS = [
  '序号',
  '姓名',
  '岗位',
  '出勤工时',
  '正工工时',
  '零工工时',
  '总工时',
  '时薪',
  '系数',
  '工资',
  '备注',
] as const

type ExportRow = Array<string | number>
type SummaryRow = Array<string | number>

const SUMMARY_SERIAL_COLUMN_INDEX = SUMMARY_HEADERS.indexOf('序号')
const SUMMARY_JOB_NAME_COLUMN_INDEX = SUMMARY_HEADERS.indexOf('岗位')
const SUMMARY_WORK_HOURS_COLUMN_INDEX = SUMMARY_HEADERS.indexOf('出勤工时')
const SUMMARY_POSITIVE_HOURS_COLUMN_INDEX = SUMMARY_HEADERS.indexOf('正工工时')
const SUMMARY_EXTRA_HOURS_COLUMN_INDEX = SUMMARY_HEADERS.indexOf('零工工时')
const SUMMARY_TOTAL_HOURS_COLUMN_INDEX = SUMMARY_HEADERS.indexOf('总工时')
const SUMMARY_HOURLY_WAGE_COLUMN_INDEX = SUMMARY_HEADERS.indexOf('时薪')
const SUMMARY_COEFFICIENT_COLUMN_INDEX = SUMMARY_HEADERS.indexOf('系数')
const SUMMARY_SALARY_COLUMN_INDEX = SUMMARY_HEADERS.indexOf('工资')

const SUMMARY_COL_LETTERS = Array.from(
  { length: SUMMARY_HEADERS.length },
  (_, col) => getColumnLetter(col),
)
const DETAIL_COL_LETTERS = Array.from(
  { length: EXPORT_HEADERS.length },
  (_, col) => getColumnLetter(col),
)

const ORDER_DATE_COLUMN_INDEX = EXPORT_HEADERS.indexOf('日期')
const WORK_HOURS_COLUMN_INDEX = EXPORT_HEADERS.indexOf('出勤工时')
const POSITIVE_QUALIFIED_HOURS_COLUMN_INDEX
  = EXPORT_HEADERS.indexOf('正工工时(h)')
const EXTRA_QUALIFIED_HOURS_COLUMN_INDEX = EXPORT_HEADERS.indexOf('零工工时(h)')
const TOTAL_HOURS_COLUMN_INDEX = EXPORT_HEADERS.indexOf('总工时(h)')
const EFFICIENCY_COLUMN_INDEX = EXPORT_HEADERS.indexOf('工时效率')
const SHIFT_COLUMN_INDEX = EXPORT_HEADERS.indexOf('班别')
const REMARK_COLUMN_INDEX = EXPORT_HEADERS.indexOf('备注')

const INVALID_EXCEL_SHEET_NAME_CHARS = /[:\\/?*[\]]/g
const MAX_EXCEL_SHEET_NAME_LENGTH = 31

const DETAIL_CENTER_ALIGNMENT = Object.freeze({
  horizontal: 'center',
  vertical: 'center',
})

const DETAIL_BODY_STYLE = Object.freeze({
  font: Object.freeze({ name: '宋体', sz: 11 }),
  alignment: DETAIL_CENTER_ALIGNMENT,
})

const DETAIL_HEADER_BORDER_SIDE = Object.freeze({
  style: 'thin',
  color: Object.freeze({ rgb: 'B7C9D6' }),
})

const DETAIL_HEADER_STYLE = Object.freeze({
  font: Object.freeze({ bold: true, name: '宋体', sz: 11 }),
  alignment: DETAIL_CENTER_ALIGNMENT,
  fill: Object.freeze({ fgColor: Object.freeze({ rgb: 'D9EAF7' }) }),
  border: Object.freeze({
    top: DETAIL_HEADER_BORDER_SIDE,
    bottom: DETAIL_HEADER_BORDER_SIDE,
    left: DETAIL_HEADER_BORDER_SIDE,
    right: DETAIL_HEADER_BORDER_SIDE,
  }),
})

const SUMMARY_BORDER_SIDE = Object.freeze({
  style: 'thin',
  color: Object.freeze({ rgb: '000000' }),
})

const SUMMARY_BORDER = Object.freeze({
  top: SUMMARY_BORDER_SIDE,
  bottom: SUMMARY_BORDER_SIDE,
  left: SUMMARY_BORDER_SIDE,
  right: SUMMARY_BORDER_SIDE,
})

const SUMMARY_TITLE_STYLE = Object.freeze({
  alignment: DETAIL_CENTER_ALIGNMENT,
  font: Object.freeze({ name: '宋体', sz: 14, bold: true }),
  border: SUMMARY_BORDER,
})

const SUMMARY_HEADER_STYLE = Object.freeze({
  alignment: DETAIL_CENTER_ALIGNMENT,
  font: Object.freeze({ name: '宋体', sz: 11, bold: true }),
  fill: Object.freeze({ fgColor: Object.freeze({ rgb: 'D9EAF7' }) }),
  border: SUMMARY_BORDER,
})

const SUMMARY_BODY_STYLE = Object.freeze({
  alignment: DETAIL_CENTER_ALIGNMENT,
  font: Object.freeze({ name: '宋体', sz: 11, bold: false }),
  border: SUMMARY_BORDER,
})

const SUMMARY_TOTAL_STYLE = Object.freeze({
  alignment: DETAIL_CENTER_ALIGNMENT,
  font: Object.freeze({ name: '宋体', sz: 11, bold: true }),
  fill: Object.freeze({ fgColor: Object.freeze({ rgb: 'FFF2CC' }) }),
  border: SUMMARY_BORDER,
})

const SUMMARY_COLS = [
  { wch: 8 },
  { wch: 14 },
  { wch: 14 },
  { wch: 12 },
  { wch: 12 },
  { wch: 12 },
  { wch: 12 },
  { wch: 10 },
  { wch: 10 },
  { wch: 12 },
  { wch: 18 },
]

interface EmployeeOrderEntry {
  order: ProductionOrderForExportRecord
  positiveQualifiedHours: number
}

interface EmployeeOrderGroup {
  key: string
  employeeName: string
  jobName: string
  hasJobName: boolean
  hourlyWage: number | null
  coefficient: number | null
  isExternal: boolean
  workHoursSum: number
  positiveHoursSum: number
  extraHoursSum: number
  totalHoursSum: number
  orders: EmployeeOrderEntry[]
}

function normalizeNumber(value: number | null | undefined) {
  return Number(value || 0)
}

function roundToTwo(value: number) {
  return Number(value.toFixed(2))
}

function toUniqueExcelSheetName(
  rawName: string | null | undefined,
  usedNames: Set<string>,
  fallback: string,
): string {
  const sanitized = String(rawName ?? '')
    .replace(INVALID_EXCEL_SHEET_NAME_CHARS, '_')
    .replace(/^'+|'+$/g, '')
    .trim()
  const baseName = sanitized || fallback
  let candidate = baseName.slice(0, MAX_EXCEL_SHEET_NAME_LENGTH)
  let suffixIndex = 2

  while (usedNames.has(candidate.toLowerCase())) {
    const suffix = `_${suffixIndex}`
    candidate = `${baseName.slice(0, MAX_EXCEL_SHEET_NAME_LENGTH - suffix.length)}${suffix}`
    suffixIndex += 1
  }

  usedNames.add(candidate.toLowerCase())
  return candidate
}

function getOrderPositiveQualifiedHours(order: ProductionOrderForExportRecord) {
  let sum = 0
  for (let index = 0; index < order.items.length; index += 1) {
    sum += normalizeNumber(order.items[index].qualified_hours)
  }
  return roundToTwo(sum)
}

function buildEmployeeGroups(
  orders: ProductionOrderForExportRecord[],
): EmployeeOrderGroup[] {
  const groupMap = new Map<string, EmployeeOrderGroup>()

  for (let index = 0; index < orders.length; index += 1) {
    const order = orders[index]
    const employee = order.employee
    const employeeName = employee?.name || '未分配员工'
    const employeeId = employee?.id || order.employee_id || ''
    const groupKey = employeeId || `name:${employeeName}`
    const positiveQualifiedHours = getOrderPositiveQualifiedHours(order)

    let group = groupMap.get(groupKey)
    if (!group) {
      group = {
        key: groupKey,
        employeeName,
        jobName: '',
        hasJobName: false,
        hourlyWage: null,
        coefficient: null,
        isExternal: false,
        workHoursSum: 0,
        positiveHoursSum: 0,
        extraHoursSum: 0,
        totalHoursSum: 0,
        orders: [],
      }
      groupMap.set(groupKey, group)
    }

    if (!group.jobName && employee?.job_name) {
      group.jobName = employee.job_name
      group.hasJobName = Boolean(employee.job_name.trim())
    }

    if (group.hourlyWage == null && employee?.hourly_wage != null) {
      group.hourlyWage = roundToTwo(normalizeNumber(employee.hourly_wage))
    }

    if (group.coefficient == null && employee?.coefficient != null) {
      group.coefficient = roundToTwo(Number(employee.coefficient))
    }

    if (employee?.is_external === true) {
      group.isExternal = true
    }

    group.workHoursSum += normalizeNumber(order.work_hours)
    group.positiveHoursSum += positiveQualifiedHours
    group.extraHoursSum += normalizeNumber(order.extra_qualified_hours)
    group.totalHoursSum += normalizeNumber(order.total_qualified_hours)
    group.orders.push({ order, positiveQualifiedHours })
  }

  return Array.from(groupMap.values()).sort((left, right) => {
    if (left.hasJobName === right.hasJobName) {
      return 0
    }
    return left.hasJobName ? 1 : -1
  })
}

function setFormulaCell(
  worksheet: XLSX.WorkSheet,
  rowIndex: number,
  columnIndex: number,
  formula: string,
  numberFormat = '0.00',
) {
  const cellRef = `${SUMMARY_COL_LETTERS[columnIndex]}${rowIndex + 1}`

  worksheet[cellRef] = {
    t: 'n',
    f: formula,
    z: numberFormat,
  }
}

function applySummarySheetFormulas(
  worksheet: XLSX.WorkSheet,
  employeeCount: number,
) {
  const dataStartRowIndex = 2
  const totalHoursColumn = SUMMARY_COL_LETTERS[SUMMARY_TOTAL_HOURS_COLUMN_INDEX]
  const hourlyWageColumn = SUMMARY_COL_LETTERS[SUMMARY_HOURLY_WAGE_COLUMN_INDEX]
  const coefficientColumn = SUMMARY_COL_LETTERS[SUMMARY_COEFFICIENT_COLUMN_INDEX]

  for (
    let rowIndex = dataStartRowIndex;
    rowIndex < dataStartRowIndex + employeeCount;
    rowIndex += 1
  ) {
    const excelRowNumber = rowIndex + 1

    setFormulaCell(
      worksheet,
      rowIndex,
      SUMMARY_SALARY_COLUMN_INDEX,
      `${totalHoursColumn}${excelRowNumber}*${hourlyWageColumn}${excelRowNumber}*${coefficientColumn}${excelRowNumber}`,
    )
  }

  if (employeeCount === 0) {
    return
  }

  const totalRowIndex = dataStartRowIndex + employeeCount
  const dataStartExcelRow = dataStartRowIndex + 1
  const dataEndExcelRow = dataStartRowIndex + employeeCount

  ;[
    SUMMARY_WORK_HOURS_COLUMN_INDEX,
    SUMMARY_POSITIVE_HOURS_COLUMN_INDEX,
    SUMMARY_EXTRA_HOURS_COLUMN_INDEX,
    SUMMARY_TOTAL_HOURS_COLUMN_INDEX,
    SUMMARY_SALARY_COLUMN_INDEX,
  ].forEach((columnIndex) => {
    const excelColumnName = SUMMARY_COL_LETTERS[columnIndex]

    setFormulaCell(
      worksheet,
      totalRowIndex,
      columnIndex,
      `SUM(${excelColumnName}${dataStartExcelRow}:${excelColumnName}${dataEndExcelRow})`,
    )
  })
}

function buildExportRow(
  order: ProductionOrderForExportRecord,
  item: ProductionOrderExportItem,
  positiveQualifiedHours: number,
): ExportRow {
  const personalDefectQuantity
    = normalizeNumber(item.defect_quantity_1)
      + normalizeNumber(item.defect_quantity_2)
  const penaltyHours = normalizeNumber(item.defect_hours)
  const efficiency
    = order.efficiency === null || order.efficiency === undefined
      ? ''
      : `${(order.efficiency * 100).toFixed(2)}%`

  return [
    order.order_date,
    normalizeNumber(order.work_hours),
    positiveQualifiedHours,
    normalizeNumber(order.extra_qualified_hours),
    normalizeNumber(order.total_qualified_hours),
    efficiency,
    order.shift || '白班',
    item.data_category || 'A',
    item.project_no,
    item.product_model || '',
    item.length_mm ?? '',
    item.operation,
    normalizeNumber(item.standard_seconds),
    normalizeNumber(item.incoming_qualified_quantity),
    normalizeNumber(item.qualified_quantity),
    normalizeNumber(item.qualified_hours),
    personalDefectQuantity,
    penaltyHours,
    item.remark || order.remark || '',
  ]
}

function buildEmptyExportRow(
  order: ProductionOrderForExportRecord,
  positiveQualifiedHours: number,
): ExportRow {
  const efficiency
    = order.efficiency === null || order.efficiency === undefined
      ? ''
      : `${(order.efficiency * 100).toFixed(2)}%`

  return [
    order.order_date,
    normalizeNumber(order.work_hours),
    positiveQualifiedHours,
    normalizeNumber(order.extra_qualified_hours),
    normalizeNumber(order.total_qualified_hours),
    efficiency,
    order.shift || '白班',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    order.remark || '',
  ]
}

function shouldMergeOrderRemark(rows: ExportRow[]) {
  if (rows.length <= 1) {
    return false
  }

  const firstRemark = String(rows[0][REMARK_COLUMN_INDEX] ?? '')
  return rows.every(
    row => String(row[REMARK_COLUMN_INDEX] ?? '') === firstRemark,
  )
}

function buildOrderSheetRows(
  entry: EmployeeOrderEntry,
  startRowIndex: number,
) {
  const { order, positiveQualifiedHours } = entry
  const rawRows
    = order.items.length > 0
      ? order.items.map(item =>
          buildExportRow(order, item, positiveQualifiedHours),
        )
      : [buildEmptyExportRow(order, positiveQualifiedHours)]
  const mergeRemark = shouldMergeOrderRemark(rawRows)

  const rows = rawRows.map((row, index) => {
    if (index === 0) {
      return row
    }

    const nextRow = [...row]
    nextRow[ORDER_DATE_COLUMN_INDEX] = ''
    nextRow[WORK_HOURS_COLUMN_INDEX] = ''
    nextRow[POSITIVE_QUALIFIED_HOURS_COLUMN_INDEX] = ''
    nextRow[EXTRA_QUALIFIED_HOURS_COLUMN_INDEX] = ''
    nextRow[TOTAL_HOURS_COLUMN_INDEX] = ''
    nextRow[EFFICIENCY_COLUMN_INDEX] = ''
    nextRow[SHIFT_COLUMN_INDEX] = ''

    if (mergeRemark) {
      nextRow[REMARK_COLUMN_INDEX] = ''
    }

    return nextRow
  })

  const merges: NonNullable<XLSX.WorkSheet['!merges']> = []

  if (rows.length > 1) {
    const mergeStartRow = startRowIndex
    const mergeEndRow = startRowIndex + rows.length - 1

    merges.push(
      {
        s: { r: mergeStartRow, c: ORDER_DATE_COLUMN_INDEX },
        e: { r: mergeEndRow, c: ORDER_DATE_COLUMN_INDEX },
      },
      {
        s: { r: mergeStartRow, c: WORK_HOURS_COLUMN_INDEX },
        e: { r: mergeEndRow, c: WORK_HOURS_COLUMN_INDEX },
      },
      {
        s: { r: mergeStartRow, c: POSITIVE_QUALIFIED_HOURS_COLUMN_INDEX },
        e: { r: mergeEndRow, c: POSITIVE_QUALIFIED_HOURS_COLUMN_INDEX },
      },
      {
        s: { r: mergeStartRow, c: EXTRA_QUALIFIED_HOURS_COLUMN_INDEX },
        e: { r: mergeEndRow, c: EXTRA_QUALIFIED_HOURS_COLUMN_INDEX },
      },
      {
        s: { r: mergeStartRow, c: TOTAL_HOURS_COLUMN_INDEX },
        e: { r: mergeEndRow, c: TOTAL_HOURS_COLUMN_INDEX },
      },
      {
        s: { r: mergeStartRow, c: EFFICIENCY_COLUMN_INDEX },
        e: { r: mergeEndRow, c: EFFICIENCY_COLUMN_INDEX },
      },
      {
        s: { r: mergeStartRow, c: SHIFT_COLUMN_INDEX },
        e: { r: mergeEndRow, c: SHIFT_COLUMN_INDEX },
      },
    )

    if (mergeRemark) {
      merges.push({
        s: { r: mergeStartRow, c: REMARK_COLUMN_INDEX },
        e: { r: mergeEndRow, c: REMARK_COLUMN_INDEX },
      })
    }
  }

  return { rows, merges }
}

function buildSummarySheetRows(groups: EmployeeOrderGroup[]) {
  const rows: Array<Array<string | number | null | undefined>> = [
    [SUMMARY_TITLE],
    [...SUMMARY_HEADERS],
  ]

  groups.forEach((group, index) => {
    const row: SummaryRow = [
      index + 1,
      group.employeeName,
      group.jobName,
      roundToTwo(group.workHoursSum),
      roundToTwo(group.positiveHoursSum),
      roundToTwo(group.extraHoursSum),
      roundToTwo(group.totalHoursSum),
      group.hourlyWage ?? 0,
      group.coefficient ?? 1,
      0,
      '',
    ]

    rows.push(row)
  })

  rows.push(['合计', '', '', 0, 0, 0, 0, '', '', 0, ''])

  return rows
}

function applySheetStyles(
  worksheet: XLSX.WorkSheet,
  rows: Array<Array<string | number | null | undefined>>,
) {
  autoFitColumnWidths(worksheet, rows)
  setRowHeight(worksheet, 22, rows.length)

  const colCount = EXPORT_HEADERS.length
  const rowCount = rows.length

  for (let row = 0; row < rowCount; row += 1) {
    const rowSuffix = row + 1
    const baseStyle = row === 0 ? DETAIL_HEADER_STYLE : DETAIL_BODY_STYLE

    for (let col = 0; col < colCount; col += 1) {
      const cellRef = `${DETAIL_COL_LETTERS[col]}${rowSuffix}`
      let cell = worksheet[cellRef]
      if (!cell) {
        cell = { v: '' }
        worksheet[cellRef] = cell
      }

      if (row > 0 && col === TOTAL_HOURS_COLUMN_INDEX) {
        cell.z = '0.000000000'
        cell.s = withStyleNumberFormat(baseStyle, '0.000000000')
      }
      else {
        cell.s = baseStyle
      }
    }
  }

  worksheet['!freeze'] = { xSplit: 0, ySplit: 1 }
}

function applySummarySheetStyles(
  worksheet: XLSX.WorkSheet,
  rows: Array<Array<string | number | null | undefined>>,
) {
  worksheet['!rows'] = rows.map((_, index) => ({ hpt: index === 0 ? 26 : 22 }))
  worksheet['!cols'] = SUMMARY_COLS

  const rowCount = rows.length
  const colCount = SUMMARY_HEADERS.length
  const lastRowIndex = rowCount - 1

  for (let row = 0; row < rowCount; row += 1) {
    const rowSuffix = row + 1
    let rowBaseStyle: Record<string, unknown> = SUMMARY_BODY_STYLE
    if (row === 0) {
      rowBaseStyle = SUMMARY_TITLE_STYLE
    }
    else if (row === 1) {
      rowBaseStyle = SUMMARY_HEADER_STYLE
    }
    else if (row === lastRowIndex) {
      rowBaseStyle = SUMMARY_TOTAL_STYLE
    }

    for (let column = 0; column < colCount; column += 1) {
      const cellRef = `${SUMMARY_COL_LETTERS[column]}${rowSuffix}`
      let cell = worksheet[cellRef]
      if (!cell) {
        cell = { v: '' }
        worksheet[cellRef] = cell
      }

      if (cell.z) {
        applyCellNumberFormat(cell, String(cell.z))
        cell.s = withStyleNumberFormat(rowBaseStyle, String(cell.z))
      }
      else {
        cell.s = rowBaseStyle
      }
    }
  }

  worksheet['!freeze'] = { xSplit: 0, ySplit: 2 }
}

function appendSummarySheet(
  workbook: XLSX.WorkBook,
  sheetName: string,
  groups: EmployeeOrderGroup[],
) {
  const summaryRows = buildSummarySheetRows(groups)
  const summaryWorksheet = XLSX.utils.aoa_to_sheet(summaryRows)

  applySummarySheetFormulas(summaryWorksheet, groups.length)

  summaryWorksheet['!merges'] = [
    {
      s: { r: summaryRows.length - 1, c: SUMMARY_SERIAL_COLUMN_INDEX },
      e: { r: summaryRows.length - 1, c: SUMMARY_JOB_NAME_COLUMN_INDEX },
    },
    {
      s: { r: 0, c: 0 },
      e: { r: 0, c: SUMMARY_HEADERS.length - 1 },
    },
  ]

  applySummarySheetStyles(summaryWorksheet, summaryRows)
  XLSX.utils.book_append_sheet(workbook, summaryWorksheet, sheetName)
}

function createProductionOrderWorkbook(
  orders: ProductionOrderForExportRecord[],
) {
  const workbook = XLSX.utils.book_new()
  const employeeGroups = buildEmployeeGroups(orders)
  const internalGroups: EmployeeOrderGroup[] = []
  const externalGroups: EmployeeOrderGroup[] = []

  for (let index = 0; index < employeeGroups.length; index += 1) {
    const group = employeeGroups[index]
    if (group.isExternal) {
      externalGroups.push(group)
    }
    else {
      internalGroups.push(group)
    }
  }

  appendSummarySheet(workbook, INTERNAL_SUMMARY_SHEET_NAME, internalGroups)
  appendSummarySheet(workbook, EXTERNAL_SUMMARY_SHEET_NAME, externalGroups)

  const usedSheetNames = new Set<string>([
    INTERNAL_SUMMARY_SHEET_NAME.toLowerCase(),
    EXTERNAL_SUMMARY_SHEET_NAME.toLowerCase(),
  ])

  employeeGroups.forEach((group, index) => {
    const sheetRows: Array<Array<string | number | null | undefined>> = [
      [...EXPORT_HEADERS],
    ]
    const merges: NonNullable<XLSX.WorkSheet['!merges']> = []

    group.orders.forEach((entry) => {
      const { rows, merges: orderMerges } = buildOrderSheetRows(
        entry,
        sheetRows.length,
      )

      sheetRows.push(...rows)
      merges.push(...orderMerges)
    })

    const worksheet = XLSX.utils.aoa_to_sheet(sheetRows)

    if (merges.length > 0) {
      worksheet['!merges'] = merges
    }

    applySheetStyles(worksheet, sheetRows)
    XLSX.utils.book_append_sheet(
      workbook,
      worksheet,
      toUniqueExcelSheetName(
        group.employeeName,
        usedSheetNames,
        `员工${index + 1}`,
      ),
    )
  })
  ;(
    workbook as XLSX.WorkBook & { Workbook?: Record<string, unknown> }
  ).Workbook = {
    CalcPr: {
      calcMode: 'auto',
      fullCalcOnLoad: '1',
      forceFullCalc: '1',
    },
  }

  return workbook
}

export function getProductionOrderExportFilename() {
  return `生产工单导出_${formatChinaDateYmd()}.xlsx`
}

export function buildProductionOrderExcelBuffer(
  orders: ProductionOrderForExportRecord[],
) {
  const workbook = createProductionOrderWorkbook(orders)

  return XLSX.write(workbook, {
    ...EXCEL_WRITE_OPTIONS,
    bookType: 'xlsx',
    type: 'array',
  }) as ArrayBuffer
}
