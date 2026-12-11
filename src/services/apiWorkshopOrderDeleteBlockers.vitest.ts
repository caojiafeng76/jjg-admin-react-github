import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getWorkshopOrderDeleteBlockers } from './apiWorkshopOrderDeleteBlockers'

const dbMock = vi.hoisted(() => ({
  salesOrders: [] as Array<{ id: string, project_no: string | null }>,
  rpc: vi.fn(),
}))

vi.mock('./supabase', () => ({
  default: {
    from: (_table: string) => {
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
          const rows = dbMock.salesOrders.filter(row => chunk.includes(row.id))
          return resolve({ data: rows.slice(from, to + 1), error: null })
        },
      }
      return chain
    },
    rpc: dbMock.rpc,
  },
}))

describe('apiWorkshopOrderDeleteBlockers', () => {
  beforeEach(() => {
    dbMock.salesOrders.length = 0
    dbMock.rpc.mockReset()
  })

  it('通过 get_workshop_order_delete_blockers RPC 服务端聚合并返回拦截详情', async () => {
    dbMock.salesOrders.push(
      { id: 'order-1', project_no: 'P-1' },
      { id: 'order-2', project_no: ' P-2 ' },
      { id: 'order-3', project_no: null },
    )

    dbMock.rpc.mockResolvedValueOnce({
      data: [
        {
          project_no: 'P-1',
          production_item_count: 1000,
          extrusion_production_item_count: 0,
          order_dates: ['2026-12-01'],
        },
        {
          project_no: 'P-2',
          production_item_count: '1',
          extrusion_production_item_count: '2',
          order_dates: ['2026-12-02'],
        },
      ],
      error: null,
    })

    const blockers = await getWorkshopOrderDeleteBlockers([
      'order-1',
      'order-2',
      'order-3',
    ])
    expect(dbMock.rpc).toHaveBeenCalledWith(
      'get_workshop_order_delete_blockers',
      { p_project_nos: ['P-1', 'P-2'] },
    )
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
        extrusionProductionItemCount: 2,
        orderDates: ['2026-12-02'],
      },
    ])
  })

  it('空 project_no 时直接跳过 RPC 调用', async () => {
    dbMock.salesOrders.push({ id: 'order-3', project_no: '  ' })
    const blockers = await getWorkshopOrderDeleteBlockers(['order-3'])
    expect(dbMock.rpc).not.toHaveBeenCalled()
    expect(blockers).toEqual([])
  })
})
