import type { ReactNode } from 'react'
import { act, render, screen, waitFor } from '@testing-library/react'
import { useEffect } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import AppLayout from './AppLayout'

const { headerRenderSpy, menuRenderSpy, mockNavigate, routerState } = vi.hoisted(() => ({
  headerRenderSpy: vi.fn(),
  menuRenderSpy: vi.fn(),
  mockNavigate: vi.fn(),
  routerState: {
    location: {
      pathname: '/',
      search: '',
      hash: '',
    },
    outlet: null as ReactNode,
  },
}))

vi.mock('react-router-dom', () => ({
  useLocation: () => routerState.location,
  useNavigate: () => mockNavigate,
  useOutlet: () => routerState.outlet,
}))

vi.mock('antd', () => {
  const Layout = Object.assign(
    ({ children }: { children: ReactNode }) => <div>{children}</div>,
    {
      Content: ({ children }: { children: ReactNode }) => (
        <main>{children}</main>
      ),
      Sider: ({ children }: { children: ReactNode }) => (
        <aside>{children}</aside>
      ),
    },
  )

  return {
    App: {
      useApp: () => ({
        message: { error: vi.fn() },
      }),
    },
    Layout,
    Skeleton: {
      Button: () => <div />,
    },
    Spin: () => <div>loading...</div>,
    Tabs: () => <div data-testid="page-tabs" />,
    message: {
      useMessage: () => [{ error: vi.fn() }, null],
    },
    theme: {
      useToken: () => ({
        token: {
          borderRadiusLG: 8,
          colorBgContainer: '#fff',
          colorBorderSecondary: '#ddd',
        },
      }),
    },
  }
})

vi.mock('@ui/MainMenu', () => ({
  default: () => {
    menuRenderSpy()
    return <nav>menu</nav>
  },
}))

vi.mock('@ui/AppHeader', () => ({
  default: () => {
    headerRenderSpy()
    return <header>header</header>
  },
}))

vi.mock('./AppLogo', () => ({
  default: () => <div>logo</div>,
}))

vi.mock('./EmployeeMobileLayout', () => ({
  default: () => <div>mobile layout</div>,
}))

vi.mock('@/contexts/useAuth', () => ({
  useAuth: () => ({
    clearError: vi.fn(),
    error: null,
    loading: false,
    role: 'admin',
  }),
}))

vi.mock('@/contexts/usePermissionContext', () => ({
  usePermissionContext: () => ({
    isLoading: false,
  }),
}))

vi.mock('@/utils/errorHandler', () => ({
  translateErrorMessage: (message: string) => message,
}))

describe('AppLayout', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    routerState.location = {
      pathname: '/',
      search: '',
      hash: '',
    }
    routerState.outlet = null
  })

  it('unmounts the root redirect outlet after navigating to a page', async () => {
    const onRootRedirectUnmount = vi.fn()

    function RootRedirectOutlet() {
      useEffect(() => onRootRedirectUnmount, [])
      return <div>root redirect outlet</div>
    }

    routerState.outlet = <RootRedirectOutlet />
    const { rerender } = render(<AppLayout />)

    expect(screen.getByText('root redirect outlet')).toBeInTheDocument()

    await act(async () => {
      routerState.location = {
        pathname: '/extrusion-production-order',
        search: '',
        hash: '',
      }
      routerState.outlet = <div>extrusion production outlet</div>
      rerender(<AppLayout />)
    })

    expect(screen.getByText('extrusion production outlet')).toBeInTheDocument()
    await waitFor(() => {
      expect(onRootRedirectUnmount).toHaveBeenCalledTimes(1)
    })
  })

  it('pauses effects for a cached outlet while its tab is hidden', async () => {
    const onPollingPause = vi.fn()

    function PollingOutlet() {
      useEffect(() => onPollingPause, [])
      return <div>polling outlet</div>
    }

    routerState.location = {
      pathname: '/material-transfer',
      search: '',
      hash: '',
    }
    routerState.outlet = <PollingOutlet />
    const { rerender } = render(<AppLayout />)

    expect(screen.getByText('polling outlet')).toBeInTheDocument()

    await act(async () => {
      routerState.location = {
        pathname: '/extrusion-production-order',
        search: '',
        hash: '',
      }
      routerState.outlet = <div>next outlet</div>
      rerender(<AppLayout />)
    })

    expect(screen.getByText('next outlet')).toBeInTheDocument()
    await waitFor(() => {
      expect(onPollingPause).toHaveBeenCalledTimes(1)
    })
  })

  it('does not show a 150ms blur transition overlay or duplicate layout rerenders on query param updates', async () => {
    routerState.location = {
      pathname: '/material-transfer',
      search: '?page=1',
      hash: '',
    }
    routerState.outlet = <div>tracked outlet</div>

    const { rerender } = render(<AppLayout />)
    expect(screen.queryByText('loading...')).not.toBeInTheDocument()

    await act(async () => {
      await Promise.resolve()
    })

    const headerRendersBefore = headerRenderSpy.mock.calls.length
    const menuRendersBefore = menuRenderSpy.mock.calls.length

    await act(async () => {
      routerState.location = {
        pathname: '/material-transfer',
        search: '?page=2',
        hash: '',
      }
      rerender(<AppLayout />)
    })

    // 仅由外层 rerender 触发 1 次渲染，PageTabs 同步 href 不再触发 AppLayout 二次重渲染
    expect(headerRenderSpy.mock.calls.length).toBe(headerRendersBefore + 1)
    expect(menuRenderSpy.mock.calls.length).toBe(menuRendersBefore + 1)
  })
})
