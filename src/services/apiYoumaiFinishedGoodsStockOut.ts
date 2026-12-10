import type { YoumaiSearchFilters } from './youmaiSearchFields'
import dayjs from 'dayjs'

import { handleApiError } from '@/utils/errorHandler'
import {
  chunkUniqueValues,
  DEFAULT_IN_CHUNK_SIZE,
  DEFAULT_QUERY_CONCURRENCY,
  fetchAllByInChunks,
  runWithConcurrency,
} from './chunkedQuery'
import supabase from './supabase'
import {
  buildYoumaiProductDataOptionsQuery,
  YOUMAI_PRODUCT_DATA_OPTION_SELECT,
} from './youmaiOptions'
import {
  applyYoumaiSearchFilters,
  YOUMAI_FINISHED_GOODS_STOCK_OUT_SEARCH_FIELDS,
} from './youmaiSearchFields'

export type YoumaiFinishedGoodsStockOutStatus = '待审核' | '已审核'

export interface YoumaiProductDataOption {
  id: string
  material_code: string
  material_name: string
  model: string
  specification: string
  specific_gravity: number
}

export interface YoumaiFinishedGoodsStockOut {
  id: string
  product_data_id: string
  material_code: string
  material_name: string
  model: string
  specification: string
  specific_gravity: number
  purchase_order_no: string
  purchase_order_line_no: string
  contract_no: string
  delivery_date: string
  status: YoumaiFinishedGoodsStockOutStatus
  stock_out_quantity: number
  final_stock?: number | null
  remarks: string
  created_at: string
  updated_at: string
}

interface YoumaiFinishedGoodsInventorySnapshot {
  product_data_id: string
  final_stock: number
}

export interface YoumaiFinishedGoodsStockOutFormValues {
  product_data_id: string
  purchase_order_no: string
  purchase_order_line_no: string
  contract_no: string
  delivery_date: string
  status: YoumaiFinishedGoodsStockOutStatus
  stock_out_quantity: number
  remarks: string
}

export interface YoumaiFinishedGoodsStockOutBatchStatusValues {
  ids: string[]
  status: YoumaiFinishedGoodsStockOutStatus
}

export interface YoumaiFinishedGoodsStockOutImportRow {
  purchase_order_no: string
  purchase_order_line_no: string
  contract_no?: string
  material_code: string
  material_name: string
  delivery_date: string
  stock_out_quantity: number
  remarks: string
}

interface DynamicSupabaseTable {
  from: (table: string) => any
}

function stockOutTable() {
  return (supabase as unknown as DynamicSupabaseTable).from(
    'youmai_finished_goods_stock_out',
  )
}

function productDataTable() {
  return (supabase as unknown as DynamicSupabaseTable).from(
    'youmai_product_data',
  )
}

function normalizeQuantity(value: number | string | null | undefined) {
  const parsed = Number(value ?? 0)
  return Number.isFinite(parsed) ? parsed : 0
}

function normalizeText(value: string | null | undefined) {
  return String(value ?? '').trim()
}

function normalizeDateString(value: string | null | undefined) {
  const normalized = normalizeText(value)

  if (!normalized) {
    throw new Error('交货日期不能为空')
  }

  const parsed = dayjs(normalized)

  if (!parsed.isValid()) {
    throw new Error('交货日期格式无效，请使用 YYYY-MM-DD')
  }

  return parsed.format('YYYY-MM-DD')
}

function getOrderLineKey(purchaseOrderNo: string, purchaseOrderLineNo: string) {
  return `${purchaseOrderNo}\u0000${purchaseOrderLineNo}`
}

function normalizeFormValues(
  values: YoumaiFinishedGoodsStockOutFormValues,
): YoumaiFinishedGoodsStockOutFormValues {
  return {
    product_data_id: values.product_data_id,
    purchase_order_no: normalizeText(values.purchase_order_no),
    purchase_order_line_no: normalizeText(values.purchase_order_line_no),
    contract_no: normalizeText(values.contract_no),
    delivery_date: normalizeDateString(values.delivery_date),
    status: values.status || '待审核',
    stock_out_quantity: normalizeQuantity(values.stock_out_quantity),
    remarks: normalizeText(values.remarks),
  }
}

