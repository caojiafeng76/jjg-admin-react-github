import type { YoumaiFinishedGoodsStockOut } from '@/services/apiYoumaiFinishedGoodsStockOut'
import JSZip from 'jszip'
import { describe, expect, it } from 'vitest'
import * as XLSX from 'xlsx-js-style'

import {
  buildYoumaiDelayApplicationWorkbook,
  buildYoumaiDelayApplicationWorkbookBuffer,
  DELAY_APPLICATION_HEADERS,
  DELAY_APPLICATION_SHEET_NAME,
  extractOrderDateFromPurchaseOrderNo,
  getYoumaiDelayApplicationExportFilename,
  toExcelDateSerial,
  YOUMAI_DELAY_APPLICATION_FIXED_FIELDS,
} from './youmaiDelayApplicationWorkbook'

function createSampleItem(
  overrides: Partial<YoumaiFinishedGoodsStockOut> = {},
): YoumaiFinishedGoodsStockOut {
  return {
    id: 'row-1',
    product_data_id: 'prod-1',
    material_code: 'XTB4134GNR004',
    material_name: '上封头',
    model: '03-02',
    specification: '394',
    specific_gravity: 1.569,
    purchase_order_no: 'HFZDCG20261208003780',
    purchase_order_line_no: '1',
    contract_no: 'GA252054-020@MST',
    delivery_date: '2026-12-09',
    status: '待审核',
    stock_out_quantity: 10,
    final_stock: 25,
    remarks: '',
    created_at: '2026-12-08T08:00:00Z',
    updated_at: '2026-12-08T08:00:00Z',
    ...overrides,
  }
}

describe('extractOrderDateFromPurchaseOrderNo', () => {
  it('extracts valid YYYY-MM-DD dates from standard Youmai PO numbers', () => {
    expect(extractOrderDateFromPurchaseOrderNo('HFZDCG20261208003780')).toBe('2026-12-08')
    expect(extractOrderDateFromPurchaseOrderNo('HZZDCG20260618000519')).toBe('2026-06-18')
    expect(extractOrderDateFromPurchaseOrderNo('PO-20261119-01')).toBe('2026-11-19')
  })

  it('returns null when PO number lacks a valid 8-digit calendar date', () => {
    expect(extractOrderDateFromPurchaseOrderNo('PO-100')).toBeNull()
    expect(extractOrderDateFromPurchaseOrderNo('HFZDCG20260230003780')).toBeNull()
    expect(extractOrderDateFromPurchaseOrderNo('HFZDCG20261301003780')).toBeNull()
    expect(extractOrderDateFromPurchaseOrderNo('')).toBeNull()
    expect(extractOrderDateFromPurchaseOrderNo(null)).toBeNull()
  })
})

describe('toExcelDateSerial', () => {
  it('converts YYYY-MM-DD strings into exact Excel 1900 UTC serial numbers', () => {
    const serial = toExcelDateSerial('2026-12-08')
    expect(serial).toBe(46364)
    expect(XLSX.SSF.parse_date_code(serial!)).toMatchObject({
      y: 2026,
      m: 12,
      d: 8,
    })
  })

  it('returns null for blank or invalid dates', () => {
    expect(toExcelDateSerial('')).toBeNull()
    expect(toExcelDateSerial('2026-02-30')).toBeNull()
    expect(toExcelDateSerial('not-a-date')).toBeNull()
  })
})

