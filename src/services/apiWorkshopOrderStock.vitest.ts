import { describe, expect, it, vi } from 'vitest'
import { createDashboardOrder } from '@/test/fixtures/orderStatusDashboard'
import { convertWorkshopOrderStock } from './apiWorkshopOrderStock'

const rpc = vi.hoisted(() => vi.fn())
vi.mock('./supabase', () => ({ default: { rpc } }))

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
