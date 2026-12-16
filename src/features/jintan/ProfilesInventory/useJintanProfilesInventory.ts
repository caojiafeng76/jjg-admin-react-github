import type { JintanItemType } from '@/services/jintanItemType'
import type { JintanSearchFilters } from '@/services/jintanSearchFields'
import type { TableView } from '@/services/jintanTable'

import { useMutationWithInvalidation } from '@hooks/useMutationWithInvalidation'
import {
  createJintanProfilesInventoryBatch,
  getJintanProfilesInventoryList,
  getJintanProfilesInventoryOptions,
  updateJintanProfilesInventory,
} from '@services/apiJintanProfilesInventory'
import { keepPreviousData, useQuery } from '@tanstack/react-query'

import { queryConfig } from '@/config/queryClient'
import { jintanKeys } from '../queryKeys'

export function useJintanProfilesInventoryList({
  page,
  pageSize,
  view,
  searchParams,
}: {
  page: number
  pageSize: number
  view?: TableView
  searchParams: {
    filters?: JintanSearchFilters
    itemType?: JintanItemType
  }
}) {
  return useQuery({
    queryKey: jintanKeys.profilesInventory.list({
      page,
      pageSize,
      view,
      filters: searchParams.filters,
      itemType: searchParams.itemType,
    }),
    queryFn: ({ signal }) =>
      getJintanProfilesInventoryList({ signal, page, pageSize, view, filters: searchParams.filters, itemType: searchParams.itemType }),
    placeholderData: keepPreviousData,
    throwOnError: false,
    ...queryConfig.list,
  })
}

export function useUpdateJintanProfilesInventory() {
  return useMutationWithInvalidation({
    mutationFn: updateJintanProfilesInventory,
    invalidateQueries: [jintanKeys.profilesInventory.all, jintanKeys.monthlyReport.all],
  })
}

export function useJintanProfilesInventoryOptions(keyword?: string) {
  return useQuery({
    queryKey: jintanKeys.profilesInventory.options(keyword),
    queryFn: () => getJintanProfilesInventoryOptions(keyword),
    placeholderData: keepPreviousData,
    ...queryConfig.list,
  })
}

export function useImportJintanProfilesInventory() {
  return useMutationWithInvalidation({
    mutationFn: createJintanProfilesInventoryBatch,
    invalidateQueries: [jintanKeys.profilesInventory.all, jintanKeys.monthlyReport.all],
  })
}
