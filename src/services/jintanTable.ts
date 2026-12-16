import dayjs from 'dayjs'
import { escapeLikeLiteral } from '@/utils/postgrestFilters'
import { JINTAN_ITEM_TYPES } from './jintanItemType'
import { JINTAN_PART_CATEGORIES } from './jintanPartCategory'

const numeric = new Set('quantity unit_quantity safety_stock threshold_stock quantity_before quantity_after difference opening_quantity stock_in_quantity stock_out_quantity stock_adjust_quantity closing_quantity total current balance'.split(' '))
const choices: Record<string, readonly string[]> = { part_category: JINTAN_PART_CATEGORIES, item_type: JINTAN_ITEM_TYPES, bom_batch_id: ['无来源', '有来源'], batchStatus: ['已出库', '已撤销'] }
export function fieldOptions(key: string) {
  return Object.hasOwn(choices, key) ? choices[key] : undefined
}
export function fieldKind(key: string) {
  return fieldOptions(key) ? 'enum' : numeric.has(key) ? 'number' : ['created_at', 'updated_at'].includes(key) ? 'date' : 'text'
}
export interface TableView {
  sort?: { key: string, order: 'ascend' | 'descend' }
  filters?: Record<string, string[]>
}
export function normalizeView(input: unknown, fields: readonly string[]): TableView {
  const result: TableView = {}
  if (!input || typeof input !== 'object')
    return result
  const { sort, filters } = input as TableView
  if (sort && fields.includes(sort.key) && (sort.order === 'ascend' || sort.order === 'descend'))
    result.sort = { key: sort.key, order: sort.order }
  for (const key of fields) {
    const raw = filters?.[key]
    if (!Array.isArray(raw) || !raw.every(v => typeof v === 'string'))
      continue
    const options = fieldOptions(key)
    let values: string[]
    if (options) {
      values = [...options, ...(key === 'part_category' ? [''] : [])].filter(v => raw.includes(v))
    }
    else if (raw.length === 1 && raw[0] === '') {
      values = ['']
    }
    else if (fieldKind(key) === 'text') {
      values = raw[0]?.trim() ? [raw[0].trim()] : []
    }
    else {
      const date = fieldKind(key) === 'date'
      if (raw.length !== 2 || !raw.some(Boolean) || raw.some(v => v !== '' && (date ? (!dayjs(v).isValid() || dayjs(v).format('YYYY-MM-DD') !== v) : !Number.isFinite(Number(v)))))
        continue
      values = raw
    }
    if (values.length)
      (result.filters ??= {})[key] = values
  }
  return result
}

interface Request {
  ilike: (key: string, value: string) => unknown
  in: (key: string, values: string[]) => unknown
  is: (key: string, value: null) => unknown
  not: (key: string, op: string, value: null) => unknown
  or: (expr: string) => unknown
  gte: (key: string, value: string) => unknown
  lte: (key: string, value: string) => unknown
  lt: (key: string, value: string) => unknown
  order: (key: string, options: { ascending: boolean, nullsFirst?: boolean }) => unknown
}

// Supabase 的链式方法修改原请求。字段仅来自每张表的白名单。
export function applyTableView<Q>(query: Q, fields: readonly string[], input?: TableView) {
  const request = query as Q & Request
  const view = normalizeView(input, fields)
  for (const [key, values] of Object.entries(view.filters ?? {})) {
    const [a, b] = values
    if (key === 'bom_batch_id') {
      if (values.length === 1) {
        if (a === '有来源')
          request.not(key, 'is', null)
        else request.is(key, null)
      }
    }
    else if (fieldKind(key) === 'enum') {
      request.in(key, values)
    }
    else if (values.length === 1 && a === '') {
      if (fieldKind(key) === 'text')
        request.or(`${key}.is.null,${key}.eq.""`)
      else request.is(key, null)
    }
    else if (fieldKind(key) === 'text') {
      request.ilike(key, `%${escapeLikeLiteral(a)}%`)
    }
    else if (fieldKind(key) === 'date') {
      if (a)
        request.gte(key, dayjs(a).startOf('day').toISOString())
      if (b)
        request.lt(key, dayjs(b).add(1, 'day').startOf('day').toISOString())
    }
    else {
      if (a)
        request.gte(key, a)
      if (b)
        request.lte(key, b)
    }
  }
  if (view.sort) {
    const { key, order } = view.sort
    const ascending = order === 'ascend'
    request.order(key, { ascending, nullsFirst: key === 'bom_batch_id' && ascending })
  }
  return query
}

