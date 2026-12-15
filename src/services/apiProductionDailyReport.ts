import type { ProductionOrderDataCategory } from './apiProductionOrderItems'
import dayjs from 'dayjs'
import { handleApiError } from '@/utils/errorHandler'
import { roundDecimal } from '@/utils/numberPrecision'
import { chunkUniqueValues } from './chunkedQuery'
import { readExportBatches } from './exportBatches'
import supabase from './supabase'

export interface ProductionDailyReportFilters {
  startDate?: string
  endDate?: string
  dataCategory?: ProductionOrderDataCategory
  projectNo?: string
  productModel?: string
  customerModel?: string
  operation?: string
  employeeId?: string
}

export interface ProductionDailyReportQueryParams extends ProductionDailyReportFilters {
  page: number
  pageSize: number
}

interface ProductionDailyReportItemRow {
  id: string
  data_category: ProductionOrderDataCategory | null
  project_no: string
  product_model: string | null
  customer_model: string | null
  incoming_qualified_quantity: number
  length_mm: number | null
  operation: string
  qualified_quantity: number
  qualified_hours: number | null
  defect_quantity_1: number
  defect_quantity_2: number
  outsource_defect_quantity: number
  outsource_defect_reason: string | null
  outsource_unit: string | null
  setup_defect_quantity: number
  setup_responsible: string | null
  remark: string | null
  production_orders: {
    order_date: string
    employee: {
      id: string
      name: string
    } | null
  }
}

export interface ProductionDailyReportRow {
  key: string
  orderDate: string
  dataCategory: ProductionOrderDataCategory
  projectNo: string
  productModel: string
  customerModel: string
  incomingQualifiedCount: number
  lengthMm: number | null
  operation: string
  qualifiedCount: number
  defectCount: number
  workHours: number
  employeeName: string
  rawMaterialDefectCount: number
  processingDefectCount: number
  outsourceDefectCount: number
  outsourceDefectReason: string
  outsourceUnit: string
  setupDefectCount: number
  setupResponsible: string
  qualifiedRate: number
  rawMaterialDefectWeightKg: number
  processingDefectWeightKg: number
  outsourceDefectWeightKg: number
  setupDefectWeightKg: number
  remark: string
}

export interface ProductionDailyReportResult {
  rows: ProductionDailyReportRow[]
  operations: string[]
  total: number
}

interface SalesOrderWeightRow {
  project_no: string | null
  weight_per_meter_kg: number | null
}

const PROJECT_WEIGHT_CHUNK_SIZE = 100
const ZH_CN_COLLATOR = new Intl.Collator('zh-CN')
const PRODUCTION_DAILY_REPORT_SELECT = `
      id,
      data_category,
      project_no,
      product_model,
      customer_model,
      incoming_qualified_quantity,
      length_mm,
      operation,
      qualified_quantity,
      qualified_hours,
      defect_quantity_1,
      defect_quantity_2,
      outsource_defect_quantity,
      outsource_defect_reason,
      outsource_unit,
      setup_defect_quantity,
      setup_responsible,
      remark,
      production_orders!inner(
        order_date,
        employee:employees(id, name)
      )
    `

function buildProductionDailyReportQuery(
  filters: ProductionDailyReportFilters,
  withCount = false,
) {
  let query = supabase
    .from('production_order_items')
    .select(
      PRODUCTION_DAILY_REPORT_SELECT,
      withCount ? { count: 'exact' } : undefined,
    )

  if (filters.startDate) {
    query = query.gte(
      'production_orders.order_date',
      dayjs(filters.startDate).format('YYYY-MM-DD'),
    )
  }

  if (filters.endDate) {
    query = query.lt(
      'production_orders.order_date',
      dayjs(filters.endDate).add(1, 'day').format('YYYY-MM-DD'),
    )
  }

  if (filters.employeeId) {
    query = query.eq('production_orders.employee_id', filters.employeeId)
  }

  if (filters.projectNo) {
    query = query.ilike('project_no', `%${filters.projectNo}%`)
  }

  if (filters.dataCategory) {
    query = query.eq('data_category', filters.dataCategory)
  }

  if (filters.productModel) {
    query = query.ilike('product_model', `%${filters.productModel}%`)
  }

  if (filters.customerModel) {
    query = query.ilike('customer_model', `%${filters.customerModel}%`)
  }

  if (filters.operation) {
    query = query.ilike('operation', `%${filters.operation}%`)
  }

  return query
}