function normalizeImportRow(
  row: YoumaiFinishedGoodsStockOutImportRow,
): YoumaiFinishedGoodsStockOutImportRow {
  return {
    purchase_order_no: normalizeText(row.purchase_order_no),
    purchase_order_line_no: normalizeText(row.purchase_order_line_no),
    contract_no: normalizeText(row.contract_no),
    material_code: normalizeText(row.material_code),
    material_name: normalizeText(row.material_name),
    delivery_date: normalizeDateString(row.delivery_date),
    stock_out_quantity: normalizeQuantity(row.stock_out_quantity),
    remarks: normalizeText(row.remarks),
  }
}

async function getProductSnapshot(productDataId: string) {
  const { data, error } = await productDataTable()
    .select(
      'id, material_code, material_name, model, specification, specific_gravity',
    )
    .eq('id', productDataId)
    .limit(1)
    .maybeSingle()

  if (error) {
    throw handleApiError(error, '获取优迈货品资料失败')
  }

  if (!data) {
    throw new Error('所选货品资料不存在，请先维护优迈货品资料')
  }

  return data as YoumaiProductDataOption
}

function buildStockOutPayload(
  snapshot: YoumaiProductDataOption,
  values: YoumaiFinishedGoodsStockOutFormValues,
) {
  return {
    product_data_id: snapshot.id,
    material_code: snapshot.material_code,
    material_name: snapshot.material_name,
    model: snapshot.model,
    specification: snapshot.specification,
    specific_gravity: normalizeQuantity(snapshot.specific_gravity),
    purchase_order_no: values.purchase_order_no,
    purchase_order_line_no: values.purchase_order_line_no,
    contract_no: values.contract_no,
    delivery_date: values.delivery_date,
    status: values.status,
    stock_out_quantity: normalizeQuantity(values.stock_out_quantity),
    remarks: values.remarks,
  }
}

export async function getYoumaiProductDataOptions(
  keyword?: string,
  signal?: AbortSignal,
  limit?: number,
) {
  const query = buildYoumaiProductDataOptionsQuery(
    productDataTable().select(YOUMAI_PRODUCT_DATA_OPTION_SELECT),
    { keyword, signal, limit },
  )

  const { data, error } = await query

  if (error) {
    throw handleApiError(error, '获取优迈货品资料选项失败')
  }

  return (data || []) as YoumaiProductDataOption[]
}

export async function getYoumaiFinishedGoodsStockOutList({
  page,
  pageSize,
  filters,
  status,
  productDataId,
  signal,
}: {
  page: number
  pageSize: number
  filters?: YoumaiSearchFilters
  status?: YoumaiFinishedGoodsStockOutStatus
  productDataId?: string
  signal?: AbortSignal
}) {
  const from = (page - 1) * pageSize
  const to = from + pageSize - 1

  let query = stockOutTable().select('*', { count: 'exact' })

  if (productDataId) {
    query = query.eq('product_data_id', productDataId)
  }

  query = applyYoumaiSearchFilters(
    query,
    filters,
    YOUMAI_FINISHED_GOODS_STOCK_OUT_SEARCH_FIELDS,
  )

  if (status) {
    query = query.eq('status', status)
  }

  if (signal) {
    query = query.abortSignal(signal)
  }

  query = productDataId
    ? query.order('created_at', { ascending: false })
    : query
        .order('status', { ascending: false })
        .order('delivery_date', { ascending: true })
        .order('updated_at', { ascending: false })
        .order('purchase_order_no', { ascending: false })
        .order('purchase_order_line_no', { ascending: true })

  const { data, error, count } = await query.range(from, to)

  if (error) {
    throw handleApiError(error, '获取优迈成品出库列表失败')
  }

  const items = (data || []) as YoumaiFinishedGoodsStockOut[]
  const productIds = Array.from(
    new Set(items.map(item => item.product_data_id)),
  )
  const inventoryMap = new Map<string, number>()

  if (productIds.length > 0) {
    const inventoryRows = await fetchAllByInChunks<string, YoumaiFinishedGoodsInventorySnapshot>({
      values: productIds,
      fetchChunkPage: async (chunk, from, to) => {
        let inventoryQuery = (
          supabase as unknown as DynamicSupabaseTable
        )
          .from('youmai_finished_goods_inventory')
          .select('product_data_id, final_stock')
          .in('product_data_id', chunk)
          .order('id', { ascending: true })
          .range(from, to)

        if (signal) {
          inventoryQuery = inventoryQuery.abortSignal(signal)
        }

        const { data: rows, error: inventoryError } = await inventoryQuery

        if (inventoryError) {
          throw handleApiError(inventoryError, '获取优迈成品库存快照失败')
        }

        return (rows || []) as YoumaiFinishedGoodsInventorySnapshot[]
      },
    })

    inventoryRows.forEach((row) => {
      inventoryMap.set(
        row.product_data_id,
        normalizeQuantity(row.final_stock),
      )
    })
  }

  return {
    items: items.map(item => ({
      ...item,
      final_stock: inventoryMap.get(item.product_data_id) ?? null,
    })),
    total: count || 0,
  }
}

