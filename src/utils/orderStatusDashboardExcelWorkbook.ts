import type {
  OrderProductionStatus,
  OrderStatusDashboardItem,
  OrderStatusJobColumn,
} from '@/services/apiOrderStatusDashboard'

import * as XLSX from 'xlsx-js-style'
import { getDashboardJobColumns } from '@/features/workshop/OrderStatusDashboard/dashboardJobColumns'
import {
  buildDashboardSummary,
  PRODUCTION_STATUS_OPTIONS,
} from '@/features/workshop/OrderStatusDashboard/dashboardUtils'
import {
  autoFitColumnWidths,
  buildColumnLetters,
  EXCEL_WRITE_OPTIONS,
  setColumnWidths,
} from '@/utils/excelStyleUtils'
import { formatDate, formatDateTime } from '@/utils/format'

type CellValue = string | number

export interface ExportOrderStatusDashboardOptions {
  exportedAt?: Date
  tabLabel?: string
}

const FONT_NAME = '微软雅黑'
const HEADER_ROW_INDEX = 2
const DATA_START_ROW_INDEX = 3

const PALETTE = {
  bannerBg: 'F8FAFC',
  bannerBorder: '334155',
  borderLight: 'E2E8F0',
  borderMedium: 'CBD5E1',
  headerBg: 'EEF2F6',
  headerBorderBottom: '334155',
  headerText: '0F172A',
  mutedText: '94A3B8',
  negativeBg: 'FEF2F2',
  negativeText: 'DC2626',
  orderActiveText: '1D4ED8',
  orderClosedText: '64748B',
  subtitleText: '64748B',
  summaryBg: 'F1F5F9',
  summaryBorderBottom: '334155',
  summaryBorderTop: '475569',
  textPrimary: '0F172A',
  zebraEven: 'FFFFFF',
  zebraOdd: 'F8FAFC',
} as const

const PRODUCTION_STATUS_CELL_STYLES: Record<
  OrderProductionStatus,
  { bg: string, text: string }
> = {
  正常: { bg: 'F0FDF4', text: '15803D' },
  预警: { bg: 'FFFBEB', text: 'B45309' },
  延期: { bg: 'FEF2F2', text: 'B91C1C' },
}

const CENTERED_HEADERS = new Set(['序号', '交货日期', '生产状态', '订单状态'])
const LEFT_TEXT_HEADERS = new Set([
  '项目号',
  '型号',
  '客户',
  '客户型号',
  '颜色',
  '料号',
  '图材质',
  '接收车间',
])

const FIXED_COLUMN_WIDTHS: Record<string, number> = {
  '序号': 7,
  '项目号': 16,
  '型号': 12,
  '长度': 9,
  '订单数量': 11,
  '交货日期': 13,
  '料号': 24,
  '图材质': 10,
  '物料转移数量': 13,
  '结余材料': 12,
  '库存': 12,
  '返工待生产': 11,
  '返工待技术': 11,
  '返工待品质': 11,
  '返工已完成': 11,
  '成品率': 10,
  '完工率(%)': 11,
  '生产状态': 14,
  '订单状态': 10,
}

const DYNAMIC_COLUMN_WIDTH_BOUNDS: Record<string, [number, number]> = {
  客户: [16, 28],
  客户型号: [18, 30],
  颜色: [10, 22],
  接收车间: [12, 24],
}

function createBannerStyles() {
  const metaFont = {
    name: FONT_NAME,
    sz: 9.5,
    color: { rgb: PALETTE.subtitleText },
  }
  const metaFill = {
    patternType: 'solid',
    fgColor: { rgb: PALETTE.bannerBg },
  }
  const metaBorder = {
    bottom: {
      style: 'medium',
      color: { rgb: PALETTE.bannerBorder },
    },
  }

  return {
    titleStyle: {
      font: {
        name: FONT_NAME,
        sz: 15,
        bold: true,
        color: { rgb: PALETTE.textPrimary },
      },
      fill: {
        patternType: 'solid',
        fgColor: { rgb: PALETTE.bannerBg },
      },
      alignment: {
        horizontal: 'center',
        vertical: 'center',
      },
    },
    metaLeftStyle: {
      font: metaFont,
      fill: metaFill,
      alignment: { horizontal: 'left', vertical: 'center', indent: 1 },
      border: metaBorder,
    },
    metaRightStyle: {
      font: metaFont,
      fill: metaFill,
      alignment: { horizontal: 'right', vertical: 'center', indent: 0 },
      border: metaBorder,
    },
  }
}

