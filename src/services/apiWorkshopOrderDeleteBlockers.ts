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

interface WorkshopOrderDeleteBlockerRpcRow {
  project_no: string
  production_item_count: number | string | null
  extrusion_production_item_count: number | string | null
  order_dates: string[] | null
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

  const orderMap = new Map(
    orders
      .filter(order => order.project_no?.trim())
      .map(order => [order.project_no!.trim(), order]),
  )
  const selectedProjectNos = Array.from(orderMap.keys())

  if (selectedProjectNos.length === 0) {
    return []
  }

  const { data, error } = await supabase.rpc(
    'get_workshop_order_delete_blockers',
    {
      p_project_nos: selectedProjectNos,
    },
  )

  if (error) {
    throw handleApiError(error, '检查订单引用失败')
  }

  const rpcRows = (data || []) as WorkshopOrderDeleteBlockerRpcRow[]
  const blockers: WorkshopOrderDeleteBlocker[] = []

  for (const row of rpcRows) {
    const projectNo = row.project_no?.trim()
    if (!projectNo) {
      continue
    }
    const order = orderMap.get(projectNo)
    if (!order) {
      continue
    }
    const productionItemCount = Number(row.production_item_count || 0)
    const extrusionProductionItemCount = Number(
      row.extrusion_production_item_count || 0,
    )
    if (productionItemCount <= 0 && extrusionProductionItemCount <= 0) {
      continue
    }

    blockers.push({
      orderId: order.id,
      projectNo,
      productionItemCount,
      extrusionProductionItemCount,
      orderDates: Array.isArray(row.order_dates) ? row.order_dates : [],
    })
  }

  return blockers
}