export async function createYoumaiFinishedGoodsStockOut(
  values: YoumaiFinishedGoodsStockOutFormValues,
) {
  const payload = normalizeFormValues(values)
  const snapshot = await getProductSnapshot(payload.product_data_id)

  const { error } = await stockOutTable().insert(
    buildStockOutPayload(snapshot, payload),
  )

  if (error) {
    throw handleApiError(error, '创建优迈成品出库失败')
  }
}

export async function updateYoumaiFinishedGoodsStockOut({
  id,
  values,
}: {
  id: string
  values: YoumaiFinishedGoodsStockOutFormValues
}) {
  const payload = normalizeFormValues(values)
  const snapshot = await getProductSnapshot(payload.product_data_id)

  const { error } = await stockOutTable()
    .update(buildStockOutPayload(snapshot, payload))
    .eq('id', id)

  if (error) {
    throw handleApiError(error, '更新优迈成品出库失败')
  }
}

export async function batchUpdateYoumaiFinishedGoodsStockOutStatus({
  ids,
  status,
}: YoumaiFinishedGoodsStockOutBatchStatusValues) {
  const normalizedIds = ids.filter(Boolean)

  if (normalizedIds.length === 0) {
    throw new Error('请选择至少一条优迈成品出库数据')
  }

  const idChunks = chunkUniqueValues(normalizedIds)
  await runWithConcurrency(idChunks, DEFAULT_QUERY_CONCURRENCY, async (chunk) => {
    const { error } = await stockOutTable()
      .update({ status })
      .in('id', chunk)

    if (error) {
      throw handleApiError(
        error,
        `批量${status === '已审核' ? '审核' : '反审'}优迈成品出库失败`,
      )
    }
  })
}

