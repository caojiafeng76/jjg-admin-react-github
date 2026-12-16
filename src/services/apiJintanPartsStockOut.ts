import type { JintanItemType } from './jintanItemType'
import type { JintanPartCategory } from './jintanPartCategory'
import type { JintanSearchFilters } from './jintanSearchFields'
import type { TableView } from '@/services/jintanTable'
import { handleApiError } from '@/utils/errorHandler'
import { applyJintanSearchFilters, JINTAN_PARTS_SEARCH_FIELDS } from './jintanSearchFields'
import { applyTableView, PARTS_STOCK_OUT_FIELDS } from './jintanTable'
import publicSupabase from './publicSupabase'
import supabase from './supabase'

export interface JintanPartsStockOut {
  bom_batch_id?: string | null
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

export interface JintanPartsStockOutFormValues {
  inventory_id: string
  quantity: number
  remarks: string
}

export async function getJintanPartsStockOutList({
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
}): Promise<{ items: JintanPartsStockOut[], total: number }> {
  let query = supabase
    .from('jintan_parts_stock_out')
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

  const { data, error, count } = await applyTableView(query, PARTS_STOCK_OUT_FIELDS, view)
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .range((page - 1) * pageSize, page * pageSize - 1)

  if (error)
    throw handleApiError(error, '获取配件出库列表失败')
  const rows = (data ?? []) as (JintanPartsStockOut & { inventory?: unknown })[]
  const items: JintanPartsStockOut[] = partDataId
    ? rows.map(({ inventory: _inventory, ...item }) => item)
    : rows
  return { items, total: count ?? 0 }
}

export async function createJintanPartsStockOut(
  values: JintanPartsStockOutFormValues,
): Promise<void> {
  await insertJintanPartsStockOut(supabase, values, '新增配件出库失败')
}

export async function createPublicJintanPartsStockOut(
  values: JintanPartsStockOutFormValues,
): Promise<void> {
  await insertJintanPartsStockOut(publicSupabase, values, '创建配件出库失败')
}

async function insertJintanPartsStockOut(
  client: typeof supabase,
  values: JintanPartsStockOutFormValues,
  errorMessage: string,
): Promise<void> {
  if (!Number.isSafeInteger(values.quantity) || values.quantity <= 0) {
    throw new Error('出库数量必须为正整数')
  }
  if (!values.inventory_id)
    throw new Error('请选择配件')

  const { error } = await client.from('jintan_parts_stock_out').insert({
    inventory_id: values.inventory_id,
    quantity: values.quantity,
    remarks: (values.remarks ?? '').trim(),
  })
  if (error)
    throw handleApiError(error, errorMessage)
}

export async function updateJintanPartsStockOutRemarks({
  id,
  remarks,
}: {
  id: string
  remarks: string
}): Promise<void> {
  const { error } = await supabase
    .from('jintan_parts_stock_out')
    .update({ remarks: remarks.trim() })
    .eq('id', id)
    .select('id')
    .single()
  if (error)
    throw handleApiError(error, '修改配件出库备注失败')
}

export async function deleteJintanPartsStockOut(id: string): Promise<void> {
  const { error } = await supabase
    .from('jintan_parts_stock_out')
    .delete()
    .eq('id', id)
    .select('id')
    .single()
  if (error)
    throw handleApiError(error, '删除配件出库记录失败')
}
