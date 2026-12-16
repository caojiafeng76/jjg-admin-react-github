import type { JintanItemType } from './jintanItemType'
import type { JintanSearchFilters } from './jintanSearchFields'
import type { TableView } from '@/services/jintanTable'
import { handleApiError } from '@/utils/errorHandler'
import {
  chunkUniqueValues,
  DEFAULT_IN_CHUNK_SIZE,
  DEFAULT_QUERY_CONCURRENCY,
  fetchAllByInChunks,
  runWithConcurrency,
} from './chunkedQuery'
import { describeJintanColor } from './jintanColor'
import { applyJintanSearchFilters, JINTAN_PROFILES_SEARCH_FIELDS } from './jintanSearchFields'
import { applyTableView, PROFILES_DATA_FIELDS } from './jintanTable'
import supabase from './supabase'

export interface JintanProfilesData {
  id: string
  item_type: JintanItemType
  profile_model: string
  profile_name: string
  specification: string
  color: string
  material: string
  remarks: string
  created_at: string
  updated_at: string
}

export interface JintanProfilesDataFormValues {
  item_type: JintanItemType
  profile_model: string
  profile_name: string
  specification: string
  color: string
  material: string
  remarks: string
}

const JINTAN_PROFILES_EXPORT_PAGE_SIZE = 1000

function normalizePayload(
  values: JintanProfilesDataFormValues,
): JintanProfilesDataFormValues {
  return {
    item_type: values.item_type,
    profile_model: values.profile_model.trim(),
    profile_name: values.profile_name.trim(),
    specification: values.specification.trim(),
    color: (values.color ?? '').trim(),
    material: values.material.trim(),
    remarks: values.remarks.trim(),
  }
}

function profilesKeyOf(row: {
  item_type: string
  profile_model: string
  profile_name: string
  specification: string
  color: string
}): string {
  return `${row.item_type}\u0000${row.profile_model}\u0000${row.profile_name}\u0000${row.specification}\u0000${row.color}`
}

async function checkJintanProfilesDataExists(
  itemType: JintanItemType,
  profileModel: string,
  profileName: string,
  specification: string,
  color: string,
  excludeId?: string,
) {
  let query = supabase
    .from('jintan_profiles_data')
    .select('id')
    .eq('item_type', itemType)
    .eq('profile_model', profileModel)
    .eq('profile_name', profileName)
    .eq('specification', specification)
    .eq('color', color)
    .limit(1)

  if (excludeId) {
    query = query.neq('id', excludeId)
  }

  const { data, error } = await query

  if (error) {
    throw handleApiError(error, '检查型材是否存在失败')
  }

  return (data?.length || 0) > 0
}

