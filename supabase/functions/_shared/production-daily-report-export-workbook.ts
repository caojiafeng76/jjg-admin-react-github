import XLSX from 'npm:xlsx-js-style@1.2.0'
import {
  applyCellNumberFormat,
  autoFitColumnWidths,
  centerAllCells,
  formatChinaDateYmd,
  getColumnLetter,
  setRowHeight,
  withStyleNumberFormat,
} from './production-daily-report-excel-style.ts'
import {
  buildProductionDailyReportSummaryWorksheet,
  PRODUCTION_DAILY_REPORT_SUMMARY_SHEET_NAME,
} from './production-daily-report-summary-worksheet.ts'

export interface ProductionDailyReportExportRow {
  key: string
  orderDate: string
  dataCategory: 'A' | 'B'
  projectNo: string
  productModel: string
  customerModel: string
  incomingQualifiedCount: number
  lengthMm: number | null
  operation: string
  qualifiedCount: number
  defectCount: number
  workHours: number
  employeeName: string
  rawMaterialDefectCount: number
  processingDefectCount: number
  outsourceDefectCount: number
  outsourceDefectReason: string
  outsourceUnit: string
  setupDefectCount: number
  setupResponsible: string
  qualifiedRate: number
  rawMaterialDefectWeightKg: number
  processingDefectWeightKg: number
  outsourceDefectWeightKg: number
  setupDefectWeightKg: number
  remark: string
}

const EXCEL_WRITE_OPTIONS = {
  cellStyles: true,
}

const WORK_HOURS_COLUMN_INDEX = 1
const INCOMING_QUALIFIED_COUNT_COLUMN_INDEX = 8
const QUALIFIED_COUNT_COLUMN_INDEX = 9
const DEFECT_COUNT_COLUMN_INDEX = 10
const RAW_MATERIAL_DEFECT_COUNT_COLUMN_INDEX = 11
const PROCESSING_DEFECT_COUNT_COLUMN_INDEX = 12
const OUTSOURCE_DEFECT_COUNT_COLUMN_INDEX = 13
const SETUP_DEFECT_COUNT_COLUMN_INDEX = 16
const QUALIFIED_RATE_COLUMN_INDEX = 18
const RAW_MATERIAL_DEFECT_WEIGHT_COLUMN_INDEX = 19
const PROCESSING_DEFECT_WEIGHT_COLUMN_INDEX = 20
const OUTSOURCE_DEFECT_WEIGHT_COLUMN_INDEX = 21
const SETUP_DEFECT_WEIGHT_COLUMN_INDEX = 22

const REPORT_HEADERS = [
  '日期',
  '工时',
  '数据类别',
  '项目号',
  '产品型号',
  '客户型号',
  '长度',
  '工序',
  '来料合格数',
  '成品合格数',
  '不良数量',
  '原料不良',
  '加工不良',
  '外协不良数',
  '外协不良原因',
  '外协单位',
  '调机不良',
  '调机负责人',
  '合格率',
  '原料不良重量kg',
  '加工不良重量kg',
  '外协不良重量kg',
  '调机不良重量kg',
  '操作人',
  '备注',
] as const

const REPORT_TITLE = '精加工车间日产量汇总'

const TITLE_STYLE = Object.freeze({
  font: Object.freeze({ bold: true, name: '宋体', sz: 14 }),
  alignment: Object.freeze({ horizontal: 'center', vertical: 'center' }),
  fill: Object.freeze({ fgColor: Object.freeze({ rgb: 'FFFFFF' }) }),
})

const HEADER_BORDER_SIDE = Object.freeze({
  style: 'thin',
  color: Object.freeze({ rgb: 'B7C9D6' }),
})

const HEADER_STYLE = Object.freeze({
  font: Object.freeze({ bold: true, name: '宋体', sz: 11 }),
  alignment: Object.freeze({ horizontal: 'center', vertical: 'center' }),
  fill: Object.freeze({ fgColor: Object.freeze({ rgb: 'D9EAF7' }) }),
  border: Object.freeze({
    top: HEADER_BORDER_SIDE,
    bottom: HEADER_BORDER_SIDE,
    left: HEADER_BORDER_SIDE,
    right: HEADER_BORDER_SIDE,
  }),
})

const SUMMARY_BORDER_SIDE = Object.freeze({
  style: 'thin',
  color: Object.freeze({ rgb: 'D6B656' }),
})

