import type { Database } from './database.types'
import { handleApiError } from '@/utils/errorHandler'
import supabase from './supabase'

export type ProcessStandard
  = Database['public']['Tables']['process_standards']['Row']
export type ProcessStandardMatchLevel = 'type-a' | 'type-b'

export interface ProcessStandardMatchResult<T> {
  records: T[]
  matchLevel: ProcessStandardMatchLevel | null
}

type ProcessStandardStandardSeconds = Pick<ProcessStandard, 'standard_seconds'>
interface ProcessStandardMatchParams {
  model: string
  length?: number | null
  partNo?: string | null
  operation?: string
}
type SalesOrderRow = Database['public']['Tables']['sales_orders']['Row']
export type SalesOrderProjectNoOption = Pick<
  SalesOrderRow,
  | 'project_no'
  | 'product_model'
  | 'length_mm'
  | 'material_code'
  | 'customer'
  | 'customer_model'
  | 'created_at'
> & {
  project_no: string
}
type SalesOrderProjectNoDetail = Pick<
  SalesOrderRow,
  | 'project_no'
  | 'product_model'
  | 'length_mm'
  | 'material_code'
  | 'customer'
  | 'customer_model'
> & {
  project_no: string
}

function normalizeMatchText(value: string | null | undefined) {
  return value?.trim() || null
}

function normalizeMatchLength(value: number | null | undefined) {
  const normalizedValue = Number(value)

  if (!Number.isFinite(normalizedValue) || normalizedValue <= 0) {
    return null
  }

  return normalizedValue
}

// === 标准秒模块级缓存 ===
// process_standards 为低变更基础数据：命中正数秒 TTL 1h（写入口通过 clearStandardSecondsCache() 主动失效）；
// 命中 0 秒仅短缓存 5 分钟，防止后续补录标准工时后长期命中 0。
const STANDARD_SECONDS_CACHE_TTL_MS = 60 * 60 * 1000
const ZERO_STANDARD_SECONDS_CACHE_TTL_MS = 5 * 60 * 1000
const MAX_STANDARD_SECONDS_CACHE_ENTRIES = 1000
const BATCH_RESOLVE_MODEL_CHUNK_SIZE = 50
const BATCH_RESOLVE_PAGE_SIZE = 1000

interface StandardSecondsCacheEntry {
  expiresAt: number
  seconds: number
}

const standardSecondsCache = new Map<string, StandardSecondsCacheEntry>()

export function clearStandardSecondsCache() {
  standardSecondsCache.clear()
}

function getCachedStandardSeconds(cacheKey: string): number | undefined {
  const entry = standardSecondsCache.get(cacheKey)

  if (!entry) {
    return undefined
  }

  if (Date.now() > entry.expiresAt) {
    standardSecondsCache.delete(cacheKey)
    return undefined
  }

  // O(1) LRU：命中后移至 Map 末尾
  standardSecondsCache.delete(cacheKey)
  standardSecondsCache.set(cacheKey, entry)
  return entry.seconds
}

function setCachedStandardSeconds(cacheKey: string, seconds: number) {
  if (standardSecondsCache.has(cacheKey)) {
    standardSecondsCache.delete(cacheKey)
  }
  else if (standardSecondsCache.size >= MAX_STANDARD_SECONDS_CACHE_ENTRIES) {
    const oldestKey = standardSecondsCache.keys().next().value
    if (oldestKey !== undefined) {
      standardSecondsCache.delete(oldestKey)
    }
  }

  const ttlMs
    = seconds > 0
      ? STANDARD_SECONDS_CACHE_TTL_MS
      : ZERO_STANDARD_SECONDS_CACHE_TTL_MS

  standardSecondsCache.set(cacheKey, {
    expiresAt: Date.now() + ttlMs,
    seconds,
  })
}

function buildStandardSecondsCacheKey({
  model,
  operation,
  length,
  partNo,
}: ProcessStandardMatchParams) {
  return [
    normalizeMatchText(model) ?? '',
    normalizeMatchText(operation) ?? '',
    String(normalizeMatchLength(length) ?? ''),
    normalizeMatchText(partNo) ?? '',
  ].join('::')
}

