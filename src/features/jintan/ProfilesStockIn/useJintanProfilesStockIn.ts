import type { JintanItemType } from '@/services/jintanItemType'
import type { JintanSearchFilters } from '@/services/jintanSearchFields'

import { useMutationWithInvalidation } from '@hooks/useMutationWithInvalidation'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { queryConfig } from '@/config/queryClient'
import {
  createJintanProfilesStockIn,
  deleteJintanProfilesStockIn,
  getJintanProfilesStockInList,
  updateJintanProfilesStockInRemarks,
} from '@/services/apiJintanProfilesStockIn'
import { jintanKeys } from '../queryKeys'

export function useJintanProfilesStockInList({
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
    queryKey: jintanKeys.profilesStockIn.list({
      page,
      pageSize,
      filters,
      itemType,
    }),
    queryFn: ({ signal }) =>
      getJintanProfilesStockInList({ page, pageSize, filters, itemType, signal }),
    placeholderData: keepPreviousData,
    throwOnError: false,
    ...queryConfig.list,
  })
}

export function useCreateJintanProfilesStockIn() {
  return useMutationWithInvalidation({
    mutationFn: createJintanProfilesStockIn,
    invalidateQueries: [
      jintanKeys.profilesStockIn.all,
      jintanKeys.profilesInventory.all,
      jintanKeys.monthlyReport.all,
    ],
  })
}

export function useDeleteJintanProfilesStockIn() {
  return useMutationWithInvalidation({
    mutationFn: deleteJintanProfilesStockIn,
    invalidateQueries: [
      jintanKeys.profilesStockIn.all,
      jintanKeys.profilesInventory.all,
      jintanKeys.monthlyReport.all,
    ],
  })
}

export function useUpdateJintanProfilesStockInRemarks() {
  return useMutationWithInvalidation({
    mutationFn: updateJintanProfilesStockInRemarks,
    invalidateQueries: [jintanKeys.profilesStockIn.all],
  })
}
