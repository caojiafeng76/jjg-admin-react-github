import type { WorkSheet } from 'xlsx-js-style'
import type { WorkshopOrder } from '@/features/workshop/OrderList'

import {
  autoFitColumnWidths,
  centerAllCells,
  EXCEL_WRITE_OPTIONS,
  setRowHeight,
} from '@utils/excelStyleUtils'
import * as XLSX from 'xlsx-js-style'
import { getWorksheetDataRange } from './excelUtils'
import { normalizeZip64ExcelBuffer } from './excelZip64'
import { extractFirstWorksheetSketchFiles } from './workshopOrderSketchXlsx'

export const TEMPLATE_HEADERS = [
  '产品交货日期(yyyy-mm-dd)',
  '项目号',
  '产品型号',
  '长度(mm)',
  '长度公差',
  '客户',
  '客户型号',
  '订支数',
  '每米理论重(kg/m)',
  '颜色名称',
  '包装名称',
  '产品类别',
  '材质名称',
  '料号',
  '工艺流程',
  '行备注',
]

export function downloadWorkshopOrderTemplate() {
  const wb = XLSX.utils.book_new()
  const wsData = [TEMPLATE_HEADERS]
  const ws = XLSX.utils.aoa_to_sheet(wsData)
  // 自动调整列宽
  autoFitColumnWidths(ws, wsData)
  // 设置行高
  setRowHeight(ws, 20, wsData.length)
  // 居中显示
  centerAllCells(ws, wsData)
  XLSX.utils.book_append_sheet(wb, ws, '车间订单模板')
  XLSX.writeFile(wb, '车间订单导入模板.xlsx', EXCEL_WRITE_OPTIONS)
}

export interface WorkshopOrderExcelRow {
  '产品交货日期(yyyy-mm-dd)': string
  '项目号': string
  '产品型号': string
  '长度(mm)': number
  '长度公差': string
  '客户': string
  '客户型号': string
  '订支数': number
  '每米理论重(kg/m)': number
  '颜色名称': string
  '包装名称': string
  '产品类别': string
  '材质名称': string
  '料号': string
  '工艺流程': string
  '行备注': string
}

export async function parseWorkshopOrderExcel(
  file: File,
): Promise<WorkshopOrder[]> {
  const data = normalizeZip64ExcelBuffer(await file.arrayBuffer())
  const workbook = XLSX.read(data, { type: 'array' })
  const sheetName = workbook.SheetNames[0]
  const sheet = sheetName ? workbook.Sheets[sheetName] : undefined
  if (!sheet) {
    throw new Error(
      '未识别的 Excel 格式，请使用模板或 ERP 导出的《销售订单登记.xlsx》。',
    )
  }

  const templateRows = parseTemplateSheet(sheet)
  if (templateRows.length > 0) {
    const uniqueRows = deduplicateOrders(templateRows)
    validateProjectNoUniqueness(uniqueRows)
    return uniqueRows
  }

  // 仅未命中模板格式时再提取 ERP 简图，避免模板上传浪费 JSZip 解压
  const sketchesByRowNumber = await extractFirstWorksheetSketchFiles(data)
  const erpRows = parseErpSalesOrderSheet(sheet, sketchesByRowNumber)
  if (erpRows.length > 0) {
    const uniqueRows = deduplicateOrders(erpRows)
    validateProjectNoUniqueness(uniqueRows)
    return uniqueRows
  }

  throw new Error(
    '未识别的 Excel 格式，请使用模板或 ERP 导出的《销售订单登记.xlsx》。',
  )
}

function toTemplateText(value: unknown): string | null {
  if (value === null || value === undefined)
    return null
  const text = typeof value === 'string' ? value.trim() : String(value).trim()
  return text || null
}

function toTemplateNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '')
    return null
  const numericValue
    = typeof value === 'number'
      ? value
      : Number(String(value).replace(/[^0-9.-]/g, ''))
  return Number.isFinite(numericValue) ? numericValue : null
}

