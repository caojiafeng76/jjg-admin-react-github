import type { YoumaiDelayApplicationFormInput } from './youmaiDelayApplicationConstants'
import type { YoumaiFinishedGoodsStockOut } from '@/services/apiYoumaiFinishedGoodsStockOut'
import type {
  ExcelPrintMargins,
  ExcelPrintSetupOptions,
} from '@/utils/excelPrintSetup'
import dayjs from 'dayjs'
import * as XLSX from 'xlsx-js-style'
import { applyExcelPrintSetup } from '@/utils/excelPrintSetup'
import { EXCEL_WRITE_OPTIONS } from '@/utils/excelStyleUtils'
import {
  YOUMAI_DELAY_APPLICATION_FIXED_FIELDS,
} from './youmaiDelayApplicationConstants'

export {
  YOUMAI_DELAY_APPLICATION_FIXED_FIELDS,
  type YoumaiDelayApplicationFormInput,
} from './youmaiDelayApplicationConstants'

export const DELAY_APPLICATION_SHEET_NAME = '风险预警'

export const DELAY_APPLICATION_HEADERS = [
  '订单号',
  '仓库名称',
  '供应商名称',
  '事业部',
  '物料编码',
  '物料名称',
  '下单数量',
  '下单日期',
  '要求交货日期',
  '合同号',
  '供应商反馈预计交期',
  '异常原因',
  '履行员',
  '客户发货时间',
  '履行调整后入库时间',
  '计划协调后交期',
  '处理方案',
] as const

const COLUMN_WIDTHS = [
  22, // A 订单号
  18, // B 仓库名称
  12, // C 供应商名称
  10, // D 事业部
  17, // E 物料编码
  14, // F 物料名称
  10, // G 下单数量
  12, // H 下单日期
  14, // I 要求交货日期
  22, // J 合同号
  16, // K 供应商反馈预计交期
  24, // L 异常原因
  10, // M 履行员
  13, // N 客户发货时间
  16, // O 履行调整后入库时间
  14, // P 计划协调后交期
  12, // Q 处理方案
] as const

const BORDER_COLOR = '000000'
const HEADER_FILL = '00B0F0'
const HIGHLIGHT_FILL = 'FFC000'
const DATE_NUMBER_FORMAT = 'm/d/yyyy'
const EXCEL_EPOCH_UTC_MS = Date.UTC(1899, 11, 30)
const MS_PER_DAY = 86400000

const BASE_HEADER_ROW_HEIGHT = 28
const BASE_BODY_ROW_HEIGHT = 22
const HALF_WIDTH_CHAR_PX = 6.8
const FULL_WIDTH_CHAR_PX = 13.5
const EXCEL_MDW_PX = 7
const EXCEL_CELL_PADDING_PX = 5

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
  horizontalCentered: true,
  freezeRowCount: 1,
  margins: PRINT_MARGINS,
}

const THIN_BORDER = {
  top: { style: 'thin', color: { rgb: BORDER_COLOR } },
  bottom: { style: 'thin', color: { rgb: BORDER_COLOR } },
  left: { style: 'thin', color: { rgb: BORDER_COLOR } },
  right: { style: 'thin', color: { rgb: BORDER_COLOR } },
} as const

const ORDER_NO_DATE_PATTERN = /^[A-Z]+[-_]?(20\d{2})(\d{2})(\d{2})(?:[-_]?\d+)?$/i
const YMD_DATE_PATTERN = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/

function colLetter(index: number) {
  let letter = ''
  let i = index
  while (i >= 0) {
    letter = String.fromCharCode((i % 26) + 65) + letter
    i = Math.floor(i / 26) - 1
  }
  return letter
}

function normalizeOptionalText(value: string | null | undefined): string {
  return String(value ?? '').trim()
}

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return false
  }
  const date = new Date(Date.UTC(year, month - 1, day))
  return (
    date.getUTCFullYear() === year
    && date.getUTCMonth() === month - 1
    && date.getUTCDate() === day
  )
}

/**
 * 从采购订单号中提取 8 位下单日期（例如 HFZDCG20261208003780 -> 2026-12-08）。
 * 无法匹配或日期非法时返回 null，导出时保持留空。
 */