const SUMMARY_ROW_STYLE = Object.freeze({
  font: Object.freeze({ bold: true, name: '宋体', sz: 11 }),
  alignment: Object.freeze({ horizontal: 'center', vertical: 'center' }),
  fill: Object.freeze({ fgColor: Object.freeze({ rgb: 'FFF2CC' }) }),
  border: Object.freeze({
    top: SUMMARY_BORDER_SIDE,
    bottom: SUMMARY_BORDER_SIDE,
    left: SUMMARY_BORDER_SIDE,
    right: SUMMARY_BORDER_SIDE,
  }),
})

const WEIGHT_COLUMN_INDEXES = [
  RAW_MATERIAL_DEFECT_WEIGHT_COLUMN_INDEX,
  PROCESSING_DEFECT_WEIGHT_COLUMN_INDEX,
  OUTSOURCE_DEFECT_WEIGHT_COLUMN_INDEX,
  SETUP_DEFECT_WEIGHT_COLUMN_INDEX,
] as const

const TWO_DECIMAL_SUMMARY_COLUMNS = new Set<number>([
  WORK_HOURS_COLUMN_INDEX,
  ...WEIGHT_COLUMN_INDEXES,
])

function buildWorksheetData(rows: ProductionDailyReportExportRow[]) {
  return [
    [REPORT_TITLE, ...REPORT_HEADERS.slice(1).map(() => '')],
    [...REPORT_HEADERS],
    ...rows.map(row => [
      row.orderDate,
      row.workHours,
      row.dataCategory,
      row.projectNo,
      row.productModel,
      row.customerModel,
      row.lengthMm ?? '',
      row.operation,
      row.incomingQualifiedCount,
      row.qualifiedCount,
      row.defectCount,
      row.rawMaterialDefectCount,
      row.processingDefectCount,
      row.outsourceDefectCount,
      row.outsourceDefectReason,
      row.outsourceUnit,
      row.setupDefectCount,
      row.setupResponsible,
      row.qualifiedRate,
      row.rawMaterialDefectWeightKg,
      row.processingDefectWeightKg,
      row.outsourceDefectWeightKg,
      row.setupDefectWeightKg,
      row.employeeName,
      row.remark,
    ]),
  ]
}

