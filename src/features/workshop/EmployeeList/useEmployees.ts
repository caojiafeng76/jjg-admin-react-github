import { keepPreviousData, useQuery } from '@tanstack/react-query'

import { queryConfig } from '@/config/queryClient'
import { useMutationWithInvalidation } from '@/hooks/useMutationWithInvalidation'
import {
  createEmployee,
  createEmployeeAuthAccount,
  deleteEmployees,
  getAllEmployees,
  getEmployeeAuthEmail,
  getEmployees,
  rebindEmployeeAuthAccount,
  resetEmployeeAuthPassword,
  unbindEmployeeAuthAccount,
  updateEmployee,
} from '@/services/apiEmployees'
import { getJobBaseSettingOptions } from '@/services/apiJobBaseSettings'

const EMPLOYEES_KEY = 'employees' as const
const JOB_BASE_SETTINGS_KEY = 'job-base-settings' as const

export function useEmployeesList({
  page,
  pageSize,
  searchParams,
}: {
  page: number
  pageSize: number
  searchParams: {
    name?: string
    role?: string
    is_active?: boolean
  }
}) {
  return useQuery({
    queryKey: [EMPLOYEES_KEY, page, pageSize, searchParams],
    queryFn: ({ signal }) =>
      getEmployees({ page, pageSize, ...searchParams, signal }),
    placeholderData: keepPreviousData,
    ...queryConfig.list,
  })
}

export function useAllEmployees(enabled = true) {
  return useQuery({
    queryKey: [EMPLOYEES_KEY, 'all'],
    queryFn: ({ signal }) => getAllEmployees(signal),
    enabled,
    ...queryConfig.detail,
  })
}

export function useEmployeeJobBaseSettingOptions(enabled = true) {
  return useQuery({
    queryKey: [JOB_BASE_SETTINGS_KEY, 'options'],
    queryFn: getJobBaseSettingOptions,
    enabled,
    ...queryConfig.detail,
  })
}

export function useEmployeeAuthEmail(employeeId?: string, enabled = true) {
  return useQuery({
    queryKey: [EMPLOYEES_KEY, 'auth-email', employeeId],
    queryFn: () => getEmployeeAuthEmail(employeeId as string),
    enabled: enabled && !!employeeId,
    retry: false,
    throwOnError: false,
    ...queryConfig.detail,
  })
}

export function useCreateEmployee() {
  return useMutationWithInvalidation({
    mutationFn: createEmployee,
    invalidateQueries: [[EMPLOYEES_KEY]],
  })
}

export function useUpdateEmployee() {
  return useMutationWithInvalidation({
    mutationFn: updateEmployee,
    invalidateQueries: [[EMPLOYEES_KEY]],
  })
}

export function useDeleteEmployees() {
  return useMutationWithInvalidation({
    mutationFn: deleteEmployees,
    invalidateQueries: [[EMPLOYEES_KEY]],
  })
}

export function useCreateEmployeeAuthAccount() {
  return useMutationWithInvalidation({
    mutationFn: createEmployeeAuthAccount,
    invalidateQueries: [[EMPLOYEES_KEY]],
  })
}

export function useResetEmployeeAuthPassword() {
  return useMutationWithInvalidation({
    mutationFn: resetEmployeeAuthPassword,
    invalidateQueries: [[EMPLOYEES_KEY]],
  })
}

export function useUnbindEmployeeAuthAccount() {
  return useMutationWithInvalidation({
    mutationFn: unbindEmployeeAuthAccount,
    invalidateQueries: [[EMPLOYEES_KEY]],
  })
}

export function useRebindEmployeeAuthAccount() {
  return useMutationWithInvalidation({
    mutationFn: rebindEmployeeAuthAccount,
    invalidateQueries: [[EMPLOYEES_KEY]],
  })
}