export function extractOrderDateFromPurchaseOrderNo(
  purchaseOrderNo: string | null | undefined,
): string | null {
  const normalized = normalizeOptionalText(purchaseOrderNo)
  if (!normalized) {
    return null
  }

  const match = ORDER_NO_DATE_PATTERN.exec(normalized)
  if (!match) {
    return null
  }

  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  if (!isValidCalendarDate(year, month, day)) {
    return null
  }

  return `${String(year)}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

/**
 * 将日期字符串转换为 Excel 1900 日期序列号（基于 UTC，避免本地时区偏移）。
 */
export function toExcelDateSerial(dateStr: string | null | undefined): number | null {
  const normalized = normalizeOptionalText(dateStr)
  if (!normalized) {
    return null
  }

  const ymdMatch = YMD_DATE_PATTERN.exec(normalized)
  if (ymdMatch) {
    const year = Number(ymdMatch[1])
    const month = Number(ymdMatch[2])
    const day = Number(ymdMatch[3])
    if (!isValidCalendarDate(year, month, day)) {
      return null
    }
    return Math.round((Date.UTC(year, month - 1, day) - EXCEL_EPOCH_UTC_MS) / MS_PER_DAY)
  }

  const parsed = dayjs(normalized)
  if (!parsed.isValid()) {
    return null
  }

  const utcMs = Date.UTC(parsed.year(), parsed.month(), parsed.date())
  return Math.round((utcMs - EXCEL_EPOCH_UTC_MS) / MS_PER_DAY)
}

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
  const maxLines = row.reduce<number>((max, cell, columnIndex) => {
    const colWidth = COLUMN_WIDTHS[columnIndex] ?? 12
    return Math.max(max, estimateWrappedLines(cell, colWidth))
  }, 1)

  if (maxLines <= 1) {
    return baseHeight
  }

  return Math.max(baseHeight, maxLines * 14 + extraPadding)
}

function setExcelDateCell(
  ws: XLSX.WorkSheet,
  ref: string,
  dateStr: string | null | undefined,
  fillRgb?: string,
) {
  const serial = toExcelDateSerial(dateStr)
  const style = {
    font: { name: '宋体', sz: 10 },
    alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
    border: THIN_BORDER,
    ...(fillRgb ? { fill: { fgColor: { rgb: fillRgb } } } : {}),
  }

  if (serial === null) {
    ws[ref] = {
      t: 's',
      v: '',
      s: style,
    }
    return
  }

  ws[ref] = {
    t: 'n',
    v: serial,
    z: DATE_NUMBER_FORMAT,
    s: {
      ...style,
      numFmt: DATE_NUMBER_FORMAT,
    },
  }
}

export function buildYoumaiDelayApplicationWorkbook(
  items: YoumaiFinishedGoodsStockOut[],
  input: YoumaiDelayApplicationFormInput,
) {
  const normalizedReason = normalizeOptionalText(input.abnormalReason)
  const normalizedExpectedDate = normalizeOptionalText(input.expectedDeliveryDate)
  const expectedDateDisplay = normalizedExpectedDate
    ? dayjs(normalizedExpectedDate).isValid()
      ? dayjs(normalizedExpectedDate).format('M/D/YYYY')
      : normalizedExpectedDate
    : ''

  const headerRow = [...DELAY_APPLICATION_HEADERS] as Array<string | number>
  const bodyRows: Array<Array<string | number>> = items.map((item) => {
    const parsedQty = Number(item.stock_out_quantity)
    const quantityValue = Number.isFinite(parsedQty) ? parsedQty : ''
    const orderDate = extractOrderDateFromPurchaseOrderNo(item.purchase_order_no)
    const orderDateDisplay = orderDate ? dayjs(orderDate).format('M/D/YYYY') : ''
    const deliveryDateDisplay = normalizeOptionalText(item.delivery_date)
      ? dayjs(item.delivery_date).isValid()
        ? dayjs(item.delivery_date).format('M/D/YYYY')
        : normalizeOptionalText(item.delivery_date)
      : ''

    return [
      normalizeOptionalText(item.purchase_order_no), // A 订单号
      YOUMAI_DELAY_APPLICATION_FIXED_FIELDS.warehouseName, // B 仓库名称
      YOUMAI_DELAY_APPLICATION_FIXED_FIELDS.supplierName, // C 供应商名称
      YOUMAI_DELAY_APPLICATION_FIXED_FIELDS.businessUnit, // D 事业部
      normalizeOptionalText(item.material_code), // E 物料编码
      normalizeOptionalText(item.material_name), // F 物料名称
      quantityValue, // G 下单数量
      orderDateDisplay, // H 下单日期
      deliveryDateDisplay, // I 要求交货日期
      normalizeOptionalText(item.contract_no), // J 合同号
      expectedDateDisplay, // K 供应商反馈预计交期
      normalizedReason, // L 异常原因
      '', // M 履行员
      '', // N 客户发货时间
      '', // O 履行调整后入库时间
      '', // P 计划协调后交期
      '', // Q 处理方案
    ]
  })

  const data = [headerRow, ...bodyRows]
  const ws = XLSX.utils.aoa_to_sheet(data)
  const colCount = DELAY_APPLICATION_HEADERS.length
  const totalRows = data.length

  ws['!cols'] = COLUMN_WIDTHS.map(width => ({ width }))
  ws['!margins'] = { ...PRINT_MARGINS }
  ws['!autofilter'] = {
    ref: `A1:${colLetter(colCount - 1)}${totalRows}`,
  }
  ws['!freeze'] = { xSplit: 0, ySplit: 1 }

  const headerHeight = estimateRowHeight(headerRow, BASE_HEADER_ROW_HEIGHT, 6)
  ws['!rows'] = [
    { hpt: headerHeight, hpx: headerHeight },
    ...bodyRows.map((row) => {
      const height = estimateRowHeight(row, BASE_BODY_ROW_HEIGHT, 6)
      return { hpt: height, hpx: height }
    }),
  ]

  // 表头样式（A1:Q1 蓝色底纹 #00B0F0）
  for (let c = 0; c < colCount; c += 1) {
    const ref = `${colLetter(c)}1`
    if (!ws[ref]) {
      ws[ref] = { t: 's', v: '' }
    }
    ws[ref].s = {
      font: { name: '宋体', sz: 11, bold: true },
      alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
      fill: { fgColor: { rgb: HEADER_FILL } },
      border: THIN_BORDER,
    }
  }

  // 数据行样式与日期/数字/高亮格式
  items.forEach((item, index) => {
    const rowNumber = index + 2
    for (let c = 0; c < colCount; c += 1) {
      const ref = `${colLetter(c)}${rowNumber}`
      if (!ws[ref]) {
        ws[ref] = { t: 's', v: '' }
      }

      const isHighlightCol = c === 10 || c === 11
      ws[ref].s = {
        font: { name: '宋体', sz: 10 },
        alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
        border: THIN_BORDER,
        ...(isHighlightCol ? { fill: { fgColor: { rgb: HIGHLIGHT_FILL } } } : {}),
      }
    }

    // G 列：下单数量
    const qtyRef = `G${rowNumber}`
    const parsedQty = Number(item.stock_out_quantity)
    if (Number.isFinite(parsedQty) && ws[qtyRef]) {
      const numFormat = Number.isInteger(parsedQty) ? '0' : '0.###'
      ws[qtyRef].t = 'n'
      ws[qtyRef].v = parsedQty
      ws[qtyRef].z = numFormat
      ws[qtyRef].s = {
        ...(ws[qtyRef].s || {}),
        numFmt: numFormat,
      }
    }

    // H 列：下单日期
    const orderDate = extractOrderDateFromPurchaseOrderNo(item.purchase_order_no)
    setExcelDateCell(ws, `H${rowNumber}`, orderDate)

    // I 列：要求交货日期
    setExcelDateCell(ws, `I${rowNumber}`, item.delivery_date)

    // K 列：供应商反馈预计交期（黄色高亮）
    setExcelDateCell(ws, `K${rowNumber}`, normalizedExpectedDate, HIGHLIGHT_FILL)
  })

  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, DELAY_APPLICATION_SHEET_NAME)
  return wb
}

export function getYoumaiDelayApplicationExportFilename(itemCount: number): string {
  return `优迈延期申请表_${itemCount}条_${dayjs(new Date()).format('YYYY-MM-DD_HH-mm-ss')}.xlsx`
}

export async function buildYoumaiDelayApplicationWorkbookBuffer(
  items: YoumaiFinishedGoodsStockOut[],
  input: YoumaiDelayApplicationFormInput,
): Promise<ArrayBuffer> {
  const wb = buildYoumaiDelayApplicationWorkbook(items, input)
  const rawBuffer = XLSX.write(wb, {
    ...EXCEL_WRITE_OPTIONS,
    type: 'array',
    bookType: 'xlsx',
  }) as ArrayBuffer

  return applyExcelPrintSetup(rawBuffer, PRINT_SETUP)
}
