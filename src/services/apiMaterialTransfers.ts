import type {
  MaterialTransferFilters,
  MaterialTransferInsert,
  MaterialTransferInsertBase,
  MaterialTransferQuantityStats,
  MaterialTransferUpdate,
  MaterialTransferUpdateBase,
  MaterialTransferWithEmployee,
  ProjectTransferStats,
  TransferWorkshopStat,
} from './apiMaterialTransfersTypes'
import dayjs from 'dayjs'
import { handleApiError } from '@/utils/errorHandler'
import { normalizeSearchKeywords } from '@/utils/searchKeywords'
import {
  applyMaterialTransferFilters,
  buildOrderProgressMap,
  normalizeMaterialTransferInsertPayload,
  normalizeMaterialTransferUpdatePayload,
} from './apiMaterialTransfersCalculations'
import { isWarehouseWorkshop } from './apiMaterialTransfersTypes'
import {
  chunkUniqueValues,
  DEFAULT_POSTGREST_PAGE_SIZE,
  DEFAULT_QUERY_CONCURRENCY,
  runWithConcurrency,
} from './chunkedQuery'
import { readExportBatches } from './exportBatches'
import supabase from './supabase'

export {
  buildOrderProgressMap,
  computeOrderProgress,
} from './apiMaterialTransfersCalculations'
export * from './apiMaterialTransfersTypes'

const MATERIAL_TRANSFER_OPTIONS_PAGE_SIZE = 1000
const SALES_ORDER_PROJECT_NO_CHUNK_SIZE = 100

function chunkProjectNos(projectNos: string[], chunkSize = SALES_ORDER_PROJECT_NO_CHUNK_SIZE) {
  const unique = [...new Set(projectNos.map(item => item.trim()).filter(Boolean))]
  const chunks: string[][] = []
  for (let offset = 0; offset < unique.length; offset += chunkSize) {
    chunks.push(unique.slice(offset, offset + chunkSize))
  }
  return chunks
}

export interface MaterialTransferFilterOptions {
  projectNos: string[]
  productModels: string[]
  lengths: number[]
}

export async function getMaterialTransferFilterOptions(
  signal?: AbortSignal,
): Promise<MaterialTransferFilterOptions> {
  let query = supabase.rpc('get_material_transfer_filter_options')

  if (signal) {
    query = query.abortSignal(signal)
  }

  const { data, error } = await query

  if (error) {
    throw handleApiError(error, '获取物料转移单筛选项失败')
  }

  const payload = (data || {}) as Partial<MaterialTransferFilterOptions>

  return {
    projectNos: Array.isArray(payload.projectNos)
      ? payload.projectNos.map(String)
      : [],
    productModels: Array.isArray(payload.productModels)
      ? payload.productModels.map(String)
      : [],
    lengths: Array.isArray(payload.lengths)
      ? payload.lengths.map(Number).filter(Number.isFinite)
      : [],
  }
}

export async function getMaterialTransferProjectNos(signal?: AbortSignal) {
  const options = await getMaterialTransferFilterOptions(signal)
  return options.projectNos
}

export async function getMaterialTransferModels(signal?: AbortSignal) {
  const options = await getMaterialTransferFilterOptions(signal)
  return options.productModels
}

export async function getMaterialTransferLengths(signal?: AbortSignal) {
  const options = await getMaterialTransferFilterOptions(signal)
  return options.lengths
}

async function attachOrderAppearance(
  rows: MaterialTransferWithEmployee[],
  signal?: AbortSignal,
): Promise<MaterialTransferWithEmployee[]> {
  const appearance = new Map<
    string,
    { product_category: string | null, color_name: string | null }
  >()

  for (const chunk of chunkProjectNos(rows.map(row => row.project_no))) {
    let query = supabase
      .from('sales_orders')
      .select('project_no, product_category, color_name')
      .in('project_no', chunk)

    if (signal) {
      query = query.abortSignal(signal)
    }

    const { data, error } = await query

    if (error)
      throw handleApiError(error, '获取订单表面处理和颜色失败')

    for (const order of data || []) {
      if (order.project_no)
        appearance.set(order.project_no.trim(), order)
    }
  }

  return withAppearance(rows, appearance)
}

function withAppearance(rows: MaterialTransferWithEmployee[], appearance: Map<string, { product_category: string | null, color_name: string | null }>) {
  return rows.map((row) => {
    const order = appearance.get(row.project_no.trim())
    return {
      ...row,
      product_category: order?.product_category ?? null,
      color_name: order?.color_name ?? null,
    }
  })
}