function createCellStyleResolver() {
  const styleCache = new Map<string, Record<string, unknown>>()

  return (options: {
    sz: number
    isBold: boolean
    fontColor: string
    fillRgb: string
    horizontal: 'left' | 'center' | 'right'
    indent: number
    topStyle: 'thin' | 'medium'
    topColor: string
    bottomStyle: 'thin' | 'medium'
    bottomColor: string
    sideColor: string
    numFmt?: string
  }): Record<string, unknown> => {
    const cacheKey = `${options.sz}|${options.isBold ? 1 : 0}|${options.fontColor}|${options.fillRgb}|${options.horizontal}|${options.indent}|${options.topStyle}:${options.topColor}|${options.bottomStyle}:${options.bottomColor}|${options.sideColor}|${options.numFmt ?? ''}`
    const existing = styleCache.get(cacheKey)
    if (existing) {
      return existing
    }

    const sideBorder = {
      style: 'thin',
      color: { rgb: options.sideColor },
    }
    const style = {
      font: {
        name: FONT_NAME,
        sz: options.sz,
        bold: options.isBold,
        color: { rgb: options.fontColor },
      },
      fill: {
        patternType: 'solid',
        fgColor: { rgb: options.fillRgb },
      },
      alignment: {
        horizontal: options.horizontal,
        vertical: 'center',
        wrapText: true,
        ...(options.indent > 0 ? { indent: options.indent } : {}),
      },
      border: {
        top: {
          style: options.topStyle,
          color: { rgb: options.topColor },
        },
        bottom: {
          style: options.bottomStyle,
          color: { rgb: options.bottomColor },
        },
        left: sideBorder,
        right: sideBorder,
      },
      ...(options.numFmt ? { numFmt: options.numFmt } : {}),
    }

    styleCache.set(cacheKey, style)
    return style
  }
}

function formatCellText(value: unknown) {
  if (value === null || value === undefined || value === '') {
    return ''
  }

  if (Array.isArray(value)) {
    return value.filter(Boolean).join('、')
  }

  return String(value)
}

function formatPercent(value: number | null | undefined): string | number {
  return value === null || value === undefined ? '-' : value / 100
}

function buildHeaders(outputJobColumns: readonly OrderStatusJobColumn[]): string[] {
  return [
    '序号',
    '项目号',
    '型号',
    '长度',
    '订单数量',
    '客户',
    '客户型号',
    '颜色',
    '交货日期',
    '料号',
    '图材质',
    '挤压',
    '精切',
    ...outputJobColumns.map(column => column.title),
    '物料转移数量',
    '接收车间',
    '结余材料',
    '库存',
    '返工待生产',
    '返工待技术',
    '返工待品质',
    '返工已完成',
    '成品率',
    '完工率(%)',
    '生产状态',
    '订单状态',
  ]
}

function toDataMatrixRows(
  rows: readonly OrderStatusDashboardItem[],
  outputJobColumns: readonly OrderStatusJobColumn[],
  startIndex: number,
): CellValue[][] {
  return rows.map<CellValue[]>((row, index) => [
    startIndex + index + 1,
    formatCellText(row.project_no),
    formatCellText(row.product_model),
    Number(row.length_mm || 0),
    Number(row.order_quantity || 0),
    formatCellText(row.customer),
    formatCellText(row.customer_model),
    formatCellText(row.color_name),
    formatCellText(row.product_delivery_date),
    formatCellText(row.material_code),
    formatCellText(row.material_name),
    Number(row.extrusionQuantity || 0),
    Number(row.precisionCuttingQuantity || 0),
    ...outputJobColumns.map(column => Number(row.jobOutputs[column.key] || 0)),
    Number(row.transferQuantity || 0),
    formatCellText(row.transferWorkshops),
    row.surplusQuantity,
    Number(row.inventoryQuantity || 0),
    row.reworkRepairInfo.pendingProductionCount,
    row.reworkRepairInfo.pendingTechnicalCount,
    row.reworkRepairInfo.pendingQualityCount,
    row.reworkRepairInfo.completedCount,
    formatPercent(row.yieldRate),
    formatPercent(row.completionRate),
    row.productionStatus,
    formatCellText(row.status),
  ])
}

