import type { JintanItemType } from './jintanItemType'
import type { JintanPartCategory } from './jintanPartCategory'
import type { JintanSearchFilters } from './jintanSearchFields'
import type { TableView } from '@/services/jintanTable'
import { handleApiError } from '@/utils/errorHandler'
import { buildPostgrestOrIlikeFilter } from '@/utils/postgrestFilters'
import { DEFAULT_IN_CHUNK_SIZE, fetchAllByInChunks } from './chunkedQuery'
import { describeJintanColor } from './jintanColor'
import { applyJintanSearchFilters, JINTAN_PARTS_SEARCH_FIELDS } from './jintanSearchFields'
import { applyTableView, PARTS_INVENTORY_FIELDS } from './jintanTable'
import publicSupabase from './publicSupabase'
import supabase from './supabase'

export type JintanPartsStockStatus = 'danger' | 'warning' | 'safe' | 'unset'

export const JINTAN_PARTS_STOCK_STATUSES: readonly JintanPartsStockStatus[] = [
  'danger',
  'warning',
  'safe',
  'unset',
]

export interface JintanPartsInventory {
  id: string
  part_data_id: string
  part_category: JintanPartCategory
  item_type: JintanItemType
  part_name: string
  specification: string
  color: string
  material: string
  supplier: string
  quantity: number
  remarks: string
  unit_quantity: number | null
  safety_multiple: number
  safety_stock: number | null
  threshold_stock: number | null
  stock_status: JintanPartsStockStatus
  stock_status_rank: number
  created_at: string
  updated_at: string
}

export interface JintanPartsInventoryFormValues {
  quantity: number
  remarks: string
  unit_quantity: number | null
  safety_multiple: number
}

export type JintanPartsStockStatusSummary = Record<
  JintanPartsStockStatus,
  number
>

export interface JintanPartsInventoryImportRow {
  part_category: JintanPartCategory
  item_type: JintanItemType
  part_name: string
  specification: string
  color: string
  quantity: number
  remarks: string
}

const JINTAN_PARTS_INVENTORY_EXPORT_PAGE_SIZE = 1000

function normalizeFormValues(
  values: JintanPartsInventoryFormValues,
): JintanPartsInventoryFormValues {
  return {
    quantity: values.quantity,
    remarks: values.remarks.trim(),
    unit_quantity: values.unit_quantity ?? null,
    safety_multiple: values.safety_multiple,
  }
}

function inventoryKeyOf(row: {
  part_category: string
  item_type: string
  part_name: string
  specification: string
  color: string
}): string {
  return `${row.part_category}\u0000${row.item_type}\u0000${row.part_name}\u0000${row.specification}\u0000${row.color}`
}

function keywordFilter(keyword: string) {
  return buildPostgrestOrIlikeFilter(
    ['part_category', 'part_name', 'specification', 'material', 'supplier', 'color'],
    keyword,
  )
}

export async function getJintanPartsInventoryList({
  page,
  pageSize,
  view,
  signal,
  filters,
  status,
  partCategory,
  itemType,
}: {
  page: number
  pageSize: number
  view?: TableView
  signal?: AbortSignal
  filters?: JintanSearchFilters
  status?: JintanPartsStockStatus
  partCategory?: JintanPartCategory
  itemType?: JintanItemType
}) {
  const from = (page - 1) * pageSize
  const to = from + pageSize - 1

  let query = supabase
    .from('jintan_parts_inventory')
    .select('*', { count: 'exact' })

  query = applyJintanSearchFilters(query, filters, JINTAN_PARTS_SEARCH_FIELDS)

  if (status) {
    query = query.eq('stock_status', status)
  }
  if (partCategory) {
    query = query.eq('part_category', partCategory)
  }
  if (itemType) {
    query = query.eq('item_type', itemType)
  }

  if (signal)
    query = query.abortSignal(signal)
  const { data, error, count } = await applyTableView(query, PARTS_INVENTORY_FIELDS, view)
    .order('stock_status_rank', { ascending: true })
    .order('updated_at', { ascending: false })
    .order('part_name', { ascending: true })
    .order('id', { ascending: true })
    .range(from, to)

  if (error) {
    throw handleApiError(error, '获取配件库存列表失败')
  }

  return {
    items: (data || []) as JintanPartsInventory[],
    total: count || 0,
  }
}

export async function getJintanPartsInventoryByDataId(
  partDataId: string,
  signal?: AbortSignal,
): Promise<JintanPartsInventory | null> {
  let query = supabase
    .from('jintan_parts_inventory')
    .select('*')
    .eq('part_data_id', partDataId)
    .limit(1)

  if (signal) {
    query = query.abortSignal(signal)
  }

  const { data, error } = await query.maybeSingle()

  if (error) {
    throw handleApiError(error, '获取配件库存详情失败')
  }

  return (data as JintanPartsInventory | null) ?? null
}