export async function getJintanProfilesDataList({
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
    .from('jintan_profiles_data')
    .select('*', { count: 'exact' })

  query = applyJintanSearchFilters(query, filters, JINTAN_PROFILES_SEARCH_FIELDS)
  if (itemType) {
    query = query.eq('item_type', itemType)
  }

  if (signal)
    query = query.abortSignal(signal)
  const { data, error, count } = await applyTableView(query, PROFILES_DATA_FIELDS, view)
    .order('updated_at', { ascending: false })
    .order('profile_name', { ascending: true })
    .order('id', { ascending: true })
    .range(from, to)

  if (error) {
    throw handleApiError(error, '获取型材资料列表失败')
  }

  return {
    items: (data || []) as JintanProfilesData[],
    total: count || 0,
  }
}

export async function getJintanProfilesDataForExport(
  filters?: JintanSearchFilters,
  itemType?: JintanItemType,
  view?: TableView,
) {
  const rows: JintanProfilesData[] = []
  let from = 0

  while (true) {
    let query = supabase.from('jintan_profiles_data').select('*')

    query = applyJintanSearchFilters(query, filters, JINTAN_PROFILES_SEARCH_FIELDS)
    if (itemType) {
      query = query.eq('item_type', itemType)
    }

    const { data, error } = await applyTableView(query, PROFILES_DATA_FIELDS, view)
      .order('updated_at', { ascending: false })
      .order('profile_name', { ascending: true })
      .order('id', { ascending: true })
      .range(from, from + JINTAN_PROFILES_EXPORT_PAGE_SIZE - 1)

    if (error) {
      throw handleApiError(error, '获取型材资料导出数据失败')
    }

    const pageRows = (data || []) as JintanProfilesData[]
    rows.push(...pageRows)

    if (pageRows.length < JINTAN_PROFILES_EXPORT_PAGE_SIZE) {
      break
    }

    from += JINTAN_PROFILES_EXPORT_PAGE_SIZE
  }

  return rows
}

export async function createJintanProfilesData(
  values: JintanProfilesDataFormValues,
) {
  const payload = normalizePayload(values)

  const exists = await checkJintanProfilesDataExists(
    payload.item_type,
    payload.profile_model,
    payload.profile_name,
    payload.specification,
    payload.color,
  )
  if (exists) {
    throw new Error(
      `类型“${payload.item_type}”型号“${payload.profile_model}”名称“${payload.profile_name}”规格“${payload.specification}”${describeJintanColor(payload.color)}已存在，无法创建`,
    )
  }

  const { error } = await supabase.from('jintan_profiles_data').insert(payload)

  if (error) {
    throw handleApiError(error, '创建型材资料失败')
  }
}

export async function createJintanProfilesDataBatch(
  rows: JintanProfilesDataFormValues[],
) {
  const payload = rows.map(normalizePayload)

  const seenKeys = new Set<string>()
  for (const row of payload) {
    const key = profilesKeyOf(row)
    if (seenKeys.has(key)) {
      throw new Error(
        `类型“${row.item_type}”型号“${row.profile_model}”名称“${row.profile_name}”规格“${row.specification}”${describeJintanColor(row.color)}在 Excel 中重复，无法导入`,
      )
    }
    seenKeys.add(key)
  }

  const profileNames = Array.from(
    new Set(payload.map(row => row.profile_name)),
  )
  const existingRows = await fetchAllByInChunks<
    string,
    {
      item_type: string
      profile_model: string
      profile_name: string
      specification: string
      color: string
    }
  >({
    values: profileNames,
    fetchChunkPage: async (chunk, from, to) => {
      const { data, error: existingError } = await supabase
        .from('jintan_profiles_data')
        .select('item_type, profile_model, profile_name, specification, color')
        .in('profile_name', chunk)
        .order('id', { ascending: true })
        .range(from, to)

      if (existingError) {
        throw handleApiError(existingError, '检查型材是否存在失败')
      }

      return data || []
    },
  })

  const existingKeys = new Set(
    existingRows.map(row => profilesKeyOf(row)),
  )
  const duplicated = payload.filter(row =>
    existingKeys.has(profilesKeyOf(row)),
  )
  if (duplicated.length > 0) {
    const labels = duplicated
      .map(
        row =>
          `“${row.item_type}”/“${row.profile_model}”/“${row.profile_name}”/“${row.specification}”${row.color ? `/“${row.color}”` : ''}`,
      )
      .join('、')
    throw new Error(`以下型材已存在，无法导入：${labels}`)
  }

  for (let i = 0; i < payload.length; i += DEFAULT_IN_CHUNK_SIZE) {
    const batch = payload.slice(i, i + DEFAULT_IN_CHUNK_SIZE)
    const { error } = await supabase.from('jintan_profiles_data').insert(batch)

    if (error) {
      throw handleApiError(error, '批量导入型材资料失败')
    }
  }
}

export async function updateJintanProfilesData({
  id,
  values,
}: {
  id: string
  values: JintanProfilesDataFormValues
}) {
  const payload = normalizePayload(values)

  const exists = await checkJintanProfilesDataExists(
    payload.item_type,
    payload.profile_model,
    payload.profile_name,
    payload.specification,
    payload.color,
    id,
  )
  if (exists) {
    throw new Error(
      `类型“${payload.item_type}”型号“${payload.profile_model}”名称“${payload.profile_name}”规格“${payload.specification}”${describeJintanColor(payload.color)}已存在，无法更新`,
    )
  }

  const { error } = await supabase
    .from('jintan_profiles_data')
    .update(payload)
    .eq('id', id)

  if (error) {
    throw handleApiError(error, '更新型材资料失败')
  }
}

export async function deleteJintanProfilesData(ids: string[]) {
  const idChunks = chunkUniqueValues(ids)
  if (idChunks.length === 0) {
    return
  }

  await runWithConcurrency(idChunks, DEFAULT_QUERY_CONCURRENCY, async (chunk) => {
    const { error } = await supabase
      .from('jintan_profiles_data')
      .delete()
      .in('id', chunk)

    if (error) {
      throw handleApiError(error, '删除型材资料失败')
    }
  })
}
