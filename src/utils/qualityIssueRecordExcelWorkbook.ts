import type {
  QualityIssueAuditStatus,
  QualityIssueRecord,
} from '@/services/apiQualityIssueRecords'
import dayjs from 'dayjs'

import * as XLSX from 'xlsx-js-style'
import {
  applyRegisterSheetStyles,
  EXCEL_WRITE_OPTIONS,
  formatLocalTimestampForFilename,
} from '@/utils/excelStyleUtils'
import { formatNumber } from '@/utils/format'

const SHEET_TITLE = '质量问题记录单'

const AUDIT_STATUS_LABELS: Record<QualityIssueAuditStatus, string> = {
  approved: '已审核',
  pending: '待审核',
  rejected: '已驳回',
}

const EXPORT_HEADERS = [
  '序号',
  '审核状态',
  '生产日期',
  '上报人',
  '项目号',
  '客户',
  '型号',
  '长度(mm)',
  '客户型号',
  '订单数量',
  '加工数量',
  '合格数量',
  '不良数量',
  '不良率(%)',
  '质量问题',
  '造成原因',
  '不良品处理结果',
  '问题类型',
  '责任处理结果',
  '操作人',
  '当班负责人',
  '检验人',
  '备注',
  '更新时间',
] as const

const EXPORT_COLUMN_WIDTHS = [
  8,
  10,
  12,
  12,
  14,
  16,
  14,
  10,
  18,
  10,
  10,
  10,
  10,
  10,
  26,
  22,
  22,
  12,
  22,
  12,
  12,
  10,
  18,
  20,
]

function resolveReporterName(record: QualityIssueRecord) {
  const reporter = Array.isArray(record.reporter)
    ? record.reporter[0]
    : record.reporter

  return reporter?.name || '-'
}

function resolveOperatorName(record: QualityIssueRecord) {
  const operator = Array.isArray(record.operator)
    ? record.operator[0]
    : record.operator

  return operator?.name || record.operator_name || '-'
}

function formatDate(value: string | null | undefined) {
  return value ? dayjs(value).format('YYYY-MM-DD') : ''
}

function formatDateTime(value: string | null | undefined) {
  return value ? dayjs(value).format('YYYY-MM-DD HH:mm:ss') : ''
}

export function createQualityIssueRecordsWorkbook(
  records: QualityIssueRecord[],
): XLSX.WorkBook {
  const rows = records.map((record, index) => [
    index + 1,
    AUDIT_STATUS_LABELS[record.audit_status] || record.audit_status,
    formatDate(record.production_date),
    resolveReporterName(record),
    record.project_no,
    record.customer || '',
    record.product_model || '',
    formatNumber(record.length_mm),
    record.customer_model || '',
    formatNumber(record.order_quantity),
    record.processed_quantity,
    record.qualified_quantity,
    record.defective_quantity,
    formatNumber(record.defect_rate, 2),
    record.quality_issue,
    record.cause,
    record.defective_handling_result,
    record.issue_type,
    record.responsibility_handling_result,
    resolveOperatorName(record),
    record.shift_leader_name,
    record.inspector_name,
    record.remark || '',
    formatDateTime(record.updated_at),
  ])

  const worksheetData = [
    [SHEET_TITLE, ...EXPORT_HEADERS.slice(1).map(() => '')],
    EXPORT_HEADERS as unknown as Array<string | number>,
    ...rows,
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

  XLSX.utils.book_append_sheet(workbook, worksheet, '质量问题记录')
  return workbook
}

export function getQualityIssueRecordsExportFilename(recordCount: number) {
  return `质量问题记录_${recordCount}条_${formatLocalTimestampForFilename()}.xlsx`
}

export function buildQualityIssueRecordsExcelBuffer(
  records: QualityIssueRecord[],
): ArrayBuffer {
  const workbook = createQualityIssueRecordsWorkbook(records)
  return XLSX.write(workbook, {
    ...EXCEL_WRITE_OPTIONS,
    type: 'array',
    bookType: 'xlsx',
  }) as ArrayBuffer
}
