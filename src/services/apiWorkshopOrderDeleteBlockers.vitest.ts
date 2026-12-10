import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getWorkshopOrderDeleteBlockers } from './apiWorkshopOrderDeleteBlockers'

const dbMock = vi.hoisted(() => ({
  salesOrders: [] as Array<{ id: string, project_no: string | null }>,
  productionOrderItems: [] as Array<{
    id: string
    project_no: string
    order_id: string
    production_orders: { order_date: string } | null
  }>,
  extrusionItems: [] as Array<{ id: string, project_no: string | null }>,
}))

vi.mock('./supabase', () => ({
  default: {
    from: (table: string) => {
      let chunk: string[] = []
      let from = 0
      let to = 999
      const chain: Record<string, unknown> = {
        select: () => chain,
        in: (_col: string, values: string[]) => {
          chunk = values
          return chain
        },
        order: () => chain,
        range: (start: number, end: number) => {
          from = start
          to = end
          return chain
        },
        then: (resolve: (val: unknown) => unknown) => {
          if (table === 'sales_orders') {
            const rows = dbMock.salesOrders.filter(row => chunk.includes(row.id))
            return resolve({ data: rows.slice(from, to + 1), error: null })
          }
          if (table === 'production_order_items') {
            const rows = dbMock.productionOrderItems.filter(row =>
              chunk.includes(row.project_no),
            )
            return resolve({ data: rows.slice(from, to + 1), error: null })
          }
          const rows = dbMock.extrusionItems.filter(
            row => row.project_no && chunk.includes(row.project_no),
          )
          return resolve({ data: rows.slice(from, to + 1), error: null })
        },
      }
      return chain
    },
  },
}))

describe('apiWorkshopOrderDeleteBlockers', () => {
  beforeEach(() => {
    dbMock.salesOrders.length = 0
    dbMock.productionOrderItems.length = 0
    dbMock.extrusionItems.length = 0
  })

  it('分页拉取超过 1000 条关联工单明细，不会遗漏第 1001 条后的拦截记录', async () => {
    dbMock.salesOrders.push(
      { id: 'order-1', project_no: 'P-1' },
      { id: 'order-2', project_no: 'P-2' },
    )

    for (let i = 0; i < 1000; i++) {
      dbMock.productionOrderItems.push({
        id: `item-${i}`,
        project_no: 'P-1',
        order_id: 'po-1',
        production_orders: { order_date: '2026-12-01' },
      })
    }
    // 第 1001 条才出现 P-2 的生产工单明细
    dbMock.productionOrderItems.push({
      id: 'item-1000',
      project_no: 'P-2',
      order_id: 'po-2',
      production_orders: { order_date: '2026-12-02' },
    })

    const blockers = await getWorkshopOrderDeleteBlockers(['order-1', 'order-2'])
    expect(blockers).toEqual([
      {
        orderId: 'order-1',
        projectNo: 'P-1',
        productionItemCount: 1000,
        extrusionProductionItemCount: 0,
        orderDates: ['2026-12-01'],
      },
      {
        orderId: 'order-2',
        projectNo: 'P-2',
        productionItemCount: 1,
        extrusionProductionItemCount: 0,
        orderDates: ['2026-12-02'],
      },
    ])
  })
})
