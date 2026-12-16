import type { JintanPartsStockStatus } from '@services/apiJintanPartsInventory'
import type { JintanItemType } from '@/services/jintanItemType'
import type { JintanPartCategory } from '@/services/jintanPartCategory'
import type { JintanSearchFilters } from '@/services/jintanSearchFields'
import type { TableView } from '@/services/jintanTable'

import { useMutationWithInvalidation } from '@hooks/useMutationWithInvalidation'
import {
  createJintanPartsInventoryBatch,
  getJintanPartsInventoryList,
  getJintanPartsInventoryOptions,
  getJintanPartsInventoryStatusSummary,
  getPublicJintanPartsInventoryOptions,

  updateJintanPartsInventory,
} from '@services/apiJintanPartsInventory'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { queryConfig } from '@/config/queryClient'

import { jintanKeys } from '../queryKeys'

export function useJintanPartsInventoryList({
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
    status?: JintanPartsStockStatus
    partCategory?: JintanPartCategory
    itemType?: JintanItemType
  }
}) {
  return useQuery({
    queryKey: jintanKeys.partsInventory.list({
      page,
      pageSize,
      view,
      filters: searchParams.filters,
      status: searchParams.status,
      partCategory: searchParams.partCategory,
      itemType: searchParams.itemType,
    }),
    queryFn: ({ signal }) =>
      getJintanPartsInventoryList({ signal, page, pageSize, view, filters: searchParams.filters, status: searchParams.status, partCategory: searchParams.partCategory, itemType: searchParams.itemType }),
    placeholderData: keepPreviousData,
    throwOnError: false,
    ...queryConfig.list,
  })
}

export function useJintanPartsInventorySummary(
  filters?: JintanSearchFilters,
  itemType?: JintanItemType,
  partCategory?: JintanPartCategory,
  columnFilters?: TableView['filters'],
) {
  return useQuery({
    queryKey: jintanKeys.partsInventory.summary(filters, itemType, partCategory, columnFilters),
    queryFn: () => getJintanPartsInventoryStatusSummary(filters, itemType, partCategory, columnFilters),
    placeholderData: keepPreviousData,
    throwOnError: false,
    ...queryConfig.list,
  })
}

export function useUpdateJintanPartsInventory() {
  return useMutationWithInvalidation({
    mutationFn: updateJintanPartsInventory,
    invalidateQueries: [jintanKeys.partsInventory.all, jintanKeys.monthlyReport.all],
  })
}

export function useJintanPartsInventoryOptions(keyword?: string) {
  return useQuery({
    queryKey: jintanKeys.partsInventory.options(keyword),
    queryFn: () => getJintanPartsInventoryOptions(keyword),
    placeholderData: keepPreviousData,
    ...queryConfig.list,
  })
}

export function usePublicJintanPartsInventoryOptions(keyword?: string) {
  return useQuery({
    queryKey: jintanKeys.partsInventory.publicOptions(keyword),
    queryFn: ({ signal }) =>
      getPublicJintanPartsInventoryOptions(keyword, signal),
    placeholderData: keepPreviousData,
    ...queryConfig.list,
  })
}

export function useImportJintanPartsInventory() {
  return useMutationWithInvalidation({
    mutationFn: createJintanPartsInventoryBatch,
    invalidateQueries: [jintanKeys.partsInventory.all, jintanKeys.monthlyReport.all],
  })
}