function toTemplateDate(value: unknown): string {
  if (value === null || value === undefined || value === '')
    return ''
  if (typeof value === 'number') {
    const parsed = XLSX.SSF.parse_date_code(value)
    if (!parsed)
      return ''
    return `${parsed.y}-${String(parsed.m).padStart(2, '0')}-${String(parsed.d).padStart(2, '0')}`
  }
  const normalized = String(value).trim().replace(/[./]/g, '-')
  if (!normalized)
    return ''
  const [datePart] = normalized.split(' ')
  const match = datePart.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/)
  if (!match)
    return datePart
  const [, year, month, day] = match
  return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`
}

function parseTemplateSheet(sheet: WorkSheet): WorkshopOrder[] {
  const range = getWorksheetDataRange(sheet)
  if (!range)
    return []

  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: null,
    blankrows: false,
    range,
  })

  return rows
    .filter(
      row =>
        Boolean(toTemplateText(row.项目号))
        || Boolean(toTemplateText(row.产品型号)),
    )
    .map(row => ({
      product_delivery_date: toTemplateDate(row['产品交货日期(yyyy-mm-dd)']),
      project_no: toTemplateText(row.项目号),
      product_model: toTemplateText(row.产品型号),
      length_mm: toTemplateNumber(row['长度(mm)']),
      length_tolerance: toTemplateText(row.长度公差),
      customer: toTemplateText(row.客户),
      customer_model: toTemplateText(row.客户型号),
      order_quantity: toTemplateNumber(row.订支数),
      weight_per_meter_kg: toTemplateNumber(row['每米理论重(kg/m)']),
      color_name: toTemplateText(row.颜色名称),
      package_name: toTemplateText(row.包装名称),
      product_category: toTemplateText(row.产品类别),
      material_name: toTemplateText(row.材质名称),
      material_code: toTemplateText(row.料号),
      process_flow: toTemplateText(row.工艺流程),
      row_remark: toTemplateText(row.行备注),
    }))
}

type WorksheetRow = Array<string | number | null | undefined>

interface WorksheetRowEntry {
  rowNumber: number
  row: WorksheetRow
}

interface ErpColumnMap {
  project_no: number[]
  product_model: number[]
  customer_model: number[]
  weight_per_meter_kg: number[]
  length_mm: number[]
  length_tolerance: number[]
  order_quantity: number[]
  product_category: number[]
  color_name: number[]
  package_name: number[]
  material_name: number[]
  material_code: number[]
  process_flow: number[]
  product_delivery_date: number[]
  row_remark: number[]
}

function getWorksheetRowEntries(sheet: WorkSheet): WorksheetRowEntry[] {
  const rowMap = new Map<number, WorksheetRow>()

  for (const cellRef of Object.keys(sheet)) {
    if (cellRef.startsWith('!'))
      continue

    const cell = sheet[cellRef] as { v?: unknown } | undefined
    const value = cell?.v as string | number | null | undefined

    if (value === undefined || value === null || value === '')
      continue

    const { r, c } = XLSX.utils.decode_cell(cellRef)
    let row = rowMap.get(r)
    if (!row) {
      row = []
      rowMap.set(r, row)
    }
    row[c] = value
  }

  return Array.from(rowMap.entries())
    .sort((left, right) => left[0] - right[0])
    .map(([rowIndex, row]) => ({ rowNumber: rowIndex + 1, row }))
}

function parseErpSalesOrderSheet(
  sheet: WorkSheet,
  sketchesByRowNumber = new Map<
    number,
    NonNullable<WorkshopOrder['sketch_file']>
  >(),
): WorkshopOrder[] {
  const rowEntries = getWorksheetRowEntries(sheet)
  const rows = rowEntries.map(entry => entry.row)

  let columnMap = findErpColumnMap(rows)
  if (!columnMap) {
    return []
  }
  const customer = findErpCustomer(rows)

  const orders: WorkshopOrder[] = []

  for (const entry of rowEntries) {
    const row = entry.row

    if (!row || row.length === 0)
      continue

    if (isErpHeaderRow(row)) {
      columnMap = buildErpColumnMap(row)
      continue
    }

    if (!columnMap || isNoiseRow(row, columnMap))
      continue

    const projectNo = getStringFromRow(row, columnMap.project_no)
    const productModel = getStringFromRow(row, columnMap.product_model)

    // 如果关键列（项目号或产品型号）有值，即使该行在合并单元格中，也应该解析
    // 因为合并单元格可能只影响某些显示列，而不影响关键数据列
    if (!projectNo && !productModel)
      continue

    const normalizedProjectNo = projectNo ? removeSpaces(projectNo) : ''
    if (
      normalizedProjectNo === ''
      || normalizedProjectNo.includes('小计')
      || normalizedProjectNo.includes('合计')
      || normalizedProjectNo.includes('客户订单号')
    ) {
      continue
    }

    orders.push({
      product_delivery_date: getDateFromRow(
        row,
        columnMap.product_delivery_date,
      ),
      project_no: projectNo || null,
      product_model: productModel || null,
      length_mm: getNumberFromRow(row, columnMap.length_mm),
      length_tolerance: getStringFromRow(row, columnMap.length_tolerance),
      customer,
      customer_model: getStringFromRow(row, columnMap.customer_model),
      order_quantity: getNumberFromRow(row, columnMap.order_quantity),
      weight_per_meter_kg: getNumberFromRow(row, columnMap.weight_per_meter_kg),
      color_name: getStringFromRow(row, columnMap.color_name),
      package_name: getStringFromRow(row, columnMap.package_name),
      product_category: getStringFromRow(row, columnMap.product_category),
      material_name: getStringFromRow(row, columnMap.material_name),
      material_code: getStringFromRow(row, columnMap.material_code),
      process_flow: getStringFromRow(row, columnMap.process_flow),
      row_remark: getStringFromRow(row, columnMap.row_remark),
      sketch_file: sketchesByRowNumber.get(entry.rowNumber) ?? null,
    })
  }

  return orders
}

function deduplicateOrders(orders: WorkshopOrder[]): WorkshopOrder[] {
  const seen = new Set<string>()
  const unique: WorkshopOrder[] = []

  for (const order of orders) {
    const key = [
      order.project_no?.trim() ?? '',
      order.product_model?.trim() ?? '',
      order.length_mm ?? '',
      order.process_flow?.trim() ?? '',
      order.customer?.trim() ?? '',
      order.customer_model?.trim() ?? '',
      order.material_code?.trim() ?? '',
      order.product_delivery_date?.trim() ?? '',
      order.order_quantity ?? '',
    ].join('\u0000')

    if (seen.has(key))
      continue
    seen.add(key)
    unique.push(order)
  }

  return unique
}

function validateProjectNoUniqueness(orders: WorkshopOrder[]) {
  const duplicates = orders
    .map(order =>
      order.project_no == null ? undefined : String(order.project_no).trim(),
    )
    .filter((projectNo): projectNo is string => !!projectNo)
    .reduce<Record<string, number>>((acc, projectNo) => {
      acc[projectNo] = (acc[projectNo] || 0) + 1
      return acc
    }, {})

  const duplicatedProjectNos = Object.entries(duplicates)
    .filter(([, count]) => count > 1)
    .map(([projectNo]) => projectNo)

  if (duplicatedProjectNos.length > 0) {
    throw new Error(
      `Excel 中存在重复项目号：${duplicatedProjectNos.join('、')}。\n请合并或删除重复项目号后重新上传。`,
    )
  }
}

function findErpColumnMap(rows: WorksheetRow[]): ErpColumnMap | null {
  const headerRow = rows.find(row => row && isErpHeaderRow(row))
  return headerRow ? buildErpColumnMap(headerRow) : null
}

function findErpCustomer(rows: WorksheetRow[]): string | null {
  for (const row of rows) {
    for (const cell of row) {
      if (typeof cell !== 'string')
        continue

      const normalized = removeSpaces(cell)
      const marker = '购货单位：'

      if (!normalized.includes(marker))
        continue

      const value = normalized.split(marker)[1]?.trim()
      if (value) {
        return value
      }
    }
  }

  return null
}

function buildErpColumnMap(row: WorksheetRow): ErpColumnMap | null {
  const headerIndexMap = new Map<string, number[]>()

  row.forEach((cell, index) => {
    if (typeof cell !== 'string')
      return
    const normalized = removeSpaces(cell)
    if (!normalized)
      return
    const indices = headerIndexMap.get(normalized)
    if (indices) {
      indices.push(index)
    }
    else {
      headerIndexMap.set(normalized, [index])
    }
  })

  const projectNo = headerIndexMap.get('项目号') ?? []
  const productModel = headerIndexMap.get('产品型号') ?? []
  const customerModel = headerIndexMap.get('客户型号') ?? []

  if (!projectNo.length || !productModel.length) {
    return null
  }

  return {
    project_no: projectNo,
    product_model: productModel,
    customer_model: customerModel,
    weight_per_meter_kg: headerIndexMap.get('比重') ?? [],
    length_mm: headerIndexMap.get('长度') ?? [],
    length_tolerance: headerIndexMap.get('长度公差') ?? [],
    order_quantity: headerIndexMap.get('支数') ?? [],
    product_category: headerIndexMap.get('表面处理') ?? [],
    color_name: headerIndexMap.get('颜色') ?? [],
    package_name: headerIndexMap.get('包装方式') ?? [],
    material_name: headerIndexMap.get('材质') ?? [],
    material_code: headerIndexMap.get('料号') ?? [],
    process_flow: headerIndexMap.get('工艺流程') ?? [],
    product_delivery_date: headerIndexMap.get('交货日期') ?? [],
    row_remark: headerIndexMap.get('行备注') ?? [],
  }
}

function getStringFromRow(row: WorksheetRow, indices: number[]): string | null {
  const value = getCellValue(row, indices)
  if (value === null)
    return null
  return typeof value === 'string' ? value.trim() : String(value)
}

function getNumberFromRow(row: WorksheetRow, indices: number[]): number | null {
  const value = getCellValue(row, indices)
  if (value === null)
    return null

  const numericValue
    = typeof value === 'number'
      ? value
      : Number(String(value).replace(/[^0-9.-]/g, ''))

  return Number.isFinite(numericValue) ? numericValue : null
}

function getDateFromRow(row: WorksheetRow, indices: number[]): string | null {
  const value = getCellValue(row, indices)
  if (value === null)
    return null

  if (typeof value === 'number') {
    const parsed = XLSX.SSF.parse_date_code(value)
    if (!parsed)
      return null
    return `${parsed.y}-${String(parsed.m).padStart(2, '0')}-${String(parsed.d).padStart(2, '0')}`
  }

  const normalized = value.trim().replace(/[./]/g, '-')
  if (!normalized)
    return null

  const [datePart] = normalized.split(' ')
  const match = datePart.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/)
  if (!match)
    return datePart

  const [, year, month, day] = match
  return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`
}

