import type { ToolingStockOutImportRow } from '@/services/apiToolingStockOut'
import dayjs from 'dayjs'

import * as XLSX from 'xlsx-js-style'
import {
  autoFitColumnWidths,
  centerAllCells,
  EXCEL_WRITE_OPTIONS,
  setRowHeight,
} from '@/utils/excelStyleUtils'
import { readExcelWorkbook } from '@/utils/excelUtils'

const TEMPLATE_HEADERS = [
  '刀具编号',
  '刀具名称',
  '领用人',
  '用途',
  '出库日期',
  '出库数量',
  '领用方式',
  '备注',
] as const

const REQUIRED_HEADERS = [
  '刀具编号',
  '领用人',
  '用途',
  '出库日期',
  '出库数量',
] as const

export interface ParseToolingStockOutExcelResult {
  rows: ToolingStockOutImportRow[]
  errors: string[]
}

export function downloadToolingStockOutTemplate() {
  const workbook = XLSX.utils.book_new()
  const worksheetData = [Array.from(TEMPLATE_HEADERS)]
  const worksheet = XLSX.utils.aoa_to_sheet(worksheetData)

  autoFitColumnWidths(worksheet, worksheetData)
  setRowHeight(worksheet, 20, worksheetData.length)
  centerAllCells(worksheet, worksheetData)

  XLSX.utils.book_append_sheet(workbook, worksheet, '刀具出库模板')
  XLSX.writeFile(workbook, '刀具出库导入模板.xlsx', EXCEL_WRITE_OPTIONS)
}

export async function parseToolingStockOutExcel(
  file: File,
): Promise<ParseToolingStockOutExcelResult> {
  const workbook = await readExcelWorkbook(file)
  const sheet = workbook.Sheets[workbook.SheetNames[0]]

  const rawRows = XLSX.utils.sheet_to_json<Array<unknown>>(sheet, {
    header: 1,
    raw: true,
    defval: '',
    blankrows: true,
  })

  const columnMap = buildRequiredColumnMap(rawRows[0])
  const getCell = (cells: Array<unknown>, header: string) => {
    const index = columnMap.get(header)
    return index === undefined ? '' : cells[index] ?? ''
  }

  const rows: ToolingStockOutImportRow[] = []
  const errors: string[] = []

  rawRows.slice(1).forEach((cells, index) => {
    const rowNumber = index + 2
    const toolCode = normalizeText(getCell(cells, '刀具编号'))
    const toolName = normalizeText(getCell(cells, '刀具名称'))
    const recipient = normalizeText(getCell(cells, '领用人'))
    const purpose = normalizeText(getCell(cells, '用途'))
    const rawDate = getCell(cells, '出库日期')
    const rawQty = getCell(cells, '出库数量')
    const stockOutDate = normalizeDate(rawDate)
    const stockOutQuantity = normalizeNumber(rawQty)
    const collectionMethod = normalizeText(getCell(cells, '领用方式')) || '新领取'
    const remarks = normalizeText(getCell(cells, '备注'))

    const isEmptyRow
      = !toolCode
        && !recipient
        && !purpose
        && !normalizeText(rawDate)
        && normalizeText(rawQty) === ''
        && !remarks

    if (isEmptyRow) {
      return
    }

    if (!['新领取', '以旧换新'].includes(collectionMethod)) {
      errors.push(`第 ${rowNumber} 行领用方式须为新领取或以旧换新`)
      return
    }

    if (!toolCode) {
      errors.push(`第 ${rowNumber} 行缺少刀具编号`)
      return
    }

    if (!recipient) {
      errors.push(`第 ${rowNumber} 行缺少领用人`)
      return
    }

    if (!purpose) {
      errors.push(`第 ${rowNumber} 行缺少用途`)
      return
    }

    if (!stockOutDate) {
      errors.push(`第 ${rowNumber} 行出库日期格式无效`)
      return
    }

    if (
      stockOutQuantity === null
      || Number.isNaN(stockOutQuantity)
      || stockOutQuantity <= 0
      || !Number.isInteger(stockOutQuantity)
    ) {
      errors.push(`第 ${rowNumber} 行出库数量格式无效，需为大于 0 的整数`)
      return
    }

    rows.push({
      tool_code: toolCode,
      tool_name: toolName,
      recipient,
      purpose,
      stock_out_date: stockOutDate,
      stock_out_quantity: stockOutQuantity,
      collection_method: collectionMethod,
      remarks,
    })
  })

  if (rows.length === 0 && errors.length === 0) {
    throw new Error('Excel 中没有可导入的刀具出库数据')
  }

  return { rows, errors }
}

function buildRequiredColumnMap(headerCells: Array<unknown> = []) {
  const columnMap = new Map<string, number>()

  headerCells.forEach((cell, colIndex) => {
    const header = normalizeText(cell)
    if (header && !columnMap.has(header)) {
      columnMap.set(header, colIndex)
    }
  })

  const missingHeaders = REQUIRED_HEADERS.filter(
    header => !columnMap.has(header),
  )

  if (missingHeaders.length > 0) {
    throw new Error(
      `Excel 缺少必要列：${missingHeaders.join('、')}。请使用“刀具出库导入模板.xlsx”。`,
    )
  }

  return columnMap
}

function normalizeText(value: unknown) {
  return String(value ?? '').trim()
}

function normalizeNumber(value: unknown) {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : Number.NaN
  }

  const normalized = normalizeText(value)
  if (!normalized) {
    return null
  }

  const parsed = Number(normalized)
  return Number.isFinite(parsed) ? parsed : Number.NaN
}

function normalizeDate(value: unknown) {
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      return null
    }
    const parsed = XLSX.SSF.parse_date_code(value)

    if (!parsed || parsed.y < 1900 || parsed.m < 1 || parsed.d < 1) {
      return null
    }

    return `${parsed.y}-${String(parsed.m).padStart(2, '0')}-${String(parsed.d).padStart(2, '0')}`
  }

  const normalized = normalizeText(value)
  if (!normalized) {
    return null
  }

  const parsed = dayjs(normalized)
  return parsed.isValid() ? parsed.format('YYYY-MM-DD') : null
}
