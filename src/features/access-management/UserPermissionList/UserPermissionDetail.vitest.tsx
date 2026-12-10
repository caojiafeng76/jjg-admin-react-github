import type { PermissionRow } from '@/services/apiPermissions'
import { cleanup, render, screen } from '@testing-library/react'
import { App } from 'antd'
import { afterEach, describe, expect, it, vi } from 'vitest'

import UserPermissionDetail from './UserPermissionDetail'

const samplePermissions: PermissionRow[] = [
  {
    id: 'perm-1',
    key: 'page:dashboard',
    scope: 'page',
    module: '首页',
    surface: 'pc',
    label: '首页看板',
    description: null,
    created_at: '2026-12-01T00:00:00Z',
  },
  {
    id: 'perm-2',
    key: 'page:syney-po-list',
    scope: 'page',
    module: '西尼',
    surface: 'pc',
    label: '订单列表',
    description: null,
    created_at: '2026-12-01T00:00:00Z',
  },
]

describe('UserPermissionDetail', () => {
  afterEach(() => {
    cleanup()
  })

  it('shows Skeleton while role or permission queries are loading', () => {
    const { container } = render(
      <App>
        <UserPermissionDetail
          employee={{ id: 'emp-1', name: '张三', role: 'employee' }}
          allPermissions={samplePermissions}
          rolePermissionIds={[]}
          userOverrides={[]}
          loadingPerms
          saving={false}
          onSave={vi.fn()}
          onBack={vi.fn()}
        />
      </App>,
    )

    expect(container.querySelector('.ant-skeleton')).toBeTruthy()
    expect(screen.queryByText('首页看板')).toBeNull()
  })

  it('renders role defaults via Set lookup and shows 无 for empty role permissions', () => {
    render(
      <App>
        <UserPermissionDetail
          employee={{ id: 'emp-2', name: '李四', role: null }}
          allPermissions={samplePermissions}
          rolePermissionIds={['perm-1']}
          userOverrides={[]}
          loadingPerms={false}
          saving={false}
          onSave={vi.fn()}
          onBack={vi.fn()}
        />
      </App>,
    )

    expect(screen.getAllByText('允许')).toHaveLength(2)
    expect(screen.getByText('无')).toBeInTheDocument()
    expect(screen.getByText('拒绝')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '保存覆盖' })).toBeDisabled()
  })
})
