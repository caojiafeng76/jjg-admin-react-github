import type { ReactNode } from 'react'
import type { PageTab } from './pageTabsUtils'
import AppHeader from '@ui/AppHeader'
import Loading from '@ui/Loading'
import MainMenu from '@ui/MainMenu'
import { App, Layout, Spin, theme } from 'antd'
import {
  Activity,
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useLocation, useOutlet } from 'react-router-dom'
import { getDefaultHomeByRole, isEmployeeSideRole } from '@/config/access'
import { useAuth } from '@/contexts/useAuth'
import { usePermissionContext } from '@/contexts/usePermissionContext'
import { translateErrorMessage } from '@/utils/errorHandler'

import AppLogo from './AppLogo'
import PageTabs from './PageTabs'
import { getLocationKey } from './pageTabsUtils'

const EmployeeMobileLayout = lazy(() => import('./EmployeeMobileLayout'))

const { Content, Sider } = Layout

export default function AppLayout() {
  const { error, clearError, role } = useAuth()
  const { isLoading: permLoading } = usePermissionContext()
  const outlet = useOutlet()
  const { message: messageApi } = App.useApp()
  const [collapsed, setCollapsed] = useState(false)
  const location = useLocation()
  const pageTabsRef = useRef<PageTab[]>([])
  const [tabKeys, setTabKeys] = useState<string[]>([])
  const [cachedOutlets, setCachedOutlets] = useState<Record<string, ReactNode>>(
    {},
  )
  const {
    token: { colorBgContainer },
  } = theme.useToken()

  const homeKey = role ? getDefaultHomeByRole(role) : null
  const activeKey = getLocationKey(location, homeKey)

  // 计算可见的 outlet：用 useMemo 同步计算，确保路由变化时立即显示内容。
  // useEffect 负责将 outlet 同步到 state，供其他依赖 cachedOutlets 的逻辑使用。
  const visibleOutlets = useMemo<Record<string, ReactNode>>(() => {
    if (!outlet)
      return cachedOutlets

    return {
      ...cachedOutlets,
      [activeKey]: outlet,
    }
  }, [activeKey, cachedOutlets, outlet])

  const outletEntries = useMemo(
    () => Object.entries(visibleOutlets),
    [visibleOutlets],
  )

  const onToggleCollapse = useCallback(() => {
    setCollapsed(prev => !prev)
  }, [])

  // 仅在标签页 key 集合增删时同步 state；筛选/翻页导致 tab.href 变化时
  // 只更新 ref，避免触发 AppLayout → MainMenu / AppHeader 连锁重渲染。
  const handleTabsChange = useCallback((nextTabs: PageTab[]) => {
    pageTabsRef.current = nextTabs
    setTabKeys((currentKeys) => {
      if (
        currentKeys.length === nextTabs.length
        && currentKeys.every((key, index) => key === nextTabs[index]?.key)
      ) {
        return currentKeys
      }

      return nextTabs.map(tab => tab.key)
    })
  }, [])

  const getTabHref = useCallback((path: string) => {
    return pageTabsRef.current.find(tab => tab.key === path)?.href
  }, [])

  useEffect(() => {
    // 根路径只承载异步首页重定向，缓存后会在隐藏状态继续触发 Navigate。
    if (!outlet || location.pathname === '/')
      return

    setCachedOutlets((currentOutlets) => {
      if (currentOutlets[activeKey])
        return currentOutlets

      return {
        ...currentOutlets,
        [activeKey]: outlet,
      }
    })
  }, [activeKey, location.pathname, outlet])

  useEffect(() => {
    const availableKeys = new Set(tabKeys)
    availableKeys.add(activeKey)

    setCachedOutlets((currentOutlets) => {
      const nextOutlets = Object.fromEntries(
        Object.entries(currentOutlets).filter(([key]) => availableKeys.has(key)),
      )

      return Object.keys(nextOutlets).length === Object.keys(currentOutlets).length
        ? currentOutlets
        : nextOutlets
    })
  }, [activeKey, tabKeys])

  useEffect(() => {
    if (!error)
      return

    const message = error.message || '认证出现问题，请稍后重试'
    messageApi.error(translateErrorMessage(message))
    clearError()
  }, [error, messageApi, clearError])

  if (isEmployeeSideRole(role)) {
    return (
      <Suspense fallback={<Loading />}>
        <EmployeeMobileLayout />
      </Suspense>
    )
  }

  return (
    <Layout className="h-screen overflow-hidden bg-slate-100 dark:bg-slate-900">
      <Sider
        trigger={null}
        collapsible
        collapsed={collapsed}
        theme="light"
        collapsedWidth={64}
        className="bg-white dark:bg-slate-900"
      >
        <div className="flex h-full flex-col overflow-hidden">
          <AppLogo collapsed={collapsed} />
          <div style={{ flex: 1, overflowY: 'auto', overflowX: 'hidden' }}>
            <MainMenu getTabHref={getTabHref} />
          </div>
        </div>
      </Sider>
      <Layout className="bg-slate-100 dark:bg-slate-900">
        <AppHeader
          colorBgContainer={colorBgContainer}
          collapsed={collapsed}
          onToggleCollapse={onToggleCollapse}
        />
        <PageTabs onTabsChange={handleTabsChange} />
        <Content
          className="flex flex-col overflow-hidden app-card"
          style={{
            margin: '12px 8px',
            padding: 12,
            position: 'relative',
          }}
        >
          {permLoading && (
            <div
              className="bg-white/80 dark:bg-black/60"
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                zIndex: 11,
                borderRadius: 12,
                backdropFilter: 'blur(2px)',
              }}
            >
              <Spin size="large" description="权限加载中..." />
            </div>
          )}
          {outletEntries.map(([key, cachedOutlet]) => (
            <Activity
              key={key}
              mode={key === activeKey ? 'visible' : 'hidden'}
            >
              <div
                className="flex min-h-0 flex-1 flex-col overflow-hidden"
              >
                {cachedOutlet}
              </div>
            </Activity>
          ))}
        </Content>
      </Layout>
    </Layout>
  )
}
