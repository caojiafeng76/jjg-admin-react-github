import type { JintanItemType } from '@/services/jintanItemType'
import type { JintanSearchFilters } from '@/services/jintanSearchFields'
import type { TableView } from '@/services/jintanTable'

import { useMutationWithInvalidation } from '@hooks/useMutationWithInvalidation'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { queryConfig } from '@/config/queryClient'
import {
  createJintanMaterialsStockIn,
  deleteJintanMaterialsStockIn,
  getJintanMaterialsStockInList,
  updateJintanMaterialsStockInRemarks,
} from '@/services/apiJintanMaterialsStockIn'
import { jintanKeys } from '../queryKeys'

export function useJintanMaterialsStockInList({
  page,
  pageSize,
  view,
  filters,
  itemType,
}: {
  page: number
  pageSize: number
  view?: TableView
  filters?: JintanSearchFilters
  itemType?: JintanItemType
}) {
  return useQuery({
    queryKey: jintanKeys.materialsStockIn.list({
      page,
      pageSize,
      view,
      filters,
      itemType,
    }),
    queryFn: ({ signal }) =>
      getJintanMaterialsStockInList({ page, pageSize, view, filters, itemType, signal }),
    placeholderData: keepPreviousData,
    throwOnError: false,
    ...queryConfig.list,
  })
}

export function useCreateJintanMaterialsStockIn() {
  return useMutationWithInvalidation({
    mutationFn: createJintanMaterialsStockIn,
    invalidateQueries: [
      jintanKeys.materialsStockIn.all,
      jintanKeys.materialsInventory.all,
      jintanKeys.monthlyReport.all,
    ],
  })
}

export function useDeleteJintanMaterialsStockIn() {
  return useMutationWithInvalidation({
    mutationFn: deleteJintanMaterialsStockIn,
    invalidateQueries: [
      jintanKeys.materialsStockIn.all,
      jintanKeys.materialsInventory.all,
      jintanKeys.monthlyReport.all,
    ],
  })
}

export function useUpdateJintanMaterialsStockInRemarks() {
  return useMutationWithInvalidation({
    mutationFn: updateJintanMaterialsStockInRemarks,
    invalidateQueries: [jintanKeys.materialsStockIn.all],
  })
}
