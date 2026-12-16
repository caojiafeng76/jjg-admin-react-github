import type { JintanItemType } from './jintanItemType'
import type { JintanSearchFilters } from './jintanSearchFields'
import type { TableView } from '@/services/jintanTable'
import { handleApiError } from '@/utils/errorHandler'
import { applyJintanSearchFilters, JINTAN_MATERIALS_SEARCH_FIELDS } from './jintanSearchFields'
import { applyTableView, MATERIALS_STOCK_IN_FIELDS } from './jintanTable'
import supabase from './supabase'

export interface JintanMaterialsStockIn {
  id: string
  inventory_id: string
  item_type: JintanItemType
  material_model: string
  material_name: string
  specification: string
  material: string
  quantity: number
  remarks: string
  created_at: string
  updated_at: string
}

export interface JintanMaterialsStockInFormValues {
  inventory_id: string
  quantity: number
  remarks: string
}

export async function getJintanMaterialsStockInList({
  page,
  pageSize,
  view,
  filters,
  itemType,
  inventoryId,
  materialDataId,
  signal,
}: {
  page: number
  pageSize: number
  view?: TableView
  filters?: JintanSearchFilters
  itemType?: JintanItemType
  inventoryId?: string
  materialDataId?: string
  signal?: AbortSignal
}): Promise<{ items: JintanMaterialsStockIn[], total: number }> {
  let query = supabase
    .from('jintan_materials_stock_in')
    .select(
      (materialDataId
        ? '*, inventory:jintan_materials_inventory!inner(material_data_id)'
        : '*') as '*',
      { count: 'exact' },
    )
  query = applyJintanSearchFilters(query, filters, JINTAN_MATERIALS_SEARCH_FIELDS)
  if (itemType)
    query = query.eq('item_type', itemType)
  if (inventoryId)
    query = query.eq('inventory_id', inventoryId)
  if (materialDataId) {
    query = (
      query as typeof query & {
        eq: (column: string, value: string) => typeof query
      }
    ).eq('inventory.material_data_id', materialDataId)
  }
  if (signal)
    query = query.abortSignal(signal)

  const { data, error, count } = await applyTableView(query, MATERIALS_STOCK_IN_FIELDS, view)
    .order('created_at', { ascending: false })
    .order('id', { ascending: true })
    .range((page - 1) * pageSize, page * pageSize - 1)

  if (error)
    throw handleApiError(error, '获取素材入库列表失败')
  const rows = (data ?? []) as (JintanMaterialsStockIn & { inventory?: unknown })[]
  const items: JintanMaterialsStockIn[] = materialDataId
    ? rows.map(({ inventory: _inventory, ...item }) => item)
    : rows
  return { items, total: count ?? 0 }
}

export async function createJintanMaterialsStockIn(
  values: JintanMaterialsStockInFormValues,
): Promise<void> {
  if (!Number.isSafeInteger(values.quantity) || values.quantity <= 0) {
    throw new Error('入库数量必须为正整数')
  }
  if (!values.inventory_id)
    throw new Error('请选择素材')

  const { error } = await supabase.from('jintan_materials_stock_in').insert({
    inventory_id: values.inventory_id,
    quantity: values.quantity,
    remarks: (values.remarks ?? '').trim(),
  })
  if (error)
    throw handleApiError(error, '新增素材入库失败')
}

export async function updateJintanMaterialsStockInRemarks({
  id,
  remarks,
}: {
  id: string
  remarks: string
}): Promise<void> {
  const { error } = await supabase
    .from('jintan_materials_stock_in')
    .update({ remarks: remarks.trim() })
    .eq('id', id)
    .select('id')
    .single()
  if (error)
    throw handleApiError(error, '修改素材入库备注失败')
}

export async function deleteJintanMaterialsStockIn(id: string): Promise<void> {
  const { error } = await supabase
    .from('jintan_materials_stock_in')
    .delete()
    .eq('id', id)
    .select('id')
    .single()
  if (error)
    throw handleApiError(error, '删除素材入库记录失败')
}
