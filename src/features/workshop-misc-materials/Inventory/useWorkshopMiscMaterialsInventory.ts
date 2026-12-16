import type { WorkshopMiscMaterialsInventory } from '@/services/apiWorkshopMiscMaterialsInventory'
import type { WorkshopMiscMaterialsSearchFilters } from '@/services/workshopMiscMaterialsSearchFields'
import { useMutationWithInvalidation } from '@hooks/useMutationWithInvalidation'
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'

import { queryConfig } from '@/config/queryClient'
import { ORDER_STATUS_DASHBOARD_KEY } from '@/features/workshop/OrderStatusDashboard/queryKeys'
import {
  getWorkshopMiscMaterialsInventoryList,
  getWorkshopMiscMaterialsInventoryOptions,
  updateWorkshopMiscMaterialsInventory,
  updateWorkshopMiscMaterialsInventoryBatch,
} from '@/services/apiWorkshopMiscMaterialsInventory'
import { getWorkshopMiscMaterialsAdjustmentList } from '@/services/apiWorkshopMiscMaterialsReport'
import { assignWorkshopStockToOrder, getWorkshopStockTargets } from '@/services/apiWorkshopOrderStock'
import { workshopMiscMaterialsKeys } from '../queryKeys'

/** 直接改数会写调整流水并影响月报 */
const INVENTORY_INVALIDATION = [
  workshopMiscMaterialsKeys.inventory.all,
  workshopMiscMaterialsKeys.monthlyReport.all,
]

const ASSIGNMENT_INVALIDATION = [
  ...INVENTORY_INVALIDATION,
  workshopMiscMaterialsKeys.stockOut.all,
  [ORDER_STATUS_DASHBOARD_KEY],
]

export function useWorkshopMiscMaterialsInventoryList({
  page,
  pageSize,
  filters,
  keyword,
}: {
  page: number
  pageSize: number
  filters?: WorkshopMiscMaterialsSearchFilters
  keyword?: string
}) {
  return useQuery({
    queryKey: workshopMiscMaterialsKeys.inventory.list({
      page,
      pageSize,
      filters,
      keyword,
    }),
    queryFn: () =>
      getWorkshopMiscMaterialsInventoryList({ page, pageSize, filters, keyword }),
    placeholderData: keepPreviousData,
    throwOnError: false,
    ...queryConfig.list,
  })
}

export function useUpdateWorkshopMiscMaterialsInventory() {
  return useMutationWithInvalidation({
    mutationFn: updateWorkshopMiscMaterialsInventory,
    invalidateQueries: INVENTORY_INVALIDATION,
  })
}

export function useWorkshopStockTargets(inventory: WorkshopMiscMaterialsInventory) {
  return useQuery({
    ...queryConfig.list,
    queryKey: workshopMiscMaterialsKeys.stockTargets(inventory.id, inventory.updated_at),
    queryFn: ({ signal }) => getWorkshopStockTargets(inventory, signal),
    staleTime: 0,
    // 库存版本已过期时必须先刷新列表，不能用同一个版本反复匹配。
    retry: false,
    throwOnError: false,
  })
}

export function useAssignWorkshopStockToOrder() {
  const queryClient = useQueryClient()
  return useMutationWithInvalidation({
    mutationFn: assignWorkshopStockToOrder,
    mutationOptions: { retry: false },
    invalidateQueries: ASSIGNMENT_INVALIDATION,
    onError: () => {
      // 回执丢失时出库可能已完成，也要刷新相关记录供核对。
      for (const queryKey of ASSIGNMENT_INVALIDATION)
        void queryClient.invalidateQueries({ queryKey })
    },
  })
}

export function useImportWorkshopMiscMaterialsInventory() {
  return useMutationWithInvalidation({
    mutationFn: updateWorkshopMiscMaterialsInventoryBatch,
    invalidateQueries: INVENTORY_INVALIDATION,
  })
}

export function useWorkshopMiscMaterialsInventoryOptions(keyword?: string) {
  return useQuery({
    queryKey: workshopMiscMaterialsKeys.inventory.options(keyword),
    queryFn: () => getWorkshopMiscMaterialsInventoryOptions(keyword),
    placeholderData: keepPreviousData,
    ...queryConfig.list,
  })
}

export const WORKSHOP_MISC_MATERIALS_DETAIL_RECORDS_PAGE_SIZE = 10

export function useWorkshopMiscMaterialsAdjustments({
  inventoryId,
  page,
  pageSize = WORKSHOP_MISC_MATERIALS_DETAIL_RECORDS_PAGE_SIZE,
}: {
  inventoryId?: string
  page: number
  pageSize?: number
}) {
  return useQuery({
    queryKey: workshopMiscMaterialsKeys.inventory.adjustments({
      inventoryId: inventoryId ?? '',
      page,
      pageSize,
    }),
    queryFn: ({ signal }) =>
      getWorkshopMiscMaterialsAdjustmentList({
        inventoryId: inventoryId as string,
        page,
        pageSize,
        signal,
      }),
    enabled: Boolean(inventoryId),
    placeholderData: keepPreviousData,
    throwOnError: false,
    ...queryConfig.list,
  })
}
