import type { OrderStatusDashboardItem } from './apiOrderStatusDashboardTypes'
import type { WorkshopMiscMaterialsInventory } from './apiWorkshopMiscMaterialsInventory'
import { handleApiError } from '@/utils/errorHandler'
import supabase from './supabase'

type OrderStockSource = Pick<OrderStatusDashboardItem, 'id' | 'project_no' | 'product_model' | 'customer_model' | 'color_name' | 'length_mm' | 'inventoryQuantity' | 'convertedQuantity'>

export function getOrderStockConversionProblem(order: OrderStockSource) {
  if (!order.id || !order.project_no?.trim() || !order.product_model?.trim())
    return '缺少订单、项目号或型号，请先核对订单资料'
  if (!Number.isFinite(order.length_mm) || (order.length_mm ?? 0) <= 0)
    return '请先在订单管理中补全有效长度，再转为库存料'
  if (order.convertedQuantity == null || !Number.isSafeInteger(order.convertedQuantity) || order.convertedQuantity < 0)
    return '暂未获取到转入记录，请刷新后重试'
  if (order.inventoryQuantity <= 0)
    return '项目库存为零或负数，无法转入'
  if (!Number.isSafeInteger(order.inventoryQuantity) || order.inventoryQuantity > 2147483647)
    return '项目库存需为有效的整支数量'
  return null
}

export const stockStages = ['原材料', '半成品', '成品'] as const
export type StockStage = typeof stockStages[number]

export async function convertWorkshopOrderStock(order: OrderStockSource & {
  stage?: StockStage
  stockColor?: string
}) {
  const problem = getOrderStockConversionProblem(order)
  if (problem)
    throw new Error(problem)

  const args = {
    p_order_id: order.id,
    p_expected: {
      projectNo: order.project_no,
      model: order.product_model,
      customerModel: order.customer_model,
      lengthMm: order.length_mm,
      orderColor: order.color_name ?? null,
      color: (order.stockColor ?? order.color_name ?? '').trim(),
      stage: order.stage ?? '半成品',
      quantity: order.inventoryQuantity,
      converted: order.convertedQuantity,
    },
  }
  const { data, error } = await supabase.rpc('convert_workshop_order_stock', args)
  if (error)
    throw handleApiError(error, '转为库存料失败')
  if (typeof data !== 'string' || !data)
    throw new Error('未收到入库凭证，请刷新并核对入库记录')
  return data
}

type StockSnapshot = Pick<WorkshopMiscMaterialsInventory, 'id' | 'updated_at' | 'finished_quantity'>

export interface WorkshopStockTarget {
  id: string
  projectNo: string
  customer: string | null
  deliveryDate: string | null
}

export async function getWorkshopStockTargets(
  inventory: StockSnapshot,
  signal?: AbortSignal,
): Promise<WorkshopStockTarget[]> {
  const query = supabase.rpc('get_workshop_stock_targets', {
    p_inventory_id: inventory.id,
    p_inventory_updated_at: inventory.updated_at,
  })
  const { data, error } = await (signal ? query.abortSignal(signal) : query)
  if (error)
    throw handleApiError(error, '获取可调整项目失败')
  if (!Array.isArray(data))
    throw new Error('项目列表格式异常，请刷新后重试')

  return data.map((item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)
      || typeof item.id !== 'string' || !item.id
      || typeof item.projectNo !== 'string' || !item.projectNo.trim()) {
      throw new Error('项目资料不完整，请刷新后重试')
    }
    return {
      id: item.id,
      projectNo: item.projectNo,
      customer: typeof item.customer === 'string' ? item.customer : null,
      deliveryDate: typeof item.deliveryDate === 'string' ? item.deliveryDate : null,
    }
  })
}

export async function assignWorkshopStockToOrder({
  inventory,
  target,
  quantity,
}: {
  inventory: StockSnapshot
  target: WorkshopStockTarget
  quantity: number
}) {
  if (!inventory.id || !inventory.updated_at || !target.id || !target.projectNo.trim())
    throw new Error('请重新选择材料和目标项目号')
  if (!Number.isSafeInteger(quantity) || quantity <= 0 || quantity > 2147483647)
    throw new Error('调整数量必须为有效的正整数')
  if (!Number.isSafeInteger(inventory.finished_quantity) || quantity > inventory.finished_quantity)
    throw new Error('调整数量不能超过当前成品库存')

  const { data, error } = await supabase.rpc('assign_workshop_stock_to_order', {
    p_inventory_id: inventory.id,
    p_inventory_updated_at: inventory.updated_at,
    p_order_id: target.id,
    p_project_no: target.projectNo,
    p_quantity: quantity,
  })
  if (error)
    throw handleApiError(error, '调整到项目号失败')
  if (typeof data !== 'string' || !data)
    throw new Error('未收到出库凭证，请刷新并核对出库记录')
  return data
}