async function fetchMatchedProcessStandards({
  model,
  length,
  partNo,
  operation,
  select,
  signal,
}: ProcessStandardMatchParams & {
  select: '*' | 'standard_seconds'
  signal?: AbortSignal
}): Promise<
  ProcessStandardMatchResult<ProcessStandard | ProcessStandardStandardSeconds>
> {
  const normalizedModel = normalizeMatchText(model)

  if (!normalizedModel) {
    return {
      records: [],
      matchLevel: null,
    }
  }

  const normalizedLength = normalizeMatchLength(length)
  const normalizedPartNo = normalizeMatchText(partNo)
  const normalizedOperation = normalizeMatchText(operation)

  const buildBaseQuery = () => {
    let query = supabase
      .from('process_standards')
      .select(select)
      .eq('model', normalizedModel)

    if (normalizedOperation) {
      query = query.eq('operation', normalizedOperation)
    }

    return query
  }

  // A 类型：按料号 + 型号 + 长度精确匹配
  if (normalizedPartNo && normalizedLength !== null) {
    let query = buildBaseQuery()
      .eq('record_type', 'A')
      .eq('part_no', normalizedPartNo)
      .eq('length', normalizedLength)
      .order('operation', { ascending: true })

    if (signal) {
      query = query.abortSignal(signal)
    }

    const { data, error } = await query

    if (error) {
      throw handleApiError(error, '获取成本核算匹配数据失败')
    }

    if ((data || []).length > 0) {
      return {
        records: (data || []) as Array<
          ProcessStandard | ProcessStandardStandardSeconds
        >,
        matchLevel: 'type-a',
      }
    }
  }

  // B 类型：仅按型号匹配
  let fallbackQuery = buildBaseQuery()
    .eq('record_type', 'B')
    .order('operation', { ascending: true })

  if (signal) {
    fallbackQuery = fallbackQuery.abortSignal(signal)
  }

  const { data, error } = await fallbackQuery

  if (error) {
    throw handleApiError(error, '获取成本核算匹配数据失败')
  }

  if ((data || []).length > 0) {
    return {
      records: (data || []) as Array<
        ProcessStandard | ProcessStandardStandardSeconds
      >,
      matchLevel: 'type-b',
    }
  }

  return {
    records: [],
    matchLevel: null,
  }
}

export async function getOperationsByModel({
  model,
  length,
  partNo,
  signal,
}: ProcessStandardMatchParams & { signal?: AbortSignal }) {
  const result = await fetchMatchedProcessStandards({
    model,
    length,
    partNo,
    select: '*',
    signal,
  })

  return {
    records: result.records as ProcessStandard[],
    matchLevel: result.matchLevel,
  }
}

export async function getStandardSeconds({
  model,
  operation,
  length,
  partNo,
  signal,
}: ProcessStandardMatchParams & { signal?: AbortSignal }) {
  const cacheKey = buildStandardSecondsCacheKey({
    model,
    operation,
    length,
    partNo,
  })
  const cachedSeconds = getCachedStandardSeconds(cacheKey)

  if (cachedSeconds !== undefined) {
    return cachedSeconds
  }

  const result = await fetchMatchedProcessStandards({
    model,
    operation,
    length,
    partNo,
    select: 'standard_seconds',
    signal,
  })

  const seconds
    = (result.records[0] as ProcessStandardStandardSeconds | undefined)
      ?.standard_seconds ?? 0

  setCachedStandardSeconds(cacheKey, seconds)
  return seconds
}

export async function getModels(signal?: AbortSignal) {
  let query = supabase.rpc('get_process_standard_models')

  if (signal) {
    query = query.abortSignal(signal)
  }

  const { data, error } = await query

  if (error) {
    throw handleApiError(error, '获取型号列表失败')
  }

  return Array.from(new Set(data || []))
}

