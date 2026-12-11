import type {
  MaterialTransferOrderProgress,
  MaterialTransferWithEmployee,
} from '@/services/apiMaterialTransfers'

import * as XLSX from 'xlsx-js-style'
import {
  applyCellNumberFormat,
  applyRegisterSheetStyles,
  EXCEL_WRITE_OPTIONS,
  formatLocalDateYmd,
} from '@/utils/excelStyleUtils'
import { formatDateTime as formatSharedDateTime } from '@/utils/format'
import {
  buildMaterialTransferSummaryWorksheet,
  MATERIAL_TRANSFER_SUMMARY_SHEET_NAME,
} from './materialTransferSummaryWorksheet'

const SHEET_TITLE = '精加工车间物料转移登记表'

const EXPORT_HEADERS = [
  '创建时间',
  '项目号',
  '客户',
  '型号',
  '长度(mm)',
  '客户型号',
  '转移数量',
  '操作人',
  '接收车间',
  '接收人',
  '当班负责人',
  '检验人',
  '数据上传',
  '审核状态',
  '审核时间',
  '备注',
  '订单进度',
  '订单状态',
  '表面处理',
  '颜色',
] as const

const EXPORT_COLUMN_WIDTHS = [
  20,
  14,
  18,
  9,
  10,
  28,
  10,
  14,
  12,
  8,
  12,
  8,
  9,
  10,
  18,
  16,
  12,
  10,
  14,
  14,
]
const TRANSFER_QUANTITY_COLUMN_INDEX = EXPORT_HEADERS.indexOf('转移数量')
const TRANSFER_QUANTITY_TOTAL_LABEL_COLUMN_INDEX
  = TRANSFER_QUANTITY_COLUMN_INDEX - 1

function formatDateTime(value: string | null | undefined) {
  return formatSharedDateTime(value, { withSeconds: true, fallback: '' })
}

function formatOrderProgressCell(
  progress: MaterialTransferOrderProgress | undefined,
): string {
  if (!progress || progress.completionRate == null) {
    return ''
  }
  return `${progress.completionRate.toFixed(1)}%`
}

function formatOrderStatusCell(
  progress: MaterialTransferOrderProgress | undefined,
): string {
  if (!progress || progress.orderQuantity == null) {
    return ''
  }
  return progress.isCompleted ? '完工' : '未完工'
}

function applyTransferQuantityTotalFormula(
  worksheet: XLSX.WorkSheet,
  recordCount: number,
): void {
  const totalRowNumber = recordCount + 3
  const transferQuantityColumn = XLSX.utils.encode_col(
    TRANSFER_QUANTITY_COLUMN_INDEX,
  )
  const totalCellRef = `${transferQuantityColumn}${totalRowNumber}`
  const firstDataRowNumber = 3
  const lastDataRowNumber = recordCount + 2

  if (!worksheet[totalCellRef]) {
    return
  }

  worksheet[totalCellRef] = {
    ...worksheet[totalCellRef],
    t: 'n',
    f:
      recordCount > 0
        ? `SUM(${transferQuantityColumn}${firstDataRowNumber}:${transferQuantityColumn}${lastDataRowNumber})`
        : undefined,
    z: '0',
  }
  applyCellNumberFormat(worksheet[totalCellRef], '0')
}

export function createMaterialTransfersWorkbook(
  records: MaterialTransferWithEmployee[],
  orderProgressMap: Map<string, MaterialTransferOrderProgress> = new Map(),
): XLSX.WorkBook {
  let transferQuantityTotal = 0
  const rows = records.map((record) => {
    transferQuantityTotal += Number(record.transfer_quantity || 0)
    const projectKey = record.project_no?.trim()
    const progress = projectKey ? orderProgressMap.get(projectKey) : undefined
    return [
      formatDateTime(record.created_at),
      record.project_no,
      record.customer || '',
      record.product_model || '',
      record.length_mm ?? '',
      record.customer_model || '',
      record.transfer_quantity,
      record.operator_names.join('、'),
      record.target_workshop,
      record.recipient_name,
      record.shift_leader_name || '',
      record.inspector_name || '',
      record.uploaded_by_name || '',
      record.is_audited ? '已审核' : '待审核',
      formatDateTime(record.audited_at),
      record.remark || '',
      formatOrderProgressCell(progress),
      formatOrderStatusCell(progress),
      record.product_category || '',
      record.color_name || '',
    ]
  })
  const totalRow = EXPORT_HEADERS.map(() => '') as Array<string | number>
  totalRow[TRANSFER_QUANTITY_TOTAL_LABEL_COLUMN_INDEX] = '合计'
  totalRow[TRANSFER_QUANTITY_COLUMN_INDEX] = transferQuantityTotal

  const worksheetData = [
    [SHEET_TITLE, ...EXPORT_HEADERS.slice(1).map(() => '')],
    EXPORT_HEADERS as unknown as Array<string | number>,
    ...rows,
    totalRow,
  ]
  const workbook = XLSX.utils.book_new()
  const worksheet = XLSX.utils.aoa_to_sheet(worksheetData)

  worksheet['!merges'] = [
    {
      s: { r: 0, c: 0 },
      e: { r: 0, c: EXPORT_HEADERS.length - 1 },
    },
  ]

  applyRegisterSheetStyles(worksheet, worksheetData, {
    columnWidths: EXPORT_COLUMN_WIDTHS,
  })
  applyTransferQuantityTotalFormula(worksheet, records.length)

  XLSX.utils.book_append_sheet(workbook, worksheet, '物料转移单')
  XLSX.utils.book_append_sheet(
    workbook,
    buildMaterialTransferSummaryWorksheet(records, orderProgressMap),
    MATERIAL_TRANSFER_SUMMARY_SHEET_NAME,
  )

  return workbook
}

export function getMaterialTransfersExportFilename(): string {
  return `物料转移单_${formatLocalDateYmd()}.xlsx`
}

export function buildMaterialTransfersExcelBuffer(
  records: MaterialTransferWithEmployee[],
  orderProgressEntries?: Array<[string, MaterialTransferOrderProgress]>,
): ArrayBuffer {
  const orderProgressMap = orderProgressEntries
    ? new Map<string, MaterialTransferOrderProgress>(orderProgressEntries)
    : new Map<string, MaterialTransferOrderProgress>()
  const workbook = createMaterialTransfersWorkbook(records, orderProgressMap)

  return XLSX.write(workbook, {
    ...EXCEL_WRITE_OPTIONS,
    bookType: 'xlsx',
    type: 'array',
  }) as ArrayBuffer
}
