import type { JintanItemType } from '@/services/jintanItemType'
import type { JintanSearchFilters } from '@/services/jintanSearchFields'
import type { TableView } from '@/services/jintanTable'

import { useMutationWithInvalidation } from '@hooks/useMutationWithInvalidation'
import {
  createJintanMaterialsInventoryBatch,
  getJintanMaterialsInventoryList,
  getJintanMaterialsInventoryOptions,
  updateJintanMaterialsInventory,
} from '@services/apiJintanMaterialsInventory'
import { keepPreviousData, useQuery } from '@tanstack/react-query'

import { queryConfig } from '@/config/queryClient'
import { jintanKeys } from '../queryKeys'

export function useJintanMaterialsInventoryList({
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
    queryKey: jintanKeys.materialsInventory.list({
      page,
      pageSize,
      view,
      filters: searchParams.filters,
      itemType: searchParams.itemType,
    }),
    queryFn: ({ signal }) =>
      getJintanMaterialsInventoryList({ signal, page, pageSize, view, filters: searchParams.filters, itemType: searchParams.itemType }),
    placeholderData: keepPreviousData,
    throwOnError: false,
    ...queryConfig.list,
  })
}

export function useUpdateJintanMaterialsInventory() {
  return useMutationWithInvalidation({
    mutationFn: updateJintanMaterialsInventory,
    invalidateQueries: [jintanKeys.materialsInventory.all, jintanKeys.monthlyReport.all],
  })
}

export function useJintanMaterialsInventoryOptions(keyword?: string) {
  return useQuery({
    queryKey: jintanKeys.materialsInventory.options(keyword),
    queryFn: () => getJintanMaterialsInventoryOptions(keyword),
    placeholderData: keepPreviousData,
    ...queryConfig.list,
  })
}

export function useImportJintanMaterialsInventory() {
  return useMutationWithInvalidation({
    mutationFn: createJintanMaterialsInventoryBatch,
    invalidateQueries: [jintanKeys.materialsInventory.all, jintanKeys.monthlyReport.all],
  })
}
