import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createWorkshopMiscMaterialsData } from './apiWorkshopMiscMaterialsData'
import { updateWorkshopMiscMaterialsInventoryBatch } from './apiWorkshopMiscMaterialsInventory'

const from = vi.hoisted(() => vi.fn())
vi.mock('./supabase', () => ({ default: { from } }))

const material = { model: 'M', customer_model: 'C', specification: '120', category: '半成品' }
const row = { ...material, raw_material_quantity: 0, semi_finished_quantity: 12, finished_quantity: 0, remarks: '' }
const query = {
  select: vi.fn().mockReturnThis(),
  in: vi.fn().mockReturnThis(),
  order: vi.fn().mockReturnThis(),
  eq: vi.fn().mockReturnThis(),
  limit: vi.fn().mockResolvedValue({ data: [] }),
  range: vi.fn(),
  insert: vi.fn().mockResolvedValue({ error: null }),
  upsert: vi.fn().mockResolvedValue({ error: null }),
}

describe('杂项材料按颜色匹配', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    from.mockReturnValue(query)
    query.range.mockResolvedValue({ data: ['', '银色', '白色'].map((color_name, index) => ({
      ...material,
      id: `i${index}`,
      material_data_id: `m${index}`,
      color_name,
    })) })
  })

  it.each([[undefined, ''], [' 银色 ', '银色']])('建档校验和写入同一个颜色 %s', async (input, color_name) => {
    await createWorkshopMiscMaterialsData({ ...material, color_name: input, remarks: '' })
    expect(query.eq).toHaveBeenCalledWith('color_name', color_name)
    expect(query.insert).toHaveBeenCalledWith({ ...material, color_name, remarks: '' })
  })

  it('库存导入只覆盖指定颜色和空色', async () => {
    await updateWorkshopMiscMaterialsInventoryBatch([{ ...row, color_name: '白色' }, row])
    expect(query.upsert).toHaveBeenCalledWith([
      { ...row, id: 'i2', material_data_id: 'm2', color_name: '白色' },
      { ...row, id: 'i0', material_data_id: 'm0', color_name: '' },
    ])
  })

  it('缺色拒绝整批，不回退匹配空色', async () => {
    await expect(updateWorkshopMiscMaterialsInventoryBatch([row, { ...row, color_name: '红色' }])).rejects.toThrow('颜色“红色”')
    expect(query.upsert).not.toHaveBeenCalled()
  })
})
