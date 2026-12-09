import { keepPreviousData, useQuery } from '@tanstack/react-query'

import { queryConfig } from '@/config/queryClient'
import { useMutationWithInvalidation } from '@/hooks/useMutationWithInvalidation'
import {
  createJobBaseSetting,
  deleteJobBaseSettings,
  getJobBaseSettings,
  updateJobBaseSetting,
} from '@/services/apiJobBaseSettings'

const JOB_BASE_SETTINGS_KEY = 'job-base-settings' as const
const EMPLOYEES_KEY = 'employees' as const
const STANDARD_TIMES_KEY = 'standard-times' as const
const PROCESS_STANDARDS_KEY = 'process-standards' as const

const JOB_BASE_SETTING_INVALIDATE_QUERIES = [
  [JOB_BASE_SETTINGS_KEY],
  [EMPLOYEES_KEY],
  [STANDARD_TIMES_KEY],
  [PROCESS_STANDARDS_KEY, 'job-rows'],
  [PROCESS_STANDARDS_KEY, 'operations'],
  [PROCESS_STANDARDS_KEY, 'standard-seconds'],
]

export function useJobBaseSettingsList({
  page,
  pageSize,
  searchParams,
}: {
  page: number
  pageSize: number
  searchParams: {
    jobName?: string
  }
}) {
  return useQuery({
    queryKey: [JOB_BASE_SETTINGS_KEY, page, pageSize, searchParams],
    queryFn: () => getJobBaseSettings({ page, pageSize, ...searchParams }),
    placeholderData: keepPreviousData,
    ...queryConfig.list,
  })
}

export function useCreateJobBaseSetting() {
  return useMutationWithInvalidation({
    mutationFn: createJobBaseSetting,
    invalidateQueries: JOB_BASE_SETTING_INVALIDATE_QUERIES,
  })
}

export function useUpdateJobBaseSetting() {
  return useMutationWithInvalidation({
    mutationFn: updateJobBaseSetting,
    invalidateQueries: JOB_BASE_SETTING_INVALIDATE_QUERIES,
  })
}

export function useDeleteJobBaseSettings() {
  return useMutationWithInvalidation({
    mutationFn: deleteJobBaseSettings,
    invalidateQueries: JOB_BASE_SETTING_INVALIDATE_QUERIES,
  })
}