function createProductionDailyReportWorkbook(
  rows: ProductionDailyReportExportRow[],
) {
  const worksheetData = buildWorksheetData(rows)
  const firstDataRow = 3
  const lastDataRow = rows.length + 2
  const summaryRowIndex = worksheetData.length + 1
  const hasDataRows = rows.length > 0
  const numericColumnIndexSet = new Set<number>([
    WORK_HOURS_COLUMN_INDEX,
    INCOMING_QUALIFIED_COUNT_COLUMN_INDEX,
    QUALIFIED_COUNT_COLUMN_INDEX,
    DEFECT_COUNT_COLUMN_INDEX,
    RAW_MATERIAL_DEFECT_COUNT_COLUMN_INDEX,
    PROCESSING_DEFECT_COUNT_COLUMN_INDEX,
    OUTSOURCE_DEFECT_COUNT_COLUMN_INDEX,
    SETUP_DEFECT_COUNT_COLUMN_INDEX,
    ...WEIGHT_COLUMN_INDEXES,
  ])
  const numericColumnIndexes = Array.from(numericColumnIndexSet)
  const summaryRow = REPORT_HEADERS.map((_header, columnIndex) =>
    columnIndex === 0 ? '汇总' : '',
  )

  worksheetData.push(summaryRow)

  const workbook = XLSX.utils.book_new()
  const worksheet = XLSX.utils.aoa_to_sheet(worksheetData)

  worksheet['!merges'] = [
    {
      s: { r: 0, c: 0 },
      e: { r: 0, c: REPORT_HEADERS.length - 1 },
    },
  ]

  numericColumnIndexes.forEach((columnIndex) => {
    const columnLetter = getColumnLetter(columnIndex)
    const cellRef = XLSX.utils.encode_cell({
      r: summaryRowIndex - 1,
      c: columnIndex,
    })
    const numFmt = TWO_DECIMAL_SUMMARY_COLUMNS.has(columnIndex) ? '0.00' : '0'

    worksheet[cellRef] = hasDataRows
      ? {
          t: 'n',
          f: `SUM(${columnLetter}${firstDataRow}:${columnLetter}${lastDataRow})`,
          z: numFmt,
          s: worksheet[cellRef]?.s,
        }
      : {
          t: 'n',
          v: 0,
          z: numFmt,
          s: worksheet[cellRef]?.s,
        }
  })

  const qualifiedRateCellRef = XLSX.utils.encode_cell({
    r: summaryRowIndex - 1,
    c: QUALIFIED_RATE_COLUMN_INDEX,
  })
  const incomingQualifiedCountColumnLetter = getColumnLetter(
    INCOMING_QUALIFIED_COUNT_COLUMN_INDEX,
  )
  const qualifiedCountColumnLetter = getColumnLetter(
    QUALIFIED_COUNT_COLUMN_INDEX,
  )

  worksheet[qualifiedRateCellRef] = hasDataRows
    ? {
        t: 'n',
        f: `IFERROR(${qualifiedCountColumnLetter}${summaryRowIndex}/${incomingQualifiedCountColumnLetter}${summaryRowIndex},0)`,
        z: '0.00%',
        s: worksheet[qualifiedRateCellRef]?.s,
      }
    : {
        t: 'n',
        v: 0,
        z: '0.00%',
        s: worksheet[qualifiedRateCellRef]?.s,
      }

  autoFitColumnWidths(worksheet, worksheetData)
  centerAllCells(worksheet, worksheetData)
  setRowHeight(worksheet, 22, worksheetData.length)

  const range = XLSX.utils.decode_range(worksheet['!ref'] || 'A1')
  const titleCellRef = XLSX.utils.encode_cell({ r: 0, c: 0 })

  if (worksheet[titleCellRef]) {
    worksheet[titleCellRef].s = TITLE_STYLE
  }

  for (let column = range.s.c; column <= range.e.c; column += 1) {
    const headerRef = XLSX.utils.encode_cell({ r: 1, c: column })
    if (worksheet[headerRef]) {
      worksheet[headerRef].s = HEADER_STYLE
    }

    const summaryRef = XLSX.utils.encode_cell({
      r: summaryRowIndex - 1,
      c: column,
    })
    if (worksheet[summaryRef]) {
      if (column === QUALIFIED_RATE_COLUMN_INDEX) {
        worksheet[summaryRef].s = withStyleNumberFormat(SUMMARY_ROW_STYLE, '0.00%')
      }
      else if (TWO_DECIMAL_SUMMARY_COLUMNS.has(column)) {
        worksheet[summaryRef].s = withStyleNumberFormat(SUMMARY_ROW_STYLE, '0.00')
      }
      else if (numericColumnIndexSet.has(column)) {
        worksheet[summaryRef].s = withStyleNumberFormat(SUMMARY_ROW_STYLE, '0')
      }
      else {
        worksheet[summaryRef].s = SUMMARY_ROW_STYLE
      }
    }
  }

  for (let rowIndex = 2; rowIndex < summaryRowIndex - 1; rowIndex += 1) {
    const rateCellRef = XLSX.utils.encode_cell({
      r: rowIndex,
      c: QUALIFIED_RATE_COLUMN_INDEX,
    })
    applyCellNumberFormat(worksheet[rateCellRef], '0.00%')

    for (const weightCol of WEIGHT_COLUMN_INDEXES) {
      const weightCellRef = XLSX.utils.encode_cell({ r: rowIndex, c: weightCol })
      applyCellNumberFormat(worksheet[weightCellRef], '0.00')
    }
  }

  worksheet['!rows'] ||= []
  worksheet['!rows'][0] = { hpt: 28, hpx: 28 }
  worksheet['!freeze'] = { xSplit: 0, ySplit: 2 }
  ;(
    workbook as XLSX.WorkBook & { Workbook?: Record<string, unknown> }
  ).Workbook = {
    CalcPr: {
      calcMode: 'auto',
      fullCalcOnLoad: '1',
      forceFullCalc: '1',
    },
  }

  XLSX.utils.book_append_sheet(workbook, worksheet, '生产日报表')
  XLSX.utils.book_append_sheet(
    workbook,
    buildProductionDailyReportSummaryWorksheet(rows),
    PRODUCTION_DAILY_REPORT_SUMMARY_SHEET_NAME,
  )

  return workbook
}

export function getProductionDailyReportExportFilename() {
  return `生产日报表_${formatChinaDateYmd()}.xlsx`
}

export function buildProductionDailyReportExcelBuffer(
  rows: ProductionDailyReportExportRow[],
) {
  const workbook = createProductionDailyReportWorkbook(rows)

  return XLSX.write(workbook, {
    ...EXCEL_WRITE_OPTIONS,
    bookType: 'xlsx',
    type: 'array',
  }) as ArrayBuffer
}
