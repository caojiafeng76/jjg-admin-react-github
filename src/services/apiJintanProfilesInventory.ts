import type { JintanItemType } from './jintanItemType'
import type { JintanSearchFilters } from './jintanSearchFields'
import type { TableView } from '@/services/jintanTable'
import { handleApiError } from '@/utils/errorHandler'
import { buildPostgrestOrIlikeFilter } from '@/utils/postgrestFilters'
import { DEFAULT_IN_CHUNK_SIZE, fetchAllByInChunks } from './chunkedQuery'
import { describeJintanColor } from './jintanColor'
import { applyJintanSearchFilters, JINTAN_PROFILES_SEARCH_FIELDS } from './jintanSearchFields'
import { applyTableView, PROFILES_INVENTORY_FIELDS } from './jintanTable'
import supabase from './supabase'

export interface JintanProfilesInventory {
  id: string
  profile_data_id: string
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

export interface JintanProfilesInventoryFormValues {
  quantity: number
  remarks: string
}

export interface JintanProfilesInventoryImportRow {
  item_type: JintanItemType
  profile_model: string
  profile_name: string
  specification: string
  color: string
  quantity: number
  remarks: string
}

const JINTAN_PROFILES_INVENTORY_EXPORT_PAGE_SIZE = 1000

function normalizeFormValues(
  values: JintanProfilesInventoryFormValues,
): JintanProfilesInventoryFormValues {
  return {
    quantity: values.quantity,
    remarks: values.remarks.trim(),
  }
}

function inventoryKeyOf(row: {
  item_type: string
  profile_model: string
  profile_name: string
  specification: string
  color: string
}): string {
  return `${row.item_type}\u0000${row.profile_model}\u0000${row.profile_name}\u0000${row.specification}\u0000${row.color}`
}

function keywordFilter(keyword: string) {
  return buildPostgrestOrIlikeFilter(
    ['profile_model', 'profile_name', 'specification', 'material', 'color'],
    keyword,
  )
}

export async function getJintanProfilesInventoryList({
  page,
  pageSize,
  view,
  signal,
  filters,
  itemType,
}: {
  page: number
  pageSize: number
  view?: TableView
  signal?: AbortSignal
  filters?: JintanSearchFilters
  itemType?: JintanItemType
}) {
  const from = (page - 1) * pageSize
  const to = from + pageSize - 1

  let query = supabase
    .from('jintan_profiles_inventory')
    .select('*', { count: 'exact' })

  query = applyJintanSearchFilters(query, filters, JINTAN_PROFILES_SEARCH_FIELDS)
  if (itemType) {
    query = query.eq('item_type', itemType)
  }

  if (signal)
    query = query.abortSignal(signal)
  const { data, error, count } = await applyTableView(query, PROFILES_INVENTORY_FIELDS, view)
    .order('updated_at', { ascending: false })
    .order('profile_name', { ascending: true })
    .order('id', { ascending: true })
    .range(from, to)

  if (error) {
    throw handleApiError(error, '获取型材库存列表失败')
  }

  return {
    items: (data || []) as JintanProfilesInventory[],
    total: count || 0,
  }
}

export async function getJintanProfilesInventoryByDataId(
  profileDataId: string,
  signal?: AbortSignal,
): Promise<JintanProfilesInventory | null> {
  let query = supabase
    .from('jintan_profiles_inventory')
    .select('*')
    .eq('profile_data_id', profileDataId)
    .limit(1)

  if (signal) {
    query = query.abortSignal(signal)
  }

  const { data, error } = await query.maybeSingle()

  if (error) {
    throw handleApiError(error, '获取型材库存详情失败')
  }

  return (data as JintanProfilesInventory | null) ?? null
}

export async function getJintanProfilesInventoryForExport(
  filters?: JintanSearchFilters,
  itemType?: JintanItemType,
  view?: TableView,
) {
  const rows: JintanProfilesInventory[] = []
  let from = 0

  while (true) {
    let query = supabase.from('jintan_profiles_inventory').select('*')

    query = applyJintanSearchFilters(query, filters, JINTAN_PROFILES_SEARCH_FIELDS)
    if (itemType) {
      query = query.eq('item_type', itemType)
    }

    const { data, error } = await applyTableView(query, PROFILES_INVENTORY_FIELDS, view)
      .order('updated_at', { ascending: false })
      .order('profile_name', { ascending: true })
      .order('id', { ascending: true })
      .range(from, from + JINTAN_PROFILES_INVENTORY_EXPORT_PAGE_SIZE - 1)

    if (error) {
      throw handleApiError(error, '获取型材库存导出数据失败')
    }

    const pageRows = (data || []) as JintanProfilesInventory[]
    rows.push(...pageRows)

    if (pageRows.length < JINTAN_PROFILES_INVENTORY_EXPORT_PAGE_SIZE) {
      break
    }

    from += JINTAN_PROFILES_INVENTORY_EXPORT_PAGE_SIZE
  }

  return rows
}

export async function updateJintanProfilesInventory({
  id,
  values,
}: {
  id: string
  values: JintanProfilesInventoryFormValues
}) {
  const payload = normalizeFormValues(values)

  const { error } = await supabase
    .from('jintan_profiles_inventory')
    .update(payload)
    .eq('id', id)

  if (error) {
    throw handleApiError(error, '更新型材库存失败')
  }
}

export async function createJintanProfilesInventoryBatch(
  rows: JintanProfilesInventoryImportRow[],
) {
  if (rows.length === 0) {
    return
  }

  const seenKeys = new Set<string>()
  for (const row of rows) {
    const key = inventoryKeyOf(row)
    if (seenKeys.has(key)) {
      throw new Error(
        `类型“${row.item_type}”型号“${row.profile_model}”名称“${row.profile_name}”规格“${row.specification}”${describeJintanColor(row.color)}在 Excel 中重复，无法导入`,
      )
    }
    seenKeys.add(key)
  }

  const profileNames = Array.from(new Set(rows.map(row => row.profile_name)))
  const inventoryRows = await fetchAllByInChunks<
    string,
    {
      id: string
      profile_data_id: string
      item_type: string
      profile_model: string
      profile_name: string
      specification: string
      color: string
      material: string
    }
  >({
    values: profileNames,
    fetchChunkPage: async (chunk, from, to) => {
      const { data, error: inventoryError } = await supabase
        .from('jintan_profiles_inventory')
        .select(
          'id, profile_data_id, item_type, profile_model, profile_name, specification, color, material',
        )
        .in('profile_name', chunk)
        .order('id', { ascending: true })
        .range(from, to)

      if (inventoryError) {
        throw handleApiError(inventoryError, '检查型材库存失败')
      }

      return data || []
    },
  })

  const inventoryByKey = new Map(
    inventoryRows.map(row => [inventoryKeyOf(row), row]),
  )

  const missing = rows.filter(row => !inventoryByKey.has(inventoryKeyOf(row)))
  if (missing.length > 0) {
    const labels = missing
      .map(
        row =>
          `“${row.item_type}”/“${row.profile_model}”/“${row.profile_name}”/“${row.specification}”${row.color ? `/“${row.color}”` : ''}`,
      )
      .join('、')
    throw new Error(`以下型材在型材资料中不存在，请先维护型材资料：${labels}`)
  }

  const payload = rows.map((row) => {
    const matched = inventoryByKey.get(inventoryKeyOf(row))
    if (!matched) {
      throw new Error(
        `未找到类型“${row.item_type}”型号“${row.profile_model}”名称“${row.profile_name}”规格“${row.specification}”${describeJintanColor(row.color)}的库存行，请刷新后重试`,
      )
    }

    return {
      id: matched.id,
      profile_data_id: matched.profile_data_id,
      item_type: matched.item_type,
      profile_model: matched.profile_model,
      profile_name: matched.profile_name,
      specification: matched.specification,
      color: matched.color,
      material: matched.material,
      quantity: row.quantity,
      remarks: row.remarks.trim(),
    }
  })

  for (let i = 0; i < payload.length; i += DEFAULT_IN_CHUNK_SIZE) {
    const batch = payload.slice(i, i + DEFAULT_IN_CHUNK_SIZE)
    const { error } = await supabase
      .from('jintan_profiles_inventory')
      .upsert(batch)

    if (error) {
      throw handleApiError(error, '批量导入型材库存失败')
    }
  }
}

export interface JintanProfilesInventoryOption {
  id: string
  item_type: JintanItemType
  profile_model: string
  profile_name: string
  specification: string
  color: string
  material: string
  quantity: number
}

export async function getJintanProfilesInventoryOptions(
  keyword?: string,
): Promise<JintanProfilesInventoryOption[]> {
  let query = supabase
    .from('jintan_profiles_inventory')
    .select(
      'id, item_type, profile_model, profile_name, specification, color, material, quantity',
    )
  if (keyword?.trim())
    query = query.or(keywordFilter(keyword.trim()))

  const { data, error } = await query
    .order('profile_name', { ascending: true })
    .order('profile_model', { ascending: true })
    .limit(50)

  if (error)
    throw handleApiError(error, '获取型材库存选项失败')
  return (data ?? []) as JintanProfilesInventoryOption[]
}
