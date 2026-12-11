import type { YoumaiFinishedGoodsStockOut } from '@/services/apiYoumaiFinishedGoodsStockOut'
import type {
  ExcelPrintMargins,
  ExcelPrintSetupOptions,
} from '@/utils/excelPrintSetup'
import dayjs from 'dayjs'

import * as XLSX from 'xlsx-js-style'
import { applyExcelPrintSetup } from '@/utils/excelPrintSetup'
import {
  buildColumnLetters,
  EXCEL_WRITE_OPTIONS,
  withStyleNumberFormat,
} from '@/utils/excelStyleUtils'
import { formatNumber } from '@/utils/format'
import { calculateYoumaiWeightKg } from '@/utils/youmaiWeight'

const SHEET_NAME = '优迈成品出库'
const TITLE = '优迈成品出库'

const TABLE_HEADERS = [
  '#',
  '交货日期',
  '采购订单号',
  '行号',
  '合同号',
  '物料编码',
  '物料名称',
  '型号',
  '规格',
  '出库数量',
  '重量(KG)',
  '最终库存',
  '计划数量',
  '加工数量',
] as const

// A4 横向 100% 比例 + 窄边距（0.2 in）下精确列宽（合计 137.0，预留打印安全余量）
const COLUMN_WIDTHS = [3.8, 10.8, 20.2, 5, 14, 15.5, 9.2, 6.5, 6.5, 9, 9.5, 9, 9, 9]
const COL_LETTERS = buildColumnLetters(TABLE_HEADERS.length)
const BASE_BODY_ROW_HEIGHT = 22
const BASE_HEADER_ROW_HEIGHT = 24
const PRINT_MARGINS: ExcelPrintMargins = {
  left: 0.2,
  right: 0.2,
  top: 0.35,
  bottom: 0.35,
  header: 0.15,
  footer: 0.15,
}
const PRINT_SETUP: ExcelPrintSetupOptions = {
  paperSize: 9,
  orientation: 'landscape',
  scale: 100,
  horizontalCentered: true,
  margins: PRINT_MARGINS,
}

function createStockOutSheetStyles() {
  const borderSide = {
    style: 'thin',
    color: { rgb: '000000' },
  }
  const cellBorder = {
    top: borderSide,
    bottom: borderSide,
    left: borderSide,
    right: borderSide,
  }
  const bodyStyle = {
    font: { name: '宋体', sz: 10 },
    alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
    border: cellBorder,
  }

  return {
    titleStyle: {
      font: { name: '宋体', sz: 18, bold: true },
      alignment: { horizontal: 'center', vertical: 'center' },
    },
    infoLeftStyle: {
      font: { name: '宋体', sz: 11 },
      alignment: { horizontal: 'left', vertical: 'center' },
    },
    infoRightStyle: {
      font: { name: '宋体', sz: 11 },
      alignment: { horizontal: 'right', vertical: 'center' },
    },
    headerStyle: {
      font: { name: '宋体', sz: 10, bold: true },
      alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
      fill: { fgColor: { rgb: 'FFFFFF' } },
      border: cellBorder,
    },
    bodyStyle,
    bodyIntStyle: withStyleNumberFormat(bodyStyle, '0'),
    bodyWeightStyle: withStyleNumberFormat(bodyStyle, '0.000'),
  }
}

function formatCellText(value: string | number | null | undefined) {
  if (value === null || value === undefined || value === '') {
    return '-'
  }
  return String(value)
}

const HALF_WIDTH_CHAR_PX = 6.8
const FULL_WIDTH_CHAR_PX = 13.5
const EXCEL_MDW_PX = 7
const EXCEL_CELL_PADDING_PX = 5

function getLineDisplayWidthPx(line: string): number {
  let widthPx = 0

  for (let index = 0; index < line.length; index += 1) {
    const code = line.charCodeAt(index)

    if (
      (code >= 0x4E00 && code <= 0x9FFF)
      || (code >= 0x3400 && code <= 0x4DBF)
      || (code >= 0xF900 && code <= 0xFAFF)
      || (code >= 0x3000 && code <= 0x303F)
      || (code >= 0xFF00 && code <= 0xFFEF)
    ) {
      widthPx += FULL_WIDTH_CHAR_PX
    }
    else {
      widthPx += HALF_WIDTH_CHAR_PX
    }
  }

  return widthPx
}

function estimateWrappedLines(value: string | number, columnWidth: number): number {
  const text = String(value)
  if (!text) {
    return 1
  }

  const availablePx = Math.max(
    HALF_WIDTH_CHAR_PX,
    columnWidth * EXCEL_MDW_PX - EXCEL_CELL_PADDING_PX,
  )
  if (!text.includes('\n') && !text.includes('\r')) {
    return Math.max(1, Math.ceil(getLineDisplayWidthPx(text) / availablePx))
  }

  return text.split(/\r?\n/).reduce((lines, segment) => {
    const displayWidthPx = getLineDisplayWidthPx(segment)
    return lines + Math.max(1, Math.ceil(displayWidthPx / availablePx))
  }, 0)
}

function estimateRowHeight(
  row: Array<string | number>,
  baseHeight: number,
  extraPadding: number,
): number {
  let maxLines = 1
  for (let columnIndex = 0; columnIndex < row.length; columnIndex += 1) {
    const colWidth = COLUMN_WIDTHS[columnIndex] ?? 10
    const lines = estimateWrappedLines(row[columnIndex], colWidth)
    if (lines > maxLines) {
      maxLines = lines
    }
  }

  if (maxLines <= 1) {
    return baseHeight
  }

  return Math.max(baseHeight, maxLines * 14 + extraPadding)
}

