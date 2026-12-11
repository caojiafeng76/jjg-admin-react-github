import type { WorkSheet } from 'xlsx-js-style'
import type {
  ToolingData,
  ToolingDataFormValues,
  ToolingDataMonthlySummary,
} from '@/services/apiToolingData'
import dayjs from 'dayjs'

import * as XLSX from 'xlsx-js-style'
import {
  applyCellNumberFormat,
  applyRegisterSheetStyles,
  autoFitColumnWidths,
  buildColumnLetters,
  centerAllCells,
  EXCEL_WRITE_OPTIONS,
  setColumnWidths,
  setRowHeight,
  withStyleNumberFormat,
} from '@/utils/excelStyleUtils'
import { readExcelWorkbook } from '@/utils/excelUtils'

const TEMPLATE_HEADERS = [
  '刀具编号',
  '刀具名称',
  '刀具规格',
  '材质',
  '单价',
  '用途',
  '备注',
] as const

const EXPORT_SHEET_NAME = '刀具资料'
const EXPORT_TITLE = '刀具资料'
const EXPORT_HEADERS = [
  '#',
  '刀具编号',
  '刀具名称',
  '刀具规格',
  '材质',
  '单价（元）',
  '用途',
  '备注',
  '更新时间',
] as const
const EXPORT_COLUMN_WIDTHS = [6, 16, 18, 20, 14, 12, 28, 32, 20]
const MONTHLY_SUMMARY_SHEET_NAME = '刀具资料'
const MONTHLY_SUMMARY_HEADERS = [
  '#',
  '刀具编号',
  '刀具名称',
  '刀具规格',
  '材质',
  '单价（元）',
  '用途',
  '数量',
  '金额',
  '数量',
  '金额',
  '数量',
  '金额',
  '数量',
  '金额',
  '备注',
] as const
const MONTHLY_SUMMARY_COLUMN_WIDTHS = [
  4,
  11,
  10,
  17,
  11,
  12,
  12,
  7,
  7,
  7,
  7,
  7,
  7,
  7,
  7,
  16,
]
const MONTHLY_SUMMARY_GROUP_HEADERS = [
  '',
  '',
  '',
  '',
  '',
  '',
  '',
  '上次盘点',
  '',
  '入库',
  '',
  '出库',
  '',
  '结余',
  '',
  '',
] as const
const MONTHLY_SUMMARY_COL_LETTERS = buildColumnLetters(MONTHLY_SUMMARY_HEADERS.length)

const MONTHLY_SUMMARY_BORDER_SIDE = Object.freeze({
  style: 'thin',
  color: Object.freeze({ rgb: '000000' }),
})

const MONTHLY_SUMMARY_BORDER = Object.freeze({
  top: MONTHLY_SUMMARY_BORDER_SIDE,
  bottom: MONTHLY_SUMMARY_BORDER_SIDE,
  left: MONTHLY_SUMMARY_BORDER_SIDE,
  right: MONTHLY_SUMMARY_BORDER_SIDE,
})

const MONTHLY_SUMMARY_ALIGNMENT = Object.freeze({
  horizontal: 'center',
  vertical: 'center',
  wrapText: true,
})

const MONTHLY_SUMMARY_WHITE_FILL = Object.freeze({
  fgColor: Object.freeze({ rgb: 'FFFFFF' }),
})

const MONTHLY_SUMMARY_HEADER_FILL = Object.freeze({
  fgColor: Object.freeze({ rgb: 'D8E4F1' }),
})

const MONTHLY_SUMMARY_TITLE_STYLE = Object.freeze({
  font: Object.freeze({ name: '宋体', sz: 16, bold: true }),
  alignment: MONTHLY_SUMMARY_ALIGNMENT,
  fill: MONTHLY_SUMMARY_WHITE_FILL,
  border: MONTHLY_SUMMARY_BORDER,
})

const MONTHLY_SUMMARY_GROUP_HEADER_STYLE = Object.freeze({
  font: Object.freeze({ name: '宋体', sz: 10.5, bold: true }),
  alignment: MONTHLY_SUMMARY_ALIGNMENT,
  fill: MONTHLY_SUMMARY_WHITE_FILL,
  border: MONTHLY_SUMMARY_BORDER,
})

const MONTHLY_SUMMARY_HEADER_STYLE = Object.freeze({
  font: Object.freeze({ name: '宋体', sz: 10.5, bold: true }),
  alignment: MONTHLY_SUMMARY_ALIGNMENT,
  fill: MONTHLY_SUMMARY_HEADER_FILL,
  border: MONTHLY_SUMMARY_BORDER,
})

