import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createDashboardOrder } from '@/test/fixtures/orderStatusDashboard'
import { assignWorkshopStockToOrder, convertWorkshopOrderStock, getWorkshopStockTargets } from './apiWorkshopOrderStock'

const rpc = vi.hoisted(() => vi.fn())
vi.mock('./supabase', () => ({ default: { rpc } }))

describe('杂项成品调整到项目号', () => {
  const inventory = { id: 'stock-1', updated_at: '2026-12-16T08:00:00.123456Z', finished_quantity: 50 }
  const target = { id: 'order-1', projectNo: 'P-01', customer: '客户甲', deliveryDate: '2026-12-31' }
  beforeEach(() => {
    rpc.mockReset()
  })

  it('带上库存版本和取消信号，只使用服务端返回的匹配项目', async () => {
    const signal = new AbortController().signal
    const abortSignal = vi.fn().mockResolvedValue({ data: [target], error: null })
    rpc.mockReturnValueOnce({ abortSignal })
    await expect(getWorkshopStockTargets(inventory, signal)).resolves.toEqual([target])
    expect(abortSignal).toHaveBeenCalledWith(signal)
    expect(rpc).toHaveBeenCalledWith('get_workshop_stock_targets', {
      p_inventory_id: inventory.id,
      p_inventory_updated_at: inventory.updated_at,
    })
  })

  it('区分无匹配、损坏响应和权限错误', async () => {
    rpc.mockResolvedValueOnce({ data: [], error: null })
      .mockResolvedValueOnce({ data: [{ id: 'order-1', projectNo: ' ' }], error: null })
      .mockResolvedValueOnce({ data: null, error: { code: '42501', message: 'permission denied' } })
    await expect(getWorkshopStockTargets(inventory)).resolves.toEqual([])
    await expect(getWorkshopStockTargets(inventory)).rejects.toThrow('项目资料不完整')
    await expect(getWorkshopStockTargets(inventory)).rejects.toThrow('权限')
  })

  it.each([0, -1, 1.1, Number.NaN, Infinity, 51, 2147483648])('拒绝无效或超量支数 %s', async (quantity) => {
    await expect(assignWorkshopStockToOrder({ inventory, target, quantity })).rejects.toThrow()
    expect(rpc).not.toHaveBeenCalled()
  })

  it.each([1, 30, 50])('每次调整 %i 支仅提交一笔，使用选定项目和原始库存版本', async (quantity) => {
    rpc.mockResolvedValueOnce({ data: 'out-1', error: null })
    await expect(assignWorkshopStockToOrder({ inventory, target, quantity })).resolves.toBe('out-1')
    expect(rpc).toHaveBeenCalledOnce()
    expect(rpc).toHaveBeenCalledWith('assign_workshop_stock_to_order', {
      p_inventory_id: inventory.id,
      p_inventory_updated_at: inventory.updated_at,
      p_order_id: target.id,
      p_project_no: target.projectNo,
      p_quantity: quantity,
    })
  })

  it('库存版本冲突、缺少出库凭证都不报告成功', async () => {
    const args = { inventory, target, quantity: 3 }
    rpc.mockResolvedValueOnce({ error: { code: 'P0001', message: '成品库存已变化，请刷新库存后重新选择' } })
      .mockResolvedValueOnce({ data: null, error: null })
    await expect(assignWorkshopStockToOrder(args)).rejects.toThrow('成品库存已变化')
    await expect(assignWorkshopStockToOrder(args)).rejects.toThrow('出库凭证')
  })
})

describe('转库存料服务边界', () => {
  it.each([
    { inventoryQuantity: 0 },
    { inventoryQuantity: -1 },
    { inventoryQuantity: 1.5 },
    { inventoryQuantity: Number.NaN },
    { inventoryQuantity: 2147483648 },
    { convertedQuantity: undefined },
    { convertedQuantity: -1 },
    { length_mm: null },
    { length_mm: 0 },
    { length_mm: -5 },
    { length_mm: Number.NaN },
    { project_no: ' ' },
    { product_model: null },
    { id: '' },
  ])('没有有效的项目库存快照时拒绝提交 %j', async (overrides) => {
    await expect(convertWorkshopOrderStock(createDashboardOrder({
      inventoryQuantity: 8,
      convertedQuantity: 0,
      ...overrides,
    }))).rejects.toThrow()
    expect(rpc).not.toHaveBeenCalled()
  })

  it('没有入库凭证时不得报告成功', async () => {
    rpc.mockResolvedValueOnce({ data: null, error: null })
    await expect(convertWorkshopOrderStock(createDashboardOrder({
      inventoryQuantity: 8,
      convertedQuantity: 0,
    }))).rejects.toThrow('入库凭证')
  })
})
