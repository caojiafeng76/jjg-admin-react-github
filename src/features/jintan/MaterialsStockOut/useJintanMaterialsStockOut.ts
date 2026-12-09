import type { JintanItemType } from '@/services/jintanItemType'
import type { JintanSearchFilters } from '@/services/jintanSearchFields'

import { useMutationWithInvalidation } from '@hooks/useMutationWithInvalidation'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { queryConfig } from '@/config/queryClient'
import {
  createJintanMaterialsStockOut,
  deleteJintanMaterialsStockOut,
  getJintanMaterialsStockOutList,
  updateJintanMaterialsStockOutRemarks,
} from '@/services/apiJintanMaterialsStockOut'
import { jintanKeys } from '../queryKeys'

export function useJintanMaterialsStockOutList({
  page,
  pageSize,
  filters,
  itemType,
}: {
  page: number
  pageSize: number
  filters?: JintanSearchFilters
  itemType?: JintanItemType
}) {
  return useQuery({
    queryKey: jintanKeys.materialsStockOut.list({
      page,
      pageSize,
      filters,
      itemType,
    }),
    queryFn: ({ signal }) =>
      getJintanMaterialsStockOutList({ page, pageSize, filters, itemType, signal }),
    placeholderData: keepPreviousData,
    throwOnError: false,
    ...queryConfig.list,
  })
}

export function useCreateJintanMaterialsStockOut() {
  return useMutationWithInvalidation({
    mutationFn: createJintanMaterialsStockOut,
    invalidateQueries: [
      jintanKeys.materialsStockOut.all,
      jintanKeys.materialsInventory.all,
      jintanKeys.monthlyReport.all,
    ],
  })
}

export function useDeleteJintanMaterialsStockOut() {
  return useMutationWithInvalidation({
    mutationFn: deleteJintanMaterialsStockOut,
    invalidateQueries: [
      jintanKeys.materialsStockOut.all,
      jintanKeys.materialsInventory.all,
      jintanKeys.monthlyReport.all,
    ],
  })
}

export function useUpdateJintanMaterialsStockOutRemarks() {
  return useMutationWithInvalidation({
    mutationFn: updateJintanMaterialsStockOutRemarks,
    invalidateQueries: [jintanKeys.materialsStockOut.all],
  })
}
