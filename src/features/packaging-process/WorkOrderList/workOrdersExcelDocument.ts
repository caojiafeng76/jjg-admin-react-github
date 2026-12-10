import type { PackagingWorkOrder, PackagingWorkOrderSearchParams } from '@/services/apiPackagingWorkOrders'
import dayjs from 'dayjs'

import * as XLSX from 'xlsx-js-style'
import {
  getAllPackagingWorkOrders,
} from '@/services/apiPackagingWorkOrders'
import {
  applyRegisterSheetStyles,
  EXCEL_WRITE_OPTIONS,
} from '@/utils/excelStyleUtils'
import { roundDecimal } from '@/utils/numberPrecision'

interface ExportInput {
  searchParams: PackagingWorkOrderSearchParams
}

const DETAIL_HEADERS = [
  '日期',
  '人员',
  '项目号',
  '型号',
  '颜色',
  '工艺',
  '长度(mm)',
  '料号',
  '米重(kg/m)',
  '单位',
  '数量',
  '标时/s',
  '时间(小时)',
  '零工(小时)',
  '合计(小时)',
] as const

const DETAIL_COLUMN_WIDTHS = [
  12,
  10,
  14,
  16,
  8,
  8,
  12,
  12,
  10,
  6,
  8,
  8,
  10,
  10,
  10,
] as const

const DAILY_REPORT_HEADERS = [
  '日期',
  '班组',
  '型号',
  '项目号',
  '长度（MM)',
  '包装数量',
  '单位',
  '表面处理',
  '米重',
  '合格重量',
  '不良数',
  '不良重量',
  '不良原因',
  '',
  '电梯料',
] as const

const DAILY_REPORT_COLUMN_WIDTHS = [
  10,
  18,
  14,
  16,
  12,
  10,
  8,
  18,
  8,
  12,
  10,
  12,
  24,
  4,
  10,
] as const

function formatDate(value: string | null | undefined) {
  return value ? dayjs(value).format('MM-DD') : ''
}

function formatDailyDate(value: string | null | undefined) {
  if (!value)
    return ''
  const date = dayjs(value)
  return `${date.month() + 1}.${date.date()}`
}

function formatHours(value: number | null | undefined) {
  if (value === null || value === undefined)
    return '0.00'
  return Number(value).toFixed(2)
}

function roundTo(value: number, precision = 2) {
  return roundDecimal(value, precision)
}

function formatMoney(value: number | null | undefined) {
  if (value === null || value === undefined)
    return '0.00'
  return Number(value).toFixed(2)
}

function formatCellText(value: string | number | null | undefined) {
  if (value === null || value === undefined)
    return ''
  return String(value)
}

function getTotalHours(order: PackagingWorkOrder) {
  return (
    (Number(order.work_hours) || 0) + (Number(order.extra_qualified_hours) || 0)
  )
}

function getSurfaceTreatment(order: PackagingWorkOrder) {
  return order.process_name || order.color_name || ''
}

function getQualifiedWeight(order: PackagingWorkOrder) {
  const quantity = Number(order.quantity) || 0
  if (order.unit === '千克')
    return quantity

  const lengthMm = Number(order.length_mm) || 0
  const weightPerMeterKg = Number(order.weight_per_meter_kg) || 0
  return (quantity * lengthMm * weightPerMeterKg) / 1000
}

function getDefectiveWeight(order: PackagingWorkOrder) {
  const defectiveQuantity = Number(order.defective_quantity) || 0
  if (order.unit === '千克') {
    return defectiveQuantity
  }

  if (
    order.defective_weight_kg !== null
    && order.defective_weight_kg !== undefined
  ) {
    const defectiveWeight = Number(order.defective_weight_kg)
    if (Number.isFinite(defectiveWeight))
      return defectiveWeight
  }

  const lengthMm = Number(order.length_mm) || 0
  const weightPerMeterKg = Number(order.weight_per_meter_kg) || 0
  return (defectiveQuantity * lengthMm * weightPerMeterKg) / 1000
}

function isElevatorMaterial(productModel: string) {
  return productModel.trim().includes('电梯料')
}