function applyProductionDailyReportOrdering<
  TQuery extends ReturnType<typeof buildProductionDailyReportQuery>,
>(query: TQuery) {
  return query
    .order('production_orders(order_date)', { ascending: false })
    .order('project_no', { ascending: true })
    .order('operation', { ascending: true })
    .order('id', { ascending: true })
}

async function getProductionDailyReportPage(
  filters: ProductionDailyReportFilters,
  page: number,
  pageSize: number,
  options?: {
    withCount?: boolean
    signal?: AbortSignal
  },
) {
  const from = (page - 1) * pageSize
  const to = from + pageSize - 1
  const withCount = options?.withCount ?? true

  let query = applyProductionDailyReportOrdering(
    buildProductionDailyReportQuery(filters, withCount),
  ).range(from, to)

  if (options?.signal) {
    query = query.abortSignal(options.signal)
  }

  const { data, error, count } = await query

  if (error) {
    throw handleApiError(error, '获取生产日报表数据失败')
  }

  return {
    items: (data || []) as unknown as ProductionDailyReportItemRow[],
    total: count || 0,
  }
}

async function getProjectWeightMap(
  projectNos: string[],
  signal?: AbortSignal,
) {
  const weightMap = new Map<string, number>()
  await readExportBatches(chunkUniqueValues(projectNos, PROJECT_WEIGHT_CHUNK_SIZE), async (chunk) => {
    let query = supabase
      .from('sales_orders')
      .select('project_no, weight_per_meter_kg')
      .in('project_no', chunk)
      .order('id', { ascending: true })
      .range(0, PROJECT_WEIGHT_CHUNK_SIZE - 1) // 项目号有唯一索引，每个项目最多一条订单

    if (signal) {
      query = query.abortSignal(signal)
    }

    const { data, error } = await query

    if (error) {
      throw handleApiError(error, '获取项目比重失败')
    }

    return (data || []) as SalesOrderWeightRow[]
  }, (rows) => {
    for (const item of rows) {
      const projectNo = item.project_no?.trim()
      if (projectNo) {
        weightMap.set(projectNo, Number(item.weight_per_meter_kg || 0))
      }
    }
  }, signal)
  return weightMap
}

function calculateQualifiedRate(
  qualifiedCount: number,
  incomingQualifiedCount: number,
) {
  if (incomingQualifiedCount <= 0) {
    return 0
  }

  return roundDecimal(qualifiedCount / incomingQualifiedCount, 4)
}

async function buildProductionDailyReportRows(
  items: ProductionDailyReportItemRow[],
  signal?: AbortSignal,
) {
  const weightMap = await getProjectWeightMap(
    items.map(item => item.project_no),
    signal,
  )
  const operations = new Set<string>()

  const rows = items
    .map((item) => {
      const employeeName = item.production_orders.employee?.name || '-'
      const normalizedOperation = item.operation.trim() || '未分类'
      const incomingQualifiedCount = Number(
        item.incoming_qualified_quantity || 0,
      )
      const rawMaterialDefectCount = Number(item.defect_quantity_2 || 0)
      const processingDefectCount = Number(item.defect_quantity_1 || 0)
      const outsourceDefectCount = Number(item.outsource_defect_quantity || 0)
      const setupDefectCount = Number(item.setup_defect_quantity || 0)
      const qualifiedCount = Number(item.qualified_quantity || 0)
      const defectCount
        = rawMaterialDefectCount
          + processingDefectCount
          + outsourceDefectCount
          + setupDefectCount
      const weightPerMeterKg = weightMap.get(item.project_no?.trim() || item.project_no) || 0
      const lengthMm = Number(item.length_mm || 0)

      operations.add(normalizedOperation)

      return {
        key: item.id,
        orderDate: item.production_orders.order_date,
        dataCategory: item.data_category || 'A',
        projectNo: item.project_no,
        productModel: item.product_model || '-',
        customerModel: item.customer_model || '-',
        incomingQualifiedCount,
        lengthMm: item.length_mm,
        operation: normalizedOperation,
        qualifiedCount,
        defectCount,
        workHours: roundDecimal(Number(item.qualified_hours || 0)),
        employeeName,
        rawMaterialDefectCount,
        processingDefectCount,
        outsourceDefectCount,
        outsourceDefectReason: item.outsource_defect_reason?.trim() || '-',
        outsourceUnit: item.outsource_unit?.trim() || '-',
        setupDefectCount,
        setupResponsible: item.setup_responsible?.trim() || '-',
        qualifiedRate: calculateQualifiedRate(
          qualifiedCount,
          incomingQualifiedCount,
        ),
        rawMaterialDefectWeightKg: roundDecimal(
          (weightPerMeterKg * lengthMm * rawMaterialDefectCount) / 1000,
        ),
        processingDefectWeightKg: roundDecimal(
          (weightPerMeterKg * lengthMm * processingDefectCount) / 1000,
        ),
        outsourceDefectWeightKg: roundDecimal(
          (weightPerMeterKg * lengthMm * outsourceDefectCount) / 1000,
        ),
        setupDefectWeightKg: roundDecimal(
          (weightPerMeterKg * lengthMm * setupDefectCount) / 1000,
        ),
        remark: item.remark?.trim() || '-',
      }
    })
    .sort((left, right) => {
      const dateCompare = right.orderDate.localeCompare(left.orderDate)

      if (dateCompare !== 0) {
        return dateCompare
      }

      const projectCompare = ZH_CN_COLLATOR.compare(left.projectNo, right.projectNo)

      if (projectCompare !== 0) {
        return projectCompare
      }

      return ZH_CN_COLLATOR.compare(left.operation, right.operation)
    })

  return {
    rows,
    operations: Array.from(operations).sort((left, right) =>
      ZH_CN_COLLATOR.compare(left, right),
    ),
  }
}

