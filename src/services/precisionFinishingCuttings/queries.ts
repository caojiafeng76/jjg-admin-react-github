import type {
  PrecisionFinishingCuttingExportRow,
  PrecisionFinishingCuttingFilters,
  PrecisionFinishingCuttingQuantityStats,
  PrecisionFinishingCuttingRow,
  PrecisionFinishingCuttingWithEmployee,
} from './types'
import dayjs from 'dayjs'

import { handleApiError } from '@/utils/errorHandler'
import { escapeLikeLiteral } from '@/utils/postgrestFilters'
import { fetchAllByInChunks } from '../chunkedQuery'
import supabase from '../supabase'
import { roundTo } from './normalize'

const PRECISION_FINISHING_CUTTINGS_TABLE = 'precision_finishing_cuttings'

const EXPORT_PAGE_SIZE = 1000

export function getPrecisionFinishingCuttingsQuery() {
  return supabase.from(PRECISION_FINISHING_CUTTINGS_TABLE)
}

function applyPrecisionFinishingCuttingFilters<
  TQuery extends {
    ilike: (column: string, pattern: string) => TQuery
    contains: (column: string, value: string[]) => TQuery
    eq: (column: string, value: string | boolean) => TQuery
    gte: (column: string, value: string) => TQuery
    lt: (column: string, value: string) => TQuery
  },
>(query: TQuery, filters: PrecisionFinishingCuttingFilters) {
  let nextQuery = query

  if (filters.startDate) {
    nextQuery = nextQuery.gte(
      'created_at',
      dayjs(filters.startDate).startOf('day').toISOString(),
    )
  }

  if (filters.endDate) {
    nextQuery = nextQuery.lt(
      'created_at',
      dayjs(filters.endDate).add(1, 'day').startOf('day').toISOString(),
    )
  }

  if (filters.projectNo) {
    nextQuery = nextQuery.ilike('project_no', `%${escapeLikeLiteral(filters.projectNo)}%`)
  }

  if (filters.productModel) {
    nextQuery = nextQuery.ilike('product_model', `%${escapeLikeLiteral(filters.productModel)}%`)
  }

  if (filters.employeeId) {
    nextQuery = nextQuery.contains('operator_employee_ids', [filters.employeeId])
  }

  if (filters.targetWorkshop) {
    nextQuery = nextQuery.eq('target_workshop', filters.targetWorkshop)
  }

  if (filters.recipientName) {
    nextQuery = nextQuery.ilike('recipient_name', `%${escapeLikeLiteral(filters.recipientName)}%`)
  }

  if (typeof filters.isAudited === 'boolean') {
    nextQuery = nextQuery.eq('is_audited', filters.isAudited)
  }

  return nextQuery
}

async function getProjectWeightMap(projectNos: string[]) {
  const weightMap = new Map<string, number>()

  const rows = await fetchAllByInChunks<
    string,
    { project_no: string | null, weight_per_meter_kg: number | null }
  >({
    values: projectNos,
    fetchChunkPage: async (chunk, from, to) => {
      const { data, error } = await supabase
        .from('sales_orders')
        .select('project_no, weight_per_meter_kg')
        .in('project_no', chunk)
        .order('id', { ascending: true })
        .range(from, to)

      if (error) {
        throw handleApiError(error, '获取项目比重失败')
      }

      return (data || []) as Array<{
        project_no: string | null
        weight_per_meter_kg: number | null
      }>
    },
  })

  rows.forEach((item) => {
    const projectNo = item.project_no?.trim()
    if (projectNo) {
      weightMap.set(projectNo, Number(item.weight_per_meter_kg || 0))
    }
  })

  return weightMap
}

export async function getPrecisionFinishingCuttings({
  page,
  pageSize,
  ...filters
}: {
  page: number
  pageSize: number
} & PrecisionFinishingCuttingFilters) {
  const from = (page - 1) * pageSize
  const to = from + pageSize - 1

  // 列表所需列（表格 + 编辑表单/移动编辑共用字段）
  let query = getPrecisionFinishingCuttingsQuery()
    .select(
      'id, created_at, audited_at, is_audited, customer, customer_model, project_no, product_model, length_mm, transfer_quantity, target_workshop, operator_names, operator_employee_id, operator_employee_ids, outsource_defect_quantity, outsource_unit, outsource_defect_reason, long_material_length_mm, long_material_quantity, raw_material_defect_count, processing_defect_count, defect_reason, responsible_process, process_owner, recipient_name, inspector_name, uploaded_by_name, remark',
      { count: 'exact' },
    )
    .order('created_at', { ascending: false })

  query = applyPrecisionFinishingCuttingFilters(query, filters)

  const { data, error, count } = await query.range(from, to)

  if (error) {
    throw handleApiError(error, '获取精加工切割单列表失败')
  }

  return {
    items: (data || []) as PrecisionFinishingCuttingWithEmployee[],
    total: count || 0,
  }
}

