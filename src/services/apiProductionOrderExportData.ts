import type {
  ProductionOrderExportProgress,
  ProductionOrderFilters,
  ProductionOrderForExport,
} from './apiProductionOrderTypes'
import { handleApiError } from '@/utils/errorHandler'
import { readExportBatches } from './exportBatches'
import supabase from './supabase'

const PRODUCTION_ORDER_EXPORT_SELECT = `
      id,
      created_at,
      order_date,
      work_hours,
      extra_qualified_hours,
      total_qualified_hours,
      efficiency,
      shift,
      remark,
      employee:employees(id, name, job_name, hourly_wage, coefficient, is_external),
      items:production_order_items(
        id,
        data_category,
        project_no,
        product_model,
        customer_model,
        length_mm,
        operation,
        standard_seconds,
        incoming_qualified_quantity,
        qualified_quantity,
        qualified_hours,
        defect_quantity_1,
        defect_quantity_2,
        defect_hours,
        remark
      )
    `

const PRODUCTION_ORDER_EXPORT_BATCH_SIZE = 200

async function getProductionOrdersForExportBatch(ids: string[], signal?: AbortSignal) {
  let query = supabase
    .from('production_orders')
    .select(PRODUCTION_ORDER_EXPORT_SELECT)
    .in('id', ids)
  if (signal)
    query = query.abortSignal(signal)
  const { data, error } = await query

  if (error) {
    throw handleApiError(error, '获取导出工单失败')
  }

  return (data || []) as unknown as ProductionOrderForExport[]
}

export function getProductionOrdersForExport(ids: string[]) {
  return getProductionOrdersForExportChunked(ids, { chunkSize: PRODUCTION_ORDER_EXPORT_BATCH_SIZE })
}

export const PRODUCTION_ORDER_CHUNKED_EXPORT_PAGE_SIZE = 30

function compareProductionOrdersForExport(
  left: ProductionOrderForExport,
  right: ProductionOrderForExport,
) {
  const dateCompare = left.order_date.localeCompare(right.order_date)

  if (dateCompare !== 0) {
    return dateCompare
  }

  return left.created_at.localeCompare(right.created_at)
}

function sortProductionOrdersForExport(rows: ProductionOrderForExport[]) {
  return [...rows].sort(compareProductionOrdersForExport)
}

async function getExportPage({
  page,
  pageSize,
  withCount = true,
  signal,
  startDate,
  endDate,
  employeeId,
  shift,
  dataCategory,
  productModel,
  customerModel,
  isAudited,
}: {
  page: number
  pageSize: number
  withCount?: boolean
  signal?: AbortSignal
} & ProductionOrderFilters) {
  const from = (page - 1) * pageSize
  const to = from + pageSize - 1
  const hasItemFilters = Boolean(dataCategory || productModel || customerModel)
  const selectClause = `
      ${PRODUCTION_ORDER_EXPORT_SELECT}${hasItemFilters ? ',\n      item_filters:production_order_items!inner(id, data_category, product_model, customer_model)' : ''}
    `

  let query = (
    withCount
      ? supabase.from('production_orders').select(selectClause, {
          count: 'exact',
        })
      : supabase.from('production_orders').select(selectClause)
  )
    .order('created_at', { ascending: false })
    .order('order_date', { ascending: false })
    .order('id', { ascending: true })
  if (signal)
    query = query.abortSignal(signal)

  if (startDate) {
    query = query.gte('order_date', startDate)
  }

  if (endDate) {
    query = query.lte('order_date', endDate)
  }

  if (employeeId) {
    query = query.eq('employee_id', employeeId)
  }

  if (shift) {
    query = (
      query as typeof query & {
        eq: (column: string, value: string) => typeof query
      }
    ).eq('shift', shift)
  }

  if (dataCategory) {
    query = (
      query as typeof query & {
        eq: (column: string, value: string) => typeof query
      }
    ).eq('item_filters.data_category', dataCategory)
  }

  if (typeof isAudited === 'boolean') {
    query = query.eq('is_audited', isAudited)
  }

  if (productModel) {
    query = query.ilike('item_filters.product_model', `%${productModel}%`)
  }

  if (customerModel) {
    query = query.ilike('item_filters.customer_model', `%${customerModel}%`)
  }

  const { data, error, count } = await query.range(from, to)

  if (error) {
    throw handleApiError(error, '获取导出工单失败')
  }

  return {
    rows: ((data ?? []) as unknown as (ProductionOrderForExport & { item_filters?: unknown })[]).map(({ item_filters: _filters, ...order }) => order),
    total: count ?? 0,
  }
}

export async function getProductionOrdersForExportChunked(
  ids: string[],
  options?: {
    chunkSize?: number
    signal?: AbortSignal
    onProgress?: (progress: ProductionOrderExportProgress) => void
  },
) {
  if (ids.length === 0) {
    return [] as ProductionOrderForExport[]
  }

  const uniqueIds = Array.from(new Set(ids.filter(Boolean)))
  const chunkSize = Math.min(PRODUCTION_ORDER_EXPORT_BATCH_SIZE, Math.max(1, Math.floor(options?.chunkSize || PRODUCTION_ORDER_CHUNKED_EXPORT_PAGE_SIZE)))
  const batches = []
  for (let i = 0; i < uniqueIds.length; i += chunkSize)
    batches.push(uniqueIds.slice(i, i + chunkSize))
  const rows: ProductionOrderForExport[] = []
  await readExportBatches(batches, async (ids) => {
    const batch = await getProductionOrdersForExportBatch(ids, options?.signal)
    const byId = new Map(batch.map(row => [row.id, row]))
    return ids.map(id => byId.get(id)).filter((row): row is ProductionOrderForExport => !!row)
  }, (batch) => {
    rows.push(...batch)
    options?.onProgress?.({ loaded: rows.length, total: uniqueIds.length })
  }, options?.signal)
  return sortProductionOrdersForExport(rows)
}

export async function getProductionOrdersForExportByFiltersChunked(
  filters: ProductionOrderFilters,
  options?: {
    pageSize?: number
    signal?: AbortSignal
    onProgress?: (progress: ProductionOrderExportProgress) => void
  },
) {
  const pageSize = Math.min(1000, Math.max(1, Math.floor(options?.pageSize || PRODUCTION_ORDER_CHUNKED_EXPORT_PAGE_SIZE)))
  const signal = options?.signal
  signal?.throwIfAborted()
  const read = (page: number) => getExportPage({ ...filters, page, pageSize, withCount: page === 1, signal })
  const first = await read(1)
  const total = first.total
  const orders = new Map<string, ProductionOrderForExport>()
  function append({ rows }: typeof first) {
    for (const row of rows) {
      if (!orders.has(row.id))
        orders.set(row.id, row)
    }
    options?.onProgress?.({ loaded: Math.min(orders.size, total), total })
  }
  signal?.throwIfAborted()
  append(first)
  const pages = Array.from({ length: Math.ceil(total / pageSize) - 1 }, (_, i) => i + 2)
  await readExportBatches(pages, read, append, signal)
  if (orders.size !== total)
    throw new Error('工单数量已变化，请刷新后重新导出')
  return sortProductionOrdersForExport([...orders.values()])
}

export function getProductionOrdersForExportByFilters(filters: ProductionOrderFilters) {
  return getProductionOrdersForExportByFiltersChunked(filters)
}
