import type { User } from '@supabase/supabase-js'
import type { ReactNode } from 'react'
import type { AuthContextValue } from './auth-context'
import type { AppRole } from '@/config/access'

import type { Employee } from '@/services/apiEmployees'
import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { getCurrentEmployeeProfile } from '@/services/apiEmployees'
import supabase from '@/services/supabase'
import { AuthContext } from './auth-context'

function isSameAuthUser(prev: User | null, next: User | null): boolean {
  if (prev === next) {
    return true
  }
  if (!prev || !next) {
    return false
  }
  return (
    prev.id === next.id
    && prev.email === next.email
    && prev.updated_at === next.updated_at
  )
}

function isInvalidSessionAuthError(error: unknown): boolean {
  if (!error || typeof error !== 'object') {
    return false
  }

  const name = 'name' in error ? String(error.name) : ''
  if (name === 'AuthRetryableFetchError') {
    return false
  }

  const status = 'status' in error && typeof error.status === 'number'
    ? error.status
    : undefined
  const code = 'code' in error && typeof error.code === 'string'
    ? error.code
    : ''

  return (
    status === 401
    || status === 403
    || name === 'AuthSessionMissingError'
    || code === 'user_not_found'
    || code === 'session_not_found'
    || code === 'bad_jwt'
  )
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [employeeProfile, setEmployeeProfile] = useState<Employee | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<Error | null>(null)
  const initializedRef = useRef(false)
  const currentUserIdRef = useRef<string | null>(null)
  const userEmailRef = useRef<string | undefined>(undefined)
  const queryClient = useQueryClient()

  useEffect(() => {
    currentUserIdRef.current = user?.id ?? null
    userEmailRef.current = user?.email
  }, [user])

  const loadEmployeeProfile = useCallback(async (nextUser: User | null) => {
    if (!nextUser) {
      setEmployeeProfile(null)
      return null
    }

    try {
      const profile = await getCurrentEmployeeProfile(nextUser.id)
      setEmployeeProfile(profile)
      return profile
    }
    catch (profileError) {
      const normalizedError
        = profileError instanceof Error
          ? profileError
          : new Error('获取当前员工信息失败')

      setError(normalizedError)
      setEmployeeProfile(null)
      return null
    }
  }, [])

  useEffect(() => {
    let mounted = true

    // 先从本地存储毫秒级读取 session；未登录时零网络请求即结束 loading。
    // 已登录时立即暴露 user 让 PermissionProvider 并行发起权限 RPC，
    // 再传入显式 jwt 校验服务端会话有效性（避免无参 getUser() 占住 GoTrue Navigator 锁）。
    const initAuth = async () => {
      try {
        const { data: sessionData, error: sessionError }
          = await supabase.auth.getSession()

        if (!mounted) {
          return
        }

        if (sessionError) {
          console.error('Auth getSession error:', sessionError)
          setError(sessionError)
          setUser(null)
          setEmployeeProfile(null)
          return
        }

        const session = sessionData.session
        const sessionUser = session?.user ?? null

        if (!session || !sessionUser) {
          setUser(null)
          setEmployeeProfile(null)
          return
        }

        setUser(prev =>
          isSameAuthUser(prev, sessionUser) ? prev : sessionUser,
        )

        const [profile, userResult] = await Promise.all([
          loadEmployeeProfile(sessionUser),
          supabase.auth.getUser(session.access_token),
        ])

        if (!mounted) {
          return
        }

        if (userResult.error) {
          console.error('Auth getUser error:', userResult.error)
          if (isInvalidSessionAuthError(userResult.error)) {
            setError(userResult.error)
            setUser(null)
            setEmployeeProfile(null)
            queryClient.removeQueries({ queryKey: ['my-permissions'] })
            void supabase.auth.signOut({ scope: 'local' })
            return
          }

          if (!profile) {
            setError(userResult.error)
          }
          return
        }

        const verifiedUser = userResult.data.user ?? null
        if (!verifiedUser) {
          setUser(null)
          setEmployeeProfile(null)
          queryClient.removeQueries({ queryKey: ['my-permissions'] })
          return
        }

        setUser(prev =>
          isSameAuthUser(prev, verifiedUser) ? prev : verifiedUser,
        )
      }
      finally {
        if (mounted) {
          initializedRef.current = true
          setLoading(false)
        }
      }
    }

    void initAuth()

    // 监听登录状态变化
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted)
        return

      // 只有在初始化完成后才处理状态变化，避免竞态条件
      if (initializedRef.current) {
        const nextUser = session?.user ?? null
        const nextUserId = nextUser?.id ?? null
        const isSameUser = currentUserIdRef.current === nextUserId

        if (
          (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED')
          && isSameUser
        ) {
          setUser(prev => (isSameAuthUser(prev, nextUser) ? prev : nextUser))
          return
        }

        if (
          event === 'SIGNED_IN'
          || event === 'SIGNED_OUT'
          || event === 'USER_UPDATED'
        ) {
          setLoading(true)
          setUser(prev => (isSameAuthUser(prev, nextUser) ? prev : nextUser))

          void loadEmployeeProfile(nextUser).finally(() => {
            if (mounted) {
              setLoading(false)
            }
          })

          return
        }

        setUser(prev => (isSameAuthUser(prev, nextUser) ? prev : nextUser))
      }
    })

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [loadEmployeeProfile, queryClient])

  const clearError = useCallback(() => setError(null), [])

  const signIn = useCallback(async (email: string, password: string) => {
    setLoading(true)
    setError(null)

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      })

      if (error) {
        console.error('Auth signIn error:', error)
        setError(error)
        throw error
      }

      // 登录成功后，用户状态会通过 onAuthStateChange 自动更新
      // 这里设置 user 使 PermissionProvider 可立即并行拉取权限
      setUser(data.user ?? null)
    }
    catch (error) {
      setLoading(false)
      throw error
    }
    finally {
      // 登录成功时，loading 由 onAuthStateChange + loadEmployeeProfile 结束。
      // 这里不主动关闭，避免 role 尚未加载完成就触发前端分流误判。
    }
  }, [])

  const signOut = useCallback(async () => {
    setLoading(true)
    setError(null)

    const { error } = await supabase.auth.signOut()

    if (error) {
      console.error('Auth signOut error:', error)
      setError(error)
      setLoading(false)
      throw error
    }

    setUser(null)
    setEmployeeProfile(null)
    // 清掉所有 React Query 缓存，防止下一个登录账号读到上一个账号的数据
    queryClient.clear()
    setLoading(false)
  }, [queryClient])

  const changePassword = useCallback(
    async (currentPassword: string, password: string) => {
      setError(null)

      const email = userEmailRef.current
      if (!email) {
        const nextError = new Error('当前账号缺少邮箱信息，无法验证原密码')
        setError(nextError)
        throw nextError
      }

      const { error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password: currentPassword,
      })

      if (signInError) {
        console.error('Auth verifyCurrentPassword error:', signInError)
        setError(signInError)
        throw signInError
      }

      const { error } = await supabase.auth.updateUser({ password })

      if (error) {
        console.error('Auth changePassword error:', error)
        setError(error)
        throw error
      }
    },
    [],
  )

  const role = (employeeProfile?.role || null) as AppRole | null

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      employeeProfile,
      role,
      loading,
      error,
      clearError,
      signIn,
      changePassword,
      signOut,
    }),
    [
      user,
      employeeProfile,
      role,
      loading,
      error,
      clearError,
      signIn,
      changePassword,
      signOut,
    ],
  )

  return <AuthContext value={value}>{children}</AuthContext>
}
