import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import YoumaiFinishedGoodsInventorySearch from './FinishedGoodsInventory/YoumaiFinishedGoodsInventorySearch'
import YoumaiFinishedGoodsStockInSearch from './FinishedGoodsStockIn/YoumaiFinishedGoodsStockInSearch'
import YoumaiFinishedGoodsStockOutSearch from './FinishedGoodsStockOut/YoumaiFinishedGoodsStockOutSearch'
import YoumaiProductDataSearch from './ProductData/YoumaiProductDataSearch'
import YoumaiRawMaterialInventorySearch from './RawMaterialInventory/YoumaiRawMaterialInventorySearch'
import YoumaiRawMaterialStockInSearch from './RawMaterialStockIn/YoumaiRawMaterialStockInSearch'
import YoumaiRawMaterialStockOutSearch from './RawMaterialStockOut/YoumaiRawMaterialStockOutSearch'

describe('Youmai multi-field search components', () => {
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

  it('renders 5 fields for YoumaiProductDataSearch and submits trimmed values on enter', async () => {
    const user = userEvent.setup()
    const onSearch = vi.fn()

    render(
      <YoumaiProductDataSearch
        onReset={vi.fn()}
        onSearch={onSearch}
      />,
    )

    for (const label of ['物料编码', '物料名称', '型号', '规格', '备注']) {
      expect(screen.getByPlaceholderText(label)).toBeInTheDocument()
    }
    expect(screen.queryByPlaceholderText('采购订单号')).not.toBeInTheDocument()

    await user.type(screen.getByPlaceholderText('物料编码'), '  YM-001  ')
    await user.type(screen.getByPlaceholderText('备注'), ' 常用{enter}')

    await waitFor(() => {
      expect(onSearch).toHaveBeenCalledTimes(1)
    })

    expect(onSearch.mock.calls[0]?.[0]).toEqual({
      materialCode: 'YM-001',
      materialName: undefined,
      model: undefined,
      specification: undefined,
      remarks: '常用',
    })
  })

  it('renders 5 fields for YoumaiFinishedGoodsInventorySearch and supports reset', async () => {
    const user = userEvent.setup()
    const onReset = vi.fn()

    render(
      <YoumaiFinishedGoodsInventorySearch
        values={{ materialCode: 'YM-02', remarks: '安全库存' }}
        onReset={onReset}
        onSearch={vi.fn()}
      />,
    )

    for (const label of ['物料编码', '物料名称', '型号', '规格', '备注']) {
      expect(screen.getByPlaceholderText(label)).toBeInTheDocument()
    }

    await waitFor(() => {
      expect(screen.getByPlaceholderText('物料编码')).toHaveValue('YM-02')
      expect(screen.getByPlaceholderText('备注')).toHaveValue('安全库存')
    })

    await user.click(screen.getByRole('button', { name: /重\s*置/ }))

    expect(onReset).toHaveBeenCalledTimes(1)
    await waitFor(() => {
      expect(screen.getByPlaceholderText('物料编码')).toHaveValue('')
      expect(screen.getByPlaceholderText('备注')).toHaveValue('')
    })
  })

  it('renders 5 text fields and status select for YoumaiFinishedGoodsStockInSearch', async () => {
    const user = userEvent.setup()
    const onSearch = vi.fn()

    render(
      <YoumaiFinishedGoodsStockInSearch
        values={{ materialName: '踏板', status: '待审核' }}
        onReset={vi.fn()}
        onSearch={onSearch}
      />,
    )

    for (const label of ['物料编码', '物料名称', '型号', '规格', '备注']) {
      expect(screen.getByPlaceholderText(label)).toBeInTheDocument()
    }
    expect(screen.getByRole('combobox', { name: '状态' })).toBeInTheDocument()
    expect(screen.getByText('待审核')).toBeInTheDocument()

    await user.type(screen.getByPlaceholderText('规格'), ' 100*50 ')
    await user.click(screen.getByRole('button', { name: /搜\s*索/ }))

    await waitFor(() => {
      expect(onSearch).toHaveBeenCalledTimes(1)
    })

    expect(onSearch.mock.calls[0]?.[0]).toEqual({
      materialCode: undefined,
      materialName: '踏板',
      model: undefined,
      specification: '100*50',
      remarks: undefined,
      status: '待审核',
    })
  })

  it('renders 7 text fields and status select for YoumaiFinishedGoodsStockOutSearch and clears stale inputs on reset', async () => {
    const user = userEvent.setup()
    const onSearch = vi.fn()

    const { rerender } = render(
      <YoumaiFinishedGoodsStockOutSearch
        values={{ purchaseOrderNo: 'PO-01', contractNo: 'HT-02', status: '已审核' }}
        onReset={vi.fn()}
        onSearch={onSearch}
      />,
    )

    for (const label of [
      '采购订单号',
      '合同号',
      '物料编码',
      '物料名称',
      '型号',
      '规格',
      '备注',
    ]) {
      expect(screen.getByPlaceholderText(label)).toBeInTheDocument()
    }
    expect(screen.getByRole('combobox', { name: '状态' })).toBeInTheDocument()

    await waitFor(() => {
      expect(screen.getByPlaceholderText('采购订单号')).toHaveValue('PO-01')
      expect(screen.getByPlaceholderText('合同号')).toHaveValue('HT-02')
    })

    await user.type(screen.getByPlaceholderText('型号'), 'M-1')
    await user.click(screen.getByRole('button', { name: /搜\s*索/ }))

    await waitFor(() => {
      expect(onSearch).toHaveBeenCalledTimes(1)
    })

    expect(onSearch.mock.calls[0]?.[0]).toEqual({
      purchaseOrderNo: 'PO-01',
      contractNo: 'HT-02',
      materialCode: undefined,
      materialName: undefined,
      model: 'M-1',
      specification: undefined,
      remarks: undefined,
      status: '已审核',
    })

    rerender(
      <YoumaiFinishedGoodsStockOutSearch
        values={{}}
        onReset={vi.fn()}
        onSearch={onSearch}
      />,
    )

    await waitFor(() => {
      expect(screen.getByPlaceholderText('采购订单号')).toHaveValue('')
      expect(screen.getByPlaceholderText('合同号')).toHaveValue('')
      expect(screen.getByPlaceholderText('型号')).toHaveValue('')
    })
  })

  it('renders 2 fields for YoumaiRawMaterialInventorySearch and omits remarks', async () => {
    const user = userEvent.setup()
    const onSearch = vi.fn()

    render(
      <YoumaiRawMaterialInventorySearch
        onReset={vi.fn()}
        onSearch={onSearch}
      />,
    )

    expect(screen.getByPlaceholderText('型号')).toBeInTheDocument()
    expect(screen.getByPlaceholderText('规格')).toBeInTheDocument()
    expect(screen.queryByPlaceholderText('备注')).not.toBeInTheDocument()

    await user.type(screen.getByPlaceholderText('型号'), ' 6063 ')
    await user.type(screen.getByPlaceholderText('规格'), ' 50*50{enter}')

    await waitFor(() => {
      expect(onSearch).toHaveBeenCalledTimes(1)
    })

    expect(onSearch.mock.calls[0]?.[0]).toEqual({
      model: '6063',
      specification: '50*50',
    })
  })

  it('renders 3 fields for YoumaiRawMaterialStockInSearch and YoumaiRawMaterialStockOutSearch', async () => {
    const user = userEvent.setup()
    const onStockInSearch = vi.fn()

    const { unmount } = render(
      <YoumaiRawMaterialStockInSearch
        onReset={vi.fn()}
        onSearch={onStockInSearch}
      />,
    )

    for (const label of ['型号', '规格', '备注']) {
      expect(screen.getByPlaceholderText(label)).toBeInTheDocument()
    }

    await user.type(screen.getByPlaceholderText('备注'), ' 首批{enter}')
    await waitFor(() => {
      expect(onStockInSearch).toHaveBeenCalledWith({
        model: undefined,
        specification: undefined,
        remarks: '首批',
      })
    })

    unmount()

    const onStockOutSearch = vi.fn()
    render(
      <YoumaiRawMaterialStockOutSearch
        onReset={vi.fn()}
        onSearch={onStockOutSearch}
      />,
    )

    for (const label of ['型号', '规格', '备注']) {
      expect(screen.getByPlaceholderText(label)).toBeInTheDocument()
    }

    await user.type(screen.getByPlaceholderText('型号'), '6061')
    await user.click(screen.getByRole('button', { name: /搜\s*索/ }))

    await waitFor(() => {
      expect(onStockOutSearch).toHaveBeenCalledWith({
        model: '6061',
        specification: undefined,
        remarks: undefined,
      })
    })
  })
})
