import { useQuery } from '@tanstack/react-query'

import { queryConfig } from '@/config/queryClient'
import { useMutationWithInvalidation } from '@/hooks/useMutationWithInvalidation'
import {
  addProductionOrderItem,
  addProductionOrderItems,
  deleteProductionOrderItems,
  getProductionOrderItems,
  updateProductionOrderItem,
} from '@/services/apiProductionOrderItems'

const PRODUCTION_ORDER_ITEMS_KEY = 'production-order-items' as const

export function useProductionOrderItems(orderId: string | undefined) {
  return useQuery({
    queryKey: [PRODUCTION_ORDER_ITEMS_KEY, orderId],
    queryFn: () => getProductionOrderItems(orderId!),
    enabled: !!orderId,
    ...queryConfig.list,
  })
}

interface MutationBehaviorOptions {
  skipInvalidation?: boolean
}

export function useAddProductionOrderItem(options?: MutationBehaviorOptions) {
  return useMutationWithInvalidation({
    mutationFn: addProductionOrderItem,
    invalidateQueries: options?.skipInvalidation
      ? []
      : [[PRODUCTION_ORDER_ITEMS_KEY], ['production-orders']],
  })
}

export function useAddProductionOrderItems(options?: MutationBehaviorOptions) {
  return useMutationWithInvalidation({
    mutationFn: addProductionOrderItems,
    invalidateQueries: options?.skipInvalidation
      ? []
      : [[PRODUCTION_ORDER_ITEMS_KEY], ['production-orders']],
  })
}

export function useUpdateProductionOrderItem(options?: MutationBehaviorOptions) {
  return useMutationWithInvalidation({
    mutationFn: ({
      id,
      values,
    }: {
      id: string
      values: Parameters<typeof updateProductionOrderItem>[0]['values']
    }) => updateProductionOrderItem({ id, values }),
    invalidateQueries: options?.skipInvalidation
      ? []
      : [[PRODUCTION_ORDER_ITEMS_KEY], ['production-orders']],
  })
}

export function useDeleteProductionOrderItems(options?: MutationBehaviorOptions) {
  return useMutationWithInvalidation({
    mutationFn: deleteProductionOrderItems,
    invalidateQueries: options?.skipInvalidation
      ? []
      : [[PRODUCTION_ORDER_ITEMS_KEY], ['production-orders']],
  })
}