function getCellValue(
  row: WorksheetRow,
  indices: number[],
): string | number | null {
  for (const index of indices) {
    if (index === undefined || index === null)
      continue
    const value = row[index]
    if (value === undefined || value === null)
      continue

    if (typeof value === 'string') {
      const trimmed = value.trim()
      if (trimmed)
        return trimmed
    }
    else if (typeof value === 'number') {
      if (!Number.isNaN(value))
        return value
    }
  }

  return null
}

function isErpHeaderRow(row: WorksheetRow) {
  const normalizedRow = row
    .filter((cell): cell is string => typeof cell === 'string')
    .map(cell => removeSpaces(cell))

  if (!normalizedRow.length)
    return false

  const requiredHeaders = ['项目号', '产品型号']
  return requiredHeaders.every(header => normalizedRow.includes(header))
}

const ERP_NOISE_KEYWORDS = [
  '湖州银都铝业科技有限公司',
  '购货单位',
  '客户订单号',
  '页码',
  '小计',
  '合计',
  '备注',
  '签批',
  '制单',
  '复审',
  '业务员',
]

function isNoiseRow(row: WorksheetRow, columnMap: ErpColumnMap) {
  const remarkColumns = new Set(columnMap.row_remark)

  return row.some((cell, index) => {
    if (remarkColumns.has(index) || typeof cell !== 'string')
      return false
    const normalized = removeSpaces(cell)
    return ERP_NOISE_KEYWORDS.some(keyword => normalized.includes(keyword))
  })
}

function removeSpaces(value: string) {
  return value.replace(/\s+/g, '')
}