export async function getProductionDailyReport(
  params: ProductionDailyReportQueryParams & { signal?: AbortSignal },
): Promise<ProductionDailyReportResult> {
  const { page, pageSize, signal, ...filters } = params
  const { items, total } = await getProductionDailyReportPage(
    filters,
    page,
    pageSize,
    { withCount: true, signal },
  )
  const { rows, operations } = await buildProductionDailyReportRows(
    items,
    signal,
  )

  return {
    rows,
    operations,
    total,
  }
}

export const PRODUCTION_DAILY_REPORT_CHUNKED_EXPORT_PAGE_SIZE = 200

export interface ProductionDailyReportExportProgress {
  loaded: number
  total: number
}

export async function getProductionDailyReportForExportChunked(
  filters: ProductionDailyReportFilters,
  options?: {
    pageSize?: number
    onProgress?: (progress: ProductionDailyReportExportProgress) => void
    signal?: AbortSignal
  },
): Promise<ProductionDailyReportResult> {
  const pageSize = Math.min(1000, Math.max(1, Math.floor(options?.pageSize || PRODUCTION_DAILY_REPORT_CHUNKED_EXPORT_PAGE_SIZE)))
  options?.signal?.throwIfAborted()
  const firstPage = await getProductionDailyReportPage(filters, 1, pageSize, {
    withCount: true,
    signal: options?.signal,
  })
  options?.signal?.throwIfAborted()
  const total = firstPage.total
  const items: ProductionDailyReportItemRow[] = [...firstPage.items]

  if (total === 0) {
    options?.onProgress?.({ loaded: 0, total: 0 })
    return { rows: [], operations: [], total: 0 }
  }

  options?.onProgress?.({ loaded: Math.min(items.length, total), total })

  const totalPages = Math.ceil(total / pageSize)

  const remainingPages = Array.from({ length: totalPages - 1 }, (_, i) => i + 2)
  await readExportBatches(
    remainingPages,
    page => getProductionDailyReportPage(filters, page, pageSize, { withCount: false, signal: options?.signal }),
    (pageResult) => {
      items.push(...pageResult.items)
      options?.onProgress?.({ loaded: Math.min(items.length, total), total })
    },
    options?.signal,
  )

  if (items.length !== total || new Set(items.map(item => item.id)).size !== total)
    throw new Error('日报数据已变化，请刷新后重新导出')
  const { rows, operations } = await buildProductionDailyReportRows(
    items,
    options?.signal,
  )

  return {
    rows,
    operations,
    total: rows.length,
  }
}

export async function getProductionDailyReportProductModels() {
  const { data, error } = await supabase.rpc(
    'get_production_daily_report_product_models',
  )

  if (error) {
    throw handleApiError(error, '获取生产日报表型号选项失败')
  }

  return Array.from(
    new Set(
      (data || [])
        .map(model => model?.trim())
        .filter((model): model is string => Boolean(model)),
    ),
  ).sort((left, right) => ZH_CN_COLLATOR.compare(left, right))
}
