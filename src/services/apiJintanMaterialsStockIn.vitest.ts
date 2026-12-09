import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  createJintanMaterialsStockIn,
  deleteJintanMaterialsStockIn,
  getJintanMaterialsStockInList,
  updateJintanMaterialsStockInRemarks,
} from './apiJintanMaterialsStockIn'

const calls: Array<{ table: string, operation: string, payload?: unknown }> = []
const mockRows = vi.hoisted(() => ({ value: [] as Record<string, unknown>[] }))

vi.mock('./supabase', () => ({
  default: {
    from(table: string) {
      const query = {
        insert(payload: unknown) {
          calls.push({ table, operation: 'insert', payload })
          return Promise.resolve({ error: null })
        },
        update(payload: unknown) {
          calls.push({ table, operation: 'update', payload })
          return query
        },
        delete() {
          calls.push({ table, operation: 'delete' })
          return query
        },
        eq(column: string, value: unknown) {
          calls.push({ table, operation: 'eq', payload: { column, value } })
          return query
        },
        select(columns?: string) {
          if (columns) {
            calls.push({ table, operation: 'select', payload: columns })
          }
          return query
        },
        order() {
          return query
        },
        range() {
          return Promise.resolve({
            data: mockRows.value,
            error: null,
            count: mockRows.value.length,
          })
        },
        single() {
          return Promise.resolve({ error: null, data: { id: 'record-1' } })
        },
      }
      return query
    },
  },
}))

describe('金檀木业素材入库服务', () => {
  beforeEach(() => {
    calls.length = 0
    mockRows.value = []
  })

  it.each([0, -1, 1.5, Number.NaN])('拒绝无效入库数量 %s', async (quantity) => {
    await expect(
      createJintanMaterialsStockIn({
        inventory_id: 'inventory-1',
        quantity,
        remarks: '',
      }),
    ).rejects.toThrow('入库数量必须为正整数')
    expect(calls).toHaveLength(0)
  })

  it('只写入入库流水，库存由数据库事务联动', async () => {
    await createJintanMaterialsStockIn({
      inventory_id: 'inventory-1',
      quantity: 4,
      remarks: ' 到货 ',
    })
    expect(calls).toEqual([
      {
        table: 'jintan_materials_stock_in',
        operation: 'insert',
        payload: {
          inventory_id: 'inventory-1',
          quantity: 4,
          remarks: '到货',
        },
      },
    ])
  })

  it('编辑仅提交备注，删除仅删除流水', async () => {
    await updateJintanMaterialsStockInRemarks({
      id: 'record-1',
      remarks: ' 修正 ',
    })
    await deleteJintanMaterialsStockIn('record-1')
    expect(calls.filter(c => c.operation === 'update' || c.operation === 'delete')).toEqual([
      {
        table: 'jintan_materials_stock_in',
        operation: 'update',
        payload: { remarks: '修正' },
      },
      { table: 'jintan_materials_stock_in', operation: 'delete' },
    ])
  })

  it('支持按 materialDataId 通过 inner join 并行查询详情流水并剥离关联对象', async () => {
    mockRows.value = [
      {
        id: 'row-1',
        inventory_id: 'inv-1',
        item_type: 'A',
        material_model: '140U',
        material_name: '横梁',
        specification: '2米',
        material: '6063铝合金',
        quantity: 12,
        remarks: '',
        created_at: '2026-12-01T00:00:00.000Z',
        updated_at: '2026-12-01T00:00:00.000Z',
        inventory: { material_data_id: 'material-1' },
      },
    ]

    const result = await getJintanMaterialsStockInList({
      page: 1,
      pageSize: 10,
      materialDataId: 'material-1',
    })

    expect(calls).toContainEqual({
      table: 'jintan_materials_stock_in',
      operation: 'select',
      payload: '*, inventory:jintan_materials_inventory!inner(material_data_id)',
    })
    expect(calls).toContainEqual({
      table: 'jintan_materials_stock_in',
      operation: 'eq',
      payload: { column: 'inventory.material_data_id', value: 'material-1' },
    })
    expect(result.items[0]).not.toHaveProperty('inventory')
    expect(result.total).toBe(1)
  })
})
