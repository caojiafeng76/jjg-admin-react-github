import { expect, it, vi } from 'vitest'
import { importToolingStockOut } from './apiToolingStockOut'

const upsert = vi.hoisted(() => vi.fn())
vi.mock('./supabase', () => ({
  default: { from: () => ({
    select() { return this },
    in() { return this },
    order() { return this },
    range: async () => ({ data: [{ id: 'tool', tool_code: 'T' }], error: null }),
    upsert,
  }) },
}))

it('同一刀具出库预览重试沿用主键，内容相同的行分别计入', async () => {
  const rows = Array.from({ length: 250 }, () => ({
    tool_code: 'T',
    tool_name: '刀具',
    stock_out_quantity: 1,
    stock_out_date: '2026-12-15',
    recipient: '测试',
    purpose: '加工',
    collection_method: '新领取' as const,
    remarks: '',
  }))
  upsert.mockRejectedValueOnce(new Error('超时')).mockResolvedValueOnce({ error: null })
  await expect(importToolingStockOut(rows)).rejects.toThrow('超时')
  await importToolingStockOut(rows)
  expect(upsert).toHaveBeenCalledTimes(2)
  expect(upsert.mock.calls[0]).toEqual(upsert.mock.calls[1])
  expect(upsert.mock.calls[0][1]).toEqual({ onConflict: 'id', ignoreDuplicates: true })
  expect(new Set(upsert.mock.calls[0][0].map((row: { id: string }) => row.id)).size).toBe(250)
})
