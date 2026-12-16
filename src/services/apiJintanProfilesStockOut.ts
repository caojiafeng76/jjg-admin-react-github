import type { JintanItemType } from './jintanItemType'
import type { JintanSearchFilters } from './jintanSearchFields'
import type { TableView } from '@/services/jintanTable'
import { handleApiError } from '@/utils/errorHandler'
import { applyJintanSearchFilters, JINTAN_PROFILES_SEARCH_FIELDS } from './jintanSearchFields'
import { applyTableView, PROFILES_STOCK_OUT_FIELDS } from './jintanTable'
import supabase from './supabase'

export interface JintanProfilesStockOut {
  id: string
  inventory_id: string
  item_type: JintanItemType
  profile_model: string
  profile_name: string
  specification: string
  color: string
  material: string
  quantity: number
  remarks: string
  created_at: string
  updated_at: string
}

export interface JintanProfilesStockOutFormValues {
  inventory_id: string
  quantity: number
  remarks: string
}

export async function getJintanProfilesStockOutList({
  page,
  pageSize,
  view,
  filters,
  itemType,
  inventoryId,
  profileDataId,
  signal,
}: {
  page: number
  pageSize: number
  view?: TableView
  filters?: JintanSearchFilters
  itemType?: JintanItemType
  inventoryId?: string
  profileDataId?: string
  signal?: AbortSignal
}): Promise<{ items: JintanProfilesStockOut[], total: number }> {
  let query = supabase
    .from('jintan_profiles_stock_out')
    .select(
      (profileDataId
        ? '*, inventory:jintan_profiles_inventory!inner(profile_data_id)'
        : '*') as '*',
      { count: 'exact' },
    )
  query = applyJintanSearchFilters(query, filters, JINTAN_PROFILES_SEARCH_FIELDS)
  if (itemType)
    query = query.eq('item_type', itemType)
  if (inventoryId)
    query = query.eq('inventory_id', inventoryId)
  if (profileDataId) {
    query = (
      query as typeof query & {
        eq: (column: string, value: string) => typeof query
      }
    ).eq('inventory.profile_data_id', profileDataId)
  }
  if (signal)
    query = query.abortSignal(signal)

  const { data, error, count } = await applyTableView(query, PROFILES_STOCK_OUT_FIELDS, view)
    .order('created_at', { ascending: false })
    .order('id', { ascending: true })
    .range((page - 1) * pageSize, page * pageSize - 1)

  if (error)
    throw handleApiError(error, '获取型材出库列表失败')
  const rows = (data ?? []) as (JintanProfilesStockOut & { inventory?: unknown })[]
  const items: JintanProfilesStockOut[] = profileDataId
    ? rows.map(({ inventory: _inventory, ...item }) => item)
    : rows
  return { items, total: count ?? 0 }
}

export async function createJintanProfilesStockOut(
  values: JintanProfilesStockOutFormValues,
): Promise<void> {
  if (!Number.isSafeInteger(values.quantity) || values.quantity <= 0) {
    throw new Error('出库数量必须为正整数')
  }
  if (!values.inventory_id)
    throw new Error('请选择型材')

  const { error } = await supabase.from('jintan_profiles_stock_out').insert({
    inventory_id: values.inventory_id,
    quantity: values.quantity,
    remarks: (values.remarks ?? '').trim(),
  })
  if (error)
    throw handleApiError(error, '新增型材出库失败')
}

export async function updateJintanProfilesStockOutRemarks({
  id,
  remarks,
}: {
  id: string
  remarks: string
}): Promise<void> {
  const { error } = await supabase
    .from('jintan_profiles_stock_out')
    .update({ remarks: remarks.trim() })
    .eq('id', id)
    .select('id')
    .single()
  if (error)
    throw handleApiError(error, '修改型材出库备注失败')
}

export async function deleteJintanProfilesStockOut(id: string): Promise<void> {
  const { error } = await supabase
    .from('jintan_profiles_stock_out')
    .delete()
    .eq('id', id)
    .select('id')
    .single()
  if (error)
    throw handleApiError(error, '删除型材出库记录失败')
}