const collator = new Intl.Collator('zh-CN', { numeric: true })
export function localRows<T extends object>(rows: T[], view: TableView) {
  const filters = Object.entries(view.filters ?? {})
  const result = filters.length
    ? rows.filter(row => filters.every(([key, values]) => {
        const value = row[key as keyof T]
        const [a, b] = values
        if (fieldKind(key) === 'enum')
          return values.includes(String(value ?? ''))
        if (values.length === 1 && a === '')
          return value == null || String(value) === ''
        if (value == null || String(value) === '')
          return false
        if (fieldKind(key) === 'text')
          return String(value).toLowerCase().includes(a.toLowerCase())
        if (fieldKind(key) === 'date') {
          const date = dayjs(String(value)).format('YYYY-MM-DD')
          return (!a || date >= a) && (!b || date <= b)
        }
        return (!a || Number(value) >= Number(a)) && (!b || Number(value) <= Number(b))
      }))
    : rows
  if (!view.sort)
    return result
  const { key, order } = view.sort
  const kind = fieldKind(key)
  return [...result].sort((x, y) => {
    const a = x[key as keyof T]
    const b = y[key as keyof T]
    if (a == null || b == null)
      return Number(a == null) - Number(b == null)
    const diff = kind === 'number' ? Number(a) - Number(b) : kind === 'date' ? Date.parse(String(a)) - Date.parse(String(b)) : collator.compare(String(a), String(b))
    return order === 'ascend' ? diff : -diff
  })
}

const MATERIALS_COLUMNS = ['item_type', 'material_model', 'material_name', 'specification', 'material'] as const
export const MATERIALS_DATA_FIELDS = [...MATERIALS_COLUMNS, 'remarks', 'updated_at'] as const

export const MATERIALS_INVENTORY_FIELDS = [...MATERIALS_COLUMNS, 'quantity', 'remarks', 'updated_at'] as const

export const MATERIALS_STOCK_IN_FIELDS = [...MATERIALS_COLUMNS, 'quantity', 'remarks', 'created_at'] as const

export const MATERIALS_STOCK_OUT_FIELDS = [...MATERIALS_COLUMNS, 'quantity', 'remarks', 'created_at'] as const

const PARTS_COLUMNS = ['part_category', 'item_type', 'part_name', 'specification', 'color', 'material', 'supplier'] as const
export const PARTS_DATA_FIELDS = [...PARTS_COLUMNS, 'remarks', 'updated_at'] as const

export const PARTS_INVENTORY_FIELDS = [...PARTS_COLUMNS, 'quantity', 'unit_quantity', 'safety_stock', 'threshold_stock', 'remarks', 'updated_at'] as const

export const PARTS_STOCK_IN_FIELDS = [...PARTS_COLUMNS, 'quantity', 'remarks', 'created_at'] as const

export const PARTS_STOCK_OUT_FIELDS = [...PARTS_COLUMNS, 'quantity', 'bom_batch_id', 'remarks', 'created_at'] as const

const PROFILES_COLUMNS = ['item_type', 'profile_model', 'profile_name', 'specification', 'color', 'material'] as const
export const PROFILES_DATA_FIELDS = [...PROFILES_COLUMNS, 'remarks', 'updated_at'] as const

export const PROFILES_INVENTORY_FIELDS = [...PROFILES_COLUMNS, 'quantity', 'remarks', 'updated_at'] as const

export const PROFILES_STOCK_IN_FIELDS = [...PROFILES_COLUMNS, 'quantity', 'remarks', 'created_at'] as const

export const PROFILES_STOCK_OUT_FIELDS = [...PROFILES_COLUMNS, 'quantity', 'remarks', 'created_at'] as const
