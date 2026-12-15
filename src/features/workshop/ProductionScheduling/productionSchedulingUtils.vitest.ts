import type { ProductionSchedulingOrder } from '@/services/apiProductionScheduling'
import { describe, expect, it } from 'vitest'
import {
  formatSchedulingPayload,
  getProgressText,
  parseProjectNoDate,
} from './productionSchedulingUtils'

function createSchedulingOrder(
  overrides: Partial<ProductionSchedulingOrder> = {},
): ProductionSchedulingOrder {
  return {
    id: 'order-1',
    project_no: '25052702-01',
    order_quantity: 100,
    transfer_quantity: 0,
    transfer_rate: 0,
    progress_status: '未开工',
    progress_percent: null,
    planned_start_date: null,
    planned_finish_date: null,
    product_delivery_date: null,
    process_requirement: null,
    tooling_status: null,
    responsible_person_ids: [],
    responsible_person_names: [],
    scheduling_remark: null,
    processed_quantity: 0,
    scheduled_quantity: 0,
    scheduled_rate: 0,
    total_pending_quantity: 100,
    transfer_latest_date: null,
    transfer_latest_workshop: null,
    transfer_record_count: 0,
    remaining_schedule_quantity: 100,
    remaining_schedule_rate: 100,
    processed_rate: 0,
    ...overrides,
  } as ProductionSchedulingOrder
}

describe('productionSchedulingUtils', () => {
  it('parseProjectNoDate 严格校验公历日期，拒绝越界日期静默进位', () => {
    expect(parseProjectNoDate(' 25052702-01 ')).toBe('2025-05-27')
    expect(parseProjectNoDate('24022901')).toBe('2024-02-29')
    expect(parseProjectNoDate('25023101')).toBeNull()
    expect(parseProjectNoDate('25022901')).toBeNull()
    expect(parseProjectNoDate('25043101')).toBeNull()
    expect(parseProjectNoDate('25130101')).toBeNull()
    expect(parseProjectNoDate('25000001')).toBeNull()
    expect(parseProjectNoDate('')).toBeNull()
  })

  it('formatSchedulingPayload 保留用户编辑后的进度状态与手动进度百分比', () => {
    const employeeMap = new Map([['e1', '张三']])
    const order = createSchedulingOrder({
      transfer_quantity: 40,
      transfer_rate: 40,
      progress_status: '进行中',
      progress_percent: 40,
    })

    // 即使已有转移记录，手动修改为「延期」也必须保留
    const delayedPayload = formatSchedulingPayload(
      order,
      {
        responsible_person_ids: ['e1'],
        progress_status: '延期',
        progress_percent: 40,
      },
      employeeMap,
    )
    expect(delayedPayload.progress_status).toBe('延期')
    expect(delayedPayload.responsible_person_names).toEqual(['张三'])

    // 无转移记录时，手动填写的当前进度与进度百分比不得被旧 order 覆盖
    const manualOrder = createSchedulingOrder({
      transfer_quantity: 0,
      transfer_rate: 0,
      progress_status: '未开工',
      progress_percent: null,
    })
    const manualPayload = formatSchedulingPayload(
      manualOrder,
      {
        progress_status: '进行中',
        progress_percent: 55,
      },
      employeeMap,
    )
    expect(manualPayload.progress_status).toBe('进行中')
    expect(manualPayload.progress_percent).toBe(55)
    const manual = createSchedulingOrder({ progress_status: '进行中', progress_percent: 55 })
    expect(getProgressText(manual)).toBe('进行中（55.0%）')
    expect(getProgressText({ ...manual, transfer_quantity: 1 })).toBe('进行中（0.0%）')
  })
})
