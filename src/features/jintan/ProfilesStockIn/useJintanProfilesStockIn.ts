import type { JintanItemType } from '@/services/jintanItemType'
import type { JintanSearchFilters } from '@/services/jintanSearchFields'
import type { TableView } from '@/services/jintanTable'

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
    queryKey: jintanKeys.profilesStockIn.list({
      page,
      pageSize,
      view,
      filters,
      itemType,
    }),
    queryFn: ({ signal }) =>
      getJintanProfilesStockInList({ page, pageSize, view, filters, itemType, signal }),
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
