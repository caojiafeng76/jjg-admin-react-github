import { useQuery } from '@tanstack/react-query'
import { queryConfig } from '@/config/queryClient'
import { getSalesOrdersProjectNos } from '@/services/apiProcessStandards'

/** 所有按生产订单 project_no 衍生的选项查询根键，供工单变更时统一前缀失效 */
export const SALES_ORDER_PROJECT_NOS_KEY = [
  'sales-orders',
  'project-nos',
] as const

export function useSalesOrdersProjectNos(enabled = true) {
  return useQuery({
    queryKey: [...SALES_ORDER_PROJECT_NOS_KEY, 'active'],
    queryFn: ({ signal }) => getSalesOrdersProjectNos(signal),
    enabled,
    ...queryConfig.static,
  })
}
