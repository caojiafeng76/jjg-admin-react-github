import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, render, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthProvider } from './AuthContext'
import { PermissionProvider } from './PermissionProvider'
import { useAuth } from './useAuth'
import { usePermissionContext } from './usePermissionContext'

const mocks = vi.hoisted(() => ({
  authStateCallback: null as ((event: string, session: unknown) => void) | null,
  getCurrentEmployeeProfile: vi.fn(),
  getMyPermissions: vi.fn(),
  getSession: vi.fn(),
  getUser: vi.fn(),
  signOut: vi.fn(),
  syncPermissionRegistry: vi.fn(),
  unsubscribe: vi.fn(),
}))

vi.mock('@/services/supabase', () => ({
  default: {
    auth: {
      getSession: mocks.getSession,
      getUser: mocks.getUser,
      onAuthStateChange: (cb: (event: string, session: unknown) => void) => {
        mocks.authStateCallback = cb
        return {
          data: {
            subscription: {
              unsubscribe: mocks.unsubscribe,
            },
          },
        }
      },
      signOut: mocks.signOut,
    },
  },
}))

vi.mock('@/services/apiEmployees', () => ({
  getCurrentEmployeeProfile: mocks.getCurrentEmployeeProfile,
}))

vi.mock('@/services/apiPermissions', () => ({
  getMyPermissions: mocks.getMyPermissions,
  syncPermissionRegistry: mocks.syncPermissionRegistry,
}))

function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  })
}

describe('AuthProvider and PermissionProvider', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.authStateCallback = null
  })

  afterEach(() => {
    cleanup()
  })

  it('resolves immediately with zero network requests when no local session exists', async () => {
    mocks.getSession.mockResolvedValue({ data: { session: null }, error: null })
    const state: { latestAuth: ReturnType<typeof useAuth> | null } = {
      latestAuth: null,
    }

    function Probe() {
      state.latestAuth = useAuth()
      usePermissionContext()
      return null
    }

    render(
      <QueryClientProvider client={createQueryClient()}>
        <AuthProvider>
          <PermissionProvider>
            <Probe />
          </PermissionProvider>
        </AuthProvider>
      </QueryClientProvider>,
    )

    await waitFor(() => {
      expect(state.latestAuth?.loading).toBe(false)
    })

    expect(state.latestAuth?.user).toBeNull()
    expect(mocks.getUser).not.toHaveBeenCalled()
    expect(mocks.getCurrentEmployeeProfile).not.toHaveBeenCalled()
    expect(mocks.getMyPermissions).not.toHaveBeenCalled()
  })

  it('starts employee profile, token check, and permissions in parallel and keeps user stable on TOKEN_REFRESHED', async () => {
    const initialUser = {
      id: 'user-1',
      email: 'admin@example.com',
      updated_at: '2026-12-01T00:00:00Z',
    }
    let resolveProfile!: (value: unknown) => void
    const profilePromise = new Promise((resolve) => {
      resolveProfile = resolve
    })

    mocks.getSession.mockResolvedValue({
      data: {
        session: {
          access_token: 'jwt-1',
          user: initialUser,
        },
      },
      error: null,
    })
    mocks.getCurrentEmployeeProfile.mockReturnValue(profilePromise)
    mocks.getUser.mockResolvedValue({
      data: { user: { ...initialUser } },
      error: null,
    })
    mocks.getMyPermissions.mockResolvedValue({ 'page:dashboard': true })

    const observedUsers: unknown[] = []
    const state: { latestAuth: ReturnType<typeof useAuth> | null } = {
      latestAuth: null,
    }

    function Probe() {
      const auth = useAuth()
      const perms = usePermissionContext()
      state.latestAuth = auth
      observedUsers.push(auth.user)
      return <div data-testid="perm">{String(perms.can('page:dashboard'))}</div>
    }

    const { getByTestId } = render(
      <QueryClientProvider client={createQueryClient()}>
        <AuthProvider>
          <PermissionProvider>
            <Probe />
          </PermissionProvider>
        </AuthProvider>
      </QueryClientProvider>,
    )

    // 员工档案尚未返回时，权限 RPC 与显式 jwt 校验已并行启动
    await waitFor(() => {
      expect(mocks.getMyPermissions).toHaveBeenCalledTimes(1)
      expect(mocks.getUser).toHaveBeenCalledWith('jwt-1')
      expect(mocks.getCurrentEmployeeProfile).toHaveBeenCalledWith('user-1')
    })
    expect(mocks.syncPermissionRegistry).not.toHaveBeenCalled()

    await act(async () => {
      resolveProfile({ id: 'emp-1', role: 'admin', is_active: true, name: '管理员' })
    })

    await waitFor(() => {
      expect(state.latestAuth?.loading).toBe(false)
      expect(getByTestId('perm')).toHaveTextContent('true')
    })

    const userBeforeRefresh = state.latestAuth?.user
    const rendersBeforeRefresh = observedUsers.length

    act(() => {
      mocks.authStateCallback?.('TOKEN_REFRESHED', {
        access_token: 'jwt-2',
        user: { ...initialUser },
      })
    })

    expect(state.latestAuth?.user).toBe(userBeforeRefresh)
    expect(observedUsers).toHaveLength(rendersBeforeRefresh)
  })
})
