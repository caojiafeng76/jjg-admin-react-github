import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'

import { queryConfig } from '@/config/queryClient'
import { useMutationWithInvalidation } from '@/hooks/useMutationWithInvalidation'
import {
  batchDeleteVillaLiftFinishingRecords,
  createVillaLiftFinishingBatch,
  deleteVillaLiftFinishingRecord,
  getProcessOperationsByModels,
  getVillaLiftFinishingRecords,
  updateVillaLiftFinishingRecord,
} from '@/services/apiVillaLiftFinishing'

export {
  ORDERS_FOR_SELECT_KEY,
  useVillaLiftOrdersForSelect,
} from '../CuttingProcess/useCuttingProcess'

export const FINISHING_RECORDS_KEY = 'villa-lift-finishing-records' as const

export function useFinishingRecords({
  page,
  pageSize,
  orderId,
}: {
  page: number
  pageSize: number
  orderId?: string
}) {
  return useQuery({
    queryKey: [FINISHING_RECORDS_KEY, page, pageSize, orderId],
    queryFn: () => getVillaLiftFinishingRecords({ page, pageSize, orderId }),
    placeholderData: keepPreviousData,
    ...queryConfig.list,
  })
}

export function useProcessOperationsByModels(models: string[]) {
  const normalizedModels = useMemo(
    () =>
      Array.from(
        new Set(models.map(item => item.trim()).filter(Boolean)),
      ).sort(),
    [models],
  )

  return useQuery({
    queryKey: ['process-operations-by-models', normalizedModels],
    queryFn: () => getProcessOperationsByModels(normalizedModels),
    enabled: normalizedModels.length > 0,
    ...queryConfig.detail,
  })
}

export function useCreateFinishingBatch() {
  return useMutationWithInvalidation({
    mutationFn: createVillaLiftFinishingBatch,
    invalidateQueries: [[FINISHING_RECORDS_KEY]],
  })
}

export function useUpdateFinishingRecord() {
  return useMutationWithInvalidation({
    mutationFn: updateVillaLiftFinishingRecord,
    invalidateQueries: [[FINISHING_RECORDS_KEY]],
  })
}

export function useDeleteFinishingRecord() {
  return useMutationWithInvalidation({
    mutationFn: deleteVillaLiftFinishingRecord,
    invalidateQueries: [[FINISHING_RECORDS_KEY]],
  })
}

export function useBatchDeleteFinishingRecords() {
  return useMutationWithInvalidation({
    mutationFn: batchDeleteVillaLiftFinishingRecords,
    invalidateQueries: [[FINISHING_RECORDS_KEY]],
  })
}