function toSummaryMatrixRow(
  rows: readonly OrderStatusDashboardItem[],
  outputJobColumns: readonly OrderStatusJobColumn[],
): CellValue[] {
  const summary = buildDashboardSummary(
    rows,
    outputJobColumns.map(column => column.key),
  )

  return [
    '汇总',
    '',
    '',
    '',
    summary.orderQuantity,
    '',
    '',
    '',
    '',
    '',
    '',
    summary.extrusionQuantity,
    summary.precisionCuttingQuantity,
    ...outputJobColumns.map(column => summary.jobOutputs[column.key] ?? 0),
    summary.transferQuantity,
    '',
    summary.surplusQuantity,
    summary.inventoryQuantity,
    summary.reworkRepairInfo.pendingProductionCount,
    summary.reworkRepairInfo.pendingTechnicalCount,
    summary.reworkRepairInfo.pendingQualityCount,
    summary.reworkRepairInfo.completedCount,
    formatPercent(summary.yieldRate),
    formatPercent(summary.completionRate),
    PRODUCTION_STATUS_OPTIONS
      .filter(option => summary.productionStatusCounts[option.value] > 0)
      .map(
        option => `${option.label} ${summary.productionStatusCounts[option.value]}`,
      )
      .join('\n'),
    '',
  ]
}

function getLineTextWidth(line: string): number {
  let width = 0
  for (let index = 0; index < line.length; index += 1) {
    width += line.charCodeAt(index) > 255 ? 2 : 1
  }
  return width
}

function estimateWrappedLineCount(text: string, effectiveWidth: number): number {
  if (!text.includes('\n')) {
    return Math.max(1, Math.ceil(getLineTextWidth(text) / effectiveWidth))
  }

  let count = 0
  const lines = text.split('\n')
  for (let index = 0; index < lines.length; index += 1) {
    count += Math.max(1, Math.ceil(getLineTextWidth(lines[index]) / effectiveWidth))
  }
  return count
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max)
}

function resolveColumnWidths(
  worksheet: XLSX.WorkSheet,
  tableRows: CellValue[][],
  headers: string[],
): number[] {
  autoFitColumnWidths(worksheet, tableRows, 9, 30)

  return headers.map((header, index) => {
    const fixed = FIXED_COLUMN_WIDTHS[header]
    if (fixed !== undefined) {
      return fixed
    }

    const autoWidth = worksheet['!cols']?.[index]?.wch ?? 11
    const bounds = DYNAMIC_COLUMN_WIDTH_BOUNDS[header]
    if (bounds) {
      return clamp(autoWidth, bounds[0], bounds[1])
    }

    return clamp(autoWidth, 9, 14)
  })
}

function getStatusBadgeStyle(statusText: unknown) {
  if (statusText === '正常' || statusText === '预警' || statusText === '延期') {
    return PRODUCTION_STATUS_CELL_STYLES[statusText]
  }
  return null
}

function applyBannerStyles(
  worksheet: XLSX.WorkSheet,
  colLetters: string[],
  columnCount: number,
  halfCol: number,
): void {
  const bannerStyles = createBannerStyles()

  for (let columnIndex = 0; columnIndex < columnCount; columnIndex += 1) {
    const colLetter = colLetters[columnIndex]
    const titleAddress = `${colLetter}1`
    worksheet[titleAddress] = worksheet[titleAddress] ?? { t: 's', v: '' }
    worksheet[titleAddress].s = bannerStyles.titleStyle

    const metaAddress = `${colLetter}2`
    worksheet[metaAddress] = worksheet[metaAddress] ?? { t: 's', v: '' }
    worksheet[metaAddress].s
      = columnIndex >= halfCol ? bannerStyles.metaRightStyle : bannerStyles.metaLeftStyle
  }
}

