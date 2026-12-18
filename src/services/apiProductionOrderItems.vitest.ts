import { beforeEach, describe, expect, it, vi } from 'vitest'
import { calculateProductionOrderHourSummary } from './apiProductionOrderCalculations'
import {
  addProductionOrderItem,
  addProductionOrderItems,
  calculateQualifiedHours,
  resolveProductionOrderItemStandardSeconds,
} from './apiProductionOrderItems'

const mocks = vi.hoisted(() => ({
  insertedPayloads: [] as Array<Record<string, unknown>[]>,
  resolveStandardSecondsBatch: vi.fn(),
  salesOrderChunks: [] as string[][],
  salesOrderRows: [] as Array<{
    project_no: string
    length_mm: number | null
    material_code: string | null
  }>,
}))

vi.mock('./apiProcessStandards', () => ({
  resolveStandardSecondsBatch: mocks.resolveStandardSecondsBatch,
}))

vi.mock('./supabase', () => ({
  default: {
    from: (table: string) => {
      if (table === 'production_order_items') {
        let pendingPayloads: Record<string, unknown>[] = []
        const insertChain: Record<string, unknown> = {
          select: () => insertChain,
          then: (resolve: (val: unknown) => unknown) =>
            resolve({
              data: pendingPayloads.map((payload, index) => ({
                id: `item-${index + 1}`,
                ...payload,
              })),
              error: null,
            }),
        }
        return {
          insert: (payloads: Record<string, unknown>[]) => {
            pendingPayloads = payloads
            mocks.insertedPayloads.push(payloads)
            return insertChain
          },
        }
      }

      let currentChunk: string[] = []
      let from = 0
      let to = 999
      const chain: Record<string, unknown> = {
        select: () => chain,
        in: (_col: string, chunk: string[]) => {
          currentChunk = chunk
          mocks.salesOrderChunks.push(chunk)
          return chain
        },
        order: () => chain,
        range: (start: number, end: number) => {
          from = start
          to = end
          return chain
        },
        then: (resolve: (val: unknown) => unknown) => {
          const matched = mocks.salesOrderRows.filter(row =>
            currentChunk.includes(row.project_no),
          )
          return resolve({ data: matched.slice(from, to + 1), error: null })
        },
      }
      return chain
    },
  },
}))

describe('apiProductionOrderItems & apiProductionOrderCalculations', () => {
  beforeEach(() => {
    mocks.insertedPayloads.length = 0
    mocks.resolveStandardSecondsBatch.mockReset()
    mocks.salesOrderChunks.length = 0
    mocks.salesOrderRows.length = 0
  })

  it('按净工时半分位舍入，微量合格工时不误报零标准', () => {
    const result = calculateProductionOrderHourSummary([
      { standard_seconds: 1, qualified_hours: 0, qualified_quantity: 1 },
      { standard_seconds: 30, qualified_hours: 0.3, defect_hours: 0.025 },
    ])
    expect(result.totalQualifiedHours).toBe(0.28)
    expect(result.hasZeroStandardQualifiedItem).toBe(false)
  })

  it('calculateQualifiedHours 使用与 SQL NUMERIC 一致的远离零舍入', () => {
    expect(calculateQualifiedHours(36.18, 100)).toBe(1.01)
    expect(calculateQualifiedHours(5.22, 100)).toBe(0.15)
  })

  it('resolveProductionOrderItemStandardSeconds 不覆写 DB 已算好的工时并保留未截断不良工时', async () => {
    mocks.salesOrderRows.push({
      project_no: 'P-2',
      length_mm: 1200,
      material_code: 'M-02',
    })
    mocks.resolveStandardSecondsBatch.mockResolvedValue([6])

    const resolved = await resolveProductionOrderItemStandardSeconds([
      {
        project_no: 'P-1',
        product_model: '800',
        length_mm: 1000,
        operation: '切割',
        standard_seconds: 36.18,
        qualified_quantity: 100,
        qualified_hours: 1.01,
        defect_hours: 0.0033333333,
      },
      {
        project_no: ' P-2 ',
        product_model: '800',
        length_mm: 1000,
        operation: '精切',
        standard_seconds: 0,
        qualified_quantity: 100,
        qualified_hours: 0,
        defect_quantity_1: 1,
        defect_reason_1: '加工',
        defect_hours: 0,
      },
    ])

    expect(resolved[0].qualified_hours).toBe(1.01)
    expect(resolved[0].defect_hours).toBe(0.0033333333)
    expect(resolved[1].standard_seconds).toBe(6)
    expect(resolved[1].qualified_hours).toBe(0.17)
    expect(resolved[1].defect_hours).toBeCloseTo(12 / 3600, 10)
  })

  it('calculateProductionOrderHourSummary 按 DB 口径先汇总正工时扣减不良工时再舍入', () => {
    const items = [
      { qualified_hours: 1, defect_hours: 12 / 3600, qualified_quantity: 10 },
      { qualified_hours: 1, defect_hours: 12 / 3600, qualified_quantity: 10 },
      { qualified_hours: 1, defect_hours: 12 / 3600, qualified_quantity: 10 },
    ]
    const summary = calculateProductionOrderHourSummary(items, 0.5, 4)

    expect(summary.positiveQualifiedHours).toBe(3)
    expect(summary.totalDefectHours).toBe(0.01)
    expect(summary.totalQualifiedHours).toBe(3.49)
    expect(summary.efficiency).toBeCloseTo(3.49 / 4, 10)
  })

  it('单条新增保留已匹配的零秒标准，不再用批查缓存覆盖', async () => {
    mocks.resolveStandardSecondsBatch.mockResolvedValue([100])
    const created = await addProductionOrderItem({
      order_id: 'order-1',
      project_no: 'P-9',
      product_model: '800',
      operation: '精切',
      standard_seconds: 0,
      theoretical_seconds: 20,
      incoming_qualified_quantity: 5,
      qualified_quantity: 5,
    })
    expect(mocks.resolveStandardSecondsBatch).not.toHaveBeenCalled()
    expect(created).toMatchObject({ standard_seconds: 0, theoretical_seconds: 20 })
  })

  it('addProductionOrderItems 在单次批量请求中补齐 standard_seconds 并插入全部明细', async () => {
    mocks.salesOrderRows.push({
      project_no: 'P-9',
      length_mm: 1500,
      material_code: 'MAT-9',
    })
    mocks.resolveStandardSecondsBatch.mockResolvedValue([12.5])

    const inserted = await addProductionOrderItems([
      {
        order_id: 'order-1',
        project_no: 'P-9',
        product_model: '800',
        length_mm: 1500,
        operation: '精切',
        standard_seconds: 0,
        incoming_qualified_quantity: 20,
        qualified_quantity: 18,
      },
      {
        order_id: 'order-1',
        project_no: 'P-9',
        product_model: '800',
        length_mm: 1500,
        operation: '包装',
        standard_seconds: 6,
        incoming_qualified_quantity: 18,
        qualified_quantity: 18,
      },
    ])

    expect(mocks.resolveStandardSecondsBatch).toHaveBeenCalledTimes(1)
    expect(mocks.insertedPayloads).toHaveLength(1)
    expect(mocks.insertedPayloads[0]).toHaveLength(2)
    expect(inserted[0].standard_seconds).toBe(12.5)
    expect(inserted[1].standard_seconds).toBe(6)
  })
})
