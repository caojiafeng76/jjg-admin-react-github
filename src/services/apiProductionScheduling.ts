import type {
  ProcessStandardCapacityRow,
  ProductionSchedulingFilters,
  ProductionSchedulingOrder,
  ProductionSchedulingOrdersResult,
  ProductionSchedulingOrderUpdate,
} from './apiProductionSchedulingTypes'
import type { Database } from './database.types'
import type { WorkshopOrder } from '@/features/workshop/OrderList'
import { normalizeWorkshopOrderStatus } from '@/features/workshop/OrderList/orderStatus'
import { handleApiError } from '@/utils/errorHandler'
import { normalizeSearchKeywords } from '@/utils/searchKeywords'
import {
  getMatchedDailyStandardCapacity,
  getOrderScheduleRows,
  getScheduledQuantityFromRows,
  normalizeCapacityMatchText,
  normalizeDateText,
  normalizeNullableNumber,
  normalizeNullableText,
  normalizeProcessSchedules,
  percent,
  roundQuantity,
  toQuantity,
} from './apiProductionSchedulingCalculations'
import { fetchAllByInChunks } from './chunkedQuery'
import supabase from './supabase'

export {
  buildInitialProcessSchedules,
  createEmptyProcessSchedule,
  getProductionSchedulingProcessRows,
  normalizeProcessSchedules,
  parseSchedulingProcesses,
  reconcileProcessSchedulesWithFlow,
} from './apiProductionSchedulingCalculations'
export * from './apiProductionSchedulingTypes'

const METRIC_PAGE_SIZE = 1000

type SalesOrderUpdatePayload
  = Database['public']['Tables']['sales_orders']['Update']
    & Record<string, unknown>

type SalesOrderTextField = Extract<
  keyof ProductionSchedulingOrderUpdate,
  | 'delivery_review_result'
  | 'process_flow'
  | 'process_requirement'
  | 'tooling_status'
  | 'bottleneck_processes'
  | 'material_status'
  | 'order_category'
  | 'delivery_priority'
  | 'responsible_person'
  | 'progress_status'
  | 'scheduling_remark'
>

type SalesOrderDateField = Extract<
  keyof ProductionSchedulingOrderUpdate,
  | 'order_date'
  | 'product_delivery_date'
  | 'planned_start_date'
  | 'planned_finish_date'
>

interface ProductionSchedulingRpcOrderRow extends WorkshopOrder {
  processed_quantity?: number | string | null
  transfer_quantity?: number | string | null
  transfer_record_count?: number | string | null
  transfer_latest_date?: string | null
  transfer_latest_workshop?: string | null
}

interface ProductionSchedulingOrdersPageRpcPayload {
  items?: ProductionSchedulingRpcOrderRow[] | null
  total?: number | string | null
}

async function fetchProcessStandardCapacityRows(
  orders: WorkshopOrder[],
  signal?: AbortSignal,
) {
  const models = Array.from(
    new Set(
      orders
        .filter(order => toQuantity(order.capacity_per_day) <= 0)
        .map(order => normalizeCapacityMatchText(order.product_model))
        .filter(Boolean),
    ),
  )

  if (models.length === 0) {
    return []
  }

  return fetchAllByInChunks<string, ProcessStandardCapacityRow>({
    values: models,
    pageSize: METRIC_PAGE_SIZE,
    fetchChunkPage: async (chunk, from, to) => {
      let query = supabase
        .from('process_standards')
        .select(
          'record_type, model, length, part_no, operation, standard_seconds',
        )
        .in('model', chunk)
        .in('record_type', ['A', 'B'])
        .gt('standard_seconds', 0)
        .order('record_type', { ascending: true })
        .order('operation', { ascending: true })
        .order('id', { ascending: true })
        .range(from, to)

      if (signal) {
        query = query.abortSignal(signal)
      }

      const { data, error } = await query

      if (error) {
        throw handleApiError(error, '获取成本核算标准产能失败')
      }

      return (data || []) as ProcessStandardCapacityRow[]
    },
  })
}

export async function getProductionSchedulingOrderStandardCapacity({
  order,
  signal,
}: {
  order: WorkshopOrder
  signal?: AbortSignal
}) {
  const standardRows = await fetchProcessStandardCapacityRows([order], signal)
  return getMatchedDailyStandardCapacity({ order, standardRows })
}

/**
 * 按筛选条件分页查询订单排产数据（progressStatus、总数统计与转移/已加工汇总已下推至数据库 RPC）。
 */