function applyExportStyles(
  worksheet: XLSX.WorkSheet,
  tableRows: CellValue[][],
  headers: string[],
  colLetters: string[],
): void {
  const columnCount = headers.length
  const halfCol = Math.max(1, Math.floor(columnCount / 2))
  const widths = resolveColumnWidths(worksheet, tableRows, headers)
  setColumnWidths(worksheet, widths)

  worksheet['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: columnCount - 1 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: halfCol - 1 } },
    { s: { r: 1, c: halfCol }, e: { r: 1, c: columnCount - 1 } },
  ]

  worksheet['!rows'] = [
    { hpt: 34, hpx: 34 },
    { hpt: 22, hpx: 22 },
  ]
  applyBannerStyles(worksheet, colLetters, columnCount, halfCol)
  const getCachedCellStyle = createCellStyleResolver()

  for (let tableRowIndex = 0; tableRowIndex < tableRows.length; tableRowIndex += 1) {
    const row = tableRows[tableRowIndex]
    const sheetRowIndex = HEADER_ROW_INDEX + tableRowIndex
    const rowSuffix = sheetRowIndex + 1
    const isHeader = tableRowIndex === 0
    const isSummary = tableRowIndex === tableRows.length - 1
    const isEvenDataRow = (sheetRowIndex - DATA_START_ROW_INDEX) % 2 === 0
    let lines = 1

    for (let columnIndex = 0; columnIndex < columnCount; columnIndex += 1) {
      const value = row[columnIndex] ?? ''
      const address = `${colLetters[columnIndex]}${rowSuffix}`
      const cell = worksheet[address] ?? { t: 's', v: '' }
      worksheet[address] = cell

      const header = headers[columnIndex]
      const isNumber = typeof value === 'number'
      const isPercent = header === '成品率' || header === '完工率(%)'
      const centered = CENTERED_HEADERS.has(header)
      const isLeftText = LEFT_TEXT_HEADERS.has(header)
      const isNegativeStock = header === '库存' && isNumber && value < 0
      const isMutedZero
        = !isHeader
          && !isSummary
          && ((isNumber && value === 0 && header !== '序号') || value === '-')
      const statusBadge
        = !isHeader && !isSummary && header === '生产状态'
          ? getStatusBadgeStyle(value)
          : null

      let fillRgb: string = isHeader
        ? PALETTE.headerBg
        : isSummary
          ? PALETTE.summaryBg
          : isEvenDataRow
            ? PALETTE.zebraEven
            : PALETTE.zebraOdd

      let fontColor: string = isHeader
        ? PALETTE.headerText
        : PALETTE.textPrimary
      let isBold = isHeader || isSummary

      if (statusBadge) {
        fillRgb = statusBadge.bg
        fontColor = statusBadge.text
        isBold = true
      }
      else if (isNegativeStock) {
        fillRgb = isSummary ? PALETTE.summaryBg : PALETTE.negativeBg
        fontColor = PALETTE.negativeText
        isBold = true
      }
      else if (isMutedZero) {
        fontColor = PALETTE.mutedText
      }
      else if (!isHeader && !isSummary && header === '订单状态') {
        fontColor
          = value === '已结案'
            ? PALETTE.orderClosedText
            : PALETTE.orderActiveText
      }

      const horizontal
        = isHeader || centered
          ? 'center'
          : isNumber || isPercent
            ? 'right'
            : 'left'
      const indent = horizontal === 'left' && isLeftText ? 1 : 0
      const numFmt = isNumber
        ? isPercent
          ? '0.0%'
          : header === '序号'
            ? '0'
            : '#,##0;-#,##0;"-"'
        : undefined

      if (numFmt) {
        cell.z = numFmt
      }

      cell.s = getCachedCellStyle({
        sz: isHeader ? 10.5 : 10,
        isBold,
        fontColor,
        fillRgb,
        horizontal,
        indent,
        topStyle: isSummary ? 'medium' : 'thin',
        topColor: isSummary
          ? PALETTE.summaryBorderTop
          : isHeader
            ? PALETTE.borderMedium
            : PALETTE.borderLight,
        bottomStyle: isHeader || isSummary ? 'medium' : 'thin',
        bottomColor: isHeader
          ? PALETTE.headerBorderBottom
          : isSummary
            ? PALETTE.summaryBorderBottom
            : PALETTE.borderLight,
        sideColor:
          isHeader || isSummary ? PALETTE.borderMedium : PALETTE.borderLight,
        numFmt,
      })

      const effectiveWidth = Math.max(1, widths[columnIndex] - (indent > 0 ? 5 : 4))
      lines = Math.max(
        lines,
        estimateWrappedLineCount(String(value), effectiveWidth),
      )
    }

    const minHeight = isHeader ? 28 : isSummary ? 28 : 24
    const rowHeight = Math.max(minHeight, lines * 16 + 10)
    worksheet['!rows']![sheetRowIndex] = { hpt: rowHeight, hpx: rowHeight }
  }
}

