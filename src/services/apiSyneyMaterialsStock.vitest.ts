import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  createSyneyMaterialsStock,
  deleteSyneyMaterialsStock,
  getSyneyMaterialsStockList,
  updateSyneyMaterialsStockRemarks,
} from './apiSyneyMaterialsStock'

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

describe('西尼材料出入库服务', () => {
  beforeEach(() => {
    calls.length = 0
    mockRows.value = []
  })

  it.each([
    ['in', '入库'],
    ['out', '出库'],
  ] as const)('%s 拒绝非正整数数量', async (direction, label) => {
    for (const quantity of [0, -1, 1.5, Number.NaN]) {
      await expect(
        createSyneyMaterialsStock(direction, {
          inventory_id: 'inventory-1',
          quantity,
          remarks: '',
        }),
      ).rejects.toThrow(`${label}数量必须为正整数`)
    }
    expect(calls).toHaveLength(0)
  })

  it('未选择材料时不写库', async () => {
    await expect(
      createSyneyMaterialsStock('in', { inventory_id: '', quantity: 1, remarks: '' }),
    ).rejects.toThrow('请选择材料')
    expect(calls).toHaveLength(0)
  })

  it('按方向写入对应流水表，只传库存 ID、数量、备注，快照由数据库填写', async () => {
    await createSyneyMaterialsStock('in', {
      inventory_id: 'inventory-1',
      quantity: 5,
      remarks: '  采购到货 ',
    })
    await createSyneyMaterialsStock('out', {
      inventory_id: 'inventory-1',
      quantity: 2,
      remarks: '',
    })

    expect(calls).toEqual([
      {
        table: 'syney_materials_stock_in',
        operation: 'insert',
        payload: { inventory_id: 'inventory-1', quantity: 5, remarks: '采购到货' },
      },
      {
        table: 'syney_materials_stock_out',
        operation: 'insert',
        payload: { inventory_id: 'inventory-1', quantity: 2, remarks: '' },
      },
    ])
  })

  it('编辑只更新备注，删除走对应表', async () => {
    await updateSyneyMaterialsStockRemarks('out', { id: 'r-1', remarks: ' 改 ' })
    await deleteSyneyMaterialsStock('in', 'r-2')

    expect(calls.filter(c => c.operation === 'update' || c.operation === 'delete')).toEqual([
      { table: 'syney_materials_stock_out', operation: 'update', payload: { remarks: '改' } },
      { table: 'syney_materials_stock_in', operation: 'delete' },
    ])
  })

  it('支持按 materialDataId 通过 inner join 并行查询详情流水并剥离关联对象', async () => {
    mockRows.value = [
      {
        id: 'row-1',
        inventory_id: 'inv-1',
        material_name: '钢板',
        specification: '2mm',
        unit: '张',
        quantity: 10,
        remarks: '',
        created_at: '2026-12-01T00:00:00.000Z',
        updated_at: '2026-12-01T00:00:00.000Z',
        inventory: { material_data_id: 'material-1' },
      },
    ]

    const result = await getSyneyMaterialsStockList('in', {
      page: 1,
      pageSize: 10,
      materialDataId: 'material-1',
    })

    expect(calls).toContainEqual({
      table: 'syney_materials_stock_in',
      operation: 'select',
      payload: '*, inventory:syney_materials_inventory!inner(material_data_id)',
    })
    expect(calls).toContainEqual({
      table: 'syney_materials_stock_in',
      operation: 'eq',
      payload: { column: 'inventory.material_data_id', value: 'material-1' },
    })
    expect(result.items[0]).not.toHaveProperty('inventory')
    expect(result.total).toBe(1)
  })
})