export async function importYoumaiFinishedGoodsStockOut(
  rows: YoumaiFinishedGoodsStockOutImportRow[],
) {
  const normalizedRows = rows.map(normalizeImportRow)
  if (normalizedRows.length === 0) {
    return
  }

  const rowKeySet = new Set<string>()

  for (const row of normalizedRows) {
    const rowKey = getOrderLineKey(
      row.purchase_order_no,
      row.purchase_order_line_no,
    )

    if (rowKeySet.has(rowKey)) {
      throw new Error(
        `Excel 中存在重复采购订单明细“${row.purchase_order_no} / ${row.purchase_order_line_no}”`,
      )
    }

    rowKeySet.add(rowKey)
  }

  const materialCodes = Array.from(
    new Set(normalizedRows.map(row => row.material_code)),
  )
  const purchaseOrderNos = Array.from(
    new Set(normalizedRows.map(row => row.purchase_order_no)),
  )

  const [productRows, existingRows] = await Promise.all([
    fetchAllByInChunks<string, YoumaiProductDataOption>({
      values: materialCodes,
      fetchChunkPage: async (chunk, from, to) => {
        const { data, error: productError } = await productDataTable()
          .select(
            'id, material_code, material_name, model, specification, specific_gravity',
          )
          .in('material_code', chunk)
          .order('id', { ascending: true })
          .range(from, to)

        if (productError) {
          throw handleApiError(productError, '校验优迈货品资料失败')
        }

        return (data || []) as YoumaiProductDataOption[]
      },
    }),
    fetchAllByInChunks<string, YoumaiFinishedGoodsStockOut>({
      values: purchaseOrderNos,
      fetchChunkPage: async (chunk, from, to) => {
        const { data, error: existingError } = await stockOutTable()
          .select(
            'id, product_data_id, material_code, material_name, model, specification, specific_gravity, purchase_order_no, purchase_order_line_no, contract_no, delivery_date, status, stock_out_quantity, remarks',
          )
          .in('purchase_order_no', chunk)
          .order('id', { ascending: true })
          .range(from, to)

        if (existingError) {
          throw handleApiError(existingError, '查询现有优迈成品出库失败')
        }

        return (data || []) as YoumaiFinishedGoodsStockOut[]
      },
    }),
  ])

  const productMap = new Map(
    productRows.map(row => [row.material_code, row]),
  )

  const missingCodes = materialCodes.filter(code => !productMap.has(code))
  if (missingCodes.length > 0) {
    throw new Error(
      `以下物料编码未在优迈货品资料中维护，无法导入出库：${missingCodes.join('、')}`,
    )
  }

  const existingMap = new Map(
    existingRows.map(row => [
      getOrderLineKey(row.purchase_order_no, row.purchase_order_line_no),
      row,
    ]),
  )

  const auditedRemarkUpdates: Array<{ id: string, remarks: string }> = []
  const pendingUpdates: Array<{
    id: string
    payload: Record<string, unknown>
  }> = []
  const inserts: Array<Record<string, unknown>> = []

  normalizedRows.forEach((row) => {
    const product = productMap.get(row.material_code)
    if (!product) {
      throw new Error(`物料编码“${row.material_code}”未维护货品资料`)
    }

    const existing = existingMap.get(
      getOrderLineKey(row.purchase_order_no, row.purchase_order_line_no),
    )

    if (existing?.status === '已审核') {
      const nextRemarks = row.remarks || existing.remarks
      if (nextRemarks !== existing.remarks) {
        auditedRemarkUpdates.push({ id: existing.id, remarks: nextRemarks })
      }
      return
    }

    const nextPayload = {
      product_data_id: product.id,
      material_code: product.material_code,
      material_name: product.material_name,
      model: product.model,
      specification: product.specification,
      specific_gravity: normalizeQuantity(product.specific_gravity),
      purchase_order_no: row.purchase_order_no,
      purchase_order_line_no: row.purchase_order_line_no,
      contract_no: normalizeText(row.contract_no),
      delivery_date: row.delivery_date,
      status: existing?.status || '待审核',
      stock_out_quantity: normalizeQuantity(row.stock_out_quantity),
      remarks: row.remarks,
    }

    if (existing?.id) {
      pendingUpdates.push({ id: existing.id, payload: nextPayload })
      return
    }

    inserts.push(nextPayload)
  })

  if (auditedRemarkUpdates.length > 0) {
    await runWithConcurrency(
      auditedRemarkUpdates,
      DEFAULT_QUERY_CONCURRENCY,
      async ({ id, remarks }) => {
        const { error } = await stockOutTable()
          .update({ remarks })
          .eq('id', id)
        if (error) {
          throw handleApiError(error, '批量导入优迈成品出库失败')
        }
      },
    )
  }

  if (pendingUpdates.length > 0) {
    await runWithConcurrency(
      pendingUpdates,
      DEFAULT_QUERY_CONCURRENCY,
      async ({ id, payload }) => {
        const { error } = await stockOutTable()
          .update(payload)
          .eq('id', id)
        if (error) {
          throw handleApiError(error, '批量导入优迈成品出库失败')
        }
      },
    )
  }

  for (let i = 0; i < inserts.length; i += DEFAULT_IN_CHUNK_SIZE) {
    const batch = inserts.slice(i, i + DEFAULT_IN_CHUNK_SIZE)
    const { error } = await stockOutTable().insert(batch)
    if (error) {
      throw handleApiError(error, '批量导入优迈成品出库失败')
    }
  }
}

export async function deleteYoumaiFinishedGoodsStockOut(ids: string[]) {
  const idChunks = chunkUniqueValues(ids)
  if (idChunks.length === 0) {
    return
  }

  await runWithConcurrency(idChunks, DEFAULT_QUERY_CONCURRENCY, async (chunk) => {
    const { error } = await stockOutTable().delete().in('id', chunk)

    if (error) {
      throw handleApiError(error, '删除优迈成品出库失败')
    }
  })
}
