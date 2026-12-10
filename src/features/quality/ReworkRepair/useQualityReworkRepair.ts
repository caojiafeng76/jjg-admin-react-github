import type { QualityReworkRepairSearchParams } from '@/services/apiQualityReworkRepair'

import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { queryConfig } from '@/config/queryClient'
import { SALES_ORDER_PROJECT_NOS_KEY } from '@/features/production-order/useSalesOrdersProjectNos'
import { useMutationWithInvalidation } from '@/hooks/useMutationWithInvalidation'
import {
  createQualityReworkRepair,
  deleteQualityReworkRepair,
  getNextQualityReworkRepairDocumentNo,
  getQualityReworkRepairList,
  getQualityReworkRepairOrderOptions,

  updateQualityReworkRepair,
} from '@/services/apiQualityReworkRepair'

const QUALITY_REWORK_REPAIR_KEY = 'quality-rework-repair' as const

export function useQualityReworkRepairList({
  page,
  pageSize,
  searchParams,
}: {
  page: number
  pageSize: number
  searchParams: QualityReworkRepairSearchParams
}) {
  return useQuery({
    queryKey: [QUALITY_REWORK_REPAIR_KEY, page, pageSize, searchParams],
    queryFn: () =>
      getQualityReworkRepairList({
        page,
        pageSize,
        keyword: searchParams.keyword,
        reworkCategory: searchParams.reworkCategory,
        workflowStatus: searchParams.workflowStatus,
      }),
    placeholderData: keepPreviousData,
    ...queryConfig.list,
  })
}

export function useQualityReworkRepairOrderOptions(
  options?: boolean | { enabled?: boolean, keyword?: string },
) {
  const enabled = typeof options === 'boolean' ? options : (options?.enabled ?? true)
  const keyword
    = typeof options === 'boolean' ? '' : (options?.keyword?.trim() || '')

  return useQuery({
    queryKey: [...SALES_ORDER_PROJECT_NOS_KEY, 'quality-rework', keyword],
    queryFn: ({ signal }) =>
      getQualityReworkRepairOrderOptions({ keyword, signal }),
    enabled,
    placeholderData: keepPreviousData,
    // 订单项目号选项低变更，长 TTL 缓存；仅在弹窗开启时加载，常驻不轮询
    ...queryConfig.static,
  })
}

export function useNextQualityReworkRepairDocumentNo(enabled: boolean) {
  return useQuery({
    queryKey: [QUALITY_REWORK_REPAIR_KEY, 'next-document-no'],
    queryFn: getNextQualityReworkRepairDocumentNo,
    enabled,
    gcTime: 0,
    refetchOnMount: 'always',
    refetchOnReconnect: false,
    refetchOnWindowFocus: false,
    retry: false,
    staleTime: 0,
  })
}

export function useCreateQualityReworkRepair() {
  return useMutationWithInvalidation({
    mutationFn: createQualityReworkRepair,
    invalidateQueries: [[QUALITY_REWORK_REPAIR_KEY]],
  })
}

export function useUpdateQualityReworkRepair() {
  return useMutationWithInvalidation({
    mutationFn: updateQualityReworkRepair,
    invalidateQueries: [[QUALITY_REWORK_REPAIR_KEY]],
  })
}

export function useDeleteQualityReworkRepair() {
  return useMutationWithInvalidation({
    mutationFn: deleteQualityReworkRepair,
    invalidateQueries: [[QUALITY_REWORK_REPAIR_KEY]],
  })
}
