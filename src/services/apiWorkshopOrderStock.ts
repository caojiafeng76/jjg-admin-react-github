import type { OrderStatusDashboardItem } from './apiOrderStatusDashboardTypes'
import { handleApiError } from '@/utils/errorHandler'
import supabase from './supabase'

type OrderStockSource = Pick<OrderStatusDashboardItem, 'id' | 'project_no' | 'product_model' | 'customer_model' | 'length_mm' | 'inventoryQuantity' | 'convertedQuantity'>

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

export async function convertWorkshopOrderStock(order: OrderStockSource) {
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