export async function getJintanPartsInventoryForExport({ view, filters, status, partCategory, itemType }: { view?: TableView, filters?: JintanSearchFilters, status?: JintanPartsStockStatus, partCategory?: JintanPartCategory, itemType?: JintanItemType } = {}) {
  const rows: JintanPartsInventory[] = []
  let from = 0

  while (true) {
    let query = supabase.from('jintan_parts_inventory').select('*')

    query = applyJintanSearchFilters(query, filters, JINTAN_PARTS_SEARCH_FIELDS)

    if (status) {
      query = query.eq('stock_status', status)
    }
    if (partCategory) {
      query = query.eq('part_category', partCategory)
    }
    if (itemType) {
      query = query.eq('item_type', itemType)
    }

    const { data, error } = await applyTableView(query, PARTS_INVENTORY_FIELDS, view)
      .order('stock_status_rank', { ascending: true })
      .order('updated_at', { ascending: false })
      .order('part_name', { ascending: true })
      .order('id', { ascending: true })
      .range(from, from + JINTAN_PARTS_INVENTORY_EXPORT_PAGE_SIZE - 1)

    if (error) {
      throw handleApiError(error, '获取配件库存导出数据失败')
    }

    const pageRows = (data || []) as JintanPartsInventory[]
    rows.push(...pageRows)

    if (pageRows.length < JINTAN_PARTS_INVENTORY_EXPORT_PAGE_SIZE) {
      break
    }

    from += JINTAN_PARTS_INVENTORY_EXPORT_PAGE_SIZE
  }

  return rows
}

export async function getJintanPartsInventoryStatusSummary(
  filters?: JintanSearchFilters,
  itemType?: JintanItemType,
  partCategory?: JintanPartCategory,
  columnFilters?: TableView['filters'],
): Promise<JintanPartsStockStatusSummary> {
  if (columnFilters) {
    const counts = await Promise.all(JINTAN_PARTS_STOCK_STATUSES.map(async (status) => {
      const query = supabase.from('jintan_parts_inventory').select('id', { count: 'exact', head: true }).eq('stock_status', status)
      applyJintanSearchFilters(query, filters, JINTAN_PARTS_SEARCH_FIELDS)
      if (itemType)
        query.eq('item_type', itemType)
      if (partCategory)
        query.eq('part_category', partCategory)
      const { count, error } = await applyTableView(query, PARTS_INVENTORY_FIELDS, { filters: columnFilters })
      if (error)
        throw handleApiError(error, '获取配件库存状态统计失败')
      return count ?? 0
    }))
    return { danger: counts[0], warning: counts[1], safe: counts[2], unset: counts[3] }
  }
  const { data, error } = await supabase.rpc(
    'get_jintan_parts_inventory_status_summary',
    {
      p_name: filters?.name?.trim() || undefined,
      p_specification: filters?.specification?.trim() || undefined,
      p_color: filters?.color?.trim() || undefined,
      p_material: filters?.material?.trim() || undefined,
      p_supplier: filters?.supplier?.trim() || undefined,
      p_part_category: partCategory || undefined,
      p_item_type: itemType || undefined,
    },
  )

  if (error) {
    throw handleApiError(error, '获取配件库存状态统计失败')
  }

  const summary = (data || {}) as Partial<JintanPartsStockStatusSummary>

  return {
    danger: Number(summary.danger || 0),
    warning: Number(summary.warning || 0),
    safe: Number(summary.safe || 0),
    unset: Number(summary.unset || 0),
  }
}

export async function updateJintanPartsInventory({
  id,
  values,
}: {
  id: string
  values: JintanPartsInventoryFormValues
}) {
  const payload = normalizeFormValues(values)

  const { error } = await supabase
    .from('jintan_parts_inventory')
    .update(payload)
    .eq('id', id)

  if (error) {
    throw handleApiError(error, '更新配件库存失败')
  }
}

