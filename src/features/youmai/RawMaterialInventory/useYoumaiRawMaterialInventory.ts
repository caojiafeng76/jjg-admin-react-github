import type { YoumaiSearchFilters } from '@/services/youmaiSearchFields'
import { keepPreviousData, useQuery } from '@tanstack/react-query'

import { queryConfig } from '@/config/queryClient'
import { useMutationWithInvalidation } from '@/hooks/useMutationWithInvalidation'
import {
  createYoumaiRawMaterialInventory,
  deleteYoumaiRawMaterialInventory,
  getYoumaiRawMaterialInventoryList,
  getYoumaiRawMaterialInventoryOptionById,
  updateYoumaiRawMaterialInventory,
} from '@/services/apiYoumaiRawMaterialInventory'

import { youmaiKeys } from '../queryKeys'

export function useYoumaiRawMaterialInventoryList({
  page,
  pageSize,
  searchParams,
}: {
  page: number
  pageSize: number
  searchParams: { filters?: YoumaiSearchFilters }
}) {
  return useQuery({
    queryKey: youmaiKeys.rawMaterialInventory.list({
      page,
      pageSize,
      filters: searchParams.filters,
    }),
    queryFn: ({ signal }) =>
      getYoumaiRawMaterialInventoryList({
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

export function useYoumaiRawMaterialInventoryOption(id?: string) {
  const normalizedId = id?.trim() ?? ''

  return useQuery({
    queryKey: youmaiKeys.rawMaterialInventory.detail(normalizedId),
    queryFn: ({ signal }) =>
      getYoumaiRawMaterialInventoryOptionById(normalizedId, signal),
    enabled: normalizedId.length > 0,
    ...queryConfig.detail,
  })
}

export function useCreateYoumaiRawMaterialInventory() {
  return useMutationWithInvalidation({
    mutationFn: createYoumaiRawMaterialInventory,
    invalidateQueries: [youmaiKeys.rawMaterialInventory.all],
  })
}

export function useUpdateYoumaiRawMaterialInventory() {
  return useMutationWithInvalidation({
    mutationFn: updateYoumaiRawMaterialInventory,
    invalidateQueries: [youmaiKeys.rawMaterialInventory.all],
  })
}

export function useDeleteYoumaiRawMaterialInventory(options?: {
  skipInvalidation?: boolean
}) {
  return useMutationWithInvalidation({
    mutationFn: deleteYoumaiRawMaterialInventory,
    invalidateQueries: options?.skipInvalidation
      ? []
      : [youmaiKeys.rawMaterialInventory.all],
  })
}
