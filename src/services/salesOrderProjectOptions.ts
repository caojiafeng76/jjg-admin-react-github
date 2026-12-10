import { handleApiError } from '@/utils/errorHandler'
import { buildPostgrestOrIlikeFilter } from '@/utils/postgrestFilters'

export const SALES_ORDER_OPTION_MAX_LIMIT = 50

const DEFAULT_ORDER_OPTION_SEARCH_COLUMNS = [
  'project_no',
  'customer',
  'product_model',
  'customer_model',
] as const

export interface SalesOrderProjectOptionQueryParams {
  keyword?: string
  limit?: number
  signal?: AbortSignal
}

export type SalesOrderProjectOptionQueryInput
  = | AbortSignal
    | SalesOrderProjectOptionQueryParams

interface OrderOptionsQueryBuilder<TRow>
  extends PromiseLike<{ data: TRow[] | null, error: unknown }> {
  or: (filter: string) => OrderOptionsQueryBuilder<TRow>
  order: (
    column: string,
    options?: { ascending?: boolean },
  ) => OrderOptionsQueryBuilder<TRow>
  limit: (limit: number) => OrderOptionsQueryBuilder<TRow>
  abortSignal: (signal: AbortSignal) => OrderOptionsQueryBuilder<TRow>
}

export function normalizeSalesOrderOptionQueryInput(
  input?: SalesOrderProjectOptionQueryInput,
): SalesOrderProjectOptionQueryParams {
  if (!input) {
    return {}
  }

  if (typeof AbortSignal !== 'undefined' && input instanceof AbortSignal) {
    return { signal: input }
  }

  return input as SalesOrderProjectOptionQueryParams
}

function clampOrderOptionLimit(limit?: number): number {
  if (typeof limit !== 'number' || !Number.isFinite(limit)) {
    return SALES_ORDER_OPTION_MAX_LIMIT
  }

  return Math.min(
    SALES_ORDER_OPTION_MAX_LIMIT,
    Math.max(1, Math.trunc(limit)),
  )
}

export async function fetchRemoteSalesOrderProjectOptions<
  TRow extends { project_no: string | null },
  TOption extends { project_no: string },
>({
  initialQuery,
  input,
  searchColumns = DEFAULT_ORDER_OPTION_SEARCH_COLUMNS,
  includeNumericLengthSearch = true,
  mapRow,
}: {
  initialQuery: OrderOptionsQueryBuilder<TRow>
  input?: SalesOrderProjectOptionQueryInput
  searchColumns?: readonly string[]
  includeNumericLengthSearch?: boolean
  mapRow: (row: TRow, projectNo: string) => TOption
}): Promise<TOption[]> {
  const { keyword, limit, signal } = normalizeSalesOrderOptionQueryInput(input)
  const clampedLimit = clampOrderOptionLimit(limit)
  const normalizedKeyword = keyword?.trim() || ''

  let query = initialQuery

  if (normalizedKeyword) {
    const baseFilter = buildPostgrestOrIlikeFilter(
      searchColumns,
      normalizedKeyword,
    )
    const isNumericKeyword = /^\d+(?:\.\d+)?$/.test(normalizedKeyword)
    const filter
      = includeNumericLengthSearch && isNumericKeyword
        ? `${baseFilter},length_mm.eq.${Number(normalizedKeyword)}`
        : baseFilter
    query = query.or(filter)
  }

  // 预留少量去重余量，防止少量重复 project_no 导致返回不足目标条数
  query = query
    .order('created_at', { ascending: false })
    .order('project_no', { ascending: true })
    .limit(Math.min(100, clampedLimit * 2))

  if (signal) {
    query = query.abortSignal(signal)
  }

  const { data, error } = await query

  if (error) {
    throw handleApiError(error, '获取订单项目号选项失败')
  }

  const optionMap = new Map<string, TOption>()

  for (const item of data || []) {
    const projectNo = item.project_no?.trim()

    if (!projectNo || optionMap.has(projectNo)) {
      continue
    }

    optionMap.set(projectNo, mapRow(item, projectNo))

    if (optionMap.size >= clampedLimit) {
      break
    }
  }

  return Array.from(optionMap.values())
}