function getInputBatchKey(order: PackagingWorkOrder) {
  return order.input_batch_id || order.created_at || order.id
}

function downloadExcel(buffer: ArrayBuffer, filename: string) {
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

function buildDetailSheet(orders: PackagingWorkOrder[]) {
  const sorted = [...orders].sort((a, b) => {
    const dateCompare = (a.work_date || '').localeCompare(b.work_date || '')
    if (dateCompare !== 0)
      return dateCompare
    return (a.employee_name || '').localeCompare(b.employee_name || '', 'zh-CN')
  })

  const rows = sorted.map(order => [
    formatDate(order.work_date),
    formatCellText(order.employee_name),
    formatCellText(order.project_no),
    formatCellText(order.product_model),
    formatCellText(order.color_name),
    formatCellText(order.process_name),
    formatCellText(order.length_mm),
    formatCellText(order.part_no),
    formatCellText(order.weight_per_meter_kg),
    formatCellText(order.unit),
    formatCellText(order.quantity),
    formatCellText(order.standard_seconds),
    formatHours(order.work_hours),
    formatHours(order.extra_qualified_hours),
    formatHours(getTotalHours(order)),
  ])

  const data: Array<Array<string | number>> = [
    ['包装车间工时清单', ...DETAIL_HEADERS.slice(1).map(() => '')],
    Array.from(DETAIL_HEADERS),
    ...rows,
  ]

  const worksheet = XLSX.utils.aoa_to_sheet(data)
  worksheet['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: DETAIL_HEADERS.length - 1 } },
  ]
  applyRegisterSheetStyles(worksheet, data, {
    columnWidths: Array.from(DETAIL_COLUMN_WIDTHS),
  })

  return worksheet
}

function buildDailyReportSheet(orders: PackagingWorkOrder[]) {
  const grouped = new Map<
    string,
    {
      workDate: string
      inputBatchKey: string
      employees: Set<string>
      productModel: string
      projectNo: string
      lengthMm: number
      unit: string
      surfaceTreatment: string
      weightPerMeterKg: number
      quantity: number
      qualifiedWeight: number
      defectiveQuantity: number
      defectiveWeight: number
      defectReasons: Set<string>
    }
  >()

  for (const order of orders) {
    const workDate = order.work_date || ''
    const inputBatchKey = getInputBatchKey(order)
    const productModel = order.product_model || ''
    const projectNo = order.project_no || ''
    const lengthMm = Number(order.length_mm) || 0
    const unit = order.unit || ''
    const surfaceTreatment = getSurfaceTreatment(order)
    const weightPerMeterKg = Number(order.weight_per_meter_kg) || 0
    const key = [
      workDate,
      inputBatchKey,
      productModel,
      projectNo,
      lengthMm,
      unit,
      surfaceTreatment,
      weightPerMeterKg,
    ].join('\u0000')

    const current = grouped.get(key) || {
      workDate,
      inputBatchKey,
      employees: new Set<string>(),
      productModel,
      projectNo,
      lengthMm,
      unit,
      surfaceTreatment,
      weightPerMeterKg,
      quantity: 0,
      qualifiedWeight: 0,
      defectiveQuantity: 0,
      defectiveWeight: 0,
      defectReasons: new Set<string>(),
    }

    if (order.employee_name) {
      current.employees.add(order.employee_name)
    }
    if (order.defect_reason?.trim()) {
      current.defectReasons.add(order.defect_reason.trim())
    }
    current.quantity += Number(order.quantity) || 0
    current.qualifiedWeight += getQualifiedWeight(order)
    current.defectiveQuantity += Number(order.defective_quantity) || 0
    current.defectiveWeight += getDefectiveWeight(order)
    grouped.set(key, current)
  }

  const groupedRows = Array.from(grouped.values()).sort((a, b) => {
    const dateCompare = a.workDate.localeCompare(b.workDate)
    if (dateCompare !== 0)
      return dateCompare
    const batchCompare = a.inputBatchKey.localeCompare(b.inputBatchKey)
    if (batchCompare !== 0)
      return batchCompare
    return a.projectNo.localeCompare(b.projectNo)
  })

  const rows = groupedRows.map((row, index, list) => {
    const roundedQuantity = Math.round(row.quantity)
    const elevatorQuantity = isElevatorMaterial(row.productModel)
      ? roundedQuantity
      : ''

    return [
      index === 0 || row.workDate !== list[index - 1].workDate
        ? formatDailyDate(row.workDate)
        : '',
      Array.from(row.employees).join('、'),
      row.productModel,
      row.projectNo,
      row.lengthMm || '',
      roundedQuantity,
      row.unit,
      row.surfaceTreatment,
      roundTo(row.weightPerMeterKg, 4),
      roundTo(row.qualifiedWeight, 2),
      row.defectiveQuantity ? Math.round(row.defectiveQuantity) : '',
      roundTo(row.defectiveWeight, 2),
      Array.from(row.defectReasons).join('\n'),
      '',
      elevatorQuantity,
    ]
  })

  const totalQuantity = groupedRows.reduce((sum, row) => sum + row.quantity, 0)
  const totalQualifiedWeight = groupedRows.reduce(
    (sum, row) => sum + row.qualifiedWeight,
    0,
  )
  const totalDefectiveQuantity = groupedRows.reduce(
    (sum, row) => sum + row.defectiveQuantity,
    0,
  )
  const totalDefectiveWeight = groupedRows.reduce(
    (sum, row) => sum + row.defectiveWeight,
    0,
  )
  const totalElevatorQuantity = groupedRows.reduce(
    (sum, row) =>
      sum + (isElevatorMaterial(row.productModel) ? row.quantity : 0),
    0,
  )

  const totalRow = [
    '合计',
    '',
    '',
    '',
    '',
    Math.round(totalQuantity),
    '',
    '',
    '',
    roundTo(totalQualifiedWeight, 2),
    Math.round(totalDefectiveQuantity),
    roundTo(totalDefectiveWeight, 2),
    '',
    '',
    Math.round(totalElevatorQuantity),
  ]

  const data: Array<Array<string | number>> = [
    ['包装车间生产日报表', ...DAILY_REPORT_HEADERS.slice(1).map(() => '')],
    Array.from(DAILY_REPORT_HEADERS),
    ...rows,
    totalRow,
  ]

  const worksheet = XLSX.utils.aoa_to_sheet(data)
  worksheet['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: DAILY_REPORT_HEADERS.length - 1 } },
  ]
  applyRegisterSheetStyles(worksheet, data, {
    columnWidths: Array.from(DAILY_REPORT_COLUMN_WIDTHS),
  })

  return worksheet
}

function buildPivotSheet(orders: PackagingWorkOrder[]) {
  const employees = Array.from(
    new Set(
      orders
        .map(order => order.employee_name)
        .filter((name): name is string => !!name),
    ),
  )

  const dates = Array.from(
    new Set(orders.map(order => order.work_date).filter(Boolean)),
  ).sort()

  const totalByDateEmployee = new Map<string, number>()
  const totalByDate = new Map<string, number>()
  const totalByEmployee = new Map<string, number>()
  const hourlyWageByEmployee = new Map<string, number>()
  const positionSalaryByEmployee = new Map<string, number>()
  let grandTotal = 0

  for (const order of orders) {
    const hours = getTotalHours(order)
    const date = order.work_date
    const emp = order.employee_name
    if (!date || !emp)
      continue

    const dateEmpKey = `${date}\u0000${emp}`
    totalByDateEmployee.set(
      dateEmpKey,
      (totalByDateEmployee.get(dateEmpKey) || 0) + hours,
    )
    totalByDate.set(date, (totalByDate.get(date) || 0) + hours)
    totalByEmployee.set(emp, (totalByEmployee.get(emp) || 0) + hours)
    if (!hourlyWageByEmployee.has(emp)) {
      hourlyWageByEmployee.set(emp, Number(order.employee_hourly_wage) || 0)
    }
    if (!positionSalaryByEmployee.has(emp)) {
      positionSalaryByEmployee.set(
        emp,
        Number(order.employee_position_salary) || 0,
      )
    }
    grandTotal += hours
  }

  const header: Array<string | number> = ['', ...employees, '合计']
  const bodyRows = dates.map((date) => {
    const row: Array<string | number> = [formatDate(date)]
    for (const emp of employees) {
      const hours = totalByDateEmployee.get(`${date}\u0000${emp}`) || 0
      row.push(hours.toFixed(2))
    }
    row.push((totalByDate.get(date) || 0).toFixed(2))
    return row
  })

  const totalRow: Array<string | number> = ['合计']
  for (const emp of employees) {
    totalRow.push((totalByEmployee.get(emp) || 0).toFixed(2))
  }
  totalRow.push(grandTotal.toFixed(2))

  const hourlyWageRow: Array<string | number> = ['时薪']
  for (const emp of employees) {
    hourlyWageRow.push(formatMoney(hourlyWageByEmployee.get(emp) || 0))
  }
  hourlyWageRow.push('')

  const positionSalaryRow: Array<string | number> = ['岗位工资']
  let totalPositionSalary = 0
  for (const emp of employees) {
    const positionSalary = positionSalaryByEmployee.get(emp) || 0
    totalPositionSalary += positionSalary
    positionSalaryRow.push(formatMoney(positionSalary))
  }
  positionSalaryRow.push(formatMoney(totalPositionSalary))

  const salaryRow: Array<string | number> = ['工资']
  let totalSalary = 0
  for (const emp of employees) {
    const salary
      = (totalByEmployee.get(emp) || 0) * (hourlyWageByEmployee.get(emp) || 0)
        + (positionSalaryByEmployee.get(emp) || 0)
    totalSalary += salary
    salaryRow.push(formatMoney(salary))
  }
  salaryRow.push(formatMoney(totalSalary))

  const data: Array<Array<string | number>> = [
    ['包装车间工时表', ...header.slice(1).map(() => '')],
    header,
    ...bodyRows,
    totalRow,
    hourlyWageRow,
    positionSalaryRow,
    salaryRow,
  ]

  const worksheet = XLSX.utils.aoa_to_sheet(data)
  const lastCol = header.length - 1
  worksheet['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: lastCol } }]

  applyRegisterSheetStyles(worksheet, data, {
    freezeYSplit: 2,
  })

  return worksheet
}

export function buildWorkbook(orders: PackagingWorkOrder[]) {
  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, buildDetailSheet(orders), '产量清单')
  XLSX.utils.book_append_sheet(
    workbook,
    buildDailyReportSheet(orders),
    '生产日报表',
  )
  XLSX.utils.book_append_sheet(workbook, buildPivotSheet(orders), '工时工资表')

  return XLSX.write(workbook, {
    ...EXCEL_WRITE_OPTIONS,
    type: 'array',
    bookType: 'xlsx',
  }) as ArrayBuffer
}

export function resolveExportDateRangeLabel(
  orders: Pick<PackagingWorkOrder, 'work_date'>[],
  searchParams: Pick<PackagingWorkOrderSearchParams, 'startDate' | 'endDate'>,
) {
  let minWorkDate = ''
  let maxWorkDate = ''
  for (const order of orders) {
    const workDate = order.work_date?.trim()
    if (!workDate)
      continue
    if (!minWorkDate || workDate < minWorkDate)
      minWorkDate = workDate
    if (!maxWorkDate || workDate > maxWorkDate)
      maxWorkDate = workDate
  }

  const start = searchParams.startDate || minWorkDate
  const end = searchParams.endDate || maxWorkDate
  return start && end ? `${start}_${end}` : dayjs().format('YYYY-MM-DD')
}

export async function exportWorkOrdersAsExcel({
  searchParams,
}: ExportInput): Promise<boolean> {
  const orders = await getAllPackagingWorkOrders({ searchParams })

  if (!orders.length) {
    return false
  }

  const buffer = buildWorkbook(orders)
  const dateLabel = resolveExportDateRangeLabel(orders, searchParams)

  downloadExcel(buffer, `包装生产工单_${dateLabel}.xlsx`)
  return true
}
