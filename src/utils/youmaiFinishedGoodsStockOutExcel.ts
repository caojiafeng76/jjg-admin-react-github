import type { YoumaiFinishedGoodsStockOutImportRow } from '@/services/apiYoumaiFinishedGoodsStockOut'
import dayjs from 'dayjs'

import * as XLSX from 'xlsx-js-style'
import { readExcelWorkbook } from '@/utils/excelUtils'

const REQUIRED_HEADERS = [
  '采购订单号',
  '行号',
  '物料编码',
  '订购数量',
  '交货日期',
] as const

export interface ParseYoumaiFinishedGoodsStockOutExcelResult {
  rows: YoumaiFinishedGoodsStockOutImportRow[]
  errors: string[]
}

export async function parseYoumaiFinishedGoodsStockOutExcel(
  file: File,
): Promise<ParseYoumaiFinishedGoodsStockOutExcelResult> {
  const workbook = await readExcelWorkbook(file)
  const sheet = workbook.Sheets[workbook.SheetNames[0]]

  const rawRows = XLSX.utils.sheet_to_json<Array<unknown>>(sheet, {
    header: 1,
    raw: true,
    defval: '',
    blankrows: true,
  })

  const columnMap = buildRequiredColumnMap(rawRows[0])
  const getCell = (cells: Array<unknown>, header: string) => {
    const index = columnMap.get(header)
    return index === undefined ? '' : cells[index] ?? ''
  }

  const rows: YoumaiFinishedGoodsStockOutImportRow[] = []
  const errors: string[] = []
  const seenOrderLineKeys = new Set<string>()

  rawRows.slice(1).forEach((cells, index) => {
    const rowNumber = index + 2
    const purchaseOrderNo = normalizeText(getCell(cells, '采购订单号'))
    const purchaseOrderLineNo = normalizeText(getCell(cells, '行号'))
    const contractNo = normalizeText(getCell(cells, '合同号'))
    const materialCode = normalizeText(getCell(cells, '物料编码'))
    const materialName = normalizeText(getCell(cells, '物料名称'))
    const rawQty = getCell(cells, '订购数量')
    const rawDate = getCell(cells, '交货日期')
    const stockOutQuantity = normalizeNumber(rawQty)
    const deliveryDate = normalizeDeliveryDate(rawDate)
    const remarks = buildRemarks(
      getCell(cells, '订单备注'),
      getCell(cells, '订单行备注'),
    )

    const isEmptyRow
      = !purchaseOrderNo
        && !purchaseOrderLineNo
        && !materialCode
        && normalizeText(rawQty) === ''
        && !normalizeText(rawDate)

    if (isEmptyRow) {
      return
    }

    if (!purchaseOrderNo) {
      errors.push(`第 ${rowNumber} 行缺少采购订单号`)
      return
    }

    if (!purchaseOrderLineNo) {
      errors.push(`第 ${rowNumber} 行缺少行号`)
      return
    }

    if (!materialCode) {
      errors.push(`第 ${rowNumber} 行缺少物料编码`)
      return
    }

    const orderLineKey = `${purchaseOrderNo}\u0000${purchaseOrderLineNo}`
    if (seenOrderLineKeys.has(orderLineKey)) {
      errors.push(
        `第 ${rowNumber} 行采购订单明细“${purchaseOrderNo} / ${purchaseOrderLineNo}”在 Excel 中重复`,
      )
      return
    }

    if (
      stockOutQuantity === null
      || Number.isNaN(stockOutQuantity)
      || stockOutQuantity <= 0
    ) {
      errors.push(`第 ${rowNumber} 行订购数量格式无效，需为大于 0 的数字`)
      return
    }

    if (!deliveryDate) {
      errors.push(`第 ${rowNumber} 行交货日期格式无效`)
      return
    }

    seenOrderLineKeys.add(orderLineKey)
    rows.push({
      purchase_order_no: purchaseOrderNo,
      purchase_order_line_no: purchaseOrderLineNo,
      contract_no: contractNo,
      material_code: materialCode,
      material_name: materialName,
      stock_out_quantity: stockOutQuantity,
      delivery_date: deliveryDate,
      remarks,
    })
  })

  if (rows.length === 0 && errors.length === 0) {
    throw new Error('Excel 中没有可导入的采购订单数据')
  }

  return { rows, errors }
}

function buildRequiredColumnMap(headerCells: Array<unknown> = []) {
  const columnMap = new Map<string, number>()

  headerCells.forEach((cell, colIndex) => {
    const header = normalizeText(cell)
    if (header && !columnMap.has(header)) {
      columnMap.set(header, colIndex)
    }
  })

  const missingHeaders = REQUIRED_HEADERS.filter(
    header => !columnMap.has(header),
  )

  if (missingHeaders.length > 0) {
    throw new Error(
      `Excel 缺少必要列：${missingHeaders.join('、')}。请使用采购订单导出文件。`,
    )
  }

  return columnMap
}

function normalizeText(value: unknown) {
  return String(value ?? '').trim()
}

function normalizeNumber(value: unknown) {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : Number.NaN
  }

  const normalized = normalizeText(value)
  if (!normalized) {
    return null
  }

  const parsed = Number(normalized)
  return Number.isFinite(parsed) ? parsed : Number.NaN
}

function normalizeDeliveryDate(value: unknown) {
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      return null
    }
    const parsed = XLSX.SSF.parse_date_code(value)

    if (!parsed || parsed.y < 1900 || parsed.m < 1 || parsed.d < 1) {
      return null
    }

    return `${parsed.y}-${String(parsed.m).padStart(2, '0')}-${String(parsed.d).padStart(2, '0')}`
  }

  const normalized = normalizeText(value)
  if (!normalized) {
    return null
  }

  const parsed = dayjs(normalized)
  return parsed.isValid() ? parsed.format('YYYY-MM-DD') : null
}

function buildRemarks(orderRemarks: unknown, orderLineRemarks: unknown) {
  return [normalizeText(orderRemarks), normalizeText(orderLineRemarks)]
    .filter(Boolean)
    .join(' | ')
    .slice(0, 500)
}
