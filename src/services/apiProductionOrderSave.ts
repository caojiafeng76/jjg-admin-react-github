import type { ProductionOrder } from './apiProductionOrderTypes'
import type { OrderItem } from '@/features/production-order/productionOrderFormTypes'
import { handleApiError } from '@/utils/errorHandler'
import supabase from './supabase'

export interface SaveProductionOrderInput {
  id: string | null
  version: string | null
  order: Partial<ProductionOrder>
  items: OrderItem[]
  removed: string[]
}

export async function saveProductionOrder({ id, version, order, items, removed }: SaveProductionOrderInput) {
  if ((id === null) !== (version === null))
    throw new Error('工单版本不完整，请刷新后重试')
  const { error } = await supabase.rpc('save_production_order', {
    // 生成类型未反映 PostgreSQL 参数的可空性，新建工单时两项必须同时传 null。
    p_id: id as string,
    p_version: version as string,
    p_order: { ...order },
    p_removed: removed,
    p_items: items.map(item => ({
      ...item,
      theoretical_seconds: item.theoretical_seconds ?? 0,
      data_category: item.data_category ?? 'A',
    })),
  })
  if (error?.code === '23505' && error.message.includes('production_orders_employee_id_order_date_unique'))
    throw new Error('该员工当天已有工单，同一天只能创建一张工单')
  if (error)
    throw handleApiError(error, '保存生产工单失败')
}