export function createOrderStatusDashboardWorkbook(
  rows: readonly OrderStatusDashboardItem[],
  jobColumns: readonly OrderStatusJobColumn[],
  startIndex = 0,
  options: ExportOrderStatusDashboardOptions = {},
): XLSX.WorkBook {
  const outputJobColumns = getDashboardJobColumns(jobColumns)
  const headers = buildHeaders(outputJobColumns)
  const colLetters = buildColumnLetters(headers.length)
  const dataMatrixRows = toDataMatrixRows(rows, outputJobColumns, startIndex)
  const summaryMatrixRow = toSummaryMatrixRow(rows, outputJobColumns)
  const tableRows: CellValue[][] = [headers, ...dataMatrixRows, summaryMatrixRow]

  const columnCount = headers.length
  const halfCol = Math.max(1, Math.floor(columnCount / 2))
  const exportedAt = options.exportedAt ?? new Date()
  const titleText = options.tabLabel
    ? `订单现状生产进度报表（${options.tabLabel}）`
    : '订单现状生产进度报表'

  const titleRow: CellValue[] = Array.from({ length: columnCount }, (_, index) =>
    index === 0 ? titleText : '')
  const metaRow: CellValue[] = Array.from({ length: columnCount }, (_, index) => {
    if (index === 0) {
      return `当前页第 ${startIndex + 1} - ${startIndex + rows.length} 条（共 ${rows.length} 条）`
    }
    if (index === halfCol) {
      return `导出时间：${formatDateTime(exportedAt)}`
    }
    return ''
  })

  const sheetData: CellValue[][] = [
    titleRow,
    metaRow,
    ...tableRows,
  ]

  const worksheet = XLSX.utils.aoa_to_sheet(sheetData)
  const workbook = XLSX.utils.book_new()

  applyExportStyles(worksheet, tableRows, headers, colLetters)
  XLSX.utils.book_append_sheet(workbook, worksheet, '订单现状')

  return workbook
}

export function getOrderStatusDashboardExportFilename(
  rowCount: number,
  exportedAt = new Date(),
): string {
  return `订单现状_当前页_${rowCount}条_${formatDate(exportedAt)}.xlsx`
}

export function buildOrderStatusDashboardExcelBuffer(
  rows: readonly OrderStatusDashboardItem[],
  jobColumns: readonly OrderStatusJobColumn[],
  startIndex = 0,
  options: ExportOrderStatusDashboardOptions = {},
): ArrayBuffer {
  const workbook = createOrderStatusDashboardWorkbook(
    rows,
    jobColumns,
    startIndex,
    options,
  )

  return XLSX.write(workbook, {
    ...EXCEL_WRITE_OPTIONS,
    bookType: 'xlsx',
    type: 'array',
  }) as ArrayBuffer
}
