import type { ToolingStockOut } from '@/services/apiToolingStockOut'
import dayjs from 'dayjs'

import * as XLSX from 'xlsx-js-style'
import {
  buildColumnLetters,
  EXCEL_WRITE_OPTIONS,
  setColumnWidths,
  withStyleNumberFormat,
} from '@/utils/excelStyleUtils'
import { formatNumber } from '@/utils/format'

const SHEET_NAME = '刀具出库'
const TITLE = '刀具出库'

const TABLE_HEADERS = [
  '#',
  '出库日期',
  '领用人',
  '用途',
  '领用方式',
  '机器编号',
  '机器名称',
  '刀具编号',
  '刀具名称',
  '刀具规格',
  '材质',
  '出库数量',
  '最终库存',
  '备注',
] as const

const COLUMN_WIDTHS = [4, 12, 14, 22, 12, 16, 18, 18, 18, 18, 14, 12, 12, 24]
const COL_LETTERS = buildColumnLetters(TABLE_HEADERS.length)

function createToolingStockOutStyles() {
  const borderSide = {
    style: 'thin',
    color: { rgb: '000000' },
  }
  const cellBorder = {
    top: borderSide,
    bottom: borderSide,
    left: borderSide,
    right: borderSide,
  }
  const bodyStyle = {
    font: { name: '宋体', sz: 10.5 },
    alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
    border: cellBorder,
  }

  return {
    titleStyle: {
      font: { name: '宋体', sz: 18, bold: true },
      alignment: { horizontal: 'center', vertical: 'center' },
    },
    infoLeftStyle: {
      font: { name: '宋体', sz: 11 },
      alignment: { horizontal: 'left', vertical: 'center' },
    },
    infoRightStyle: {
      font: { name: '宋体', sz: 11 },
      alignment: { horizontal: 'right', vertical: 'center' },
    },
    headerStyle: {
      font: { name: '宋体', sz: 11, bold: true },
      alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
      fill: { fgColor: { rgb: 'F2F2F2' } },
      border: cellBorder,
    },
    bodyStyle,
    bodyIntStyle: withStyleNumberFormat(bodyStyle, '0'),
  }
}

function formatCellText(value: string | number | null | undefined) {
  if (value === null || value === undefined || value === '') {
    return '-'
  }
  return String(value)
}

function buildWorkbook(items: ToolingStockOut[]) {
  let totalQuantity = 0
  const bodyRows: (string | number)[][] = []

  for (let index = 0; index < items.length; index += 1) {
    const item = items[index]
    totalQuantity += Number(item.stock_out_quantity || 0)

    bodyRows.push([
      index + 1,
      formatCellText(item.stock_out_date),
      formatCellText(item.recipient),
      formatCellText(item.purpose),
      formatCellText(item.collection_method),
      formatCellText(item.machine_no),
      formatCellText(item.machine_name),
      formatCellText(item.tool_code),
      formatCellText(item.tool_name),
      formatCellText(item.tool_spec),
      formatCellText(item.material),
      Number(formatNumber(item.stock_out_quantity, 0)),
      item.final_stock === null || item.final_stock === undefined
        ? '-'
        : Number(formatNumber(item.final_stock, 0)),
      formatCellText(item.remarks),
    ])
  }

  const printDate = dayjs(new Date()).format('YYYY-MM-DD HH:mm')
  const colCount = TABLE_HEADERS.length
  const halfCol = Math.floor(colCount / 2)

  const titleRow = Array.from({ length: colCount }, () => '' as string | number)
  titleRow[0] = TITLE

  const infoRow = Array.from({ length: colCount }, () => '' as string | number)
  infoRow[0] = `数量合计: ${formatNumber(totalQuantity, 0)}`
  infoRow[halfCol] = `打印日期: ${printDate}`

  const headerRow = [...TABLE_HEADERS] as (string | number)[]
  const data = [titleRow, infoRow, headerRow, ...bodyRows]
  const ws = XLSX.utils.aoa_to_sheet(data)

  ws['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: colCount - 1 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: halfCol - 1 } },
    { s: { r: 1, c: halfCol }, e: { r: 1, c: colCount - 1 } },
  ]

  setColumnWidths(ws, COLUMN_WIDTHS)

  ws['!rows'] = [
    { hpt: 30, hpx: 30 },
    { hpt: 22, hpx: 22 },
    { hpt: 24, hpx: 24 },
    ...bodyRows.map(() => ({ hpt: 22, hpx: 22 })),
  ]

  const styles = createToolingStockOutStyles()

  if (ws.A1) {
    ws.A1.s = styles.titleStyle
  }
  if (ws.A2) {
    ws.A2.s = styles.infoLeftStyle
  }
  const dateRef = `${COL_LETTERS[halfCol]}2`
  if (ws[dateRef]) {
    ws[dateRef].s = styles.infoRightStyle
  }

  for (let c = 0; c < colCount; c += 1) {
    const ref = `${COL_LETTERS[c]}3`
    if (!ws[ref])
      ws[ref] = { v: '' }
    ws[ref].s = styles.headerStyle
  }

  const totalRows = data.length
  for (let r = 3; r < totalRows; r += 1) {
    const rowSuffix = r + 1
    for (let c = 0; c < colCount; c += 1) {
      const ref = `${COL_LETTERS[c]}${rowSuffix}`
      let cell = ws[ref]
      if (!cell) {
        cell = { v: '' }
        ws[ref] = cell
      }

      if ((c === 11 || c === 12) && typeof cell.v === 'number') {
        cell.z = '0'
        cell.s = styles.bodyIntStyle
      }
      else {
        cell.s = styles.bodyStyle
      }
    }
  }

  ws['!freeze'] = { xSplit: 0, ySplit: 3 }

  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, SHEET_NAME)
  return wb
}

export function createToolingStockOutWorkbook(items: ToolingStockOut[]) {
  return buildWorkbook(items)
}

export function exportToolingStockOutToExcel(items: ToolingStockOut[]) {
  const wb = buildWorkbook(items)
  const filename = `刀具出库_${items.length}条_${dayjs(new Date()).format('YYYY-MM-DD_HH-mm-ss')}.xlsx`
  XLSX.writeFile(wb, filename, EXCEL_WRITE_OPTIONS)
}
