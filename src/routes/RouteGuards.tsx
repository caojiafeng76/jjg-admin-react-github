import type { ReactNode } from 'react'
import type { AppRole } from '@/config/access'
import Loading from '@ui/Loading'

import { lazy, Suspense } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { getDefaultHomeByRole } from '@/config/access'
import { useAuth, usePermissionContext } from '@/contexts'

import { deriveDefaultHome } from './pageHome'

const PageForbidden = lazy(() => import('@ui/PageForbidden'))

function buildLoginRedirectPath(targetPath: string) {
  return `/login?redirect=${encodeURIComponent(targetPath)}`
}

export function ProtectedRoute({ element }: { element: ReactNode }) {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) {
    return <Loading />
  }

  if (!user) {
    return (
      <Navigate
        to={buildLoginRedirectPath(
          `${location.pathname}${location.search}${location.hash}`,
        )}
        replace
      />
    )
  }

  return <>{element}</>
}

export function RoleProtectedRoute({
  element,
  allow,
}: {
  element: ReactNode
  allow: AppRole[]
}) {
  const { user, loading, role, employeeProfile } = useAuth()
  const location = useLocation()

  if (loading) {
    return <Loading />
  }

  if (!user) {
    return (
      <Navigate
        to={buildLoginRedirectPath(
          `${location.pathname}${location.search}${location.hash}`,
        )}
        replace
      />
    )
  }

  if (!employeeProfile || employeeProfile.is_active === false || !role) {
    return <Navigate to="/access-denied" replace />
  }

  if (!allow.includes(role)) {
    return <Navigate to={getDefaultHomeByRole(role)} replace />
  }

  return <>{element}</>
}

export function RoleHomeRedirect() {
  const { user, loading, role, employeeProfile } = useAuth()
  const { permissions, isLoading: permLoading } = usePermissionContext()

  if (loading || permLoading) {
    return <Loading />
  }

  if (!user) {
    return <Navigate to="/login" replace />
  }

  if (!employeeProfile || employeeProfile.is_active === false || !role) {
    return <Navigate to="/access-denied" replace />
  }

  return <Navigate replace to={deriveDefaultHome(role, permissions)} />
}

/**
 * 基于 `page:*` 权限的路由守卫（权限系统版）。
 * auth 或权限加载中时显示 Loading；仅在权限就绪后才判定是否可访问。
 * 账号无档案/停用时重定向到 /access-denied；
 * 仅当前页面无权限时在布局内渲染 403（菜单与其他标签页保持可用）。
 */
export function PermissionProtectedRoute({
  element,
  permissionKey,
}: {
  element: ReactNode
  permissionKey: string
}) {
  const { user, loading: authLoading, role, employeeProfile } = useAuth()
  const { can, isLoading: permLoading } = usePermissionContext()
  const location = useLocation()

  if (authLoading || permLoading) {
    return <Loading />
  }

  if (!user) {
    return (
      <Navigate
        to={buildLoginRedirectPath(
          `${location.pathname}${location.search}${location.hash}`,
        )}
        replace
      />
    )
  }

  if (!employeeProfile || employeeProfile.is_active === false || !role) {
    return <Navigate to="/access-denied" replace />
  }

  if (!can(permissionKey)) {
    return (
      <Suspense fallback={<Loading />}>
        <PageForbidden pathname={location.pathname} />
      </Suspense>
    )
  }

  return <>{element}</>
}
