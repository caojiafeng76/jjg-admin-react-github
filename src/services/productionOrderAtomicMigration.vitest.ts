import { readFileSync } from 'node:fs'
import { expect, it, vi } from 'vitest'
import { saveProductionOrder } from './apiProductionOrderSave'

const rpc = vi.hoisted(() => vi.fn())
vi.mock('./supabase', () => ({ default: { rpc } }))

const sql = readFileSync('supabase/migrations/20261215100000_atomic_production_order.sql', 'utf8').replace(/\s+/g, ' ')

it('事务使用调用者权限，按工单版本和归属校验增删改', () => {
  expect(sql).toContain('security invoker set search_path = \'\'')
  expect(sql).toContain('from public, anon')
  expect(sql).toContain('to authenticated')
  expect(sql).toContain('where id = p_id and updated_at = p_version')
  expect(sql).toContain('where order_id = target and id = any(p_removed)')
  expect(sql).toContain('removed_count <> cardinality(p_removed) then raise exception')
  expect(sql).toContain('where id = line.id and order_id = target; if not found then raise exception')
  expect(sql).toContain('defect_quantity_1 + defect_quantity_2 + outsource_defect_quantity + setup_defect_quantity ) not valid')
})

it('一次提交版本、删除项和明细，零标准保持原值', async () => {
  rpc.mockResolvedValueOnce({ error: null })
  const item = { project_no: 'P', product_model: null, length_mm: null, customer_model: null, operation: '加工', standard_seconds: 0, qualified_quantity: 2, incoming_qualified_quantity: 2, defect_reason_1: null, defect_quantity_1: 0, defect_reason_2: null, defect_quantity_2: 0, outsource_defect_quantity: 0, outsource_defect_reason: null, outsource_unit: null, setup_defect_quantity: 0, setup_responsible: null }
  await saveProductionOrder({ id: 'order', version: 'v1', order: { work_hours: 8 }, items: [item], removed: ['old'] })
  expect(rpc).toHaveBeenCalledExactlyOnceWith('save_production_order', {
    p_id: 'order',
    p_version: 'v1',
    p_order: { work_hours: 8 },
    p_removed: ['old'],
    p_items: [{ ...item, theoretical_seconds: 0, data_category: 'A' }],
  })
})

it('新建时显式传入两个空值，编辑缺失版本时不提交', async () => {
  rpc.mockClear().mockResolvedValueOnce({ error: null })
  const input = { id: null, version: null, order: { work_hours: 8 }, items: [], removed: [] }
  await saveProductionOrder(input)
  await expect(saveProductionOrder({ ...input, id: 'order' })).rejects.toThrow('版本不完整')
  expect(rpc).toHaveBeenCalledExactlyOnceWith('save_production_order', expect.objectContaining({ p_id: null, p_version: null }))
})
