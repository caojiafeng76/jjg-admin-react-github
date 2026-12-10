import type { VillaLiftOrder } from '@/services/apiVillaLiftOrders'
import { describe, expect, it, vi } from 'vitest'

import { exportVillaLiftOrdersAsExcel } from './villaLiftOrdersExcelDocument'

const { captured } = vi.hoisted(() => ({
  captured: { workbook: null as any },
}))

vi.mock('xlsx-js-style', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>()
  const xlsx = (actual.default ?? actual) as typeof import('xlsx-js-style')
  const writeFileMock = vi.fn((wb: any) => {
    captured.workbook = wb
  })
  return {
    ...actual,
    ...xlsx,
    default: { ...xlsx, writeFile: writeFileMock },
    writeFile: writeFileMock,
  }
})

describe('exportVillaLiftOrdersAsExcel', () => {
  it('styles the 27th column (AA) via encode_cell and sets full !rows heights without overwriting', () => {
    const baseOrder = {
      id: 'o-1',
      planned_delivery_date: '2026-08-10',
      schedule_date: '2026-08-01',
      customer: '客户甲',
      project_name: '项目一',
      product_name: '别墅梯',
      color: '金色',
      quantity: 2,
      tinting_plan_date: null,
      material_selection_date: null,
      painting_plan_date: null,
      painting_date: null,
      film_plan_date: null,
      film_date: null,
      cutting_required_date: null,
      cutting_actual_date: null,
      processing_required_date: null,
      processing_actual_date: null,
      cabin_processing_date: null,
      middle_door_processing_date: null,
      frame_processing_date: null,
      inspection_date: null,
      assembly_date: null,
      packaging_date: null,
      delivery_date: null,
      remarks: '备注',
      status: 'open',
      created_at: '2026-08-01T00:00:00Z',
      updated_at: '2026-08-01T00:00:00Z',
    } as unknown as VillaLiftOrder

    const exported = exportVillaLiftOrdersAsExcel([
      baseOrder,
      { ...baseOrder, id: 'o-2', status: 'closed' } as unknown as VillaLiftOrder,
    ])

    expect(exported).toBe(true)
    const ws = captured.workbook?.Sheets['别墅梯订单']
    expect(ws).toBeDefined()
    expect(ws.AA1?.s?.font?.bold).toBe(true)
    expect(ws.AA2?.s?.font?.sz).toBe(10)
    expect(ws.AA3?.v).toBe('已结案')
    expect(ws['[1']).toBeUndefined()
    expect(ws['[2']).toBeUndefined()
    expect(ws['!rows']).toEqual([
      { hpt: 28, hpx: 28 },
      { hpt: 22, hpx: 22 },
      { hpt: 22, hpx: 22 },
    ])
  })
})
