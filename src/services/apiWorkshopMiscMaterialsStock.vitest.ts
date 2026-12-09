import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  createWorkshopMiscMaterialsStock,
  deleteWorkshopMiscMaterialsStock,
  getWorkshopMiscMaterialsStockList,
  updateWorkshopMiscMaterialsStockRemarks,
} from './apiWorkshopMiscMaterialsStock'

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

describe('车间杂项材料出入库服务', () => {
  beforeEach(() => {
    calls.length = 0
    mockRows.value = []
  })

  it.each([
    ['in', '入库'],
    ['out', '出库'],
  ] as const)('%s 拒绝三项全为 0 或非法数量', async (direction, label) => {
    await expect(
      createWorkshopMiscMaterialsStock(direction, {
        inventory_id: 'inventory-1',
        raw_material_quantity: 0,
        semi_finished_quantity: 0,
        finished_quantity: 0,
        remarks: '',
      }),
    ).rejects.toThrow(`请至少填写一项大于 0 的${label}数量`)

    for (const invalid of [-1, 1.5, Number.NaN]) {
      await expect(
        createWorkshopMiscMaterialsStock(direction, {
          inventory_id: 'inventory-1',
          raw_material_quantity: invalid,
          semi_finished_quantity: 1,
          finished_quantity: 0,
          remarks: '',
        }),
      ).rejects.toThrow(`原材料${label}数量必须为非负整数`)
    }
    expect(calls).toHaveLength(0)
  })

  it('未选择材料时不写库', async () => {
    await expect(
      createWorkshopMiscMaterialsStock('in', {
        inventory_id: '',
        raw_material_quantity: 1,
        semi_finished_quantity: 0,
        finished_quantity: 0,
        remarks: '',
      }),
    ).rejects.toThrow('请选择材料')
    expect(calls).toHaveLength(0)
  })

  it('按方向写入对应流水表，支持同时填写三项数量且快照由数据库填写', async () => {
    await createWorkshopMiscMaterialsStock('in', {
      inventory_id: 'inventory-1',
      raw_material_quantity: 5,
      semi_finished_quantity: 2,
      finished_quantity: 0,
      remarks: '  采购到货 ',
    })
    await createWorkshopMiscMaterialsStock('out', {
      inventory_id: 'inventory-1',
      raw_material_quantity: 0,
      semi_finished_quantity: 1,
      finished_quantity: 3,
      remarks: '',
    })

    expect(calls).toEqual([
      {
        table: 'workshop_misc_materials_stock_in',
        operation: 'insert',
        payload: {
          inventory_id: 'inventory-1',
          raw_material_quantity: 5,
          semi_finished_quantity: 2,
          finished_quantity: 0,
          remarks: '采购到货',
        },
      },
      {
        table: 'workshop_misc_materials_stock_out',
        operation: 'insert',
        payload: {
          inventory_id: 'inventory-1',
          raw_material_quantity: 0,
          semi_finished_quantity: 1,
          finished_quantity: 3,
          remarks: '',
        },
      },
    ])
  })

  it('编辑只更新备注，删除走对应表', async () => {
    await updateWorkshopMiscMaterialsStockRemarks('out', {
      id: 'r-1',
      remarks: ' 改 ',
    })
    await deleteWorkshopMiscMaterialsStock('in', 'r-2')

    expect(calls.filter(c => c.operation === 'update' || c.operation === 'delete')).toEqual([
      {
        table: 'workshop_misc_materials_stock_out',
        operation: 'update',
        payload: { remarks: '改' },
      },
      { table: 'workshop_misc_materials_stock_in', operation: 'delete' },
    ])
  })

  it('支持按 materialDataId 通过 inner join 并行查询详情流水并剥离关联对象', async () => {
    mockRows.value = [
      {
        id: 'row-1',
        inventory_id: 'inv-1',
        model: '196-A01',
        customer_model: '',
        specification: '2mm',
        category: '铝材',
        raw_material_quantity: 5,
        semi_finished_quantity: 0,
        finished_quantity: 0,
        total_quantity: 5,
        remarks: '',
        created_at: '2026-12-01T00:00:00.000Z',
        updated_at: '2026-12-01T00:00:00.000Z',
        inventory: { material_data_id: 'material-1' },
      },
    ]

    const result = await getWorkshopMiscMaterialsStockList('out', {
      page: 1,
      pageSize: 10,
      materialDataId: 'material-1',
    })

    expect(calls).toContainEqual({
      table: 'workshop_misc_materials_stock_out',
      operation: 'select',
      payload: '*, inventory:workshop_misc_materials_inventory!inner(material_data_id)',
    })
    expect(calls).toContainEqual({
      table: 'workshop_misc_materials_stock_out',
      operation: 'eq',
      payload: { column: 'inventory.material_data_id', value: 'material-1' },
    })
    expect(result.items[0]).not.toHaveProperty('inventory')
    expect(result.total).toBe(1)
  })
})
