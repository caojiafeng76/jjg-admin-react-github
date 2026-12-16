import type { JintanItemType } from '@/services/jintanItemType'
import type { JintanPartCategory } from '@/services/jintanPartCategory'
import type { JintanSearchFilters } from '@/services/jintanSearchFields'
import type { TableView } from '@/services/jintanTable'

import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { queryConfig } from '@/config/queryClient'
import { useMutationWithInvalidation } from '@/hooks/useMutationWithInvalidation'
import { getAllJintanPartsInventoryOptions } from '@/services/apiJintanPartsInventory'
import {
  createJintanPartsStockOut,
  createPublicJintanPartsStockOut,
  deleteJintanPartsStockOut,
  getJintanPartsStockOutList,
  updateJintanPartsStockOutRemarks,
} from '@/services/apiJintanPartsStockOut'
import { jintanKeys } from '../queryKeys'

export function useJintanPartsStockOutList({
  page,
  pageSize,
  view,
  filters,
  partCategory,
  itemType,
}: {
  page: number
  pageSize: number
  view?: TableView
  filters?: JintanSearchFilters
  partCategory?: JintanPartCategory
  itemType?: JintanItemType
}) {
  return useQuery({
    queryKey: jintanKeys.partsStockOut.list({
      page,
      pageSize,
      view,
      filters,
      partCategory,
      itemType,
    }),
    queryFn: ({ signal }) =>
      getJintanPartsStockOutList({
        page,
        pageSize,
        view,
        filters,
        partCategory,
        itemType,
        signal,
      }),
    placeholderData: keepPreviousData,
    throwOnError: false,
    ...queryConfig.list,
  })
}

export function useCreateJintanPartsStockOut() {
  return useMutationWithInvalidation({
    mutationFn: createJintanPartsStockOut,
    invalidateQueries: [
      jintanKeys.partsStockOut.all,
      jintanKeys.partsInventory.all,
      jintanKeys.monthlyReport.all,
    ],
  })
}

export function useAllJintanPartsInventoryOptions(enabled: boolean) {
  return useQuery({
    queryKey: jintanKeys.partsInventory.allOptions(),
    queryFn: ({ signal }) => getAllJintanPartsInventoryOptions(signal),
    enabled,
    throwOnError: false,
    ...queryConfig.list,
    staleTime: 0,
    refetchOnMount: 'always',
  })
}

export function useCreatePublicJintanPartsStockOut() {
  return useMutationWithInvalidation({
    mutationFn: createPublicJintanPartsStockOut,
  })
}

export function useDeleteJintanPartsStockOut() {
  return useMutationWithInvalidation({
    mutationFn: deleteJintanPartsStockOut,
    invalidateQueries: [
      jintanKeys.partsStockOut.all,
      jintanKeys.partsInventory.all,
      jintanKeys.monthlyReport.all,
    ],
  })
}

export function useUpdateJintanPartsStockOutRemarks() {
  return useMutationWithInvalidation({
    mutationFn: updateJintanPartsStockOutRemarks,
    invalidateQueries: [jintanKeys.partsStockOut.all],
  })
}
