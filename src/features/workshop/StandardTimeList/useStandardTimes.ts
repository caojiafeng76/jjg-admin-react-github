import type { ProcessStandardRecordType } from '@/services/apiStandardTimes'

import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { queryConfig } from '@/config/queryClient'
import { useMutationWithInvalidation } from '@/hooks/useMutationWithInvalidation'
import { getJobBaseSettingOptions } from '@/services/apiJobBaseSettings'
import { getMachineEquipmentMaintenanceOptions } from '@/services/apiMachineEquipmentMaintenances'
import {
  getProcessStandardImagePreviewUrls,
  uploadProcessStandardImage,
} from '@/services/apiProcessStandardImages'
import {
  createStandardTime,
  deleteStandardTimes,
  getStandardTimes,

  updateStandardTime,
  updateStandardTimesLastProcess,
} from '@/services/apiStandardTimes'

const STANDARD_TIMES_KEY = 'standard-times' as const
const JOB_BASE_SETTINGS_KEY = 'job-base-settings' as const
const MACHINE_EQUIPMENT_MAINTENANCES_KEY
  = 'machine-equipment-maintenances' as const
const PROCESS_STANDARDS_KEY = 'process-standards' as const
const PRODUCTION_ORDERS_KEY = 'production-orders' as const
const PRODUCTION_ORDER_ITEMS_KEY = 'production-order-items' as const

export function useStandardTimesList({
  page,
  pageSize,
  searchParams,
}: {
  page: number
  pageSize: number
  searchParams: {
    operation?: string
    model?: string
    partNo?: string
    unmatchedOnly?: boolean
    partNoOnly?: boolean
    updatedStartDate?: string
    updatedEndDate?: string
    recordType?: ProcessStandardRecordType
  }
}) {
  return useQuery({
    queryKey: [STANDARD_TIMES_KEY, page, pageSize, searchParams],
    queryFn: ({ signal }) =>
      getStandardTimes({ page, pageSize, ...searchParams, signal }),
    placeholderData: keepPreviousData,
    ...queryConfig.list,
  })
}

export function useCreateStandardTime() {
  return useMutationWithInvalidation({
    mutationFn: createStandardTime,
    invalidateQueries: [[STANDARD_TIMES_KEY], [PROCESS_STANDARDS_KEY]],
  })
}

export function useJobBaseSettingOptions() {
  return useQuery({
    queryKey: [JOB_BASE_SETTINGS_KEY, 'options'],
    queryFn: getJobBaseSettingOptions,
    ...queryConfig.detail,
  })
}

export function useMachineEquipmentMaintenanceOptions() {
  return useQuery({
    queryKey: [MACHINE_EQUIPMENT_MAINTENANCES_KEY, 'options'],
    queryFn: getMachineEquipmentMaintenanceOptions,
    ...queryConfig.detail,
  })
}

export function useUpdateStandardTime() {
  return useMutationWithInvalidation({
    mutationFn: updateStandardTime,
    invalidateQueries: [
      [STANDARD_TIMES_KEY],
      [PROCESS_STANDARDS_KEY],
      [PRODUCTION_ORDERS_KEY],
      [PRODUCTION_ORDER_ITEMS_KEY],
    ],
  })
}

export function useUpdateStandardTimesLastProcess() {
  return useMutationWithInvalidation({
    mutationFn: updateStandardTimesLastProcess,
    invalidateQueries: [
      [STANDARD_TIMES_KEY],
      [PROCESS_STANDARDS_KEY],
      [PRODUCTION_ORDERS_KEY],
      [PRODUCTION_ORDER_ITEMS_KEY],
    ],
  })
}

export function useDeleteStandardTimes() {
  return useMutationWithInvalidation({
    mutationFn: deleteStandardTimes,
    invalidateQueries: [[STANDARD_TIMES_KEY], [PROCESS_STANDARDS_KEY]],
  })
}

export { useSalesOrdersProjectNos } from '@/features/production-order/useSalesOrdersProjectNos'

export function useProcessStandardImagePreviewUrls(
  filePaths: readonly (string | null | undefined)[],
) {
  const uniqueSortedPaths = useMemo(
    () =>
      Array.from(
        new Set(filePaths.map(path => path?.trim() ?? '').filter(Boolean)),
      ).sort(),
    [filePaths],
  )

  return useQuery({
    queryKey: [
      PROCESS_STANDARDS_KEY,
      'image-preview-urls',
      uniqueSortedPaths,
    ],
    queryFn: () => getProcessStandardImagePreviewUrls(uniqueSortedPaths),
    enabled: uniqueSortedPaths.length > 0,
    staleTime: 4 * 60_000,
    gcTime: 10 * 60_000,
    placeholderData: keepPreviousData,
  })
}

export function useUploadProcessStandardImage() {
  return useMutationWithInvalidation({
    mutationFn: uploadProcessStandardImage,
    invalidateQueries: [[STANDARD_TIMES_KEY]],
  })
}
