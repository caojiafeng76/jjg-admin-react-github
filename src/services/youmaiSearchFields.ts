/** 优迈模块列表页多字段组合筛选：字段定义、URL 读写与查询拼装 */

export type YoumaiSearchFieldKey
  = | 'purchaseOrderNo'
    | 'contractNo'
    | 'materialCode'
    | 'materialName'
    | 'model'
    | 'specification'
    | 'remarks'

export type YoumaiSearchFilters = Partial<Record<YoumaiSearchFieldKey, string>>

export type YoumaiAuditStatus = '待审核' | '已审核'

export const YOUMAI_AUDIT_STATUS_OPTIONS: Array<{
  value: YoumaiAuditStatus
  label: YoumaiAuditStatus
}> = [
  { value: '待审核', label: '待审核' },
  { value: '已审核', label: '已审核' },
]

/** 仅保留合法的优迈审核状态，忽略 URL 中的无效值 */
export function parseYoumaiAuditStatus(
  value: string | null,
): YoumaiAuditStatus | undefined {
  return value === '待审核' || value === '已审核' ? value : undefined
}

export interface YoumaiSearchField {
  /** URL 参数名与表单字段名 */
  key: YoumaiSearchFieldKey
  /** 数据库列名 */
  column: string
  /** 输入框占位与无障碍标签 */
  label: string
}

export const YOUMAI_PRODUCT_DATA_SEARCH_FIELDS: readonly YoumaiSearchField[] = [
  { key: 'materialCode', column: 'material_code', label: '物料编码' },
  { key: 'materialName', column: 'material_name', label: '物料名称' },
  { key: 'model', column: 'model', label: '型号' },
  { key: 'specification', column: 'specification', label: '规格' },
  { key: 'remarks', column: 'remarks', label: '备注' },
]

export const YOUMAI_FINISHED_GOODS_INVENTORY_SEARCH_FIELDS: readonly YoumaiSearchField[]
  = YOUMAI_PRODUCT_DATA_SEARCH_FIELDS

export const YOUMAI_FINISHED_GOODS_STOCK_IN_SEARCH_FIELDS: readonly YoumaiSearchField[]
  = YOUMAI_PRODUCT_DATA_SEARCH_FIELDS

export const YOUMAI_FINISHED_GOODS_STOCK_OUT_SEARCH_FIELDS: readonly YoumaiSearchField[]
  = [
    { key: 'purchaseOrderNo', column: 'purchase_order_no', label: '采购订单号' },
    { key: 'contractNo', column: 'contract_no', label: '合同号' },
    { key: 'materialCode', column: 'material_code', label: '物料编码' },
    { key: 'materialName', column: 'material_name', label: '物料名称' },
    { key: 'model', column: 'model', label: '型号' },
    { key: 'specification', column: 'specification', label: '规格' },
    { key: 'remarks', column: 'remarks', label: '备注' },
  ]

export const YOUMAI_RAW_MATERIAL_INVENTORY_SEARCH_FIELDS: readonly YoumaiSearchField[]
  = [
    { key: 'model', column: 'model', label: '型号' },
    { key: 'specification', column: 'specification', label: '规格' },
  ]

export const YOUMAI_RAW_MATERIAL_STOCK_IN_SEARCH_FIELDS: readonly YoumaiSearchField[]
  = [
    { key: 'model', column: 'model', label: '型号' },
    { key: 'specification', column: 'specification', label: '规格' },
    { key: 'remarks', column: 'remarks', label: '备注' },
  ]

export const YOUMAI_RAW_MATERIAL_STOCK_OUT_SEARCH_FIELDS: readonly YoumaiSearchField[]
  = YOUMAI_RAW_MATERIAL_STOCK_IN_SEARCH_FIELDS

/** 所有可能出现的筛选键，按固定顺序，用于 queryKey 归一化与 URL 清理 */
const ALL_YOUMAI_SEARCH_KEYS: readonly YoumaiSearchFieldKey[] = [
  'purchaseOrderNo',
  'contractNo',
  'materialCode',
  'materialName',
  'model',
  'specification',
  'remarks',
]

/** trim、去掉空值并按固定键序输出，保证 queryKey 稳定 */
export function normalizeYoumaiSearchFilters(
  filters?: YoumaiSearchFilters,
): YoumaiSearchFilters {
  const result: YoumaiSearchFilters = {}
  for (const key of ALL_YOUMAI_SEARCH_KEYS) {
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
export function applyYoumaiSearchFilters<
  Q extends { ilike: (column: string, pattern: string) => Q },
>(
  query: Q,
  filters: YoumaiSearchFilters | undefined,
  fields: readonly YoumaiSearchField[],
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
export function readYoumaiSearchFilters(
  params: URLSearchParams,
  fields: readonly YoumaiSearchField[],
): YoumaiSearchFilters {
  const result: YoumaiSearchFilters = {}
  for (const field of fields) {
    const value = params.get(field.key)?.trim()
    if (value) {
      result[field.key] = value
    }
  }
  return result
}

/** 把审核状态写回 URL：存在合法值时写入，否则移除 */
export function writeYoumaiAuditStatus(
  params: URLSearchParams,
  status?: YoumaiAuditStatus,
): void {
  if (status) {
    params.set('status', status)
  }
  else {
    params.delete('status')
  }
}

/** 把筛选写回 URL：写入非空值，移除已清空字段及历史 keyword 参数 */
export function writeYoumaiSearchFilters(
  params: URLSearchParams,
  filters: YoumaiSearchFilters | undefined,
  fields: readonly YoumaiSearchField[],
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