const MONTHLY_SUMMARY_TOTAL_STYLE = Object.freeze({
  font: Object.freeze({ name: '宋体', sz: 10.5, bold: true }),
  alignment: MONTHLY_SUMMARY_ALIGNMENT,
  fill: MONTHLY_SUMMARY_WHITE_FILL,
  border: MONTHLY_SUMMARY_BORDER,
})

const MONTHLY_SUMMARY_BODY_STYLE = Object.freeze({
  font: Object.freeze({ name: '宋体', sz: 10.5, bold: false }),
  alignment: MONTHLY_SUMMARY_ALIGNMENT,
  fill: MONTHLY_SUMMARY_WHITE_FILL,
  border: MONTHLY_SUMMARY_BORDER,
})

function toSafeUnitPrice(value: unknown): number {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : 0
  }
  const normalized = String(value ?? '').trim()
  if (!normalized) {
    return 0
  }
  const parsed = Number(normalized)
  return Number.isFinite(parsed) ? parsed : 0
}

export interface ParseToolingDataExcelResult {
  rows: ToolingDataFormValues[]
  errors: string[]
}

export function downloadToolingDataTemplate() {
  const workbook = XLSX.utils.book_new()
  const worksheetData = [Array.from(TEMPLATE_HEADERS)]
  const worksheet = XLSX.utils.aoa_to_sheet(worksheetData)

  autoFitColumnWidths(worksheet, worksheetData)
  setRowHeight(worksheet, 20, worksheetData.length)
  centerAllCells(worksheet, worksheetData)

  XLSX.utils.book_append_sheet(workbook, worksheet, '刀具资料模板')
  XLSX.writeFile(workbook, '刀具资料导入模板.xlsx', EXCEL_WRITE_OPTIONS)
}

export function createToolingDataExportWorkbook(
  items: ToolingData[],
): XLSX.WorkBook {
  const columnCount = EXPORT_HEADERS.length
  const titleRow = Array.from({ length: columnCount }, () => '')
  titleRow[0] = EXPORT_TITLE

  const bodyRows = items.map((item, index) => [
    index + 1,
    item.tool_code,
    item.tool_name,
    item.tool_spec,
    item.material,
    toSafeUnitPrice(item.unit_price),
    item.usage,
    item.remarks,
    formatDateTime(item.updated_at),
  ])

  const worksheetData = [titleRow, Array.from(EXPORT_HEADERS), ...bodyRows]
  const worksheet = XLSX.utils.aoa_to_sheet(worksheetData)

  worksheet['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: columnCount - 1 } },
  ]

  applyRegisterSheetStyles(worksheet, worksheetData, {
    columnWidths: EXPORT_COLUMN_WIDTHS,
    freezeYSplit: 2,
  })

  for (let rowIndex = 2; rowIndex < worksheetData.length; rowIndex += 1) {
    const unitPriceRef = `F${rowIndex + 1}`
    if (
      worksheet[unitPriceRef]
      && typeof worksheet[unitPriceRef].v === 'number'
    ) {
      applyCellNumberFormat(worksheet[unitPriceRef], '0.00')
    }
  }

  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, worksheet, EXPORT_SHEET_NAME)
  return workbook
}

export function exportToolingDataToExcel(items: ToolingData[]) {
  const workbook = createToolingDataExportWorkbook(items)
  const filename = `刀具资料_${items.length}条_${dayjs(new Date()).format('YYYY-MM-DD_HH-mm-ss')}.xlsx`
  XLSX.writeFile(workbook, filename, EXCEL_WRITE_OPTIONS)
}

