import { AppError, handleApiError } from '@/utils/errorHandler'
import { formatBlockedProjectNos } from './apiWorkshopOrdersCalculations'
import { fetchAllByInChunks } from './chunkedQuery'
import supabase from './supabase'

export interface WorkshopOrderDeleteBlocker {
  orderId: string
  projectNo: string | null
  productionItemCount: number
  extrusionProductionItemCount: number
  orderDates: string[]
}

interface SalesOrderDeleteLookupRow {
  id: string
  project_no: string | null
}

interface ProductionOrderReferenceItem {
  id: string
  project_no: string
  order_id: string
  production_orders:
    | {
      order_date: string
    }
    | Array<{ order_date: string }>
    | null
}

interface ExtrusionReferenceItem {
  id: string
  project_no: string | null
}

export async function assertWorkshopOrdersNotReferenced(ids: string[]) {
  const blockers = await getWorkshopOrderDeleteBlockers(ids)

  if (blockers.length === 0) {
    return
  }

  throw new AppError(
    `订单 ${formatBlockedProjectNos(
      blockers
        .map(item => item.projectNo?.trim())
        .filter((projectNo): projectNo is string => Boolean(projectNo)),
      '所选订单',
    )} 已关联生产工单明细，无法删除`,
    'FOREIGN_KEY_CONSTRAINT',
  )
}

export async function getWorkshopOrderDeleteBlockers(
  ids: string[],
): Promise<WorkshopOrderDeleteBlocker[]> {
  if (ids.length === 0) {
    return []
  }

  const orders = await fetchAllByInChunks<string, SalesOrderDeleteLookupRow>({
    values: ids,
    fetchChunkPage: async (chunk, from, to) => {
      const { data, error } = await supabase
        .from('sales_orders')
        .select('id, project_no')
        .in('id', chunk)
        .order('id', { ascending: true })
        .range(from, to)

      if (error) {
        throw handleApiError(error, '检查订单引用失败')
      }

      return (data || []) as SalesOrderDeleteLookupRow[]
    },
  })

  const selectedProjectNos = orders
    .map(order => order.project_no?.trim())
    .filter((projectNo): projectNo is string => Boolean(projectNo))

  if (selectedProjectNos.length === 0) {
    return []
  }

  const [productionItems, extrusionItems] = await Promise.all([
    fetchAllByInChunks<string, ProductionOrderReferenceItem>({
      values: selectedProjectNos,
      fetchChunkPage: async (chunk, from, to) => {
        const { data, error } = await supabase
          .from('production_order_items')
          .select(
            `
            id,
            project_no,
            order_id,
            production_orders(order_date)
          `,
          )
          .in('project_no', chunk)
          .order('id', { ascending: true })
          .range(from, to)

        if (error) {
          throw handleApiError(error, '检查订单引用失败')
        }

        return (data || []) as unknown as ProductionOrderReferenceItem[]
      },
    }),
    fetchAllByInChunks<string, ExtrusionReferenceItem>({
      values: selectedProjectNos,
      fetchChunkPage: async (chunk, from, to) => {
        const { data, error } = await supabase
          .from('extrusion_production_items')
          .select('id, project_no')
          .in('project_no', chunk)
          .order('id', { ascending: true })
          .range(from, to)

        if (error) {
          throw handleApiError(error, '检查挤压明细引用失败')
        }

        return (data || []) as ExtrusionReferenceItem[]
      },
    }),
  ])

  const orderMap = new Map(
    orders
      .filter(order => order.project_no?.trim())
      .map(order => [order.project_no!.trim(), order]),
  )
  const grouped = new Map<
    string,
    { count: number, dates: Set<string>, extrusionCount: number }
  >()

  productionItems.forEach((item) => {
    const projectNo = item.project_no?.trim()

    if (!projectNo || !orderMap.has(projectNo)) {
      return
    }

    const current = grouped.get(projectNo) || {
      count: 0,
      dates: new Set<string>(),
      extrusionCount: 0,
    }

    current.count += 1

    const productionOrder = Array.isArray(item.production_orders)
      ? item.production_orders[0]
      : item.production_orders

    if (productionOrder?.order_date) {
      current.dates.add(productionOrder.order_date)
    }

    grouped.set(projectNo, current)
  })

  extrusionItems.forEach((item) => {
    const projectNo = item.project_no?.trim()

    if (!projectNo || !orderMap.has(projectNo)) {
      return
    }

    const current = grouped.get(projectNo) || {
      count: 0,
      dates: new Set<string>(),
      extrusionCount: 0,
    }

    current.extrusionCount += 1
    grouped.set(projectNo, current)
  })

  return Array.from(grouped.entries()).map(([projectNo, info]) => ({
    orderId: orderMap.get(projectNo)?.id || projectNo,
    projectNo,
    productionItemCount: info.count,
    extrusionProductionItemCount: info.extrusionCount ?? 0,
    orderDates: Array.from(info.dates).sort((left, right) =>
      right.localeCompare(left),
    ),
  }))
}