export function buildWorkbook(items: YoumaiFinishedGoodsStockOut[]) {
  let totalWeight = 0
  const bodyRows: (string | number)[][] = []
  const bodyRowHeights: Array<{ hpt: number, hpx: number }> = []

  for (let index = 0; index < items.length; index += 1) {
    const item = items[index]
    const weight = calculateYoumaiWeightKg({
      specification: item.specification,
      specificGravity: item.specific_gravity,
      quantity: item.stock_out_quantity,
    })
    totalWeight += weight ?? 0

    const row: (string | number)[] = [
      index + 1,
      formatCellText(item.delivery_date),
      formatCellText(item.purchase_order_no),
      formatCellText(item.purchase_order_line_no),
      formatCellText(item.contract_no),
      formatCellText(item.material_code),
      formatCellText(item.material_name),
      formatCellText(item.model),
      formatCellText(item.specification),
      Number(formatNumber(item.stock_out_quantity, 0)),
      weight === null ? '-' : Number(formatNumber(weight, 3)),
      item.final_stock === null || item.final_stock === undefined
        ? '-'
        : Number(formatNumber(item.final_stock, 0)),
      '',
      '',
    ]
    bodyRows.push(row)
    const height = estimateRowHeight(row, BASE_BODY_ROW_HEIGHT, 6)
    bodyRowHeights.push({ hpt: height, hpx: height })
  }

  const printDate = dayjs(new Date()).format('YYYY-MM-DD HH:mm')
  const colCount = TABLE_HEADERS.length
  const halfCol = Math.floor(colCount / 2)

  const titleRow = Array.from({ length: colCount }, () => '' as string | number)
  titleRow[0] = TITLE

  const infoRow = Array.from({ length: colCount }, () => '' as string | number)
  infoRow[0] = `重量合计: ${formatNumber(totalWeight, 3)} KG`
  infoRow[halfCol] = `打印日期: ${printDate}`

  const headerRow = [...TABLE_HEADERS] as (string | number)[]
  const data = [titleRow, infoRow, headerRow, ...bodyRows]
  const ws = XLSX.utils.aoa_to_sheet(data)

  ws['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: colCount - 1 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: halfCol - 1 } },
    { s: { r: 1, c: halfCol }, e: { r: 1, c: colCount - 1 } },
  ]

  ws['!cols'] = COLUMN_WIDTHS.map(width => ({ width }))
  ws['!margins'] = { ...PRINT_MARGINS }

  const headerRowHeight = estimateRowHeight(
    headerRow,
    BASE_HEADER_ROW_HEIGHT,
    8,
  )
  ws['!rows'] = [
    { hpt: 30, hpx: 30 },
    { hpt: 22, hpx: 22 },
    { hpt: headerRowHeight, hpx: headerRowHeight },
    ...bodyRowHeights,
  ]

  const styles = createStockOutSheetStyles()

  if (ws.A1) {
    ws.A1.s = styles.titleStyle
  }
  if (ws.A2) {
    ws.A2.s = styles.infoLeftStyle
  }
  const dateRef = `${COL_LETTERS[halfCol]}2`
  if (ws[dateRef]) {
    ws[dateRef].s = styles.infoRightStyle
  }

  for (let c = 0; c < colCount; c += 1) {
    const ref = `${COL_LETTERS[c]}3`
    if (!ws[ref])
      ws[ref] = { v: '' }
    ws[ref].s = styles.headerStyle
  }

  const totalRows = data.length
  for (let r = 3; r < totalRows; r += 1) {
    const rowSuffix = r + 1
    for (let c = 0; c < colCount; c += 1) {
      const ref = `${COL_LETTERS[c]}${rowSuffix}`
      let cell = ws[ref]
      if (!cell) {
        cell = { v: '' }
        ws[ref] = cell
      }

      if ((c === 9 || c === 11) && typeof cell.v === 'number') {
        cell.z = '0'
        cell.s = styles.bodyIntStyle
      }
      else if (c === 10 && typeof cell.v === 'number') {
        cell.z = '0.000'
        cell.s = styles.bodyWeightStyle
      }
      else {
        cell.s = styles.bodyStyle
      }
    }
  }

  ws['!freeze'] = { xSplit: 0, ySplit: 3 }

  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, SHEET_NAME)
  return wb
}

export function getYoumaiFinishedGoodsStockOutExportFilename(itemCount: number): string {
  return `优迈成品出库_${itemCount}条_${dayjs(new Date()).format('YYYY-MM-DD_HH-mm-ss')}.xlsx`
}

export function createYoumaiFinishedGoodsStockOutWorkbook(
  items: YoumaiFinishedGoodsStockOut[],
) {
  return buildWorkbook(items)
}

export async function buildWorkbookBuffer(
  items: YoumaiFinishedGoodsStockOut[],
): Promise<ArrayBuffer> {
  const wb = buildWorkbook(items)
  const rawBuffer = XLSX.write(wb, {
    ...EXCEL_WRITE_OPTIONS,
    type: 'array',
    bookType: 'xlsx',
  }) as ArrayBuffer

  return applyExcelPrintSetup(rawBuffer, PRINT_SETUP)
}
