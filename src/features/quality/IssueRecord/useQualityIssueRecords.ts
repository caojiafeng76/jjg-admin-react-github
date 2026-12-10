import type { QualityIssueRecordSearchParams } from '@/services/apiQualityIssueRecords'

import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { queryConfig } from '@/config/queryClient'
import { SALES_ORDER_PROJECT_NOS_KEY } from '@/features/production-order/useSalesOrdersProjectNos'
import { useMutationWithInvalidation } from '@/hooks/useMutationWithInvalidation'
import {
  createQualityIssueRecord,
  deleteQualityIssueRecords,
  getQualityIssueRecordById,
  getQualityIssueRecordList,
  getQualityIssueRecordOrderOptions,

  updateQualityIssueRecord,
  updateQualityIssueRecordAuditStatus,
} from '@/services/apiQualityIssueRecords'

const QUALITY_ISSUE_RECORDS_KEY = 'quality-issue-records' as const

export function useQualityIssueRecordList({
  page,
  pageSize,
  searchParams,
}: {
  page: number
  pageSize: number
  searchParams: QualityIssueRecordSearchParams
}) {
  return useQuery({
    queryKey: [QUALITY_ISSUE_RECORDS_KEY, page, pageSize, searchParams],
    queryFn: () =>
      getQualityIssueRecordList({
        page,
        pageSize,
        ...searchParams,
      }),
    placeholderData: keepPreviousData,
    ...queryConfig.list,
  })
}

export function useQualityIssueRecord(id: string | undefined) {
  return useQuery({
    queryKey: [QUALITY_ISSUE_RECORDS_KEY, id],
    queryFn: () => getQualityIssueRecordById(id!),
    enabled: !!id,
    ...queryConfig.detail,
  })
}

export function useQualityIssueRecordOrderOptions(
  options?: boolean | { enabled?: boolean, keyword?: string },
) {
  const enabled = typeof options === 'boolean' ? options : (options?.enabled ?? true)
  const keyword
    = typeof options === 'boolean' ? '' : (options?.keyword?.trim() || '')

  return useQuery({
    queryKey: [...SALES_ORDER_PROJECT_NOS_KEY, 'quality-issue', keyword],
    queryFn: ({ signal }) =>
      getQualityIssueRecordOrderOptions({ keyword, signal }),
    enabled,
    placeholderData: keepPreviousData,
    // 订单项目号选项低变更，长 TTL 缓存；仅在弹窗开启时加载，常驻不轮询
    ...queryConfig.static,
  })
}

export function useCreateQualityIssueRecord() {
  return useMutationWithInvalidation({
    mutationFn: createQualityIssueRecord,
    invalidateQueries: [[QUALITY_ISSUE_RECORDS_KEY]],
  })
}

export function useUpdateQualityIssueRecord() {
  return useMutationWithInvalidation({
    mutationFn: updateQualityIssueRecord,
    invalidateQueries: [[QUALITY_ISSUE_RECORDS_KEY]],
  })
}

export function useUpdateQualityIssueRecordAuditStatus() {
  return useMutationWithInvalidation({
    mutationFn: updateQualityIssueRecordAuditStatus,
    invalidateQueries: [[QUALITY_ISSUE_RECORDS_KEY]],
  })
}

export function useDeleteQualityIssueRecords() {
  return useMutationWithInvalidation({
    mutationFn: deleteQualityIssueRecords,
    invalidateQueries: [[QUALITY_ISSUE_RECORDS_KEY]],
  })
}
