import type { Database } from './database.types'
import { handleApiError } from '@/utils/errorHandler'
import { roundDecimal } from '@/utils/numberPrecision'
import { resolveStandardSecondsBatch } from './apiProcessStandards'
import { fetchAllByInChunks } from './chunkedQuery'
import supabase from './supabase'

export type ProductionOrderDataCategory = 'A' | 'B'

type ProductionOrderItemRowBase
  = Database['public']['Tables']['production_order_items']['Row']
type ProductionOrderItemInsertBase
  = Database['public']['Tables']['production_order_items']['Insert']
type ProductionOrderItemUpdateBase
  = Database['public']['Tables']['production_order_items']['Update']

interface ProductionOrderItemExtraFields {
  outsource_defect_quantity: number
  outsource_defect_reason: string | null
  outsource_unit: string | null
  setup_defect_quantity: number
  setup_responsible: string | null
}

export type ProductionOrderItem = ProductionOrderItemRowBase
  & ProductionOrderItemExtraFields & {
    data_category: ProductionOrderDataCategory
  }
export type ProductionOrderItemInsert = Omit<
  ProductionOrderItemInsertBase,
  'defect_hours' | 'qualified_hours'
> & Partial<ProductionOrderItemExtraFields> & {
  data_category?: ProductionOrderDataCategory
  defect_hours?: number | null
  qualified_hours?: number | null
}
export type ProductionOrderItemUpdate = Omit<
  ProductionOrderItemUpdateBase,
  'defect_hours' | 'qualified_hours'
> & Partial<ProductionOrderItemExtraFields> & {
  data_category?: ProductionOrderDataCategory
  defect_hours?: number | null
  qualified_hours?: number | null
}

type ProductionOrderItemInsertPayload = ProductionOrderItemInsertBase
  & Partial<ProductionOrderItemExtraFields>
type ProductionOrderItemUpdatePayload = ProductionOrderItemUpdateBase
  & Partial<ProductionOrderItemExtraFields>

export type ProductionOrderItemWithMachine = ProductionOrderItem & {
  machine_equipment_maintenances: {
    unified_device_no: string
    operation: string
    machine_name: string
  } | null
}

interface SalesOrderStandardContext {
  project_no: string
  length_mm: number | null
  material_code: string | null
}

interface ProductionOrderItemDerivedFields {
  standard_seconds: number
  qualified_quantity?: number | null
  qualified_hours?: number | null
  defect_quantity_1?: number | null
  defect_quantity_2?: number | null
  defect_reason_1?: string | null
  defect_reason_2?: string | null
  defect_hours?: number | null
}

function calculateQualifiedHours(
  standardSeconds: number,
  qualifiedQuantity: number | null | undefined,
) {
  const normalizedStandardSeconds = Number(standardSeconds || 0)
  const normalizedQualifiedQuantity = Number(qualifiedQuantity || 0)

  if (normalizedStandardSeconds <= 0 || normalizedQualifiedQuantity <= 0) {
    return 0
  }

  return roundDecimal(
    (normalizedStandardSeconds * normalizedQualifiedQuantity) / 3600,
    2,
  )
}

function calculateDefectHours(item: {
  standard_seconds: number
  defect_quantity_1?: number | null
  defect_quantity_2?: number | null
  defect_reason_1?: string | null
  defect_reason_2?: string | null
}) {
  const normalizedStandardSeconds = Number(item.standard_seconds || 0)

  if (normalizedStandardSeconds <= 0) {
    return 0
  }

  const defectSeconds
    = (item.defect_reason_1 === '加工'
      ? Number(item.defect_quantity_1 || 0) * 2 * normalizedStandardSeconds
      : 0)
    + (item.defect_reason_2 === '加工'
      ? Number(item.defect_quantity_2 || 0) * 2 * normalizedStandardSeconds
      : 0)

  // 与数据库 defect_hours numeric 生成列一致，保留完整精度不提前截断
  return defectSeconds / 3600
}

function applyDerivedHours<TItem extends ProductionOrderItemDerivedFields>(
  item: TItem,
  standardSeconds = item.standard_seconds,
): TItem {
  const nextItem = {
    ...item,
    standard_seconds: standardSeconds,
  }

  if ('qualified_hours' in item) {
    nextItem.qualified_hours = calculateQualifiedHours(
      standardSeconds,
      item.qualified_quantity,
    )
  }

  if ('defect_hours' in item) {
    nextItem.defect_hours = calculateDefectHours({
      standard_seconds: standardSeconds,
      defect_quantity_1: item.defect_quantity_1,
      defect_quantity_2: item.defect_quantity_2,
      defect_reason_1: item.defect_reason_1,
      defect_reason_2: item.defect_reason_2,
    })
  }

  return nextItem
}

