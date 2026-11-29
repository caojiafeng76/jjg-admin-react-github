/** 刀具模块列表页多字段组合筛选：字段定义、URL 读写与查询拼装 */

export type ToolingSearchFieldKey
  = | 'toolCode'
    | 'toolName'
    | 'toolSpec'
    | 'material'
    | 'usage'
    | 'recipient'
    | 'purpose'
    | 'remarks'

export type ToolingSearchFilters = Partial<Record<ToolingSearchFieldKey, string>>

export type ToolingAuditStatus = '待审核' | '已审核'

export const TOOLING_AUDIT_STATUS_OPTIONS: Array<{
  value: ToolingAuditStatus
  label: ToolingAuditStatus
}> = [
  { value: '待审核', label: '待审核' },
  { value: '已审核', label: '已审核' },
]

/** 仅保留合法的刀具审核状态，忽略 URL 中的无效值 */
export function parseToolingAuditStatus(
  value: string | null,
): ToolingAuditStatus | undefined {
  return value === '待审核' || value === '已审核' ? value : undefined
}

export interface ToolingSearchField {
  /** URL 参数名与表单字段名 */
  key: ToolingSearchFieldKey
  /** 数据库列名 */
  column: string
  /** 输入框占位与无障碍标签 */
  label: string
}

export const TOOLING_DATA_SEARCH_FIELDS: readonly ToolingSearchField[] = [
  { key: 'toolCode', column: 'tool_code', label: '刀具编号' },
  { key: 'toolName', column: 'tool_name', label: '刀具名称' },
  { key: 'toolSpec', column: 'tool_spec', label: '刀具规格' },
  { key: 'material', column: 'material', label: '材质' },
  { key: 'usage', column: 'usage', label: '用途' },
  { key: 'remarks', column: 'remarks', label: '备注' },
]

export const TOOLING_INVENTORY_SEARCH_FIELDS: readonly ToolingSearchField[] = [
  { key: 'toolCode', column: 'tool_code', label: '刀具编号' },
  { key: 'toolName', column: 'tool_name', label: '刀具名称' },
  { key: 'toolSpec', column: 'tool_spec', label: '刀具规格' },
  { key: 'material', column: 'material', label: '材质' },
  { key: 'remarks', column: 'remarks', label: '备注' },
]

export const TOOLING_STOCK_IN_SEARCH_FIELDS: readonly ToolingSearchField[]
  = TOOLING_INVENTORY_SEARCH_FIELDS

export const TOOLING_STOCK_OUT_SEARCH_FIELDS: readonly ToolingSearchField[] = [
  { key: 'recipient', column: 'recipient', label: '领用人' },
  { key: 'purpose', column: 'purpose', label: '用途' },
  { key: 'toolCode', column: 'tool_code', label: '刀具编号' },
  { key: 'toolName', column: 'tool_name', label: '刀具名称' },
  { key: 'toolSpec', column: 'tool_spec', label: '刀具规格' },
  { key: 'material', column: 'material', label: '材质' },
  { key: 'remarks', column: 'remarks', label: '备注' },
]

/** 所有可能出现的筛选键，按固定顺序，用于 queryKey 归一化与 URL 清理 */
const ALL_TOOLING_SEARCH_KEYS: readonly ToolingSearchFieldKey[] = [
  'toolCode',
  'toolName',
  'toolSpec',
  'material',
  'usage',
  'recipient',
  'purpose',
  'remarks',
]

/** trim、去掉空值并按固定键序输出，保证 queryKey 稳定 */
export function normalizeToolingSearchFilters(
  filters?: ToolingSearchFilters,
): ToolingSearchFilters {
  const result: ToolingSearchFilters = {}
  for (const key of ALL_TOOLING_SEARCH_KEYS) {
    const value = filters?.[key]?.trim()
    if (value) {
      result[key] = value
    }
  }
  return result
}

/** 转义 LIKE 通配符，让用户输入的 % _ \ 按字面匹配 */
function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, char => `\\${char}`)
}

/** 每个非空字段追加一个 ilike 模糊条件，字段之间为 AND */
export function applyToolingSearchFilters<
  Q extends { ilike: (column: string, pattern: string) => Q },
>(
  query: Q,
  filters: ToolingSearchFilters | undefined,
  fields: readonly ToolingSearchField[],
): Q {
  let next = query
  for (const field of fields) {
    const value = filters?.[field.key]?.trim()
    if (value) {
      next = next.ilike(field.column, `%${escapeLikePattern(value)}%`)
    }
  }
  return next
}

/** 从 URLSearchParams 中读取当前页面支持的非空筛选条件 */
export function readToolingSearchFilters(
  params: URLSearchParams,
  fields: readonly ToolingSearchField[],
): ToolingSearchFilters {
  const result: ToolingSearchFilters = {}
  for (const field of fields) {
    const value = params.get(field.key)?.trim()
    if (value) {
      result[field.key] = value
    }
  }
  return result
}

/** 把审核状态写回 URL：存在合法值时写入，否则移除 */
export function writeToolingAuditStatus(
  params: URLSearchParams,
  status?: ToolingAuditStatus,
): void {
  if (status) {
    params.set('status', status)
  }
  else {
    params.delete('status')
  }
}

/** 把筛选写回 URL：写入非空值，移除已清空字段及历史 keyword 参数 */
export function writeToolingSearchFilters(
  params: URLSearchParams,
  filters: ToolingSearchFilters | undefined,
  fields: readonly ToolingSearchField[],
): void {
  params.delete('keyword')
  for (const field of fields) {
    const value = filters?.[field.key]?.trim()
    if (value) {
      params.set(field.key, value)
    }
    else {
      params.delete(field.key)
    }
  }
}
