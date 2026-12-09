import type { YoumaiSearchFilters } from '@/services/youmaiSearchFields'
import { keepPreviousData, useQuery } from '@tanstack/react-query'

import { queryConfig } from '@/config/queryClient'
import { useMutationWithInvalidation } from '@/hooks/useMutationWithInvalidation'
import { getYoumaiRawMaterialInventoryOptions } from '@/services/apiYoumaiRawMaterialInventory'
import {
  createYoumaiRawMaterialStockOut,
  deleteYoumaiRawMaterialStockOut,
  getYoumaiRawMaterialStockOutList,
  updateYoumaiRawMaterialStockOut,
} from '@/services/apiYoumaiRawMaterialStockOut'

import { youmaiKeys } from '../queryKeys'

export function useYoumaiRawMaterialStockOutList({
  page,
  pageSize,
  searchParams,
}: {
  page: number
  pageSize: number
  searchParams: { filters?: YoumaiSearchFilters }
}) {
  return useQuery({
    queryKey: youmaiKeys.rawMaterialStockOut.list({
      page,
      pageSize,
      filters: searchParams.filters,
    }),
    queryFn: ({ signal }) =>
      getYoumaiRawMaterialStockOutList({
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

export function useYoumaiRawMaterialInventoryOptionsForStockOut(
  keyword?: string,
) {
  const normalizedKeyword = keyword?.trim()

  return useQuery({
    queryKey: youmaiKeys.rawMaterialInventory.options(normalizedKeyword),
    queryFn: ({ signal }) =>
      getYoumaiRawMaterialInventoryOptions(normalizedKeyword, signal),
    placeholderData: keepPreviousData,
    ...queryConfig.list,
  })
}

export function useCreateYoumaiRawMaterialStockOut() {
  return useMutationWithInvalidation({
    mutationFn: createYoumaiRawMaterialStockOut,
    invalidateQueries: [
      youmaiKeys.rawMaterialStockOut.all,
      youmaiKeys.rawMaterialInventory.all,
    ],
  })
}

export function useDeleteYoumaiRawMaterialStockOut(options?: {
  skipInvalidation?: boolean
}) {
  return useMutationWithInvalidation({
    mutationFn: deleteYoumaiRawMaterialStockOut,
    invalidateQueries: options?.skipInvalidation
      ? []
      : [
          youmaiKeys.rawMaterialStockOut.all,
          youmaiKeys.rawMaterialInventory.all,
        ],
  })
}

export function useUpdateYoumaiRawMaterialStockOut() {
  return useMutationWithInvalidation({
    mutationFn: updateYoumaiRawMaterialStockOut,
    invalidateQueries: [youmaiKeys.rawMaterialStockOut.all],
  })
}