export function createToolingDataMonthlySummaryWorkbook(
  items: ToolingDataMonthlySummary[],
  month: string,
): XLSX.WorkBook {
  const columnCount = MONTHLY_SUMMARY_HEADERS.length
  const titleRow = Array.from({ length: columnCount }, () => '')
  titleRow[0] = getMonthlySummaryTitle(month)

  const bodyRows = items.map((item, index) => [
    index + 1,
    item.tool_code,
    item.tool_name,
    item.tool_spec,
    item.material,
    toSafeUnitPrice(item.unit_price),
    item.usage,
    item.opening_quantity,
    null,
    item.stock_in_quantity,
    null,
    item.stock_out_quantity,
    null,
    item.closing_quantity,
    null,
    item.remarks,
  ])

  const totalRow: Array<string | number | null> = Array.from({ length: columnCount }, () => null)
  totalRow[6] = '合计'

  const worksheetData = [
    titleRow,
    Array.from(MONTHLY_SUMMARY_GROUP_HEADERS),
    Array.from(MONTHLY_SUMMARY_HEADERS),
    ...bodyRows,
    totalRow,
  ]
  const worksheet = XLSX.utils.aoa_to_sheet(worksheetData)

  worksheet['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: columnCount - 1 } },
    { s: { r: 1, c: 7 }, e: { r: 1, c: 8 } },
    { s: { r: 1, c: 9 }, e: { r: 1, c: 10 } },
    { s: { r: 1, c: 11 }, e: { r: 1, c: 12 } },
    { s: { r: 1, c: 13 }, e: { r: 1, c: 14 } },
  ]

  applyMonthlySummaryStyles(worksheet, worksheetData)
  applyMonthlySummaryFormulas(worksheet, items)

  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, worksheet, MONTHLY_SUMMARY_SHEET_NAME)
  return workbook
}

export function exportToolingDataMonthlySummaryToExcel(
  items: ToolingDataMonthlySummary[],
  month: string,
) {
  const workbook = createToolingDataMonthlySummaryWorkbook(items, month)
  const filename = `刀具月度汇总_${formatMonthlySummaryFilenameMonth(month)}_${dayjs(new Date()).format('YYYY-MM-DD_HH-mm-ss')}.xlsx`
  XLSX.writeFile(workbook, filename, EXCEL_WRITE_OPTIONS)
}

export async function parseToolingDataExcel(
  file: File,
): Promise<ParseToolingDataExcelResult> {
  const workbook = await readExcelWorkbook(file)
  const sheet = workbook.Sheets[workbook.SheetNames[0]]

  const rawRows = XLSX.utils.sheet_to_json<Array<unknown>>(sheet, {
    header: 1,
    raw: true,
    defval: '',
    blankrows: true,
  })

  validateTemplateHeaders(rawRows[0])

  const rows: ToolingDataFormValues[] = []
  const errors: string[] = []
  const seenToolCodes = new Set<string>()

  rawRows.slice(1).forEach((cells, index) => {
    const rowNumber = index + 2
    const toolCode = normalizeText(cells[0])
    const toolName = normalizeText(cells[1])
    const toolSpec = normalizeText(cells[2])
    const material = normalizeText(cells[3])
    const unitPrice = normalizeNumber(cells[4])
    const usage = normalizeText(cells[5])
    const remarks = normalizeText(cells[6])

    const isEmptyRow
      = !toolCode
        && !toolName
        && !toolSpec
        && !material
        && !usage
        && !remarks
        && normalizeText(cells[4]) === ''

    if (isEmptyRow) {
      return
    }

    if (!toolCode) {
      errors.push(`第 ${rowNumber} 行缺少刀具编号`)
      return
    }

    if (seenToolCodes.has(toolCode)) {
      errors.push(`第 ${rowNumber} 行刀具编号“${toolCode}”在 Excel 中重复`)
      return
    }

    if (!toolName || !toolSpec || !material || !usage || !remarks) {
      errors.push(
        `第 ${rowNumber} 行存在必填项为空，请检查名称/规格/材质/用途/备注`,
      )
      return
    }

    if (unitPrice === null || Number.isNaN(unitPrice) || unitPrice < 0) {
      errors.push(`第 ${rowNumber} 行单价格式无效，需为大于等于 0 的数字`)
      return
    }

    seenToolCodes.add(toolCode)
    rows.push({
      tool_code: toolCode,
      tool_name: toolName,
      tool_spec: toolSpec,
      material,
      unit_price: unitPrice,
      usage,
      remarks,
    })
  })

  if (rows.length === 0 && errors.length === 0) {
    throw new Error('Excel 中没有可导入的数据')
  }

  return { rows, errors }
}

function validateTemplateHeaders(headerCells: Array<unknown> = []) {
  const headerRow = headerCells.map(cell => normalizeText(cell))
  const templateHeaders = Array.from(TEMPLATE_HEADERS)

  const matches = templateHeaders.every(
    (header, index) => headerRow[index] === header,
  )

  if (!matches) {
    throw new Error(
      `模板表头不匹配，请使用“刀具资料导入模板.xlsx”，列顺序应为：${templateHeaders.join('、')}`,
    )
  }
}

