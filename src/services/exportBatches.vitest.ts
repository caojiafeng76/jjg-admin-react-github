import { describe, expect, it, vi } from 'vitest'
import { getMaterialTransferExportData } from './apiMaterialTransfers'
import { getProductionDailyReportForExportChunked } from './apiProductionDailyReport'
import { getProductionOrdersForExportByFiltersChunked } from './apiProductionOrderExportData'
import { readExportBatches } from './exportBatches'

const { from, rpc } = vi.hoisted(() => ({ from: vi.fn(), rpc: vi.fn() }))
vi.mock('./supabase', () => ({ default: { from, rpc } }))

function mockPages(total: number) {
  const calls: { table: string, select: string, count: boolean, start: number, keys: string[], filters: string[] }[] = []
  from.mockImplementation((table: string) => {
    const call = { table, select: '', count: false, start: 0, keys: [] as string[], filters: [] as string[] }
    calls.push(call)
    let end = 0
    const query = {
      select(text: string, options?: { count: string }) {
        call.select = text
        call.count = options?.count === 'exact'
        return query
      },
      order() { return query },
      ilike(key: string) {
        call.filters.push(key)
        return query
      },
      in(_: string, keys: string[]) {
        call.keys = keys
        return query
      },
      range(start: number, to: number) {
        call.start = start
        end = to
        return query
      },
      then(resolve: (value: unknown) => void) {
        const data = table === 'sales_orders'
          ? call.keys.map(project_no => ({ project_no, order_quantity: 12, color_name: '蓝', product_category: '氧化', weight_per_meter_kg: 1 }))
          : Array.from({ length: Math.min(total, end + 1) - call.start }, (_, i) => {
              const id = String(i + call.start)
              return { id, project_no: table === 'material_transfers' ? id : 'P', created_at: '1', order_date: '2026-01-01', production_orders: { order_date: '2026-01-01' }, operation: '磨', items: [{ id: 'a' }, { id: 'b' }], item_filters: [{ id: 'a' }] }
            })
        resolve({ data, count: call.count ? total : null, error: null })
      },
    }
    return query
  })
  return calls
}
describe('导出分批读取', () => {
  it('限三并发，乱序结果依次交付', async () => {
    let active = 0
    let peak = 0
    const result: number[] = []
    await readExportBatches([3, 2, 1, 4], async (n) => {
      peak = Math.max(peak, ++active)
      await new Promise(resolve => setTimeout(resolve, n))
      active--
      return n
    }, n => result.push(n))
    expect(peak).toBe(3)
    expect(result).toEqual([3, 2, 1, 4])
  })
  it.each(['失败', '取消'])('%s后不交付残缺批次或发起后续请求', async (mode) => {
    const controller = new AbortController()
    const append = vi.fn()
    const read = vi.fn(async (n: number) => {
      if (n === 2) {
        if (mode === '失败')
          throw new Error('中断')
        controller.abort()
      }
      return n
    })
    await expect(readExportBatches([1, 2, 3, 4], read, append, controller.signal)).rejects.toThrow()
    expect(read).toHaveBeenCalledTimes(3)
    expect(append).not.toHaveBeenCalled()
  })
  it('600 张工单只需 20 次读取，筛选明细不截断完整明细', async () => {
    const calls = mockPages(600)
    const progress: number[] = []
    const rows = await getProductionOrdersForExportByFiltersChunked({ productModel: 'A' }, { onProgress: p => progress.push(p.loaded) })
    expect(calls).toHaveLength(20)
    expect(calls.filter(c => c.count)).toEqual([calls[0]])
    expect(calls.every(c => c.select.includes('items:production_order_items(') && c.select.includes('item_filters:production_order_items!inner') && c.filters.includes('item_filters.product_model'))).toBe(true)
    expect(rows).toHaveLength(600)
    expect(rows[0].items).toHaveLength(2)
    expect(rows[0]).not.toHaveProperty('item_filters')
    expect(progress).toEqual(Array.from({ length: 20 }, (_, i) => (i + 1) * 30))
  })
  it('日报尾页、同排序键和空结果', async () => {
    const calls = mockPages(801)
    const progress: number[] = []
    const result = await getProductionDailyReportForExportChunked({}, { onProgress: p => progress.push(p.loaded) })
    expect(result.rows.map(row => row.key)).toEqual(Array.from({ length: 801 }, (_, i) => String(i)))
    expect(progress).toEqual([200, 400, 600, 800, 801])
    expect(calls.filter(c => c.count)).toHaveLength(1)
    mockPages(0)
    expect((await getProductionDailyReportForExportChunked({})).rows).toEqual([])
  })
  it('900 个项目仅 9 次订单查询，进度使用转移汇总', async () => {
    const calls = mockPages(900)
    rpc.mockResolvedValue({ data: [{ project_no: '0', total_transfer_quantity: 12 }], error: null })
    const { rows, progressMap } = await getMaterialTransferExportData({ filters: {} })
    expect(calls.filter(c => c.table === 'sales_orders')).toHaveLength(9)
    expect(rows[0]).toMatchObject({ color_name: '蓝', product_category: '氧化' })
    expect(progressMap.get('0')?.isCompleted).toBe(true)
    expect(progressMap.get('1')?.isCompleted).toBe(false)
  })
  it('超千项目分片取汇总，末页保留实际转移量', async () => {
    mockPages(1001)
    rpc.mockReset().mockImplementation((_: string, params: { p_project_nos: string[] }) => ({ data: params.p_project_nos.map(project_no => ({ project_no, total_transfer_quantity: 12 })) }))
    const { progressMap } = await getMaterialTransferExportData({ filters: {} })
    expect(rpc.mock.calls.map(call => call[1].p_project_nos.length)).toEqual([1000, 1])
    expect(progressMap.get('1000')?.isCompleted).toBe(true)
  })
})
