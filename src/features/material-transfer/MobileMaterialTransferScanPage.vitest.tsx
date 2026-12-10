import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import MobileMaterialTransferScanPage from './MobileMaterialTransferScanPage'

const mocks = vi.hoisted(() => ({
  message: { error: vi.fn(), success: vi.fn(), warning: vi.fn() },
  createMutateAsync: vi.fn(),
  updateMutateAsync: vi.fn(),
}))

vi.mock('antd', async () => {
  const actual = await vi.importActual<typeof import('antd')>('antd')

  return {
    ...actual,
    App: { ...actual.App, useApp: () => ({ message: mocks.message }) },
  }
})

vi.mock('@/contexts/useAuth', () => ({
  useAuth: () => ({
    role: 'employee',
    employeeProfile: { id: 'emp1', name: '张三' },
    user: null,
  }),
}))

vi.mock('@/features/production-order/useProcessStandards', () => ({
  useSalesOrdersProjectNos: () => ({ data: [] }),
}))

vi.mock('@/features/workshop/EmployeeList/useEmployees', () => ({
  useAllEmployees: () => ({ data: [] }),
}))

vi.mock('@/features/production-order/ProjectNoScanButton', () => ({
  default: () => null,
}))

vi.mock('./useMaterialTransfers', () => ({
  useCreateMaterialTransfer: () => ({
    mutateAsync: mocks.createMutateAsync,
    isPending: false,
  }),
  useUpdateMaterialTransfer: () => ({
    mutateAsync: mocks.updateMutateAsync,
    isPending: false,
  }),
}))

describe('MobileMaterialTransferScanPage', () => {
  beforeAll(() => {
    vi.stubGlobal(
      'ResizeObserver',
      class ResizeObserver {
        disconnect = vi.fn()
        observe = vi.fn()
        unobserve = vi.fn()
      },
    )
    vi.stubGlobal(
      'matchMedia',
      vi.fn().mockImplementation((query: string) => ({
        addEventListener: vi.fn(),
        addListener: vi.fn(),
        dispatchEvent: vi.fn(),
        matches: false,
        media: query,
        onchange: null,
        removeEventListener: vi.fn(),
        removeListener: vi.fn(),
      })),
    )
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  afterAll(() => {
    vi.unstubAllGlobals()
  })

  it('接收人常用抽屉展示「朱经理」「张宏」并支持点击回填', async () => {
    const user = userEvent.setup()

    render(
      <MemoryRouter>
        <MobileMaterialTransferScanPage />
      </MemoryRouter>,
    )

    const recipientLabel = screen.getByText('接收人')
    const recipientFormItem = recipientLabel.closest('.ant-form-item') as HTMLElement
    expect(recipientFormItem).not.toBeNull()

    const recipientInput = within(recipientFormItem).getByPlaceholderText('可手动输入')
    const quickPickButton = within(recipientFormItem).getByRole('button', { name: '常用' })

    await user.click(quickPickButton)

    const sheet = await screen.findByRole('dialog', { name: '选择接收人' })
    for (const name of [
      '贾小勇',
      '鲁永祥',
      '胡中康',
      '吴雯雯',
      '王建莉',
      '顾鉴申',
      '朱经理',
      '张宏',
    ]) {
      expect(within(sheet).getByRole('button', { name })).toBeInTheDocument()
    }

    await user.click(within(sheet).getByRole('button', { name: '朱经理' }))
    await waitFor(() => {
      expect(recipientInput).toHaveValue('朱经理')
    })

    await user.click(quickPickButton)
    const reopenedSheet = await screen.findByRole('dialog', { name: '选择接收人' })
    await user.click(within(reopenedSheet).getByRole('button', { name: '张宏' }))
    await waitFor(() => {
      expect(recipientInput).toHaveValue('张宏')
    })
  })
})