function applyMonthlySummaryStyles(
  worksheet: WorkSheet,
  data: Array<Array<string | number | null | undefined>>,
) {
  const rowCount = data.length
  const columnCount = MONTHLY_SUMMARY_HEADERS.length
  const totalRowIndex = rowCount - 1

  setColumnWidths(worksheet, MONTHLY_SUMMARY_COLUMN_WIDTHS)

  worksheet['!rows'] = [
    { hpt: 34, hpx: 34 },
    { hpt: 34, hpx: 34 },
    { hpt: 28, hpx: 28 },
    ...Array.from({ length: rowCount - 3 }, () => ({ hpt: 26, hpx: 26 })),
  ]

  for (let row = 0; row < rowCount; row += 1) {
    const rowSuffix = row + 1
    let rowStyle: Record<string, unknown> = MONTHLY_SUMMARY_BODY_STYLE
    if (row === 0) {
      rowStyle = MONTHLY_SUMMARY_TITLE_STYLE
    }
    else if (row === 1) {
      rowStyle = MONTHLY_SUMMARY_GROUP_HEADER_STYLE
    }
    else if (row === 2) {
      rowStyle = MONTHLY_SUMMARY_HEADER_STYLE
    }
    else if (row === totalRowIndex) {
      rowStyle = MONTHLY_SUMMARY_TOTAL_STYLE
    }

    for (let column = 0; column < columnCount; column += 1) {
      const cellRef = `${MONTHLY_SUMMARY_COL_LETTERS[column]}${rowSuffix}`
      let cell = worksheet[cellRef]

      if (!cell) {
        cell = { v: '' }
        worksheet[cellRef] = cell
      }

      cell.s = rowStyle
    }
  }

  worksheet['!freeze'] = { xSplit: 0, ySplit: 3 }
}

function applyMonthlySummaryFormulas(
  worksheet: WorkSheet,
  items: ToolingDataMonthlySummary[],
) {
  const firstBodyRowNumber = 4
  const lastBodyRowNumber = firstBodyRowNumber + items.length - 1
  const totalRowNumber = firstBodyRowNumber + items.length

  let openingQtySum = 0
  let openingAmtSum = 0
  let stockInQtySum = 0
  let stockInAmtSum = 0
  let stockOutQtySum = 0
  let stockOutAmtSum = 0
  let closingQtySum = 0
  let closingAmtSum = 0

  for (let index = 0; index < items.length; index += 1) {
    const item = items[index]
    const rowNumber = firstBodyRowNumber + index
    const safeUnitPrice = toSafeUnitPrice(item.unit_price)
    const openingQuantity = toQuantityInt(item.opening_quantity)
    const stockInQuantity = toQuantityInt(item.stock_in_quantity)
    const stockOutQuantity = toQuantityInt(item.stock_out_quantity)
    const closingQuantity = toQuantityInt(item.closing_quantity)

    openingQtySum += openingQuantity
    openingAmtSum += openingQuantity * safeUnitPrice
    stockInQtySum += stockInQuantity
    stockInAmtSum += stockInQuantity * safeUnitPrice
    stockOutQtySum += stockOutQuantity
    stockOutAmtSum += stockOutQuantity * safeUnitPrice
    closingQtySum += closingQuantity
    closingAmtSum += closingQuantity * safeUnitPrice

    setQuantityCell(worksheet, `H${rowNumber}`, openingQuantity)
    setAmountFormulaCell(worksheet, `I${rowNumber}`, `H${rowNumber}`, safeUnitPrice)
    setQuantityCell(worksheet, `J${rowNumber}`, stockInQuantity)
    setAmountFormulaCell(worksheet, `K${rowNumber}`, `J${rowNumber}`, safeUnitPrice)
    setQuantityCell(worksheet, `L${rowNumber}`, stockOutQuantity)
    setAmountFormulaCell(worksheet, `M${rowNumber}`, `L${rowNumber}`, safeUnitPrice)
    const expectedClosingQuantity
      = openingQuantity + stockInQuantity - stockOutQuantity
    setQuantityCell(
      worksheet,
      `N${rowNumber}`,
      closingQuantity,
      closingQuantity === expectedClosingQuantity
        ? `H${rowNumber}+J${rowNumber}-L${rowNumber}`
        : undefined,
    )
    setAmountFormulaCell(worksheet, `O${rowNumber}`, `N${rowNumber}`, safeUnitPrice)

    const unitPriceRef = `F${rowNumber}`
    if (
      worksheet[unitPriceRef]
      && typeof worksheet[unitPriceRef].v === 'number'
    ) {
      applyCellNumberFormat(worksheet[unitPriceRef], '0.00')
    }
  }

  const totalSpecs: ReadonlyArray<[number, number, string]> = [
    [7, openingQtySum, '0'],
    [8, openingAmtSum, '0.00'],
    [9, stockInQtySum, '0'],
    [10, stockInAmtSum, '0.00'],
    [11, stockOutQtySum, '0'],
    [12, stockOutAmtSum, '0.00'],
    [13, closingQtySum, '0'],
    [14, closingAmtSum, '0.00'],
  ]

  for (let index = 0; index < totalSpecs.length; index += 1) {
    const [column, totalValue, numberFormat] = totalSpecs[index]
    setTotalFormulaCell(
      worksheet,
      column,
      totalRowNumber,
      firstBodyRowNumber,
      lastBodyRowNumber,
      items.length > 0,
      totalValue,
      numberFormat,
    )
  }
}