// PostgREST 默认 db-max-rows 为 1000，单次查询会截断生产中订单选项，
// 必须按 1000 一页循环拉取（同 apiMaterialTransfers 的分页模式）
const SALES_ORDER_OPTIONS_PAGE_SIZE = 1000

export async function getSalesOrdersProjectNos(signal?: AbortSignal) {
  const projectNos = new Set<string>()
  const options: SalesOrderProjectNoOption[] = []
  let from = 0

  while (true) {
    const to = from + SALES_ORDER_OPTIONS_PAGE_SIZE - 1
    let query = supabase
      .from('v_sales_order_project_options')
      .select(
        'project_no, product_model, length_mm, material_code, customer, customer_model, created_at',
      )
      .eq('status', '生产中')
      .order('created_at', { ascending: false })
      .order('project_no', { ascending: true })
      .range(from, to)

    if (signal) {
      query = query.abortSignal(signal)
    }

    const { data, error } = await query

    if (error) {
      throw handleApiError(error, '获取项目号列表失败')
    }

    for (const item of data || []) {
      if (!item.project_no || projectNos.has(item.project_no)) {
        continue
      }

      projectNos.add(item.project_no)
      options.push(item as SalesOrderProjectNoOption)
    }

    if ((data || []).length < SALES_ORDER_OPTIONS_PAGE_SIZE)
      break
    from += SALES_ORDER_OPTIONS_PAGE_SIZE
  }

  return options
}

export async function getSalesOrderByProjectNo(
  projectNo: string,
  signal?: AbortSignal,
) {
  let query = supabase
    .from('sales_orders')
    .select(
      'project_no, product_model, length_mm, material_code, customer, customer_model',
    )
    .eq('project_no', projectNo)
    .order('created_at', { ascending: false })
    .limit(1)

  if (signal) {
    query = query.abortSignal(signal)
  }

  const { data, error } = await query.maybeSingle()

  if (error) {
    throw handleApiError(error, '获取销售订单信息失败')
  }

  if (!data?.project_no) {
    throw new Error('销售订单项目号不存在')
  }

  return data as SalesOrderProjectNoDetail
}

export interface StandardSecondsResolveRequest {
  model: string
  operation: string
  length?: number | null
  partNo?: string | null
}

interface StandardSecondsCandidateRow {
  model?: string | null
  operation?: string | null
  record_type: string | null
  part_no: string | null
  length: number | null
  standard_seconds: number
}

// 与 fetchMatchedProcessStandards 的 SQL 匹配口径保持一致：
// A 类型需料号+长度同时非空且精确匹配；否则回退 B 类型取首行（已按 operation / id 排序）
function matchStandardSeconds(
  rows: StandardSecondsCandidateRow[],
  { length, partNo }: { length?: number | null, partNo?: string | null },
): number {
  const normalizedLength = normalizeMatchLength(length)
  const normalizedPartNo = normalizeMatchText(partNo)

  if (normalizedPartNo && normalizedLength !== null) {
    const typeARow = rows.find(
      row =>
        row.record_type === 'A'
        && normalizeMatchText(row.part_no) === normalizedPartNo
        && row.length === normalizedLength,
    )

    if (typeARow) {
      return typeARow.standard_seconds
    }
  }

  const typeBRow = rows.find(row => row.record_type === 'B')
  return typeBRow?.standard_seconds ?? 0
}

/**
 * 批量解析标准秒：按 model 去重分片并分页拉全候选行，避免笛卡尔积与 1000 行截断污染缓存。
 * 单个分片预取失败时该分片对应的请求静默降级为 0 且不写缓存。
 */
