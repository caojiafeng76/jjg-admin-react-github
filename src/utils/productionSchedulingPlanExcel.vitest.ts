import type { ProductionSchedulingOrder } from '@/services/apiProductionScheduling'

import { describe, expect, it } from 'vitest'
import * as XLSX from 'xlsx-js-style'
import {
  buildProductionScheduledPlanExcelBuffer,
  createProductionScheduledPlanWorkbook,
} from './productionSchedulingPlanExcelWorkbook'

function createOrder(
  id: string,
  materialCode: string | null,
): ProductionSchedulingOrder {
  return {
    id,
    customer: `客户${id}`,
    customer_model: null,
    material_code: materialCode,
    material_name: '踏板',
    order_quantity: 1,
    process_requirement: '',
    product_delivery_date: null,
    product_model: '型号A',
    project_no: `P-${id}`,
    responsible_person: null,
    responsible_person_ids: null,
    responsible_person_names: null,
    scheduling_remark: '',
    status: '生产中',
    transfer_latest_date: null,
    transfer_latest_workshop: null,
    transfer_quantity: 0,
    transfer_rate: 0,
  } as ProductionSchedulingOrder
}

describe('createProductionScheduledPlanWorkbook', () => {
  it('splits detail sheets by material code numeric dot prefix', () => {
    const workbook = createProductionScheduledPlanWorkbook([
      createOrder('001', '02.BP-1000'),
      createOrder('002', '01.EB-800'),
      createOrder('003', '02.BP-800'),
      createOrder('004', '03.CNC-1000'),
      createOrder('005', 'AB-OTHER'),
    ])

    expect(workbook.SheetNames).toEqual([
      '基础信息',
      '01.',
      '02.',
      '03.',
      '其他',
      '生产资源配置',
      '审核确认',
    ])
    expect(workbook.Sheets['01.'].A2?.v).toBe('*项目号')
    expect(workbook.Sheets['01.'].U2?.v).toBe('备注')
    expect(workbook.Sheets['01.'].V2).toBeUndefined()
    expect(workbook.Sheets['01.'].A3?.v).toBe('P-002')
    expect(workbook.Sheets['01.'].F3?.v).toBe('01.EB-800')
    expect(workbook.Sheets['02.'].F3?.v).toBe('02.BP-1000')
    expect(workbook.Sheets['02.'].F4?.v).toBe('02.BP-800')
    expect(workbook.Sheets['03.'].F3?.v).toBe('03.CNC-1000')
    expect(workbook.Sheets['其他'].F3?.v).toBe('AB-OTHER')
  })

  it('builds a readable xlsx buffer for worker export', () => {
    const buffer = buildProductionScheduledPlanExcelBuffer([
      createOrder('001', '01.EB-800'),
    ])
    const workbook = XLSX.read(buffer, { type: 'array' })
    expect(workbook.SheetNames).toContain('01.')
  })
})
