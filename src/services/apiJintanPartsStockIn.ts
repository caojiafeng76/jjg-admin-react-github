import type { JintanItemType } from './jintanItemType'
import type { JintanPartCategory } from './jintanPartCategory'
import type { JintanSearchFilters } from './jintanSearchFields'
import type { TableView } from '@/services/jintanTable'
import { handleApiError } from '@/utils/errorHandler'
import { applyJintanSearchFilters, JINTAN_PARTS_SEARCH_FIELDS } from './jintanSearchFields'
import { applyTableView, PARTS_STOCK_IN_FIELDS } from './jintanTable'
import supabase from './supabase'

export interface JintanPartsStockIn {
  id: string
  inventory_id: string
  part_category: JintanPartCategory
  item_type: JintanItemType
  part_name: string
  specification: string
  color: string
  material: string
  supplier: string
  quantity: number
  remarks: string
  created_at: string
  updated_at: string
}

export interface JintanPartsStockInFormValues {
  inventory_id: string
  quantity: number
  remarks: string
}

export async function getJintanPartsStockInList({
  page,
  pageSize,
  view,
  filters,
  partCategory,
  itemType,
  inventoryId,
  partDataId,
  signal,
}: {
  page: number
  pageSize: number
  view?: TableView
  filters?: JintanSearchFilters
  partCategory?: JintanPartCategory
  itemType?: JintanItemType
  inventoryId?: string
  partDataId?: string
  signal?: AbortSignal
}): Promise<{ items: JintanPartsStockIn[], total: number }> {
  let query = supabase
    .from('jintan_parts_stock_in')
    .select(
      (partDataId
        ? '*, inventory:jintan_parts_inventory!inner(part_data_id)'
        : '*') as '*',
      { count: 'exact' },
    )
  query = applyJintanSearchFilters(query, filters, JINTAN_PARTS_SEARCH_FIELDS)
  if (partCategory)
    query = query.eq('part_category', partCategory)
  if (itemType)
    query = query.eq('item_type', itemType)
  if (inventoryId)
    query = query.eq('inventory_id', inventoryId)
  if (partDataId) {
    query = (
      query as typeof query & {
        eq: (column: string, value: string) => typeof query
      }
    ).eq('inventory.part_data_id', partDataId)
  }
  if (signal)
    query = query.abortSignal(signal)

  const { data, error, count } = await applyTableView(query, PARTS_STOCK_IN_FIELDS, view)
    .order('created_at', { ascending: false })
    .order('id', { ascending: true })
    .range((page - 1) * pageSize, page * pageSize - 1)

  if (error)
    throw handleApiError(error, '获取配件入库列表失败')
  const rows = (data ?? []) as (JintanPartsStockIn & { inventory?: unknown })[]
  const items: JintanPartsStockIn[] = partDataId
    ? rows.map(({ inventory: _inventory, ...item }) => item)
    : rows
  return { items, total: count ?? 0 }
}

export async function createJintanPartsStockIn(
  values: JintanPartsStockInFormValues,
): Promise<void> {
  if (!Number.isSafeInteger(values.quantity) || values.quantity <= 0) {
    throw new Error('入库数量必须为正整数')
  }
  if (!values.inventory_id)
    throw new Error('请选择配件')

  const { error } = await supabase.from('jintan_parts_stock_in').insert({
    inventory_id: values.inventory_id,
    quantity: values.quantity,
    remarks: (values.remarks ?? '').trim(),
  })
  if (error)
    throw handleApiError(error, '新增配件入库失败')
}

export async function updateJintanPartsStockInRemarks({
  id,
  remarks,
}: {
  id: string
  remarks: string
}): Promise<void> {
  const { error } = await supabase
    .from('jintan_parts_stock_in')
    .update({ remarks: remarks.trim() })
    .eq('id', id)
    .select('id')
    .single()
  if (error)
    throw handleApiError(error, '修改配件入库备注失败')
}

export async function deleteJintanPartsStockIn(id: string): Promise<void> {
  const { error } = await supabase
    .from('jintan_parts_stock_in')
    .delete()
    .eq('id', id)
    .select('id')
    .single()
  if (error)
    throw handleApiError(error, '删除配件入库记录失败')
}