export async function createJintanPartsInventoryBatch(
  rows: JintanPartsInventoryImportRow[],
) {
  if (rows.length === 0) {
    return
  }

  const seenKeys = new Set<string>()
  for (const row of rows) {
    const key = inventoryKeyOf(row)
    if (seenKeys.has(key)) {
      throw new Error(
        `类别“${row.part_category}”类型“${row.item_type}”名称“${row.part_name}”规格“${row.specification}”${describeJintanColor(row.color)}在 Excel 中重复，无法导入`,
      )
    }
    seenKeys.add(key)
  }

  const partNames = Array.from(new Set(rows.map(row => row.part_name)))
  const inventoryRows = await fetchAllByInChunks<
    string,
    {
      id: string
      part_data_id: string
      part_category: string
      item_type: string
      part_name: string
      specification: string
      color: string
      material: string
      supplier: string
    }
  >({
    values: partNames,
    fetchChunkPage: async (chunk, from, to) => {
      const { data, error: inventoryError } = await supabase
        .from('jintan_parts_inventory')
        .select('id, part_data_id, part_category, item_type, part_name, specification, color, material, supplier')
        .in('part_name', chunk)
        .order('id', { ascending: true })
        .range(from, to)

      if (inventoryError) {
        throw handleApiError(inventoryError, '检查配件库存失败')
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
      .map(row => `“${row.part_category}”/“${row.item_type}”/“${row.part_name}”/“${row.specification}”${row.color ? `/“${row.color}”` : ''}`)
      .join('、')
    throw new Error(`以下配件在配件资料中不存在，请先维护配件资料：${labels}`)
  }

  const payload = rows.map((row) => {
    const matched = inventoryByKey.get(inventoryKeyOf(row))
    if (!matched) {
      throw new Error(
        `未找到类别“${row.part_category}”类型“${row.item_type}”名称“${row.part_name}”规格“${row.specification}”${describeJintanColor(row.color)}的库存行，请刷新后重试`,
      )
    }

    return {
      id: matched.id,
      part_data_id: matched.part_data_id,
      part_category: matched.part_category,
      item_type: matched.item_type,
      part_name: matched.part_name,
      specification: matched.specification,
      color: matched.color,
      material: matched.material,
      supplier: matched.supplier,
      quantity: row.quantity,
      remarks: row.remarks.trim(),
    }
  })

  for (let i = 0; i < payload.length; i += DEFAULT_IN_CHUNK_SIZE) {
    const batch = payload.slice(i, i + DEFAULT_IN_CHUNK_SIZE)
    const { error } = await supabase
      .from('jintan_parts_inventory')
      .upsert(batch)

    if (error) {
      throw handleApiError(error, '批量导入配件库存失败')
    }
  }
}

export interface JintanPartsInventoryOption {
  id: string
  part_category: JintanPartCategory
  item_type: JintanItemType
  part_name: string
  specification: string
  color: string
  material: string
  supplier: string
  quantity: number
}

export async function getJintanPartsInventoryOptions(
  keyword?: string,
): Promise<JintanPartsInventoryOption[]> {
  return getJintanPartsInventoryOptionsWithClient(supabase, keyword)
}

export async function getAllJintanPartsInventoryOptions(
  signal?: AbortSignal,
): Promise<JintanPartsInventoryOption[]> {
  const rows: JintanPartsInventoryOption[] = []
  let from = 0

  while (true) {
    let query = supabase
      .from('jintan_parts_inventory')
      .select('id, part_category, item_type, part_name, specification, color, material, supplier, quantity')
      .order('part_category', { ascending: true })
      .order('item_type', { ascending: true })
      .order('part_name', { ascending: true })
      .order('specification', { ascending: true })
      .order('color', { ascending: true })
      .order('id', { ascending: true })
      .range(from, from + JINTAN_PARTS_INVENTORY_EXPORT_PAGE_SIZE - 1)

    if (signal) {
      query = query.abortSignal(signal)
    }

    const { data, error } = await query

    if (error) {
      throw handleApiError(error, '获取全量配件库存失败')
    }

    const pageRows = (data ?? []) as JintanPartsInventoryOption[]
    rows.push(...pageRows)

    if (pageRows.length < JINTAN_PARTS_INVENTORY_EXPORT_PAGE_SIZE) {
      break
    }

    from += JINTAN_PARTS_INVENTORY_EXPORT_PAGE_SIZE
  }

  return rows
}

export async function getPublicJintanPartsInventoryOptions(
  keyword?: string,
  signal?: AbortSignal,
): Promise<JintanPartsInventoryOption[]> {
  return getJintanPartsInventoryOptionsWithClient(
    publicSupabase,
    keyword,
    signal,
  )
}

async function getJintanPartsInventoryOptionsWithClient(
  client: typeof supabase,
  keyword?: string,
  signal?: AbortSignal,
): Promise<JintanPartsInventoryOption[]> {
  let query = client
    .from('jintan_parts_inventory')
    .select('id, part_category, item_type, part_name, specification, color, material, supplier, quantity')
  if (keyword?.trim())
    query = query.or(keywordFilter(keyword.trim()))

  if (signal) {
    query = query.abortSignal(signal)
  }

  const { data, error } = await query
    .order('part_name', { ascending: true })
    .limit(50)

  if (error)
    throw handleApiError(error, '获取配件库存选项失败')
  return (data ?? []) as JintanPartsInventoryOption[]
}
