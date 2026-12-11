import type {
  MaterialTransferOrderProgress,
  MaterialTransferWithEmployee,
} from '@/services/apiMaterialTransfers'

import * as XLSX from 'xlsx-js-style'
import { applyRegisterSheetStyles } from '@/utils/excelStyleUtils'
import { formatDateTime as formatSharedDateTime } from '@/utils/format'

export const MATERIAL_TRANSFER_SUMMARY_SHEET_NAME = '汇总表'

const SUMMARY_TITLE_FALLBACK = '精加工车间订单物料转移、进度、状态汇总表'
const SUMMARY_HEADERS = [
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
] as const

const SUMMARY_COLUMN_WIDTHS = [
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
]

interface MaterialTransferSummaryAccumulator {
  representative: MaterialTransferWithEmployee
  createdTimes: Set<string>
  transferQuantitySum: number
  operatorNames: Set<string>
  recipientNames: Set<string>
  shiftLeaderNames: Set<string>
  inspectorNames: Set<string>
  uploadedByNames: Set<string>
  auditStatuses: Set<string>
  auditedTimes: Set<string>
  remarks: Set<string>
}

function formatDateTime(value: string | null | undefined): string {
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

function addTrimmedValue(set: Set<string>, value: string | null | undefined) {
  const normalized = value?.trim()
  if (normalized) {
    set.add(normalized)
  }
}

function joinSetValues(set: Set<string>): string {
  return set.size > 0 ? Array.from(set).join('、') : ''
}

function getSummaryKey(record: MaterialTransferWithEmployee): string {
  return [
    record.project_no.trim(),
    record.customer?.trim() || '',
    record.product_model?.trim() || '',
    String(record.length_mm ?? ''),
    record.customer_model?.trim() || '',
    record.target_workshop.trim(),
  ].join('\u001F')
}

function formatSummaryTitleFromDates(dates: Set<string>): string {
  if (dates.size !== 1) {
    return SUMMARY_TITLE_FALLBACK
  }

  const [date] = Array.from(dates)
  const dateParts = /^\d{4}-(\d{2})-(\d{2})$/.exec(date)

  if (!dateParts) {
    return SUMMARY_TITLE_FALLBACK
  }

  return `${Number(dateParts[1])}月${Number(dateParts[2])}日精加工车间订单物料转移、进度、状态汇总表`
}

function buildSummaryWorksheetData(
  records: MaterialTransferWithEmployee[],
  orderProgressMap: Map<string, MaterialTransferOrderProgress>,
): Array<Array<string | number>> {
  const groups = new Map<string, MaterialTransferSummaryAccumulator>()
  const createdDates = new Set<string>()

  for (let index = 0; index < records.length; index += 1) {
    const record = records[index]
    const datePart = record.created_at.slice(0, 10)
    if (/^\d{4}-\d{2}-\d{2}$/.test(datePart)) {
      createdDates.add(datePart)
    }

    const key = getSummaryKey(record)
    let group = groups.get(key)
    if (!group) {
      group = {
        representative: record,
        createdTimes: new Set<string>(),
        transferQuantitySum: 0,
        operatorNames: new Set<string>(),
        recipientNames: new Set<string>(),
        shiftLeaderNames: new Set<string>(),
        inspectorNames: new Set<string>(),
        uploadedByNames: new Set<string>(),
        auditStatuses: new Set<string>(),
        auditedTimes: new Set<string>(),
        remarks: new Set<string>(),
      }
      groups.set(key, group)
    }

    group.transferQuantitySum += Number(record.transfer_quantity || 0)
    addTrimmedValue(group.createdTimes, formatDateTime(record.created_at))
    for (let opIndex = 0; opIndex < record.operator_names.length; opIndex += 1) {
      addTrimmedValue(group.operatorNames, record.operator_names[opIndex])
    }
    addTrimmedValue(group.recipientNames, record.recipient_name)
    addTrimmedValue(group.shiftLeaderNames, record.shift_leader_name)
    addTrimmedValue(group.inspectorNames, record.inspector_name)
    addTrimmedValue(group.uploadedByNames, record.uploaded_by_name)
    group.auditStatuses.add(record.is_audited ? '已审核' : '待审核')
    addTrimmedValue(group.auditedTimes, formatDateTime(record.audited_at))
    addTrimmedValue(group.remarks, record.remark)
  }

  const summaryRows: Array<Array<string | number>> = []
  groups.forEach((group) => {
    const { representative } = group
    const progress = orderProgressMap.get(representative.project_no.trim())

    summaryRows.push([
      joinSetValues(group.createdTimes),
      representative.project_no,
      representative.customer || '',
      representative.product_model || '',
      representative.length_mm ?? '',
      representative.customer_model || '',
      group.transferQuantitySum,
      joinSetValues(group.operatorNames),
      representative.target_workshop,
      joinSetValues(group.recipientNames),
      joinSetValues(group.shiftLeaderNames),
      joinSetValues(group.inspectorNames),
      joinSetValues(group.uploadedByNames),
      joinSetValues(group.auditStatuses),
      joinSetValues(group.auditedTimes),
      joinSetValues(group.remarks),
      formatOrderProgressCell(progress),
      formatOrderStatusCell(progress),
    ])
  })

  return [
    [formatSummaryTitleFromDates(createdDates), ...SUMMARY_HEADERS.slice(1).map(() => '')],
    [...SUMMARY_HEADERS],
    ...summaryRows,
  ]
}

export function buildMaterialTransferSummaryWorksheet(
  records: MaterialTransferWithEmployee[],
  orderProgressMap: Map<string, MaterialTransferOrderProgress>,
): XLSX.WorkSheet {
  const worksheetData = buildSummaryWorksheetData(records, orderProgressMap)
  const worksheet = XLSX.utils.aoa_to_sheet(worksheetData)

  worksheet['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: SUMMARY_HEADERS.length - 1 } },
  ]
  applyRegisterSheetStyles(worksheet, worksheetData, {
    columnWidths: SUMMARY_COLUMN_WIDTHS,
  })

  return worksheet
}
