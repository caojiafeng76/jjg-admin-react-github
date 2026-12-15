import type {
  YoumaiAuditStatus,
  YoumaiSearchFilters,
} from '@/services/youmaiSearchFields'
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import { queryConfig } from '@/config/queryClient'

import { useMutationWithInvalidation } from '@/hooks/useMutationWithInvalidation'
import {
  batchUpdateYoumaiFinishedGoodsStockOutStatus,
  createYoumaiFinishedGoodsStockOut,
  deleteYoumaiFinishedGoodsStockOut,
  getYoumaiFinishedGoodsStockOutList,
  getYoumaiProductDataOptions,
  importYoumaiFinishedGoodsStockOut,
  updateYoumaiFinishedGoodsStockOut,
} from '@/services/apiYoumaiFinishedGoodsStockOut'
import { syncYoumaiUnprintedOrders } from '@/services/apiYoumaiUnprintedOrders'

import { youmaiKeys } from '../queryKeys'

const STOCK_OUT_MUTATION_INVALIDATE_KEYS = [
  youmaiKeys.finishedGoodsStockOut.all,
  youmaiKeys.finishedGoodsInventory.all,
]

export function useYoumaiFinishedGoodsStockOutList({
  page,
  pageSize,
  searchParams,
}: {
  page: number
  pageSize: number
  searchParams: {
    filters?: YoumaiSearchFilters
    status?: YoumaiAuditStatus
  }
}) {
  return useQuery({
    queryKey: youmaiKeys.finishedGoodsStockOut.list({
      page,
      pageSize,
      filters: searchParams.filters,
      status: searchParams.status,
    }),
    queryFn: ({ signal }) =>
      getYoumaiFinishedGoodsStockOutList({
        page,
        pageSize,
        filters: searchParams.filters,
        status: searchParams.status,
        signal,
      }),
    placeholderData: keepPreviousData,
    // 不抛错到 ErrorBoundary，让列表页用 TableState 展示错误态 + 重试
    throwOnError: false,
    ...queryConfig.list,
  })
}

export function useYoumaiProductDataOptions(keyword?: string) {
  const normalizedKeyword = keyword?.trim()

  return useQuery({
    queryKey: youmaiKeys.productData.options(normalizedKeyword),
    queryFn: ({ signal }) =>
      getYoumaiProductDataOptions(normalizedKeyword, signal),
    placeholderData: keepPreviousData,
    ...queryConfig.detail,
  })
}

export function useCreateYoumaiFinishedGoodsStockOut() {
  return useMutationWithInvalidation({
    mutationFn: createYoumaiFinishedGoodsStockOut,
    invalidateQueries: STOCK_OUT_MUTATION_INVALIDATE_KEYS,
  })
}

export function useUpdateYoumaiFinishedGoodsStockOut() {
  return useMutationWithInvalidation({
    mutationFn: updateYoumaiFinishedGoodsStockOut,
    invalidateQueries: STOCK_OUT_MUTATION_INVALIDATE_KEYS,
  })
}

export function useBatchUpdateYoumaiFinishedGoodsStockOutStatus() {
  return useMutationWithInvalidation({
    mutationFn: batchUpdateYoumaiFinishedGoodsStockOutStatus,
    invalidateQueries: STOCK_OUT_MUTATION_INVALIDATE_KEYS,
  })
}

export function useImportYoumaiFinishedGoodsStockOut() {
  return useMutationWithInvalidation({
    mutationFn: importYoumaiFinishedGoodsStockOut,
    invalidateQueries: STOCK_OUT_MUTATION_INVALIDATE_KEYS,
  })
}

export function useSyncYoumaiUnprintedOrders() {
  const client = useQueryClient()
  return useMutationWithInvalidation({
    mutationFn: syncYoumaiUnprintedOrders,
    invalidateQueries: STOCK_OUT_MUTATION_INVALIDATE_KEYS,
    mutationOptions: { retry: false },
    onError: () => {
      // The response can be lost after the server committed the order.
      for (const queryKey of STOCK_OUT_MUTATION_INVALIDATE_KEYS)
        void client.invalidateQueries({ queryKey })
    },
  })
}

export function useDeleteYoumaiFinishedGoodsStockOut() {
  return useMutationWithInvalidation({
    mutationFn: deleteYoumaiFinishedGoodsStockOut,
    invalidateQueries: STOCK_OUT_MUTATION_INVALIDATE_KEYS,
  })
}