export async function getMaterialTransfers({
  page,
  pageSize,
  signal,
  ...filters
}: {
  page: number
  pageSize: number
  signal?: AbortSignal
} & MaterialTransferFilters) {
  const from = (page - 1) * pageSize
  const to = from + pageSize - 1

  // 列表所需列（表格 + 编辑表单/移动编辑共用字段）
  let query = supabase
    .from('material_transfers')
    .select(
      'id, created_at, audited_at, is_audited, project_no, customer, product_model, customer_model, length_mm, transfer_quantity, operator_employee_ids, operator_names, target_workshop, recipient_name, shift_leader_name, inspector_name, uploaded_by_name, remark',
      { count: 'exact' },
    )
    .order('created_at', { ascending: false })

  query = applyMaterialTransferFilters(query, filters).range(from, to)

  if (signal) {
    query = query.abortSignal(signal)
  }

  const { data, error, count } = await query

  if (error) {
    throw handleApiError(error, '获取物料转移单列表失败')
  }

  return {
    items: await attachOrderAppearance(
      (data || []) as unknown as MaterialTransferWithEmployee[],
      signal,
    ),
    total: count || 0,
  }
}

export async function getMaterialTransferById(
  id: string,
  signal?: AbortSignal,
) {
  let query = supabase
    .from('material_transfers')
    .select('*')
    .eq('id', id)

  if (signal) {
    query = query.abortSignal(signal)
  }

  const { data, error } = await query.single()

  if (error) {
    throw handleApiError(error, '获取物料转移单详情失败')
  }

  return data as unknown as MaterialTransferWithEmployee
}

export async function readTransferRows({
  ids,
  filters,
  signal,
}: {
  signal?: AbortSignal
  ids?: string[]
  filters?: MaterialTransferFilters
}) {
  if ((!ids || ids.length === 0) && !filters) {
    return [] as MaterialTransferWithEmployee[]
  }

  const rows: MaterialTransferWithEmployee[] = []

  if (ids && ids.length > 0) {
    await readExportBatches(chunkUniqueValues(ids), async (chunk) => {
      let query = supabase
        .from('material_transfers')
        .select('*')
        .in('id', chunk)
        .order('created_at', { ascending: true })
        .order('id', { ascending: true })
        .range(0, MATERIAL_TRANSFER_OPTIONS_PAGE_SIZE - 1)
      if (signal)
        query = query.abortSignal(signal)
      const { data, error } = await query

      if (error) {
        throw handleApiError(error, '获取物料转移单导出数据失败')
      }

      return (data || []) as unknown as MaterialTransferWithEmployee[]
    }, batch => rows.push(...batch), signal)
  }
  else if (filters) {
    let from = 0

    while (true) {
      signal?.throwIfAborted()
      const to = from + MATERIAL_TRANSFER_OPTIONS_PAGE_SIZE - 1
      let query = supabase
        .from('material_transfers')
        .select('*')
        .order('created_at', { ascending: true })
        .order('id', { ascending: true })
        .range(from, to)

      query = applyMaterialTransferFilters(query, filters)
      if (signal)
        query = query.abortSignal(signal)

      const { data, error } = await query

      if (error) {
        throw handleApiError(error, '获取物料转移单导出数据失败')
      }

      const pageRows = (data || []) as unknown as MaterialTransferWithEmployee[]
      rows.push(...pageRows)

      if (pageRows.length < MATERIAL_TRANSFER_OPTIONS_PAGE_SIZE) {
        break
      }

      from += MATERIAL_TRANSFER_OPTIONS_PAGE_SIZE
    }
  }

  if (!ids || ids.length === 0) {
    return rows
  }

  const rowMap = new Map(rows.map(row => [row.id, row]))

  return ids.map(id => rowMap.get(id)).filter((row): row is MaterialTransferWithEmployee => Boolean(row))
}

type ExportParams = Parameters<typeof readTransferRows>[0]
export async function getMaterialTransfersForExport(params: ExportParams) {
  return attachOrderAppearance(await readTransferRows(params), params.signal)
}

