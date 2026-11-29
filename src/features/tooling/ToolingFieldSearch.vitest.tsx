import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import ToolingDataSearch from './ToolingData/ToolingDataSearch'
import ToolingInventorySearch from './ToolingInventory/ToolingInventorySearch'
import ToolingStockInSearch from './ToolingStockIn/ToolingStockInSearch'
import ToolingStockOutSearch from './ToolingStockOut/ToolingStockOutSearch'

describe('Tooling multi-field search components', () => {
  afterEach(() => {
    cleanup()
  })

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

  afterAll(() => {
    vi.unstubAllGlobals()
  })

  it('renders expected fields for ToolingDataSearch and submits trimmed values on click or enter', async () => {
    const user = userEvent.setup()
    const onSearch = vi.fn()

    render(
      <ToolingDataSearch
        onReset={vi.fn()}
        onSearch={onSearch}
      />,
    )

    for (const label of ['刀具编号', '刀具名称', '刀具规格', '材质', '用途', '备注']) {
      expect(screen.getByPlaceholderText(label)).toBeInTheDocument()
    }
    expect(screen.queryByPlaceholderText('领用人')).not.toBeInTheDocument()

    await user.type(screen.getByPlaceholderText('刀具编号'), '  T-001  ')
    await user.type(screen.getByPlaceholderText('用途'), ' 精铣{enter}')

    await waitFor(() => {
      expect(onSearch).toHaveBeenCalledTimes(1)
    })

    expect(onSearch.mock.calls[0]?.[0]).toEqual({
      toolCode: 'T-001',
      toolName: undefined,
      toolSpec: undefined,
      material: undefined,
      usage: '精铣',
      remarks: undefined,
    })
  })

  it('renders expected fields for ToolingInventorySearch and supports reset', async () => {
    const user = userEvent.setup()
    const onReset = vi.fn()

    render(
      <ToolingInventorySearch
        values={{ toolCode: 'T-02', material: '硬质合金' }}
        onReset={onReset}
        onSearch={vi.fn()}
      />,
    )

    for (const label of ['刀具编号', '刀具名称', '刀具规格', '材质', '备注']) {
      expect(screen.getByPlaceholderText(label)).toBeInTheDocument()
    }
    expect(screen.queryByPlaceholderText('用途')).not.toBeInTheDocument()

    await waitFor(() => {
      expect(screen.getByPlaceholderText('刀具编号')).toHaveValue('T-02')
      expect(screen.getByPlaceholderText('材质')).toHaveValue('硬质合金')
    })

    await user.click(screen.getByRole('button', { name: /重\s*置/ }))

    expect(onReset).toHaveBeenCalledTimes(1)
    await waitFor(() => {
      expect(screen.getByPlaceholderText('刀具编号')).toHaveValue('')
      expect(screen.getByPlaceholderText('材质')).toHaveValue('')
    })
  })

  it('renders text fields and status select for ToolingStockInSearch', async () => {
    const user = userEvent.setup()
    const onSearch = vi.fn()

    render(
      <ToolingStockInSearch
        values={{ toolName: '钻头', status: '待审核' }}
        onReset={vi.fn()}
        onSearch={onSearch}
      />,
    )

    for (const label of ['刀具编号', '刀具名称', '刀具规格', '材质', '备注']) {
      expect(screen.getByPlaceholderText(label)).toBeInTheDocument()
    }
    expect(screen.getByRole('combobox', { name: '状态' })).toBeInTheDocument()
    expect(screen.getByText('待审核')).toBeInTheDocument()

    await user.type(screen.getByPlaceholderText('备注'), ' 急用 ')
    await user.click(screen.getByRole('button', { name: /搜\s*索/ }))

    await waitFor(() => {
      expect(onSearch).toHaveBeenCalledTimes(1)
    })

    expect(onSearch.mock.calls[0]?.[0]).toEqual({
      toolCode: undefined,
      toolName: '钻头',
      toolSpec: undefined,
      material: undefined,
      remarks: '急用',
      status: '待审核',
    })
  })

  it('renders 7 text fields and status select for ToolingStockOutSearch and clears stale inputs when values prop resets', async () => {
    const user = userEvent.setup()
    const onSearch = vi.fn()

    const { rerender } = render(
      <ToolingStockOutSearch
        values={{ recipient: '张三', purpose: '切割', status: '已审核' }}
        onReset={vi.fn()}
        onSearch={onSearch}
      />,
    )

    for (const label of [
      '领用人',
      '用途',
      '刀具编号',
      '刀具名称',
      '刀具规格',
      '材质',
      '备注',
    ]) {
      expect(screen.getByPlaceholderText(label)).toBeInTheDocument()
    }
    expect(screen.getByRole('combobox', { name: '状态' })).toBeInTheDocument()

    await waitFor(() => {
      expect(screen.getByPlaceholderText('领用人')).toHaveValue('张三')
      expect(screen.getByPlaceholderText('用途')).toHaveValue('切割')
    })

    await user.type(screen.getByPlaceholderText('刀具编号'), 'T-99')
    await user.click(screen.getByRole('button', { name: /搜\s*索/ }))

    await waitFor(() => {
      expect(onSearch).toHaveBeenCalledTimes(1)
    })
    expect(onSearch.mock.calls[0]?.[0]).toEqual({
      recipient: '张三',
      purpose: '切割',
      toolCode: 'T-99',
      toolName: undefined,
      toolSpec: undefined,
      material: undefined,
      remarks: undefined,
      status: '已审核',
    })

    rerender(
      <ToolingStockOutSearch
        values={{}}
        onReset={vi.fn()}
        onSearch={onSearch}
      />,
    )

    await waitFor(() => {
      expect(screen.getByPlaceholderText('领用人')).toHaveValue('')
      expect(screen.getByPlaceholderText('用途')).toHaveValue('')
      expect(screen.getByPlaceholderText('刀具编号')).toHaveValue('')
    })
  })
})
