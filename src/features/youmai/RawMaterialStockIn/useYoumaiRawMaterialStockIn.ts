import type { YoumaiSearchFilters } from '@/services/youmaiSearchFields'
import { keepPreviousData, useQuery } from '@tanstack/react-query'

import { queryConfig } from '@/config/queryClient'
import { useMutationWithInvalidation } from '@/hooks/useMutationWithInvalidation'
import { getYoumaiRawMaterialInventoryOptions } from '@/services/apiYoumaiRawMaterialInventory'
import {
  createYoumaiRawMaterialStockIn,
  deleteYoumaiRawMaterialStockIn,
  getYoumaiRawMaterialStockInList,
  updateYoumaiRawMaterialStockIn,
} from '@/services/apiYoumaiRawMaterialStockIn'

import { youmaiKeys } from '../queryKeys'

export function useYoumaiRawMaterialStockInList({
  page,
  pageSize,
  searchParams,
}: {
  page: number
  pageSize: number
  searchParams: { filters?: YoumaiSearchFilters }
}) {
  return useQuery({
    queryKey: youmaiKeys.rawMaterialStockIn.list({
      page,
      pageSize,
      filters: searchParams.filters,
    }),
    queryFn: ({ signal }) =>
      getYoumaiRawMaterialStockInList({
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

export function useYoumaiRawMaterialInventoryOptions(keyword?: string) {
  const normalizedKeyword = keyword?.trim()

  return useQuery({
    queryKey: youmaiKeys.rawMaterialInventory.options(normalizedKeyword),
    queryFn: ({ signal }) =>
      getYoumaiRawMaterialInventoryOptions(normalizedKeyword, signal),
    placeholderData: keepPreviousData,
    ...queryConfig.list,
  })
}

export function useCreateYoumaiRawMaterialStockIn() {
  return useMutationWithInvalidation({
    mutationFn: createYoumaiRawMaterialStockIn,
    invalidateQueries: [
      youmaiKeys.rawMaterialStockIn.all,
      youmaiKeys.rawMaterialInventory.all,
    ],
  })
}

export function useDeleteYoumaiRawMaterialStockIn(options?: {
  skipInvalidation?: boolean
}) {
  return useMutationWithInvalidation({
    mutationFn: deleteYoumaiRawMaterialStockIn,
    invalidateQueries: options?.skipInvalidation
      ? []
      : [
          youmaiKeys.rawMaterialStockIn.all,
          youmaiKeys.rawMaterialInventory.all,
        ],
  })
}

export function useUpdateYoumaiRawMaterialStockIn() {
  return useMutationWithInvalidation({
    mutationFn: updateYoumaiRawMaterialStockIn,
    invalidateQueries: [youmaiKeys.rawMaterialStockIn.all],
  })
}
