import { keepPreviousData, useQuery } from '@tanstack/react-query'

import { queryConfig } from '@/config/queryClient'
import { useMutationWithInvalidation } from '@/hooks/useMutationWithInvalidation'
import {
  createPackagingStandardTime,
  deletePackagingStandardTime,
  getPackagingStandardTimeList,
  updatePackagingStandardTime,
} from '@/services/apiPackagingStandardTimes'

const PACKAGING_STANDARD_TIMES_KEY = 'packaging-standard-times' as const

export function usePackagingStandardTimeList({
  page,
  pageSize,
  searchParams,
}: {
  page: number
  pageSize: number
  searchParams: {
    keyword?: string
  }
}) {
  return useQuery({
    queryKey: [PACKAGING_STANDARD_TIMES_KEY, page, pageSize, searchParams],
    queryFn: () =>
      getPackagingStandardTimeList({
        page,
        pageSize,
        keyword: searchParams.keyword,
      }),
    placeholderData: keepPreviousData,
    ...queryConfig.list,
  })
}

export function useCreatePackagingStandardTime() {
  return useMutationWithInvalidation({
    mutationFn: createPackagingStandardTime,
    invalidateQueries: [[PACKAGING_STANDARD_TIMES_KEY]],
  })
}

export function useUpdatePackagingStandardTime() {
  return useMutationWithInvalidation({
    mutationFn: updatePackagingStandardTime,
    invalidateQueries: [[PACKAGING_STANDARD_TIMES_KEY]],
  })
}

export function useDeletePackagingStandardTime() {
  return useMutationWithInvalidation({
    mutationFn: deletePackagingStandardTime,
    invalidateQueries: [[PACKAGING_STANDARD_TIMES_KEY]],
  })
}

export { useSalesOrdersProjectNos as usePackagingSalesOrdersProjectNos } from '@/features/production-order/useSalesOrdersProjectNos'