export async function getMaterialTransferExportData(params: ExportParams) {
  const { signal } = params
  signal?.throwIfAborted()
  const rows = await readTransferRows(params)
  const chunks = chunkProjectNos(rows.map(row => row.project_no))
  const appearance = new Map<string, { product_category: string | null, color_name: string | null }>()
  const quantities = new Map<string, number>()
  await readExportBatches(chunks, async (chunk) => {
    let query = supabase.from('sales_orders').select('project_no, product_category, color_name, order_quantity').in('project_no', chunk)
    if (signal)
      query = query.abortSignal(signal)
    const { data, error } = await query
    if (error)
      throw handleApiError(error, '获取订单表面处理、颜色和数量失败')
    return data ?? []
  }, (orders) => {
    for (const order of orders) {
      const key = order.project_no?.trim()
      if (key) {
        appearance.set(key, order)
        quantities.set(key, Number(order.order_quantity ?? 0))
      }
    }
  }, signal)
  // 汇总 RPC 每个项目最多返回一行，避免超出 PostgREST 单次返回上限。
  const totals = new Map<string, number>()
  await readExportBatches(
    chunkUniqueValues(chunks.flat(), DEFAULT_POSTGREST_PAGE_SIZE),
    projects => getTransferTotalByProjectNos(projects, signal),
    (batch) => {
      for (const [key, total] of batch)
        totals.set(key, total)
    },
    signal,
  )
  return { rows: withAppearance(rows, appearance), progressMap: buildOrderProgressMap(quantities, totals) }
}

export async function getMaterialTransferQuantityStats({
  ids,
  filters,
  signal,
}: {
  ids?: string[]
  filters?: MaterialTransferFilters
  signal?: AbortSignal
} = {}): Promise<MaterialTransferQuantityStats> {
  if ((!ids || ids.length === 0) && !filters) {
    return {
      totalQuantity: 0,
      totalRecords: 0,
    }
  }

  let query = supabase.rpc('get_material_transfer_quantity_stats', {
    p_ids: ids && ids.length > 0 ? ids : undefined,
    p_has_filters: Boolean(filters),
    p_start_date: filters?.startDate
      ? dayjs(filters.startDate).startOf('day').toISOString()
      : undefined,
    p_end_date_exclusive: filters?.endDate
      ? dayjs(filters.endDate).add(1, 'day').startOf('day').toISOString()
      : undefined,
    p_project_nos: normalizeSearchKeywords(filters?.projectNo),
    p_product_models: normalizeSearchKeywords(filters?.productModel),
    p_customer_models: normalizeSearchKeywords(filters?.customerModel),
    p_lengths: filters?.length_mm?.length ? filters.length_mm : undefined,
    p_employee_id: filters?.employeeId || undefined,
    p_target_workshop: filters?.targetWorkshop || undefined,
    p_recipient_name: filters?.recipientName || undefined,
    p_is_audited:
      typeof filters?.isAudited === 'boolean' ? filters.isAudited : undefined,
  })

  if (signal) {
    query = query.abortSignal(signal)
  }

  const { data, error } = await query

  if (error) {
    throw handleApiError(error, '获取物料转移单数量统计失败')
  }

  const stats = (data || {}) as Partial<MaterialTransferQuantityStats>

  return {
    totalQuantity: Number(stats.totalQuantity || 0),
    totalRecords: Number(stats.totalRecords || 0),
  }
}

export async function createMaterialTransfer(values: MaterialTransferInsert) {
  const payload = normalizeMaterialTransferInsertPayload(values)

  const { data, error } = await supabase
    .from('material_transfers')
    .insert(payload as MaterialTransferInsertBase)
    .select('*')
    .single()

  if (error) {
    throw handleApiError(error, '创建物料转移单失败')
  }

  return data as unknown as MaterialTransferWithEmployee
}

export async function updateMaterialTransfer({
  id,
  values,
}: {
  id: string
  values: MaterialTransferUpdate
}) {
  const payload = normalizeMaterialTransferUpdatePayload(values)

  const { data, error } = await supabase
    .from('material_transfers')
    .update(payload as MaterialTransferUpdateBase)
    .eq('id', id)
    .select('*')
    .single()

  if (error) {
    throw handleApiError(error, '更新物料转移单失败')
  }

  return data as unknown as MaterialTransferWithEmployee
}

export async function batchUpdateMaterialTransfers({
  ids,
  values,
}: {
  ids: string[]
  values: MaterialTransferUpdate
}) {
  if (ids.length === 0) {
    return [] as MaterialTransferWithEmployee[]
  }

  const payload = normalizeMaterialTransferUpdatePayload(values)
  const idChunks = chunkUniqueValues(ids)
  if (idChunks.length === 0) {
    return [] as MaterialTransferWithEmployee[]
  }

  const results = await runWithConcurrency(
    idChunks,
    DEFAULT_QUERY_CONCURRENCY,
    async (chunk) => {
      const { data, error } = await supabase
        .from('material_transfers')
        .update(payload as MaterialTransferUpdateBase)
        .in('id', chunk)
        .select('*')

      if (error) {
        throw handleApiError(error, '批量更新物料转移单失败')
      }

      return (data || []) as unknown as MaterialTransferWithEmployee[]
    },
  )

  return results.flat()
}

