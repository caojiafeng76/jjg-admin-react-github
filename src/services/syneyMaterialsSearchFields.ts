/** 西尼材料列表页组合筛选：复用金檀木业的通用读写/查询拼装，只定义字段 */
import type { JintanSearchField } from './jintanSearchFields'
import { buildPostgrestOrIlikeFilter } from '@/utils/postgrestFilters'

export type { JintanSearchFilters as SyneyMaterialsSearchFilters } from './jintanSearchFields'

export const SYNEY_MATERIALS_SEARCH_FIELDS: readonly JintanSearchField[] = [
  { key: 'name', column: 'material_name', label: '品名' },
  { key: 'specification', column: 'specification', label: '规格' },
]

/** 规范化下拉检索关键词（逗号、括号与通配符由 PostgREST 引号转义安全承载） */
export function sanitizeSyneyMaterialsKeyword(keyword?: string): string {
  return (keyword ?? '').trim()
}

/** 单个关键词同时模糊匹配品名或规格（手机端搜索框、下拉选项） */
export function applySyneyMaterialsKeyword<Q extends { or: (filters: string) => Q }>(
  query: Q,
  keyword?: string,
): Q {
  const text = sanitizeSyneyMaterialsKeyword(keyword)
  return text
    ? query.or(buildPostgrestOrIlikeFilter(['material_name', 'specification'], text))
    : query
}