export async function getProductionSchedulingOrders({
  filters,
  page,
  pageSize,
  signal,
}: {
  filters?: ProductionSchedulingFilters
  page: number
  pageSize: number
  signal?: AbortSignal
}): Promise<ProductionSchedulingOrdersResult> {
  const currentPage = Math.max(page, 1)
  const currentPageSize = Math.max(pageSize, 1)
  const projectNoKeywords = normalizeSearchKeywords(filters?.projectNo)
  const materialCodeKeywords = normalizeSearchKeywords(filters?.materialCode)
  const modelKeywords = normalizeSearchKeywords(filters?.model)
  const customer = normalizeNullableText(filters?.customer)
  const lengthMm = (filters?.lengthMm ?? []).filter(value =>
    Number.isFinite(value),
  )

  let query = supabase.rpc('get_production_scheduling_orders_page', {
    p_page: currentPage,
    p_page_size: currentPageSize,
    p_status:
      filters?.status && filters.status !== '全部'
        ? normalizeWorkshopOrderStatus(filters.status)
        : undefined,
    p_progress_status: filters?.progressStatus?.trim() || undefined,
    p_project_no_keywords: projectNoKeywords,
    p_material_code_keywords: materialCodeKeywords,
    p_model_keywords: modelKeywords,
    p_customer: customer ?? undefined,
    p_length_mms: lengthMm.length ? lengthMm : undefined,
    p_planned_start_date_from: filters?.plannedStartDateFrom || undefined,
    p_planned_start_date_to: filters?.plannedStartDateTo || undefined,
    p_order_date_from: filters?.orderDateFrom || undefined,
    p_order_date_to: filters?.orderDateTo || undefined,
  })

  if (signal) {
    query = query.abortSignal(signal)
  }

  const { data, error } = await query

  if (error) {
    throw handleApiError(error, '获取订单排产数据失败')
  }

  const payload = (data || {}) as ProductionSchedulingOrdersPageRpcPayload
  const rows = Array.isArray(payload.items) ? payload.items : []
  const standardCapacityRows = await fetchProcessStandardCapacityRows(rows, signal)

  const orders = rows.map((row) => {
    const {
      processed_quantity: rawProcessedQuantity,
      transfer_quantity: rawTransferQuantity,
      transfer_record_count: rawTransferRecordCount,
      transfer_latest_date: transferLatestDate,
      transfer_latest_workshop: transferLatestWorkshop,
      ...order
    } = row
    const orderQuantity = toQuantity(order.order_quantity)
    const processSchedules = getOrderScheduleRows(order)
    const scheduledQuantity = getScheduledQuantityFromRows(
      orderQuantity,
      processSchedules,
    )
    const existingCapacity = toQuantity(order.capacity_per_day)
    const matchedDailyStandardCapacity = existingCapacity > 0
      ? null
      : getMatchedDailyStandardCapacity({
          order,
          standardRows: standardCapacityRows,
        })
    const remainingScheduleQuantity = Math.max(
      orderQuantity - scheduledQuantity,
      0,
    )
    const processedQuantity = roundQuantity(toQuantity(rawProcessedQuantity))
    const transferQuantity = roundQuantity(toQuantity(rawTransferQuantity))

    return {
      ...order,
      capacity_per_day:
        existingCapacity || matchedDailyStandardCapacity,
      process_schedules: processSchedules,
      total_pending_quantity: orderQuantity,
      scheduled_quantity: scheduledQuantity,
      remaining_schedule_quantity: roundQuantity(remainingScheduleQuantity),
      processed_quantity: processedQuantity,
      transfer_latest_date: transferLatestDate ?? null,
      transfer_latest_workshop: transferLatestWorkshop ?? null,
      transfer_quantity: transferQuantity,
      transfer_record_count: Number(rawTransferRecordCount || 0),
      scheduled_rate: percent(scheduledQuantity, orderQuantity),
      remaining_schedule_rate: percent(
        remainingScheduleQuantity,
        orderQuantity,
      ),
      processed_rate: percent(processedQuantity, orderQuantity),
      transfer_rate: percent(transferQuantity, orderQuantity),
    } satisfies ProductionSchedulingOrder
  })

  return {
    orders,
    total: Number(payload.total || 0),
  }
}

export async function getProductionSchedulingLengthOptions(
  signal?: AbortSignal,
) {
  let query = supabase.rpc('get_production_scheduling_length_options')

  if (signal) {
    query = query.abortSignal(signal)
  }

  const { data, error } = await query

  if (error) {
    throw handleApiError(error, '获取订单排产长度选项失败')
  }

  return ((data || []) as Array<number | string>)
    .map(Number)
    .filter(Number.isFinite)
    .sort((left, right) => left - right)
}

export async function updateProductionSchedulingOrder({
  id,
  values,
}: {
  id: string
  values: ProductionSchedulingOrderUpdate
}) {
  const payload: SalesOrderUpdatePayload = {
    updated_at: new Date().toISOString(),
  }
  const textFields: SalesOrderTextField[] = [
    'delivery_review_result',
    'process_flow',
    'process_requirement',
    'tooling_status',
    'bottleneck_processes',
    'material_status',
    'order_category',
    'delivery_priority',
    'responsible_person',
    'progress_status',
    'scheduling_remark',
  ]
  const dateFields: SalesOrderDateField[] = [
    'order_date',
    'product_delivery_date',
    'planned_start_date',
    'planned_finish_date',
  ]

  for (const field of textFields) {
    if (field in values) {
      payload[field] = normalizeNullableText(values[field])
    }
  }

  for (const field of dateFields) {
    if (field in values) {
      payload[field] = normalizeDateText(values[field])
    }
  }

  if ('capacity_per_day' in values) {
    payload.capacity_per_day = normalizeNullableNumber(values.capacity_per_day)
  }

  if ('progress_percent' in values) {
    payload.progress_percent = normalizeNullableNumber(values.progress_percent)
  }

  if ('responsible_person_ids' in values) {
    ;(payload as Record<string, unknown>).responsible_person_ids
      = values.responsible_person_ids ?? []
  }

  if ('responsible_person_names' in values) {
    ;(payload as Record<string, unknown>).responsible_person_names
      = values.responsible_person_names ?? []
  }

  if ('process_schedules' in values) {
    payload.process_schedules = normalizeProcessSchedules(
      values.process_schedules,
    ) as unknown as Database['public']['Tables']['sales_orders']['Update']['process_schedules']
  }

  const { error } = await supabase
    .from('sales_orders')
    .update(payload as Database['public']['Tables']['sales_orders']['Update'])
    .eq('id', id)

  if (error) {
    throw handleApiError(error, '保存订单排产数据失败')
  }
}