function setQuantityCell(
  worksheet: WorkSheet,
  cellRef: string,
  value: number,
  formula?: string,
) {
  const existingStyle = worksheet[cellRef]?.s as Record<string, unknown> | undefined
  worksheet[cellRef] = {
    ...(worksheet[cellRef] || {}),
    t: 'n',
    v: toQuantityInt(value),
    ...(formula ? { f: formula } : {}),
    z: '0;-0;;@',
    ...(existingStyle
      ? { s: withStyleNumberFormat(existingStyle, '0;-0;;@') }
      : {}),
  }
}

function setAmountFormulaCell(
  worksheet: WorkSheet,
  cellRef: string,
  quantityCellRef: string,
  unitPrice: number,
) {
  const quantity = Number(worksheet[quantityCellRef]?.v || 0)
  const existingStyle = worksheet[cellRef]?.s as Record<string, unknown> | undefined
  worksheet[cellRef] = {
    ...(worksheet[cellRef] || {}),
    t: 'n',
    v: roundNumber(quantity * unitPrice, 2),
    f: `${quantityCellRef}*$F${cellRef.replace(/^[A-Z]+/, '')}`,
    z: '0.00;-0.00;;@',
    ...(existingStyle
      ? { s: withStyleNumberFormat(existingStyle, '0.00;-0.00;;@') }
      : {}),
  }
}

function setTotalFormulaCell(
  worksheet: WorkSheet,
  column: number,
  totalRowNumber: number,
  firstBodyRowNumber: number,
  lastBodyRowNumber: number,
  hasItems: boolean,
  totalValue: number,
  numberFormat: string,
) {
  const columnLetter = MONTHLY_SUMMARY_COL_LETTERS[column]
  const cellRef = `${columnLetter}${totalRowNumber}`
  const existingStyle = worksheet[cellRef]?.s as Record<string, unknown> | undefined

  worksheet[cellRef] = {
    ...(worksheet[cellRef] || {}),
    t: 'n',
    v: roundNumber(totalValue, numberFormat === '0.00' ? 2 : 0),
    ...(hasItems
      ? {
          f: `SUM(${columnLetter}${firstBodyRowNumber}:${columnLetter}${lastBodyRowNumber})`,
        }
      : {}),
    z: numberFormat,
    ...(existingStyle
      ? { s: withStyleNumberFormat(existingStyle, numberFormat) }
      : {}),
  }
}

function roundNumber(value: number, digits: number) {
  return Number(value.toFixed(digits))
}

function toQuantityInt(value: number) {
  return Math.round(Number(value || 0))
}

function getMonthlySummaryTitle(month: string) {
  const date = dayjs(`${month}-01`)
  return `${date.month() + 1}月份刀具汇总明细表`
}

function formatMonthlySummaryFilenameMonth(month: string) {
  const date = dayjs(`${month}-01`)
  return date.isValid() ? date.format('YYYY年M月份') : month
}

function normalizeText(value: unknown) {
  return String(value ?? '').trim()
}

function normalizeNumber(value: unknown) {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : Number.NaN
  }

  const normalized = String(value ?? '').trim()
  if (!normalized) {
    return null
  }

  const parsed = Number(normalized)
  return Number.isFinite(parsed) ? parsed : Number.NaN
}

function formatDateTime(value: string | null | undefined) {
  if (!value) {
    return ''
  }

  const date = dayjs(value)
  return date.isValid() ? date.format('YYYY-MM-DD HH:mm') : value
}
