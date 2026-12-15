import type { ToolingSearchFilters } from './toolingSearchFields'
import dayjs from 'dayjs'

import { handleApiError } from '@/utils/errorHandler'
import {
  chunkUniqueValues,
  DEFAULT_IN_CHUNK_SIZE,
  DEFAULT_QUERY_CONCURRENCY,
  fetchAllByInChunks,
  runWithConcurrency,
} from './chunkedQuery'
import { readMonthlyReportPages } from './monthlyReportPages'
import supabase from './supabase'
import {
  applyToolingSearchFilters,
  TOOLING_DATA_SEARCH_FIELDS,
} from './toolingSearchFields'

const TOOLING_DATA_EXPORT_PAGE_SIZE = 1000

export interface ToolingData {
  id: string
  tool_code: string
  tool_name: string
  tool_spec: string
  material: string
  unit_price: number
  usage: string
  remarks: string
  created_at: string
  updated_at: string
}

export interface ToolingDataFormValues {
  tool_code: string
  tool_name: string
  tool_spec: string
  material: string
  unit_price: number
  usage: string
  remarks: string
}

export interface ToolingDataMonthlySummary extends ToolingData {
  opening_quantity: number
  stock_in_quantity: number
  stock_out_quantity: number
  closing_quantity: number
}

interface ToolingDataTable {
  from: (table: string) => any
}

function toolingDataTable() {
  return (supabase as unknown as ToolingDataTable).from('tooling_data')
}

async function fetchPagedRows<T>(
  queryFactory: () => any,
  errorMessage: string,
) {
  const rows: T[] = []
  let from = 0

  while (true) {
    const { data, error } = await queryFactory().range(
      from,
      from + TOOLING_DATA_EXPORT_PAGE_SIZE - 1,
    )

    if (error) {
      throw handleApiError(error, errorMessage)
    }

    const pageRows = (data || []) as T[]
    rows.push(...pageRows)

    if (pageRows.length < TOOLING_DATA_EXPORT_PAGE_SIZE) {
      break
    }

    from += TOOLING_DATA_EXPORT_PAGE_SIZE
  }

  return rows
}

function normalizePayload(
  values: ToolingDataFormValues,
): ToolingDataFormValues {
  return {
    tool_code: values.tool_code.trim(),
    tool_name: values.tool_name.trim(),
    tool_spec: values.tool_spec.trim(),
    material: values.material.trim(),
    unit_price: Number(values.unit_price ?? 0),
    usage: values.usage.trim(),
    remarks: values.remarks.trim(),
  }
}

async function checkToolingDataExists(toolCode: string, excludeId?: string) {
  let query = toolingDataTable().select('id').eq('tool_code', toolCode).limit(1)

  if (excludeId) {
    query = query.neq('id', excludeId)
  }

  const { data, error } = await query

  if (error) {
    throw handleApiError(error, '检查刀具编号是否存在失败')
  }

  return (data?.length || 0) > 0
}

export async function getToolingDataList({
  page,
  pageSize,
  filters,
  signal,
}: {
  page: number
  pageSize: number
  filters?: ToolingSearchFilters
  signal?: AbortSignal
}) {
  const from = (page - 1) * pageSize
  const to = from + pageSize - 1

  let query = toolingDataTable().select('*', { count: 'exact' })

  query = applyToolingSearchFilters(query, filters, TOOLING_DATA_SEARCH_FIELDS)

  query = query
    .order('updated_at', { ascending: false })
    .order('tool_code', { ascending: true })

  if (signal) {
    query = query.abortSignal(signal)
  }

  const { data, error, count } = await query.range(from, to)

  if (error) {
    throw handleApiError(error, '获取刀具资料列表失败')
  }

  return {
    items: (data || []) as ToolingData[],
    total: count || 0,
  }
}

export async function getToolingDataForExport() {
  return fetchPagedRows<ToolingData>(
    () =>
      toolingDataTable()
        .select('*')
        .order('updated_at', { ascending: false })
        .order('tool_code', { ascending: true })
        .order('id', { ascending: true }),
    '获取刀具资料导出数据失败',
  )
}

