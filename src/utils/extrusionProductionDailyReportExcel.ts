import type { ExtrusionProductionDailyReportRow } from '@/services/apiExtrusionProductionDailyReport'

import * as XLSX from 'xlsx-js-style'
import {
  buildColumnLetters,
  EXCEL_WRITE_OPTIONS,
  formatLocalDateYmd,
  withStyleNumberFormat,
} from '@/utils/excelStyleUtils'

const SHEET_TITLE = '挤压生产日报表'

const EXPORT_HEADERS = [
  '日期',
  '班次',
  '班组长',
  '设备名称',
  '设备编号',
  '项目号',
  '产品型号',
  '客户',
  '客户型号',
  '材料名称',
  '订单长度(mm)',
  '理论单重(kg/m)',
  '模具号',
  '铸锭数量',
  '铸锭投入重量(kg)',
  '实际产出长度(mm)',
  '实际单重(kg/m)',
  '实际数量',
  '理论产出数量',
  '理论产出重量(kg)',
  '实际产出重量(kg)',
  '废料重量(kg)',
  '尾料重量(kg)',
  '材料利用率(%)',
  '备注',
  '审核状态',
] as const

const EXPORT_COLUMN_WIDTHS = [
  12,
  8,
  12,
  16,
  14,
  14,
  12,
  16,
  12,
  12,
  14,
  18,
  10,
  12,
  18,
  18,
  18,
  12,
  14,
  18,
  18,
  14,
  14,
  14,
  20,
  10,
]

const EXTRUSION_COL_LETTERS = buildColumnLetters(EXPORT_HEADERS.length)

const INTEGER_COLUMNS = new Set([10, 13, 15, 17, 18])
const TWO_DECIMAL_COLUMNS = new Set([14, 19, 20, 21, 22, 23])
const FOUR_DECIMAL_COLUMNS = new Set([11, 16])

function createExtrusionSheetStyles() {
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
      font: { bold: true, sz: 14 },
      alignment,
    },
    headerStyle: {
      font: { bold: true },
      fill: { fgColor: { rgb: 'E0E0E0' } },
      alignment,
      border,
    },
    dataStyle: {
      alignment,
      border,
    },
  }
}

function formatValue(value: unknown): string {
  if (value === null || value === undefined) {
    return ''
  }
  return String(value)
}

function toNumericCellValue(value: unknown, decimals?: number): number | '' {
  if (value === null || value === undefined || value === '') {
    return ''
  }
  const num = Number(value)
  if (!Number.isFinite(num)) {
    return ''
  }
  return decimals !== undefined ? Number(num.toFixed(decimals)) : num
}

function getColumnNumberFormat(col: number): string | undefined {
  if (FOUR_DECIMAL_COLUMNS.has(col)) {
    return '0.0000'
  }
  if (TWO_DECIMAL_COLUMNS.has(col)) {
    return '0.00'
  }
  if (INTEGER_COLUMNS.has(col)) {
    return '0'
  }
  return undefined
}

function applyWorksheetStyles(
  worksheet: XLSX.WorkSheet,
  rowCount: number,
  colCount: number,
  styles: ReturnType<typeof createExtrusionSheetStyles>,
) {
  for (let col = 0; col < colCount; col += 1) {
    const headerRef = `${EXTRUSION_COL_LETTERS[col]}2`
    if (worksheet[headerRef]) {
      worksheet[headerRef].s = styles.headerStyle
    }
  }

  for (let row = 2; row < rowCount; row += 1) {
    const rowSuffix = row + 1
    for (let col = 0; col < colCount; col += 1) {
      const cellRef = `${EXTRUSION_COL_LETTERS[col]}${rowSuffix}`
      const cell = worksheet[cellRef]
      if (!cell) {
        continue
      }

      const numFmt = typeof cell.v === 'number' ? getColumnNumberFormat(col) : undefined
      if (numFmt) {
        cell.z = numFmt
        cell.s = withStyleNumberFormat(styles.dataStyle, numFmt)
      }
      else {
        cell.s = styles.dataStyle
      }
    }
  }
}

export function getExtrusionProductionDailyReportExportFilename(): string {
  return `挤压生产日报表_${formatLocalDateYmd()}.xlsx`
}

export function createExtrusionProductionDailyReportWorkbook(
  rows: ExtrusionProductionDailyReportRow[],
): XLSX.WorkBook {
  const dataRows = rows.map(row => [
    row.productionDate,
    row.shift,
    row.shiftLeaderName,
    row.machineName,
    row.unifiedDeviceNo,
    row.projectNo,
    formatValue(row.productModel),
    formatValue(row.customer),
    formatValue(row.customerModel),
    formatValue(row.materialName),
    toNumericCellValue(row.orderLengthMm, 0),
    toNumericCellValue(row.theoreticalUnitWeightKgPerMeter, 4),
    formatValue(row.dieNo),
    toNumericCellValue(row.billetQuantity, 0),
    toNumericCellValue(row.billetInputWeightKg, 2),
    toNumericCellValue(row.actualOutputLengthMm, 0),
    toNumericCellValue(row.actualUnitWeightKg, 4),
    toNumericCellValue(row.actualQuantity, 0),
    toNumericCellValue(row.theoreticalOutputCount, 0),
    toNumericCellValue(row.theoreticalOutputWeightKg, 2),
    toNumericCellValue(row.actualOutputWeightKg, 2),
    toNumericCellValue(row.scrapWeightKg, 2),
    toNumericCellValue(row.tailingWeightKg, 2),
    toNumericCellValue(row.materialYield, 2),
    formatValue(row.remark),
    row.isAudited ? '已审核' : '待审核',
  ])

  const worksheetData = [
    [SHEET_TITLE, ...EXPORT_HEADERS.slice(1).map(() => '')],
    [...EXPORT_HEADERS],
    ...dataRows,
  ]

  const workbook = XLSX.utils.book_new()
  const worksheet = XLSX.utils.aoa_to_sheet(worksheetData)

  worksheet['!merges'] = [
    {
      s: { r: 0, c: 0 },
      e: { r: 0, c: EXPORT_HEADERS.length - 1 },
    },
  ]

  worksheet['!cols'] = EXPORT_COLUMN_WIDTHS.map(w => ({ wch: w }))

  const styles = createExtrusionSheetStyles()
  applyWorksheetStyles(worksheet, worksheetData.length, EXPORT_HEADERS.length, styles)

  if (worksheet.A1) {
    worksheet.A1.s = styles.titleStyle
  }

  XLSX.utils.book_append_sheet(workbook, worksheet, SHEET_TITLE)
  return workbook
}

export function exportExtrusionProductionDailyReportToExcel(
  rows: ExtrusionProductionDailyReportRow[],
): void {
  const workbook = createExtrusionProductionDailyReportWorkbook(rows)
  XLSX.writeFile(
    workbook,
    getExtrusionProductionDailyReportExportFilename(),
    EXCEL_WRITE_OPTIONS,
  )
}
