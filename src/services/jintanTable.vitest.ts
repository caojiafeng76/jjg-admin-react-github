import { expect, it, vi } from 'vitest'
import { jintanKeys } from '@/features/jintan/queryKeys'
import { getAllBomHistory } from './apiJintanBom'
import { getJintanPartsInventoryForExport, getJintanPartsInventoryList, getJintanPartsInventoryStatusSummary } from './apiJintanPartsInventory'
import { applyTableView, localRows, normalizeView, PARTS_STOCK_OUT_FIELDS } from './jintanTable'

const rpc = vi.hoisted(() => vi.fn())
const from = vi.hoisted(() => vi.fn())
vi.mock('./supabase', () => ({ default: { rpc, from } }))

it('组合条件按列相交，区间保留零值、负数和结束当天，排序不改变原数组', () => {
  const rows = [0, -2, 10, 2].map((quantity, i) => ({ quantity, item_type: i === 3 ? 'B' : 'A', remarks: i === 2 ? '其他' : 'A_%', created_at: '2026-12-01T23:59:59' }))
  expect(localRows(rows, { filters: { quantity: ['-2', '0'], item_type: ['A', 'B'], remarks: ['a_%'], created_at: ['', '2026-12-01'] }, sort: { key: 'quantity', order: 'ascend' } })).toEqual([rows[1], rows[0]])
  expect(localRows(rows, { sort: { key: 'quantity', order: 'descend' } }).map(r => r.quantity)).toEqual([10, 2, 0, -2])
  expect(localRows(rows, {}).map(r => r.quantity)).toEqual([0, -2, 10, 2])
  expect(localRows([{ material: null }, { material: '' }, { material: '钢' }], { filters: { material: [''] } })).toHaveLength(2)
})

it('仅接受可见列并转义通配符，按实际件数和日期查询', () => {
  const query = { ilike: vi.fn(), order: vi.fn(), gte: vi.fn(), lt: vi.fn(), not: vi.fn(), in: vi.fn() }
  const view = normalizeView({ sort: { key: 'quantity', order: 'ascend' }, filters: { part_name: ['A_%'], item_type: ['B', 'C'], quantity: ['0', ''], created_at: ['', '2026-12-01'], bom_batch_id: ['有来源'], id: ['1'] } }, PARTS_STOCK_OUT_FIELDS)
  expect(view.filters).not.toHaveProperty('id')
  applyTableView(query, PARTS_STOCK_OUT_FIELDS, view)
  expect(query.ilike).toHaveBeenCalledWith('part_name', '%A\\_\\%%')
  expect(query.not).toHaveBeenCalledWith('bom_batch_id', 'is', null)
  expect(query.in).toHaveBeenCalledWith('item_type', ['B'])
  expect(query.gte).toHaveBeenCalledWith('quantity', '0')
  expect(query.lt).toHaveBeenCalledWith('created_at', new Date(2026, 11, 2).toISOString())
  expect(query.order).toHaveBeenCalledWith('quantity', { ascending: true, nullsFirst: false })
  const params = { page: 1, pageSize: 10 }
  expect(jintanKeys.partsStockOut.list({ ...params, view })).not.toEqual(jintanKeys.partsStockOut.list(params))
  expect(normalizeView({ filters: { created_at: ['', '2026-02-30'] }, sort: { key: 'id', order: 'ascend' } }, PARTS_STOCK_OUT_FIELDS)).toEqual({})
})

it('批次读取跨过30条边界，后页重复时拒绝交付不完整结果', async () => {
  const data = Array.from({ length: 31 }, (_, i) => ({ id: String(i), filename: '表格', total: i }))
  const signal = new AbortController().signal
  rpc.mockImplementation((_, { args: { offset } }) => ({ abortSignal: () => ({ data: data.slice(offset, offset + 30) }) }))
  expect(await getAllBomHistory(signal)).toEqual(data)
  expect(rpc).toHaveBeenCalledWith('jintan_bom_stock_out', { op: 'history', args: { offset: 30 } })
  data[30] = data[0]
  await expect(getAllBomHistory(signal)).rejects.toThrow('批次数据已变更')
})

it('库存分页、导出和状态统计共用条件，分页前按数量排序并追加稳定主键', async () => {
  const queries: Array<ReturnType<typeof createRequest>> = []
  function createRequest() {
    return { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), gte: vi.fn().mockReturnThis(), order: vi.fn().mockReturnThis(), range: vi.fn().mockReturnThis(), data: [], count: 1 }
  }
  from.mockImplementation(() => {
    const query = createRequest()
    queries.push(query)
    return query
  })
  const view = { filters: { quantity: ['0', ''] }, sort: { key: 'quantity', order: 'descend' as const } }
  await getJintanPartsInventoryList({ page: 2, pageSize: 10, view })
  await getJintanPartsInventoryForExport({ view })
  expect(await getJintanPartsInventoryStatusSummary(undefined, undefined, undefined, view.filters)).toEqual({ danger: 1, warning: 1, safe: 1, unset: 1 })
  expect(queries).toHaveLength(6)
  for (const q of queries)expect(q.gte).toHaveBeenCalledWith('quantity', '0')
  expect(queries[0].range).toHaveBeenCalledWith(10, 19)
  expect(queries[0].order.mock.calls).toEqual(queries[1].order.mock.calls)
  expect(queries[0].order.mock.calls[0][0]).toBe('quantity')
  expect(queries[0].order.mock.calls.at(-1)?.[0]).toBe('id')
  expect(queries[0].order).toHaveBeenCalledBefore(queries[0].range)
})