async function resolveProductionOrderItemStandardSeconds<
  TItem extends {
    project_no: string
    product_model: string | null
    length_mm: number | null
    operation: string
    standard_seconds: number
  },
>(items: TItem[]): Promise<TItem[]> {
  const missingStandardItems = items.filter(
    item =>
      Number(item.standard_seconds || 0) <= 0
      && Boolean(item.project_no?.trim())
      && Boolean(item.product_model?.trim())
      && Boolean(item.operation?.trim()),
  )

  if (missingStandardItems.length === 0) {
    return items
  }

  const projectNos = Array.from(
    new Set(
      missingStandardItems
        .map(item => item.project_no.trim())
        .filter(Boolean),
    ),
  )

  const salesOrderContextMap = new Map<string, SalesOrderStandardContext>()

  if (projectNos.length > 0) {
    const salesOrderRows = await fetchAllByInChunks<
      string,
      SalesOrderStandardContext
    >({
      values: projectNos,
      fetchChunkPage: async (chunk, from, to) => {
        const { data, error } = await supabase
          .from('sales_orders')
          .select('project_no, length_mm, material_code')
          .in('project_no', chunk)
          .order('id', { ascending: true })
          .range(from, to)

        if (error) {
          throw handleApiError(error, '获取工单项目号匹配信息失败')
        }

        return (data || []) as SalesOrderStandardContext[]
      },
    })

    for (const row of salesOrderRows) {
      const normalizedProjectNo = row.project_no?.trim()
      if (!normalizedProjectNo || salesOrderContextMap.has(normalizedProjectNo)) {
        continue
      }

      salesOrderContextMap.set(normalizedProjectNo, row)
    }
  }

  const requests: Array<{
    index: number
    model: string
    operation: string
    length: number | null
    partNo: string | null
  }> = []

  items.forEach((item, index) => {
    if (Number(item.standard_seconds || 0) > 0) {
      return
    }

    const normalizedProjectNo = item.project_no?.trim()
    const normalizedModel = item.product_model?.trim()
    const normalizedOperation = item.operation?.trim()

    if (!normalizedProjectNo || !normalizedModel || !normalizedOperation) {
      return
    }

    const salesOrderContext = salesOrderContextMap.get(normalizedProjectNo)
    requests.push({
      index,
      model: normalizedModel,
      operation: normalizedOperation,
      length: salesOrderContext?.length_mm ?? item.length_mm,
      partNo: salesOrderContext?.material_code ?? null,
    })
  })

  const resolvedSeconds = await resolveStandardSecondsBatch(requests)
  const resolvedSecondsByIndex = new Map<number, number>()
  requests.forEach((request, requestIndex) => {
    resolvedSecondsByIndex.set(request.index, resolvedSeconds[requestIndex])
  })

  return items.map((item, index) => {
    // 数据库已有 standard_seconds > 0 时直接信任 DB NUMERIC 生成列，避免 JS .toFixed(2) 覆写精度
    if (Number(item.standard_seconds || 0) > 0) {
      return item
    }

    const resolvedStandardSeconds = resolvedSecondsByIndex.get(index)

    if (resolvedStandardSeconds === undefined || resolvedStandardSeconds <= 0) {
      return item
    }

    return applyDerivedHours(item, resolvedStandardSeconds)
  })
}

function buildProductionOrderItemInsertPayload(
  values: ProductionOrderItemInsert,
): ProductionOrderItemInsertPayload {
  const {
    defect_hours: _defectHours,
    qualified_hours: _qualifiedHours,
    ...rest
  } = values

  return {
    ...rest,
    outsource_defect_quantity: Number(values.outsource_defect_quantity ?? 0),
    outsource_defect_reason: values.outsource_defect_reason ?? null,
    outsource_unit: values.outsource_unit ?? null,
    setup_defect_quantity: Number(values.setup_defect_quantity ?? 0),
    setup_responsible: values.setup_responsible ?? null,
  }
}