export async function deleteMaterialTransfers(ids: string[]) {
  const idChunks = chunkUniqueValues(ids)
  if (idChunks.length === 0) {
    return
  }

  await runWithConcurrency(idChunks, DEFAULT_QUERY_CONCURRENCY, async (chunk) => {
    const { error } = await supabase
      .from('material_transfers')
      .delete()
      .in('id', chunk)

    if (error) {
      throw handleApiError(error, '删除物料转移单失败')
    }
  })
}

export async function getTransferStatsByProjectNo(
  projectNo: string,
): Promise<ProjectTransferStats> {
  const rows: {
    target_workshop: string
    transfer_quantity: number
  }[] = []
  let from = 0

  while (true) {
    const to = from + MATERIAL_TRANSFER_OPTIONS_PAGE_SIZE - 1
    const { data, error } = await supabase
      .from('material_transfers')
      .select('target_workshop, transfer_quantity')
      .eq('project_no', projectNo.trim())
      .order('target_workshop', { ascending: true })
      .order('id', { ascending: true })
      .range(from, to)

    if (error) {
      throw handleApiError(error, '获取转移单统计失败')
    }

    const pageRows = (data || []) as {
      target_workshop: string
      transfer_quantity: number
    }[]
    rows.push(...pageRows)

    if (pageRows.length < MATERIAL_TRANSFER_OPTIONS_PAGE_SIZE) {
      break
    }

    from += MATERIAL_TRANSFER_OPTIONS_PAGE_SIZE
  }

  const workshopMap = new Map<string, { total: number, count: number }>()
  for (const row of rows) {
    const current = workshopMap.get(row.target_workshop) ?? {
      total: 0,
      count: 0,
    }
    current.total += Number(row.transfer_quantity || 0)
    current.count += 1
    workshopMap.set(row.target_workshop, current)
  }

  const byWorkshop: TransferWorkshopStat[] = Array.from(
    workshopMap.entries(),
  ).map(([workshop, stat]) => ({
    target_workshop: workshop,
    total_quantity: stat.total,
    record_count: stat.count,
  }))

  const totalTransferred = rows.reduce(
    (sum, row) => sum + Number(row.transfer_quantity || 0),
    0,
  )

  const totalOutbound = totalTransferred

  const totalInWarehouse = byWorkshop.reduce(
    (sum, item) =>
      isWarehouseWorkshop(item.target_workshop)
        ? sum + item.total_quantity
        : sum,
    0,
  )

  return { byWorkshop, totalOutbound, totalInWarehouse, totalTransferred }
}

/**
 * 按项目号集合批量查询订单数量（sales_orders.order_quantity）。
 * 仅取项目号维度，不含 precision_cutting_transfers 等其他口径。
 */
export async function getOrderQuantitiesByProjectNos(
  projectNos: string[],
  signal?: AbortSignal,
): Promise<Map<string, number>> {
  const map = new Map<string, number>()
  const chunks = chunkProjectNos(projectNos)
  if (chunks.length === 0)
    return map

  for (const chunk of chunks) {
    let query = supabase
      .from('sales_orders')
      .select('project_no, order_quantity')
      .in('project_no', chunk)

    if (signal) {
      query = query.abortSignal(signal)
    }

    const { data, error } = await query

    if (error) {
      throw handleApiError(error, '获取订单数量失败')
    }

    for (const row of data || []) {
      if (!row.project_no)
        continue
      const key = row.project_no.trim()
      if (!key)
        continue
      map.set(key, Number(row.order_quantity ?? 0))
    }
  }

  return map
}

/**
 * 按项目号集合批量聚合 material_transfers.transfer_quantity 总和。
 * 与 getTransferStatsByProjectNo(单号版) 互补，本函数一次查一组。
 */
export async function getTransferTotalByProjectNos(
  projectNos: string[],
  signal?: AbortSignal,
): Promise<Map<string, number>> {
  const map = new Map<string, number>()
  const normalizedProjectNos = Array.from(
    new Set(projectNos.map(item => item.trim()).filter(Boolean)),
  )
  if (normalizedProjectNos.length === 0)
    return map

  let query = supabase.rpc('get_material_transfer_summaries_by_projects', {
    p_project_nos: normalizedProjectNos,
  })

  if (signal) {
    query = query.abortSignal(signal)
  }

  const { data, error } = await query

  if (error) {
    throw handleApiError(error, '获取转移数量聚合失败')
  }

  for (const row of data || []) {
    if (!row.project_no)
      continue
    const key = row.project_no.trim()
    if (!key)
      continue
    map.set(key, (map.get(key) ?? 0) + Number(row.total_transfer_quantity || 0))
  }

  return map
}
