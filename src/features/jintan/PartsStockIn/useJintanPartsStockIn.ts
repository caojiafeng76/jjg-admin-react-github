import type { JintanItemType } from '@/services/jintanItemType'
import type { JintanPartCategory } from '@/services/jintanPartCategory'
import type { JintanSearchFilters } from '@/services/jintanSearchFields'
import type { TableView } from '@/services/jintanTable'

import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { queryConfig } from '@/config/queryClient'
import { useMutationWithInvalidation } from '@/hooks/useMutationWithInvalidation'
import {
  createJintanPartsStockIn,
  deleteJintanPartsStockIn,
  getJintanPartsStockInList,
  updateJintanPartsStockInRemarks,
} from '@/services/apiJintanPartsStockIn'
import { jintanKeys } from '../queryKeys'

export function useJintanPartsStockInList({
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
    queryKey: jintanKeys.partsStockIn.list({
      page,
      pageSize,
      view,
      filters,
      partCategory,
      itemType,
    }),
    queryFn: ({ signal }) =>
      getJintanPartsStockInList({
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

export function useCreateJintanPartsStockIn() {
  return useMutationWithInvalidation({
    mutationFn: createJintanPartsStockIn,
    invalidateQueries: [
      jintanKeys.partsStockIn.all,
      jintanKeys.partsInventory.all,
      jintanKeys.monthlyReport.all,
    ],
  })
}

export function useDeleteJintanPartsStockIn() {
  return useMutationWithInvalidation({
    mutationFn: deleteJintanPartsStockIn,
    invalidateQueries: [
      jintanKeys.partsStockIn.all,
      jintanKeys.partsInventory.all,
      jintanKeys.monthlyReport.all,
    ],
  })
}

export function useUpdateJintanPartsStockInRemarks() {
  return useMutationWithInvalidation({
    mutationFn: updateJintanPartsStockInRemarks,
    invalidateQueries: [jintanKeys.partsStockIn.all],
  })
}
