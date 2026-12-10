import { useQuery } from '@tanstack/react-query'
import { queryConfig } from '@/config/queryClient'
import {
  getAllPermissions,
  getRolePermissionIds,
} from '@/services/apiPermissions'

export function useAllPermissions() {
  return useQuery({
    queryKey: ['permissions-all'],
    queryFn: getAllPermissions,
    ...queryConfig.static,
  })
}

export function useRolePermissionIds(role?: string | null) {
  const normalizedRole = role?.trim() || ''

  return useQuery({
    queryKey: ['role-permissions', normalizedRole],
    queryFn: () => getRolePermissionIds(normalizedRole),
    enabled: Boolean(normalizedRole),
    ...queryConfig.detail,
  })
}
