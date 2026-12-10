import {
  autoFitColumnWidths,
  EXCEL_WRITE_OPTIONS,
} from '@utils/excelStyleUtils'
import dayjs from 'dayjs'

import { utils, writeFile } from 'xlsx-js-style'

const HEADER_ROW_HEIGHT = 28
const BODY_ROW_HEIGHT = 22

const EXCEL_HEADERS = [
  '序号',
  '采购单号',
  '生产编号',
  '送货单号',
  '商标',
  '规格',
  '工艺',
  '备注',
] as const

export interface ShippingListRow {
  No: string | null | undefined
  SONo: string | null | undefined
  Brand: string | null | undefined
  Spec: string | null | undefined
  Technique: string | null | undefined
  Remark: string | null | undefined
  /** SCM 送货单号；未生成送货单时为空 */
  DeliveryNo?: string | null
}

const BORDER = {
  top: { style: 'thin' as const, color: { rgb: '000000' } },
  bottom: { style: 'thin' as const, color: { rgb: '000000' } },
  left: { style: 'thin' as const, color: { rgb: '000000' } },
  right: { style: 'thin' as const, color: { rgb: '000000' } },
}

function applyTitleStyle(
  ws: ReturnType<typeof utils.aoa_to_sheet>,
  colCount: number,
) {
  for (let col = 0; col < colCount; col++) {
    const cellRef = utils.encode_cell({ r: 0, c: col })
    if (!ws[cellRef])
      ws[cellRef] = { v: '' }
    ws[cellRef].s = {
      ...(ws[cellRef].s || {}),
      font: { name: '宋体', sz: 14, bold: true },
      alignment: { horizontal: 'center', vertical: 'center' },
    }
  }
  ws['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: colCount - 1 } },
  ]
}

function applyHeaderStyle(
  ws: ReturnType<typeof utils.aoa_to_sheet>,
  colCount: number,
) {
  for (let col = 0; col < colCount; col++) {
    const cellRef = utils.encode_cell({ r: 1, c: col })
    if (!ws[cellRef])
      ws[cellRef] = { v: '' }
    ws[cellRef].s = {
      ...(ws[cellRef].s || {}),
      font: { name: '宋体', sz: 11, bold: true },
      alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
      fill: { fgColor: { rgb: 'D8E4F1' } },
      border: BORDER,
    }
  }
}

function applyBodyStyle(
  ws: ReturnType<typeof utils.aoa_to_sheet>,
  rowCount: number,
  colCount: number,
) {
  for (let row = 2; row < rowCount; row++) {
    for (let col = 0; col < colCount; col++) {
      const cellRef = utils.encode_cell({ r: row, c: col })
      if (!ws[cellRef])
        ws[cellRef] = { v: '' }
      ws[cellRef].s = {
        ...(ws[cellRef].s || {}),
        font: { name: '宋体', sz: 10 },
        alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
        border: BORDER,
      }
    }
  }
}

/**
 * 归一化导出值：空值转为空字符串（兼容历史测试中的字面 "null"）。
 */
function normalize(value: string | null | undefined): string {
  if (value === null || value === undefined || value === 'null')
    return ''
  return value
}

/**
 * 导出发货清单 Excel。
 * 送货单号列取订单回写的 SCM 送货单号，未生成时留空。
 */
export function exportShippingListAsExcel(
  orders: ShippingListRow[],
  date = new Date(),
) {
  if (!orders || orders.length === 0)
    return false

  const wb = utils.book_new()
  const rows: (string | number)[][] = []

  for (let i = 0; i < orders.length; i++) {
    const order = orders[i]
    const row: (string | number)[] = [
      i + 1,
      normalize(order.No),
      normalize(order.SONo),
      normalize(order.DeliveryNo), // 送货单号：生成送货单后回写，没有则留空
      normalize(order.Brand),
      normalize(order.Spec),
      normalize(order.Technique),
      normalize(order.Remark),
    ]
    rows.push(row)
  }

  const data: (string | number)[][] = [
    // 标题日期为当前日期往后一天（如 8.12 导出 → 8.13 发货）
    [`${dayjs(date).add(1, 'day').format('M.D')}发货清单`],
    Array.from(EXCEL_HEADERS),
    ...rows,
  ]
  const ws = utils.aoa_to_sheet(data)

  // 从表头行开始计算列宽，避免第 0 行单列标题导致仅自适应 A 列
  autoFitColumnWidths(ws, data.slice(1), 8, 60)
  // 一次性写入标题 / 表头 / 明细行高，避免 setRowHeight 连续覆写 ws['!rows']
  ws['!rows'] = [
    { hpt: 30, hpx: 30 },
    { hpt: HEADER_ROW_HEIGHT, hpx: HEADER_ROW_HEIGHT },
    ...rows.map(() => ({ hpt: BODY_ROW_HEIGHT, hpx: BODY_ROW_HEIGHT })),
  ]

  applyTitleStyle(ws, EXCEL_HEADERS.length)
  applyHeaderStyle(ws, EXCEL_HEADERS.length)
  applyBodyStyle(ws, rows.length + 2, EXCEL_HEADERS.length)

  ws['!freeze'] = { xSplit: 0, ySplit: 2 }

  utils.book_append_sheet(wb, ws, '发货清单')
  writeFile(
    wb,
    `发货清单-${dayjs(date).format('YYYY-MM-DD')}.xlsx`,
    EXCEL_WRITE_OPTIONS,
  )
  return true
}
