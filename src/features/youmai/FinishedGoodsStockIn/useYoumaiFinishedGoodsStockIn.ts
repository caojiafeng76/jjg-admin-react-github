import type {
  YoumaiAuditStatus,
  YoumaiSearchFilters,
} from '@/services/youmaiSearchFields'
import { keepPreviousData, useQuery } from '@tanstack/react-query'

import { queryConfig } from '@/config/queryClient'
import { useMutationWithInvalidation } from '@/hooks/useMutationWithInvalidation'
import {
  batchUpdateYoumaiFinishedGoodsStockInStatus,
  createYoumaiFinishedGoodsStockIn,
  deleteYoumaiFinishedGoodsStockIn,
  getYoumaiFinishedGoodsStockInList,
  getYoumaiProductDataOptions,
  updateYoumaiFinishedGoodsStockIn,
} from '@/services/apiYoumaiFinishedGoodsStockIn'

import { youmaiKeys } from '../queryKeys'

/** 入库单变动会影响库存行，出库列表实时读取 final_stock，需一并刷新 */
const STOCK_IN_MUTATION_INVALIDATE_KEYS = [
  youmaiKeys.finishedGoodsStockIn.all,
  youmaiKeys.finishedGoodsInventory.all,
  youmaiKeys.finishedGoodsStockOut.all,
]

export function useYoumaiFinishedGoodsStockInList({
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
    queryKey: youmaiKeys.finishedGoodsStockIn.list({
      page,
      pageSize,
      filters: searchParams.filters,
      status: searchParams.status,
    }),
    queryFn: ({ signal }) =>
      getYoumaiFinishedGoodsStockInList({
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

export function useCreateYoumaiFinishedGoodsStockIn() {
  return useMutationWithInvalidation({
    mutationFn: createYoumaiFinishedGoodsStockIn,
    invalidateQueries: STOCK_IN_MUTATION_INVALIDATE_KEYS,
  })
}

export function useUpdateYoumaiFinishedGoodsStockIn() {
  return useMutationWithInvalidation({
    mutationFn: updateYoumaiFinishedGoodsStockIn,
    invalidateQueries: STOCK_IN_MUTATION_INVALIDATE_KEYS,
  })
}

export function useBatchUpdateYoumaiFinishedGoodsStockInStatus() {
  return useMutationWithInvalidation({
    mutationFn: batchUpdateYoumaiFinishedGoodsStockInStatus,
    invalidateQueries: STOCK_IN_MUTATION_INVALIDATE_KEYS,
  })
}

export function useDeleteYoumaiFinishedGoodsStockIn() {
  return useMutationWithInvalidation({
    mutationFn: deleteYoumaiFinishedGoodsStockIn,
    invalidateQueries: STOCK_IN_MUTATION_INVALIDATE_KEYS,
  })
}