export async function getToolingDataMonthlySummary({
  month,
}: {
  month: string
}): Promise<ToolingDataMonthlySummary[]> {
  if (!/^\d{4}-\d{2}$/.test(month)) {
    throw new Error('导出月份格式无效')
  }

  const monthStart = dayjs(`${month}-01`).startOf('month')

  if (!monthStart.isValid() || monthStart.format('YYYY-MM') !== month) {
    throw new Error('导出月份格式无效')
  }

  const data = await readMonthlyReportPages(
    (from, to) => supabase.rpc('get_tooling_monthly_summary', {
      p_month: month,
    }, { count: 'exact' })
      .order('updated_at', { ascending: false })
      .order('tool_code')
      .order('id')
      .range(from, to),
    row => row.id,
    '获取刀具月度汇总失败',
  )

  return (data || []).map(row => ({
    ...row,
    unit_price: Number(row.unit_price || 0),
    opening_quantity: Number(row.opening_quantity || 0),
    stock_in_quantity: Number(row.stock_in_quantity || 0),
    stock_out_quantity: Number(row.stock_out_quantity || 0),
    closing_quantity: Number(row.closing_quantity || 0),
  }))
}

export async function createToolingData(values: ToolingDataFormValues) {
  const payload = normalizePayload(values)

  const exists = await checkToolingDataExists(payload.tool_code)
  if (exists) {
    throw new Error(`刀具编号“${payload.tool_code}”已存在，无法创建`)
  }

  const { error } = await toolingDataTable().insert(payload)

  if (error) {
    throw handleApiError(error, '创建刀具资料失败')
  }
}

export async function createToolingDataBatch(rows: ToolingDataFormValues[]) {
  const payload = rows.map(normalizePayload)

  const toolCodeSet = new Set<string>()
  for (const row of payload) {
    if (toolCodeSet.has(row.tool_code)) {
      throw new Error(`Excel 中存在重复刀具编号“${row.tool_code}”`)
    }
    toolCodeSet.add(row.tool_code)
  }

  const toolCodes = payload.map(row => row.tool_code)
  const existingRows = await fetchAllByInChunks<string, { tool_code: string }>({
    values: toolCodes,
    fetchChunkPage: async (chunk, from, to) => {
      const { data, error: existingError } = await toolingDataTable()
        .select('tool_code')
        .in('tool_code', chunk)
        .order('id', { ascending: true })
        .range(from, to)

      if (existingError) {
        throw handleApiError(existingError, '检查刀具编号是否存在失败')
      }

      return (data || []) as Array<{ tool_code: string }>
    },
  })

  if (existingRows.length > 0) {
    const duplicateCodes = existingRows
      .map(row => row.tool_code)
      .join('、')
    throw new Error(`以下刀具编号已存在，无法导入：${duplicateCodes}`)
  }

  for (let i = 0; i < payload.length; i += DEFAULT_IN_CHUNK_SIZE) {
    const batch = payload.slice(i, i + DEFAULT_IN_CHUNK_SIZE)
    const { error } = await toolingDataTable().insert(batch)

    if (error) {
      throw handleApiError(error, '批量导入刀具资料失败')
    }
  }
}

export async function updateToolingData({
  id,
  values,
}: {
  id: string
  values: ToolingDataFormValues
}) {
  const payload = normalizePayload(values)

  const exists = await checkToolingDataExists(payload.tool_code, id)
  if (exists) {
    throw new Error(`刀具编号“${payload.tool_code}”已存在，无法更新`)
  }

  const { error } = await toolingDataTable().update(payload).eq('id', id)

  if (error) {
    throw handleApiError(error, '更新刀具资料失败')
  }
}

export async function deleteToolingData(ids: string[]) {
  const idChunks = chunkUniqueValues(ids)
  if (idChunks.length === 0) {
    return
  }

  await runWithConcurrency(idChunks, DEFAULT_QUERY_CONCURRENCY, async (chunk) => {
    const { error } = await toolingDataTable().delete().in('id', chunk)

    if (error) {
      throw handleApiError(error, '删除刀具资料失败')
    }
  })
}
