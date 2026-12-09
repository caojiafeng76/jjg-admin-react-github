import type { ReactNode } from 'react'
import type { PermissionMap } from '@/types/permission'
import { useQuery } from '@tanstack/react-query'
import { useCallback, useMemo } from 'react'

import { queryConfig } from '@/config/queryClient'
import { getMyPermissions } from '@/services/apiPermissions'
import { useAuth } from './useAuth'
import { PermissionContext } from './usePermissionContext'

const EMPTY_PERMISSIONS: PermissionMap = {}

export function PermissionProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const enabled = Boolean(user)

  // 只依赖 user 是否就绪（RPC 仅使用 JWT auth.uid()），可与员工档案查询并行发起
  const { data: permissions = EMPTY_PERMISSIONS, isPending } = useQuery({
    queryKey: ['my-permissions', user?.id ?? null],
    queryFn: getMyPermissions,
    enabled,
    ...queryConfig.detail,
  })

  const isLoading = enabled && isPending

  const can = useCallback(
    (key: string) => permissions[key] === true,
    [permissions],
  )

  const canAll = useCallback(
    (keys: string[]) => keys.every(k => permissions[k] === true),
    [permissions],
  )

  const value = useMemo(
    () => ({ permissions, isLoading, can, canAll }),
    [permissions, isLoading, can, canAll],
  )

  return (
    <PermissionContext value={value}>
      {children}
    </PermissionContext>
  )
}
