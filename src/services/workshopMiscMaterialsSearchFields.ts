import {
  buildPostgrestOrIlikeFilter,
  escapeLikeLiteral,
} from '@/utils/postgrestFilters'

/** 车间杂项材料列表页多字段组合筛选：字段定义、URL 读写与查询拼装 */

export type WorkshopMiscMaterialsSearchFieldKey
  = | 'model'
    | 'customerModel'
    | 'specification'
    | 'category'
    | 'colorName'
    | 'sourceProjectNo'
    | 'targetProjectNo'

export type WorkshopMiscMaterialsSearchFilters = Partial<
  Record<WorkshopMiscMaterialsSearchFieldKey, string>
>

export interface WorkshopMiscMaterialsSearchField {
  /** URL 参数名与表单字段名 */
  key: WorkshopMiscMaterialsSearchFieldKey
  /** 数据库列名 */
  column: string
  /** 输入框占位文字 */
  label: string
}

export const WORKSHOP_MISC_MATERIALS_SEARCH_FIELDS: readonly WorkshopMiscMaterialsSearchField[] = [
  { key: 'model', column: 'model', label: '型号' },
  { key: 'customerModel', column: 'customer_model', label: '客户型号' },
  { key: 'specification', column: 'specification', label: '规格' },
  { key: 'colorName', column: 'color_name', label: '颜色' },
  { key: 'category', column: 'category', label: '类别' },
]

export const STOCK_IN_SEARCH_FIELDS: readonly WorkshopMiscMaterialsSearchField[] = [
  ...WORKSHOP_MISC_MATERIALS_SEARCH_FIELDS,
  { key: 'sourceProjectNo', column: 'source_project_no', label: '来源项目号' },
]

const TARGET_PROJECT_FIELD: WorkshopMiscMaterialsSearchField = {
  key: 'targetProjectNo',
  column: 'target_project_no',
  label: '目标项目号',
}
export const STOCK_OUT_SEARCH_FIELDS = [...WORKSHOP_MISC_MATERIALS_SEARCH_FIELDS, TARGET_PROJECT_FIELD]

/** 归一化与 URL 清理覆盖两个方向，实际查询仅使用对应单据上的字段。 */
const ALL_SEARCH_FIELDS = [...STOCK_IN_SEARCH_FIELDS, TARGET_PROJECT_FIELD]

/** trim、去掉空值并按固定键序输出，保证 queryKey 稳定 */
export function normalizeWorkshopMiscMaterialsSearchFilters(
  filters?: WorkshopMiscMaterialsSearchFilters,
): WorkshopMiscMaterialsSearchFilters {
  const result: WorkshopMiscMaterialsSearchFilters = {}
  for (const { key } of ALL_SEARCH_FIELDS) {
    const value = filters?.[key]?.trim()
    if (value)
      result[key] = value
  }
  return result
}

/** 每个非空字段追加一个 ilike 模糊条件，字段之间为 AND */
export function applyWorkshopMiscMaterialsSearchFilters<
  Q extends { ilike: (column: string, pattern: string) => Q },
>(
  query: Q,
  filters?: WorkshopMiscMaterialsSearchFilters,
  fields = WORKSHOP_MISC_MATERIALS_SEARCH_FIELDS,
): Q {
  let next = query
  for (const field of fields) {
    const value = filters?.[field.key]?.trim()
    if (value)
      next = next.ilike(field.column, `%${escapeLikeLiteral(value)}%`)
  }
  return next
}

export function readWorkshopMiscMaterialsSearchFilters(
  params: URLSearchParams,
): WorkshopMiscMaterialsSearchFilters {
  const result: WorkshopMiscMaterialsSearchFilters = {}
  for (const field of ALL_SEARCH_FIELDS) {
    const value = params.get(field.key)?.trim()
    if (value)
      result[field.key] = value
  }
  return result
}

/** 把筛选写回 URL：有值的写入，空值和旧的 keyword 参数删除 */
export function writeWorkshopMiscMaterialsSearchFilters(
  params: URLSearchParams,
  filters?: WorkshopMiscMaterialsSearchFilters,
): void {
  params.delete('keyword')
  for (const field of ALL_SEARCH_FIELDS) {
    const value = filters?.[field.key]?.trim()
    if (value)
      params.set(field.key, value)
    else
      params.delete(field.key)
  }
}

/** 规范化下拉远程搜索关键词（逗号、括号与通配符由 PostgREST 引号转义安全承载） */
export function sanitizeWorkshopMiscMaterialsKeyword(keyword?: string): string {
  return (keyword ?? '').trim()
}

/** 单个关键词同时模糊匹配型号、客户型号、规格、颜色或类别 */
export function applyWorkshopMiscMaterialsKeyword<
  Q extends { or: (filters: string) => Q },
>(
  query: Q,
  keyword?: string,
): Q {
  const text = sanitizeWorkshopMiscMaterialsKeyword(keyword)
  return text
    ? query.or(
        buildPostgrestOrIlikeFilter(
          ['model', 'customer_model', 'specification', 'category', 'color_name'],
          text,
        ),
      )
    : query
}
