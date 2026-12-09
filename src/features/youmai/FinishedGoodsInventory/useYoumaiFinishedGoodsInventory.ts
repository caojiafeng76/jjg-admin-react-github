import type { YoumaiSearchFilters } from '@/services/youmaiSearchFields'
import { keepPreviousData, useQuery } from '@tanstack/react-query'

import { queryConfig } from '@/config/queryClient'
import { useMutationWithInvalidation } from '@/hooks/useMutationWithInvalidation'
import {
  adjustYoumaiFinishedGoodsInventory,
  createYoumaiFinishedGoodsInventory,
  deleteYoumaiFinishedGoodsInventory,
  getYoumaiFinishedGoodsInventoryList,
  getYoumaiProductDataOptions,
  importYoumaiFinishedGoodsInventory,
  updateYoumaiFinishedGoodsInventory,
} from '@/services/apiYoumaiFinishedGoodsInventory'

import { youmaiKeys } from '../queryKeys'

export function useYoumaiFinishedGoodsInventoryList({
  page,
  pageSize,
  searchParams,
}: {
  page: number
  pageSize: number
  searchParams: {
    filters?: YoumaiSearchFilters
  }
}) {
  return useQuery({
    queryKey: youmaiKeys.finishedGoodsInventory.list({
      page,
      pageSize,
      filters: searchParams.filters,
    }),
    queryFn: ({ signal }) =>
      getYoumaiFinishedGoodsInventoryList({
        page,
        pageSize,
        filters: searchParams.filters,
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

export function useCreateYoumaiFinishedGoodsInventory() {
  return useMutationWithInvalidation({
    mutationFn: createYoumaiFinishedGoodsInventory,
    invalidateQueries: [
      youmaiKeys.finishedGoodsInventory.all,
      youmaiKeys.finishedGoodsStockOut.all,
    ],
  })
}

export function useUpdateYoumaiFinishedGoodsInventory() {
  return useMutationWithInvalidation({
    mutationFn: updateYoumaiFinishedGoodsInventory,
    invalidateQueries: [
      youmaiKeys.finishedGoodsInventory.all,
      youmaiKeys.finishedGoodsStockOut.all,
    ],
  })
}

export function useAdjustYoumaiFinishedGoodsInventory() {
  return useMutationWithInvalidation({
    mutationFn: adjustYoumaiFinishedGoodsInventory,
    invalidateQueries: [
      youmaiKeys.finishedGoodsInventory.all,
      youmaiKeys.finishedGoodsStockOut.all,
    ],
  })
}

export function useImportYoumaiFinishedGoodsInventory() {
  return useMutationWithInvalidation({
    mutationFn: importYoumaiFinishedGoodsInventory,
    invalidateQueries: [
      youmaiKeys.finishedGoodsInventory.all,
      youmaiKeys.finishedGoodsStockOut.all,
    ],
  })
}

export function useDeleteYoumaiFinishedGoodsInventory() {
  return useMutationWithInvalidation({
    mutationFn: deleteYoumaiFinishedGoodsInventory,
    invalidateQueries: [
      youmaiKeys.finishedGoodsInventory.all,
      youmaiKeys.finishedGoodsStockOut.all,
    ],
  })
}
