import type {
  WorkshopOrder,
  WorkshopOrderProcessSchedule,
} from '@/features/workshop/OrderList'

import { describe, expect, it } from 'vitest'
import {
  getMatchedDailyStandardCapacity,
  getOrderScheduledQuantity,
  getScheduledQuantityFromRows,
  parseSchedulingProcesses,
  percent,
  reconcileProcessSchedulesWithFlow,
} from './apiProductionSchedulingCalculations'

function makeSchedule(
  overrides: Partial<WorkshopOrderProcessSchedule>,
): WorkshopOrderProcessSchedule {
  return {
    id: 'schedule-1',
    process_code: '①',
    process_name: '精切',
    status: '已排',
    operator_id: null,
    operator_name: null,
    required_production_date: null,
    scheduled_date: '2026-10-01',
    last_scheduled_date: null,
    scheduled_quantity: 40,
    remark: null,
    ...overrides,
  }
}

describe('订单排产计算函数', () => {
  it('按工序编号解析工序，无编号时按名称解析并把"自动切"归为切割', () => {
    expect(parseSchedulingProcesses('①③①')).toEqual([
      { code: '①', name: '精切' },
      { code: '③', name: 'CNC' },
    ])
    expect(parseSchedulingProcesses('自动切 / 冲床')).toEqual([
      { code: '②', name: '切割' },
      { code: '④', name: '冲床' },
    ])
    expect(parseSchedulingProcesses('  ')).toEqual([])
  })

  it('已排数量不足订单数量时补一条余排记录', () => {
    const schedules = reconcileProcessSchedulesWithFlow({
      order_quantity: 100,
      process_flow: '①',
      process_schedules: [makeSchedule({})],
    })

    expect(schedules).toHaveLength(2)
    expect(schedules[1]).toMatchObject({
      process_code: '①',
      status: '余排',
      scheduled_quantity: 60,
      last_scheduled_date: '2026-10-01',
    })
  })

  it('订单已排数量取各工序已排合计的最大值', () => {
    const order = {
      order_quantity: 100,
      process_flow: '①②',
      process_schedules: [
        makeSchedule({ id: 'a', scheduled_quantity: 30 }),
        makeSchedule({ id: 'b', scheduled_quantity: 50 }),
        makeSchedule({
          id: 'c',
          process_code: '②',
          process_name: '切割',
          scheduled_quantity: 60,
        }),
      ],
    } as unknown as WorkshopOrder

    expect(getOrderScheduledQuantity(order)).toBe(80)
  })

  it('百分比保留一位小数，总数为 0 时返回 0', () => {
    expect(percent(1, 3)).toBe(33.3)
    expect(percent(5, 0)).toBe(0)
  })

  it('长度或料号缺失时不误命中 A 类标准并正确回退到 B 类标准产能', () => {
    const standardRows = [
      {
        record_type: 'A',
        model: 'M-1',
        part_no: '',
        length: null as unknown as number,
        operation: '精切',
        standard_seconds: 10,
      },
      {
        record_type: 'B',
        model: 'M-1',
        part_no: null,
        length: 0,
        operation: '精切',
        standard_seconds: 20,
      },
    ]

    const capacity = getMatchedDailyStandardCapacity({
      order: {
        product_model: 'M-1',
        material_code: '',
        length_mm: 0,
        process_flow: '①',
      } as unknown as WorkshopOrder,
      standardRows,
    })

    // 20s 标准工时对应产能应严格大于 10s 的一半，确认命中 B 类(20s)而非 A 类(10s)
    const capacityA = getMatchedDailyStandardCapacity({
      order: {
        product_model: 'M-1',
        material_code: 'P-1',
        length_mm: 1000,
        process_flow: '①',
      } as unknown as WorkshopOrder,
      standardRows: [
        {
          record_type: 'A',
          model: 'M-1',
          part_no: 'P-1',
          length: 1000,
          operation: '精切',
          standard_seconds: 10,
        },
      ],
    })
    expect(capacity).not.toBeNull()
    expect(capacityA).not.toBeNull()
    expect(capacity!).toBeCloseTo(capacityA! / 2, 2)
  })

  it('线性索引对账仅消费一次匹配记录并可复用预归并列表计算已排数量', () => {
    const order = {
      order_quantity: 100,
      process_flow: '①②',
      process_schedules: [
        makeSchedule({ id: 'dup-1', process_code: '①', process_name: '自动切', scheduled_quantity: 40 }),
        makeSchedule({ id: 'c2', process_code: '②', process_name: '切割', scheduled_quantity: 70 }),
      ],
    } as unknown as WorkshopOrder

    const rows = reconcileProcessSchedulesWithFlow(order)
    expect(rows.filter(r => r.status === '已排').map(r => r.id)).toEqual(['dup-1', 'c2'])
    expect(getScheduledQuantityFromRows(100, rows)).toBe(70)
  })
})
