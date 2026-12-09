import type { ToolingSearchFilters } from '@/services/toolingSearchFields'
import { keepPreviousData, useQuery } from '@tanstack/react-query'

import { queryConfig } from '@/config/queryClient'
import { useMutationWithInvalidation } from '@/hooks/useMutationWithInvalidation'
import {
  batchUpdateToolingStockOutStatus,
  createPublicToolingStockOut,
  createToolingStockOut,
  deleteToolingStockOut,
  getPublicToolingDataOptions,
  getToolingDataOptions,
  getToolingStockOutList,
  importToolingStockOut,
  updateToolingStockOut,
} from '@/services/apiToolingStockOut'
import { toolingKeys } from '../queryKeys'

export function useToolingStockOutList({
  page,
  pageSize,
  searchParams,
}: {
  page: number
  pageSize: number
  searchParams: {
    filters?: ToolingSearchFilters
    status?: '待审核' | '已审核'
  }
}) {
  return useQuery({
    queryKey: toolingKeys.stockOut.list({
      page,
      pageSize,
      filters: searchParams.filters,
      status: searchParams.status,
    }),
    queryFn: ({ signal }) =>
      getToolingStockOutList({
        page,
        pageSize,
        filters: searchParams.filters,
        status: searchParams.status,
        signal,
      }),
    placeholderData: keepPreviousData,
    ...queryConfig.list,
  })
}

export function useToolingDataOptions(keyword?: string) {
  return useQuery({
    queryKey: toolingKeys.data.options(keyword),
    queryFn: ({ signal }) => getToolingDataOptions(keyword, signal),
    placeholderData: keepPreviousData,
    ...queryConfig.detail,
  })
}

export function usePublicToolingDataOptions(keyword?: string) {
  return useQuery({
    queryKey: toolingKeys.data.publicOptions(keyword),
    queryFn: ({ signal }) => getPublicToolingDataOptions(keyword, signal),
    placeholderData: keepPreviousData,
    ...queryConfig.detail,
  })
}

export function useCreateToolingStockOut() {
  return useMutationWithInvalidation({
    mutationFn: createToolingStockOut,
    invalidateQueries: [toolingKeys.stockOut.all, toolingKeys.inventory.all],
  })
}

export function useCreatePublicToolingStockOut() {
  return useMutationWithInvalidation({
    mutationFn: createPublicToolingStockOut,
  })
}

export function useUpdateToolingStockOut() {
  return useMutationWithInvalidation({
    mutationFn: updateToolingStockOut,
    invalidateQueries: [toolingKeys.stockOut.all, toolingKeys.inventory.all],
  })
}

export function useBatchUpdateToolingStockOutStatus() {
  return useMutationWithInvalidation({
    mutationFn: batchUpdateToolingStockOutStatus,
    invalidateQueries: [toolingKeys.stockOut.all, toolingKeys.inventory.all],
  })
}

export function useImportToolingStockOut() {
  return useMutationWithInvalidation({
    mutationFn: importToolingStockOut,
    invalidateQueries: [toolingKeys.stockOut.all, toolingKeys.inventory.all],
  })
}

export function useDeleteToolingStockOut() {
  return useMutationWithInvalidation({
    mutationFn: deleteToolingStockOut,
    invalidateQueries: [toolingKeys.stockOut.all, toolingKeys.inventory.all],
  })
}