export async function resolveStandardSecondsBatch(
  requests: StandardSecondsResolveRequest[],
): Promise<number[]> {
  const results = Array.from<number>({ length: requests.length })
  const missing: Array<{
    index: number
    cacheKey: string
    request: StandardSecondsResolveRequest
    model: string
    operation: string
  }> = []

  requests.forEach((request, index) => {
    const cacheKey = buildStandardSecondsCacheKey(request)
    const cachedSeconds = getCachedStandardSeconds(cacheKey)

    if (cachedSeconds !== undefined) {
      results[index] = cachedSeconds
      return
    }

    const normalizedModel = normalizeMatchText(request.model)
    if (!normalizedModel) {
      results[index] = 0
      setCachedStandardSeconds(cacheKey, 0)
      return
    }

    missing.push({
      index,
      cacheKey,
      request,
      model: normalizedModel,
      operation: normalizeMatchText(request.operation) ?? '',
    })
  })

  if (missing.length === 0) {
    return results
  }

  // 按 model 分组聚合，便于分片拉取并避免笛卡尔积超 1000 行静默截断
  const missingByModel = new Map<string, typeof missing>()
  for (const item of missing) {
    const list = missingByModel.get(item.model)
    if (list) {
      list.push(item)
    }
    else {
      missingByModel.set(item.model, [item])
    }
  }

  const uniqueModels = Array.from(missingByModel.keys())
  for (
    let chunkStart = 0;
    chunkStart < uniqueModels.length;
    chunkStart += BATCH_RESOLVE_MODEL_CHUNK_SIZE
  ) {
    const modelChunk = uniqueModels.slice(
      chunkStart,
      chunkStart + BATCH_RESOLVE_MODEL_CHUNK_SIZE,
    )
    const chunkItems = modelChunk.flatMap(model => missingByModel.get(model) ?? [])

    const operationSet = new Set<string>()
    let hasBlankOperation = false
    for (const item of chunkItems) {
      if (item.operation) {
        operationSet.add(item.operation)
      }
      else {
        hasBlankOperation = true
      }
    }

    const operations = Array.from(operationSet)
    const candidateRows: StandardSecondsCandidateRow[] = []
    let failed = false
    let from = 0

    while (true) {
      const to = from + BATCH_RESOLVE_PAGE_SIZE - 1
      let query = supabase
        .from('process_standards')
        .select('model, operation, record_type, part_no, length, standard_seconds')
        .in('model', modelChunk)

      if (!hasBlankOperation && operations.length > 0) {
        query = query.in('operation', operations)
      }

      const { data, error } = await query
        .in('record_type', ['A', 'B'])
        .order('operation', { ascending: true })
        .order('id', { ascending: true })
        .range(from, to)

      if (error) {
        failed = true
        break
      }

      const pageRows = (data || []) as StandardSecondsCandidateRow[]
      candidateRows.push(...pageRows)

      if (pageRows.length < BATCH_RESOLVE_PAGE_SIZE) {
        break
      }
      from += BATCH_RESOLVE_PAGE_SIZE
    }

    if (failed) {
      for (const { index } of chunkItems) {
        results[index] = 0
      }
      continue
    }

    const rowsByCombo = new Map<string, StandardSecondsCandidateRow[]>()
    const rowsByModel = new Map<string, StandardSecondsCandidateRow[]>()
    for (const row of candidateRows) {
      const rowModel = normalizeMatchText(row.model) ?? ''
      const rowOperation = normalizeMatchText(row.operation) ?? ''
      const comboKey = `${rowModel}::${rowOperation}`
      const comboRows = rowsByCombo.get(comboKey)
      if (comboRows) {
        comboRows.push(row)
      }
      else {
        rowsByCombo.set(comboKey, [row])
      }

      if (hasBlankOperation) {
        const modelRows = rowsByModel.get(rowModel)
        if (modelRows) {
          modelRows.push(row)
        }
        else {
          rowsByModel.set(rowModel, [row])
        }
      }
    }

    for (const { index, cacheKey, request, model, operation } of chunkItems) {
      const candidates = operation
        ? (rowsByCombo.get(`${model}::${operation}`) ?? [])
        : (rowsByModel.get(model) ?? [])
      const seconds = matchStandardSeconds(candidates, {
        length: request.length,
        partNo: request.partNo,
      })
      results[index] = seconds
      setCachedStandardSeconds(cacheKey, seconds)
    }
  }

  return results
}
