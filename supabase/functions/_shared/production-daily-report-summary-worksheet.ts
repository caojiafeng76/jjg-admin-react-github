import XLSX from 'npm:xlsx-js-style@1.2.0'
import { collectProductionDailyReportRowAbnormalDisplays } from './production-daily-report-abnormal-display.ts'
import {
  centerAllCells,
  roundToTwoDecimals,
  setRowHeight,
} from './production-daily-report-excel-style.ts'

export const PRODUCTION_DAILY_REPORT_SUMMARY_SHEET_NAME = '汇总表'

interface ProductionDailyReportSummaryRow {
  key: string
  orderDate: string
  productModel: string
  incomingQualifiedCount: number
  qualifiedCount: number
  defectCount: number
  rawMaterialDefectCount: number
  processingDefectCount: number
  outsourceDefectCount: number
  outsourceDefectReason: string
  outsourceUnit: string
  setupDefectCount: number
  setupResponsible: string
  rawMaterialDefectWeightKg: number
  processingDefectWeightKg: number
  outsourceDefectWeightKg: number
  setupDefectWeightKg: number
  remark: string
}

const SUMMARY_TITLE_FALLBACK = '精加工车间日报表汇总明细'
const QUALIFIED_RATE_SUMMARY_ROW_INDEX = 12
const WEIGHT_SUMMARY_ROW_INDEXES = [13, 14, 15, 16] as const

const SUMMARY_HEADERS = [
  '序号',
  '汇总项目',
  '汇总结果',
  '异常显示说明',
  '备注',
] as const

function createSummaryWorksheetStyles() {
  const borderSide = {
    style: 'thin',
    color: { rgb: 'B7C9D6' },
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
    wrapText: true,
  }
  const bodyStyle = {
    font: { name: '宋体', sz: 11 },
    alignment,
    border,
  }

  return {
    titleStyle: {
      font: { bold: true, name: '宋体', sz: 14 },
      alignment: { horizontal: 'center', vertical: 'center' },
    },
    headerStyle: {
      font: { bold: true, name: '宋体', sz: 11 },
      alignment,
      fill: { fgColor: { rgb: 'D9EAF7' } },
      border,
    },
    bodyStyle,
    bodyPercentStyle: {
      ...bodyStyle,
      numFmt: '0.00%',
    },
    bodyTwoDecimalStyle: {
      ...bodyStyle,
      numFmt: '0.00',
    },
  }
}

function formatSummaryTitleFromDates(dates: Set<string>): string {
  if (dates.size !== 1) {
    return SUMMARY_TITLE_FALLBACK
  }

  const [orderDate] = Array.from(dates)
  const dateParts = /^\d{4}-(\d{1,2})-(\d{1,2})$/.exec(orderDate)

  if (!dateParts) {
    return SUMMARY_TITLE_FALLBACK
  }

  return `精加工车间${Number(dateParts[1])}月${Number(dateParts[2])}日日报表汇总明细`
}

function addNormalizedText(set: Set<string>, rawValue: string): void {
  const value = rawValue.trim()
  if (value && value !== '-') {
    set.add(value)
  }
}

function joinSetText(set: Set<string>): string {
  return Array.from(set).join('、') || '-'
}

function toScaledWeight(value: number | null | undefined): number {
  const numeric = Number(value || 0)
  return Number.isFinite(numeric) ? Math.round(numeric * 1000) : 0
}

