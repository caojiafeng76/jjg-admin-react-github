import type { ProductionOrderDataCategory } from '@/services/apiProductionOrderItems'

import type { ProductionOrderShift } from '@/services/apiProductionOrders'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { queryConfig } from '@/config/queryClient'
import { useMutationWithInvalidation } from '@/hooks/useMutationWithInvalidation'
import {
  createProductionOrder,
  deleteProductionOrders,
  getProductionOrderById,
  getProductionOrders,

  updateProductionOrder,
  updateProductionOrders,
} from '@/services/apiProductionOrders'

const PRODUCTION_ORDERS_KEY = 'production-orders' as const

interface ProductionOrderQueryOptions {
  enabled?: boolean
  realtime?: boolean
}

export function useProductionOrders({
  page,
  pageSize,
  filters,
  options,
}: {
  page: number
  pageSize: number
  filters: {
    startDate?: string
    endDate?: string
    employeeId?: string
    shift?: ProductionOrderShift
    dataCategory?: ProductionOrderDataCategory
    productModel?: string
    customerModel?: string
    isAudited?: boolean
  }
  options?: ProductionOrderQueryOptions
}) {
  return useQuery({
    queryKey: [PRODUCTION_ORDERS_KEY, page, pageSize, filters],
    queryFn: ({ signal }) =>
      getProductionOrders({ page, pageSize, ...filters, signal }),
    enabled: options?.enabled ?? true,
    placeholderData: keepPreviousData,
    ...(options?.realtime ? queryConfig.realtime : queryConfig.list),
  })
}

export function useProductionOrder(
  id: string | undefined,
  options?: ProductionOrderQueryOptions,
) {
  return useQuery({
    queryKey: [PRODUCTION_ORDERS_KEY, id],
    queryFn: ({ signal }) => getProductionOrderById(id!, signal),
    enabled: (options?.enabled ?? true) && !!id,
    ...(options?.realtime ? queryConfig.realtime : queryConfig.detail),
  })
}

interface MutationBehaviorOptions {
  skipInvalidation?: boolean
}

export function useCreateProductionOrder(options?: MutationBehaviorOptions) {
  return useMutationWithInvalidation({
    mutationFn: createProductionOrder,
    invalidateQueries: options?.skipInvalidation
      ? []
      : [[PRODUCTION_ORDERS_KEY]],
  })
}

export function useUpdateProductionOrder(options?: MutationBehaviorOptions) {
  return useMutationWithInvalidation({
    mutationFn: ({
      id,
      values,
    }: {
      id: string
      values: Parameters<typeof updateProductionOrder>[0]['values']
    }) => updateProductionOrder({ id, values }),
    invalidateQueries: options?.skipInvalidation
      ? []
      : [[PRODUCTION_ORDERS_KEY]],
  })
}

export function useDeleteProductionOrders() {
  return useMutationWithInvalidation({
    mutationFn: deleteProductionOrders,
    invalidateQueries: [[PRODUCTION_ORDERS_KEY]],
  })
}

export function useBatchUpdateProductionOrders() {
  return useMutationWithInvalidation({
    mutationFn: ({
      ids,
      values,
    }: {
      ids: string[]
      values: Parameters<typeof updateProductionOrders>[0]['values']
    }) => updateProductionOrders({ ids, values }),
    invalidateQueries: [[PRODUCTION_ORDERS_KEY]],
  })
}