function buildProductionOrderItemUpdatePayload(
  values: ProductionOrderItemUpdate,
): ProductionOrderItemUpdatePayload {
  const {
    defect_hours: _defectHours,
    qualified_hours: _qualifiedHours,
    ...rest
  } = values

  return {
    ...rest,
    ...(values.outsource_defect_quantity !== undefined
      ? {
          outsource_defect_quantity: Number(values.outsource_defect_quantity),
        }
      : {}),
    ...(values.outsource_defect_reason !== undefined
      ? { outsource_defect_reason: values.outsource_defect_reason ?? null }
      : {}),
    ...(values.outsource_unit !== undefined
      ? { outsource_unit: values.outsource_unit ?? null }
      : {}),
    ...(values.setup_defect_quantity !== undefined
      ? { setup_defect_quantity: Number(values.setup_defect_quantity) }
      : {}),
    ...(values.setup_responsible !== undefined
      ? { setup_responsible: values.setup_responsible ?? null }
      : {}),
  }
}

export async function getProductionOrderItems(orderId: string) {
  const { data, error } = await supabase
    .from('production_order_items')
    .select(
      '*, machine_equipment_maintenances!machine_equipment_id(unified_device_no, operation, machine_name)',
    )
    .eq('order_id', orderId)
    .order('created_at', { ascending: true })

  if (error) {
    throw handleApiError(error, '获取工序明细失败')
  }

  return resolveProductionOrderItemStandardSeconds(
    (data || []) as unknown as ProductionOrderItemWithMachine[],
  )
}

export { calculateQualifiedHours, resolveProductionOrderItemStandardSeconds }

async function insertProductionOrderItems(
  itemsList: ProductionOrderItemInsert[],
  errorMessage: string,
): Promise<ProductionOrderItem[]> {
  if (itemsList.length === 0) {
    return []
  }

  // 写入前若 standard_seconds = 0，批量从工序标准表动态查找正确的值
  // qualified_hours / defect_hours 是数据库生成列，由 DB 根据 standard_seconds 自动计算，无需写入
  const itemsForResolve = itemsList.map(values => ({
    project_no: (values.project_no as string | null | undefined) ?? '',
    product_model: values.product_model ?? null,
    length_mm:
      (values as unknown as { length_mm?: number | null }).length_mm ?? null,
    operation: (values.operation as string | null | undefined) ?? '',
    standard_seconds: Number(values.standard_seconds ?? 0),
  }))
  const resolvedItems = await resolveProductionOrderItemStandardSeconds(
    itemsForResolve,
  )

  const payloads = itemsList.map((values, index) =>
    buildProductionOrderItemInsertPayload({
      ...values,
      standard_seconds: resolvedItems[index].standard_seconds,
    }) as ProductionOrderItemInsertBase,
  )

  const { data, error } = await supabase
    .from('production_order_items')
    .insert(payloads)
    .select()

  if (error) {
    throw handleApiError(error, errorMessage)
  }

  return (data || []) as ProductionOrderItem[]
}

export async function addProductionOrderItem(
  values: ProductionOrderItemInsert,
) {
  const [created] = await insertProductionOrderItems(
    [values],
    '添加工序明细失败',
  )
  return created
}

export async function addProductionOrderItems(
  items: ProductionOrderItemInsert[],
) {
  return insertProductionOrderItems(items, '批量添加工序明细失败')
}

export async function updateProductionOrderItem({
  id,
  values,
}: {
  id: string
  values: ProductionOrderItemUpdate
}) {
  // 写入前若 standard_seconds = 0，尝试从工序标准表动态查找正确的值
  // qualified_hours / defect_hours 是数据库生成列，由 DB 根据 standard_seconds 自动计算，无需写入
  const itemForResolve = {
    project_no: (values.project_no as string | null | undefined) ?? '',
    product_model: values.product_model ?? null,
    length_mm:
      (values as unknown as { length_mm?: number | null }).length_mm ?? null,
    operation: (values.operation as string | null | undefined) ?? '',
    standard_seconds: Number(values.standard_seconds ?? 0),
  }
  const [resolved] = await resolveProductionOrderItemStandardSeconds([
    itemForResolve,
  ])

  const payload = buildProductionOrderItemUpdatePayload({
    ...values,
    standard_seconds: resolved.standard_seconds,
  })

  const { data, error } = await supabase
    .from('production_order_items')
    .update(payload as ProductionOrderItemUpdateBase)
    .eq('id', id)
    .select()
    .single()

  if (error) {
    throw handleApiError(error, '更新工序明细失败')
  }

  return data as ProductionOrderItem
}

export async function deleteProductionOrderItems(ids: string[]) {
  const { error } = await supabase
    .from('production_order_items')
    .delete()
    .in('id', ids)

  if (error) {
    throw handleApiError(error, '删除工序明细失败')
  }
}