function buildSummaryWorksheetData(rows: ProductionDailyReportSummaryRow[]) {
  const dates = new Set<string>()
  const outsourceUnits = new Set<string>()
  const setupResponsibles = new Set<string>()
  const remarks = new Set<string>()
  const rawMaterialAbnormal = new Set<string>()
  const processingAbnormal = new Set<string>()
  const outsourceAbnormal = new Set<string>()

  let incomingQualifiedCount = 0
  let qualifiedCount = 0
  let defectCount = 0
  let rawMaterialDefectCount = 0
  let processingDefectCount = 0
  let outsourceDefectCount = 0
  let setupDefectCount = 0
  let rawMaterialDefectWeightScaled = 0
  let processingDefectWeightScaled = 0
  let outsourceDefectWeightScaled = 0
  let setupDefectWeightScaled = 0

  for (const row of rows) {
    if (row.orderDate) {
      dates.add(row.orderDate)
    }

    incomingQualifiedCount += Number(row.incomingQualifiedCount || 0)
    qualifiedCount += Number(row.qualifiedCount || 0)
    defectCount += Number(row.defectCount || 0)
    rawMaterialDefectCount += Number(row.rawMaterialDefectCount || 0)
    processingDefectCount += Number(row.processingDefectCount || 0)
    outsourceDefectCount += Number(row.outsourceDefectCount || 0)
    setupDefectCount += Number(row.setupDefectCount || 0)

    rawMaterialDefectWeightScaled += toScaledWeight(row.rawMaterialDefectWeightKg)
    processingDefectWeightScaled += toScaledWeight(row.processingDefectWeightKg)
    outsourceDefectWeightScaled += toScaledWeight(row.outsourceDefectWeightKg)
    setupDefectWeightScaled += toScaledWeight(row.setupDefectWeightKg)

    addNormalizedText(outsourceUnits, row.outsourceUnit)
    addNormalizedText(setupResponsibles, row.setupResponsible)
    addNormalizedText(remarks, row.remark)

    collectProductionDailyReportRowAbnormalDisplays(row, {
      rawMaterialDefect: rawMaterialAbnormal,
      processingDefect: processingAbnormal,
      outsourceDefect: outsourceAbnormal,
    })
  }

  const qualifiedRate
    = incomingQualifiedCount > 0 ? qualifiedCount / incomingQualifiedCount : 0
  const outsourceReasonText = Array.from(outsourceAbnormal).join('、') || '-'

  const summaryRows = [
    ['来料合格数', incomingQualifiedCount, ''],
    ['成品合格数', qualifiedCount, ''],
    ['不良数量', defectCount, ''],
    ['原料不良', rawMaterialDefectCount, Array.from(rawMaterialAbnormal).join('、')],
    ['加工不良', processingDefectCount, Array.from(processingAbnormal).join('、')],
    ['外协不良数', outsourceDefectCount, Array.from(outsourceAbnormal).join('、')],
    ['外协不良原因', outsourceReasonText, ''],
    ['外协单位', joinSetText(outsourceUnits), ''],
    ['调机不良', setupDefectCount, ''],
    ['调机负责人', joinSetText(setupResponsibles), ''],
    ['合格率', qualifiedRate, ''],
    ['原料不良重量kg', roundToTwoDecimals(rawMaterialDefectWeightScaled / 1000), ''],
    ['加工不良重量kg', roundToTwoDecimals(processingDefectWeightScaled / 1000), ''],
    ['外协不良重量kg', roundToTwoDecimals(outsourceDefectWeightScaled / 1000), ''],
    ['调机不良重量kg', roundToTwoDecimals(setupDefectWeightScaled / 1000), ''],
    ['备注', joinSetText(remarks), ''],
  ] as const

  return [
    [formatSummaryTitleFromDates(dates), '', '', '', ''],
    [...SUMMARY_HEADERS],
    ...summaryRows.map(([label, value, abnormalDisplay], index) => [
      index + 1,
      label,
      value,
      abnormalDisplay,
      '',
    ]),
  ]
}

function styleSummaryWorksheet(
  worksheet: XLSX.WorkSheet,
  worksheetData: ReturnType<typeof buildSummaryWorksheetData>,
) {
  worksheet['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 4 } }]
  worksheet['!cols'] = [
    { wch: 8, wpx: 76 },
    { wch: 22, wpx: 188 },
    { wch: 32, wpx: 268 },
    { wch: 18, wpx: 156 },
    { wch: 18, wpx: 156 },
  ]
  centerAllCells(worksheet, worksheetData)
  setRowHeight(worksheet, 22, worksheetData.length)

  const styles = createSummaryWorksheetStyles()
  const titleCellRef = XLSX.utils.encode_cell({ r: 0, c: 0 })
  if (worksheet[titleCellRef]) {
    worksheet[titleCellRef].s = styles.titleStyle
  }

  for (let column = 0; column < SUMMARY_HEADERS.length; column += 1) {
    const headerRef = XLSX.utils.encode_cell({ r: 1, c: column })
    if (worksheet[headerRef]) {
      worksheet[headerRef].s = styles.headerStyle
    }
  }

  for (let row = 2; row < worksheetData.length; row += 1) {
    for (let column = 0; column < SUMMARY_HEADERS.length; column += 1) {
      const cellRef = XLSX.utils.encode_cell({ r: row, c: column })
      if (worksheet[cellRef]) {
        worksheet[cellRef].s = styles.bodyStyle
      }
    }
  }

  const qualifiedRateCellRef = XLSX.utils.encode_cell({
    r: QUALIFIED_RATE_SUMMARY_ROW_INDEX,
    c: 2,
  })
  if (worksheet[qualifiedRateCellRef]) {
    worksheet[qualifiedRateCellRef].z = '0.00%'
    worksheet[qualifiedRateCellRef].s = styles.bodyPercentStyle
  }

  for (const rowIndex of WEIGHT_SUMMARY_ROW_INDEXES) {
    const weightCellRef = XLSX.utils.encode_cell({ r: rowIndex, c: 2 })
    if (worksheet[weightCellRef]) {
      worksheet[weightCellRef].z = '0.00'
      worksheet[weightCellRef].s = styles.bodyTwoDecimalStyle
    }
  }

  worksheet['!rows'] ||= []
  worksheet['!rows'][0] = { hpt: 28, hpx: 28 }
}

export function buildProductionDailyReportSummaryWorksheet(
  rows: ProductionDailyReportSummaryRow[],
) {
  const worksheetData = buildSummaryWorksheetData(rows)
  const worksheet = XLSX.utils.aoa_to_sheet(worksheetData)

  styleSummaryWorksheet(worksheet, worksheetData)

  return worksheet
}