describe('buildYoumaiDelayApplicationWorkbook', () => {
  it('maps all 17 columns, fixed fields, user-filled unified fields, blank fields, and highlights', () => {
    const items = [
      createSampleItem(),
      createSampleItem({
        id: 'row-2',
        purchase_order_no: 'PO-100',
        material_code: 'XTC4134GNN003',
        material_name: '立柱',
        stock_out_quantity: 18,
        delivery_date: '2026-12-10',
        contract_no: '',
      }),
    ]

    const wb = buildYoumaiDelayApplicationWorkbook(items, {
      expectedDeliveryDate: '2026-12-14',
      abnormalReason: '  库存不足，需加工  ',
    })

    expect(wb.SheetNames).toEqual([DELAY_APPLICATION_SHEET_NAME])
    const sheet = wb.Sheets[DELAY_APPLICATION_SHEET_NAME]
    expect(sheet).toBeDefined()

    const headerValues = DELAY_APPLICATION_HEADERS.map((_, colIdx) => {
      const col = String.fromCharCode(65 + colIdx)
      return sheet?.[`${col}1`]?.v
    })
    expect(headerValues).toEqual([...DELAY_APPLICATION_HEADERS])

    // 第 1 条数据（第 2 行）
    expect(sheet?.A2?.v).toBe('HFZDCG20261208003780')
    expect(sheet?.B2?.v).toBe(YOUMAI_DELAY_APPLICATION_FIXED_FIELDS.warehouseName)
    expect(sheet?.C2?.v).toBe(YOUMAI_DELAY_APPLICATION_FIXED_FIELDS.supplierName)
    expect(sheet?.D2?.v).toBe(YOUMAI_DELAY_APPLICATION_FIXED_FIELDS.businessUnit)
    expect(sheet?.E2?.v).toBe('XTB4134GNR004')
    expect(sheet?.F2?.v).toBe('上封头')
    expect(sheet?.G2?.t).toBe('n')
    expect(sheet?.G2?.v).toBe(10)
    expect(sheet?.G2?.z).toBe('0')
    expect(sheet?.H2?.t).toBe('n')
    expect(sheet?.H2?.v).toBe(toExcelDateSerial('2026-12-08'))
    expect(sheet?.H2?.z).toBe('m/d/yyyy')
    expect(sheet?.I2?.t).toBe('n')
    expect(sheet?.I2?.v).toBe(toExcelDateSerial('2026-12-09'))
    expect(sheet?.I2?.z).toBe('m/d/yyyy')
    expect(sheet?.J2?.v).toBe('GA252054-020@MST')
    expect(sheet?.K2?.t).toBe('n')
    expect(sheet?.K2?.v).toBe(toExcelDateSerial('2026-12-14'))
    expect(sheet?.K2?.z).toBe('m/d/yyyy')
    expect(sheet?.L2?.v).toBe('库存不足，需加工')
    expect(sheet?.M2?.v).toBe('')
    expect(sheet?.N2?.v).toBe('')
    expect(sheet?.O2?.v).toBe('')
    expect(sheet?.P2?.v).toBe('')
    expect(sheet?.Q2?.v).toBe('')

    // 第 2 条数据（非日期单号 + 空合同号留空，但仍统一填充固定字段与 K/L）
    expect(sheet?.A3?.v).toBe('PO-100')
    expect(sheet?.B3?.v).toBe('横畈- 玻璃门装配')
    expect(sheet?.C3?.v).toBe('银都')
    expect(sheet?.D3?.v).toBe('横畈工厂')
    expect(sheet?.G3?.v).toBe(18)
    expect(sheet?.H3?.v).toBe('')
    expect(sheet?.I3?.v).toBe(toExcelDateSerial('2026-12-10'))
    expect(sheet?.J3?.v).toBe('')
    expect(sheet?.K3?.v).toBe(toExcelDateSerial('2026-12-14'))
    expect(sheet?.L3?.v).toBe('库存不足，需加工')

    // 样式、筛选与冻结元信息
    expect(sheet?.A1?.s?.fill?.fgColor?.rgb).toBe('00B0F0')
    expect(sheet?.Q1?.s?.fill?.fgColor?.rgb).toBe('00B0F0')
    expect(sheet?.K2?.s?.fill?.fgColor?.rgb).toBe('FFC000')
    expect(sheet?.L2?.s?.fill?.fgColor?.rgb).toBe('FFC000')
    expect(sheet?.K3?.s?.fill?.fgColor?.rgb).toBe('FFC000')
    expect(sheet?.L3?.s?.fill?.fgColor?.rgb).toBe('FFC000')
    expect(sheet?.['!autofilter']).toEqual({ ref: 'A1:Q3' })
    expect(sheet?.['!freeze']).toEqual({ xSplit: 0, ySplit: 1 })
  })
})

describe('buildYoumaiDelayApplicationWorkbookBuffer', () => {
  it('embeds frozen top row, autoFilter, colors, and date format in xlsx archive', async () => {
    const buffer = await buildYoumaiDelayApplicationWorkbookBuffer(
      [createSampleItem()],
      {
        expectedDeliveryDate: '2026-12-14',
        abnormalReason: '库存不足，需加工',
      },
    )

    const zip = await JSZip.loadAsync(buffer)
    const sheetXml = await zip.file('xl/worksheets/sheet1.xml')?.async('string')
    const stylesXml = await zip.file('xl/styles.xml')?.async('string')

    expect(sheetXml).toContain('<autoFilter ref="A1:Q2"/>')
    expect(sheetXml).toContain(
      '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>',
    )
    expect(stylesXml).toContain('FF00B0F0')
    expect(stylesXml).toContain('FFFFC000')
    expect(stylesXml).toContain('formatCode="m/d/yyyy"')

    const parsed = XLSX.read(buffer, { type: 'array' })
    expect(parsed.SheetNames).toEqual([DELAY_APPLICATION_SHEET_NAME])
    expect(parsed.Sheets[DELAY_APPLICATION_SHEET_NAME]?.A2?.v).toBe('HFZDCG20261208003780')
    expect(parsed.Sheets[DELAY_APPLICATION_SHEET_NAME]?.L2?.v).toBe('库存不足，需加工')
  })

  it('formats export filename cleanly', () => {
    expect(getYoumaiDelayApplicationExportFilename(5)).toMatch(
      /^优迈延期申请表_5条_\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}\.xlsx$/,
    )
  })
})