export async function getPrecisionFinishingCuttingById(id: string) {
  const { data, error } = await getPrecisionFinishingCuttingsQuery()
    .select('*')
    .eq('id', id)
    .single()

  if (error) {
    throw handleApiError(error, '获取精加工切割单详情失败')
  }

  return data as PrecisionFinishingCuttingWithEmployee
}

export async function getPrecisionFinishingCuttingsForExport({
  ids,
  filters,
}: {
  ids?: string[]
  filters?: PrecisionFinishingCuttingFilters
}): Promise<PrecisionFinishingCuttingExportRow[]> {
  if ((!ids || ids.length === 0) && !filters) {
    return []
  }

  const rows: PrecisionFinishingCuttingRow[] = []

  if (ids && ids.length > 0) {
    const selectedRows = await fetchAllByInChunks<string, PrecisionFinishingCuttingRow>({
      values: ids,
      fetchChunkPage: async (chunk, from, to) => {
        const { data, error } = await getPrecisionFinishingCuttingsQuery()
          .select('*')
          .in('id', chunk)
          .order('created_at', { ascending: true })
          .order('id', { ascending: true })
          .range(from, to)

        if (error) {
          throw handleApiError(error, '获取精加工切割单导出数据失败')
        }

        return (data || []) as PrecisionFinishingCuttingRow[]
      },
    })

    rows.push(...selectedRows)
  }
  else if (filters) {
    let from = 0

    while (true) {
      const to = from + EXPORT_PAGE_SIZE - 1
      let query = getPrecisionFinishingCuttingsQuery()
        .select('*')
        .order('created_at', { ascending: true })
        .order('id', { ascending: true })
        .range(from, to)

      query = applyPrecisionFinishingCuttingFilters(query, filters)

      const { data, error } = await query

      if (error) {
        throw handleApiError(error, '获取精加工切割单导出数据失败')
      }

      const pageRows = (data || []) as PrecisionFinishingCuttingRow[]
      rows.push(...pageRows)

      if (pageRows.length < EXPORT_PAGE_SIZE) {
        break
      }

      from += EXPORT_PAGE_SIZE
    }
  }

  const weightMap = await getProjectWeightMap(rows.map(row => row.project_no))

  const rowsWithWeight = rows.map((row) => {
    const weightPerMeterKg = weightMap.get(row.project_no.trim()) || 0
    const lengthMm = Number(row.length_mm || 0)

    return {
      ...row,
      raw_material_defect_weight_kg: roundTo(
        (Number(row.raw_material_defect_count || 0) * lengthMm * weightPerMeterKg)
        / 1000,
      ),
      processing_defect_weight_kg: roundTo(
        (Number(row.processing_defect_count || 0) * lengthMm * weightPerMeterKg)
        / 1000,
      ),
    }
  })

  if (!ids || ids.length === 0) {
    return rowsWithWeight
  }

  const rowMap = new Map(rowsWithWeight.map(row => [row.id, row]))

  return ids
    .map(id => rowMap.get(id))
    .filter((row): row is PrecisionFinishingCuttingExportRow => Boolean(row))
}

export async function getPrecisionFinishingCuttingQuantityStats({
  ids,
  filters,
}: {
  ids?: string[]
  filters?: PrecisionFinishingCuttingFilters
} = {}): Promise<PrecisionFinishingCuttingQuantityStats> {
  if ((!ids || ids.length === 0) && !filters) {
    return {
      totalQuantity: 0,
      totalRecords: 0,
    }
  }

  const { data, error } = await supabase.rpc(
    'get_precision_finishing_cutting_quantity_stats',
    {
      p_ids: ids && ids.length > 0 ? ids : undefined,
      p_has_filters: Boolean(filters),
      p_start_date: filters?.startDate
        ? dayjs(filters.startDate).startOf('day').toISOString()
        : undefined,
      p_end_date_exclusive: filters?.endDate
        ? dayjs(filters.endDate).add(1, 'day').startOf('day').toISOString()
        : undefined,
      p_project_no: filters?.projectNo || undefined,
      p_product_model: filters?.productModel || undefined,
      p_employee_id: filters?.employeeId || undefined,
      p_target_workshop: filters?.targetWorkshop || undefined,
      p_recipient_name: filters?.recipientName || undefined,
      p_is_audited:
        typeof filters?.isAudited === 'boolean' ? filters.isAudited : undefined,
    },
  )

  if (error) {
    throw handleApiError(error, '获取精加工切割单数量统计失败')
  }

  const stats
    = (data || {}) as Partial<PrecisionFinishingCuttingQuantityStats>

  return {
    totalQuantity: Number(stats.totalQuantity || 0),
    totalRecords: Number(stats.totalRecords || 0),
  }
}
