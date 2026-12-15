import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import YoumaiFinishedGoodsStockOutPage from './index'

const records = [
  {
    id: 'out-1',
    product_data_id: 'prod-1',
    material_code: 'XTB4134GNR004',
    material_name: '上封头',
    model: '03-02',
    specification: '394',
    specific_gravity: 1.569,
    purchase_order_no: 'HFZDCG20261208003780',
    purchase_order_line_no: '1',
    contract_no: 'GA252054-020@MST',
    delivery_date: '2026-12-09',
    status: '待审核',
    stock_out_quantity: 10,
    final_stock: 25,
    remarks: '',
    created_at: '2026-12-08T00:00:00Z',
    updated_at: '2026-12-08T00:00:00Z',
  },
]

const state = vi.hoisted(() => ({
  message: {
    warning: vi.fn(),
    success: vi.fn(),
    error: vi.fn(),
  },
  modal: {
    confirm: vi.fn(),
  },
  exportDelay: vi.fn().mockResolvedValue(undefined),
  exportStockOut: vi.fn().mockResolvedValue(undefined),
  delayModalOnSubmit: undefined as
  | ((values: { expectedDeliveryDate: string, abnormalReason: string }) => Promise<void>)
  | undefined,
}))

vi.mock('@/utils/youmaiFinishedGoodsStockOutExport', () => ({
  exportYoumaiFinishedGoodsStockOutToExcel: state.exportStockOut,
  exportYoumaiDelayApplicationToExcel: state.exportDelay,
}))

vi.mock('antd', () => ({
  App: {
    useApp: () => ({
      message: state.message,
      modal: state.modal,
    }),
  },
  Button: (props: Record<string, any>) => (
    <button
      type="button"
      disabled={props.disabled}
      onClick={props.onClick}
      onMouseEnter={props.onMouseEnter}
      onFocus={props.onFocus}
    >
      {props.children}
    </button>
  ),
  FormInstance: class {},
  Tooltip: (props: { children: React.ReactNode }) => props.children,
  Modal: (props: Record<string, any>) =>
    props.open ? <div>{props.children}</div> : null,
}))

vi.mock('@/hooks/usePermission', () => ({ usePermission: () => true }))
vi.mock('@/hooks/useViewerOperationGuard', () => ({
  useViewerOperationGuard: () => ({
    viewerDenied: false,
    viewerOperationTip: '查看员仅支持只读',
  }),
}))
vi.mock('@/hooks/useTableHeight', () => ({
  useTableHeight: () => ({
    paginationRef: { current: null },
    rowHeight: 36,
    scrollY: 360,
    tableContainerRef: { current: null },
  }),
}))

vi.mock('@/ui/AddButton', () => ({ default: () => <button type="button">新增</button> }))
vi.mock('@/ui/EditButton', () => ({ default: () => <button type="button">编辑</button> }))
vi.mock('@/ui/DeleteButton', () => ({ default: () => <button type="button">删除</button> }))
vi.mock('@/ui/PrintButton', () => ({
  default: (props: { children?: React.ReactNode }) => (
    <button type="button">{props.children}</button>
  ),
}))
vi.mock('@/ui/PermissionButton', () => ({
  default: (props: Record<string, any>) => (
    <button
      type="button"
      disabled={props.disabled}
      onClick={props.onClick}
      onMouseEnter={props.onMouseEnter}
      onFocus={props.onFocus}
    >
      {props.children}
    </button>
  ),
}))
vi.mock('@/ui/AppPagination', () => ({ default: () => null }))
vi.mock('@/ui/FilterBar', () => ({
  default: (props: { children: React.ReactNode }) => <div>{props.children}</div>,
}))
vi.mock('@/ui/SelectedSummaryBar', () => ({ default: () => null }))
vi.mock('@/ui/FormErrorAlert', () => ({ default: () => null }))
vi.mock('@/ui/TableState', () => ({
  TableState: (props: { children: React.ReactNode }) => <div>{props.children}</div>,
}))

vi.mock('./YoumaiFinishedGoodsStockOutExcelImport', () => ({ default: () => null }))
vi.mock('./YoumaiFinishedGoodsStockOutSearch', () => ({ default: () => null }))
vi.mock('./YoumaiFinishedGoodsStockOutForm', () => ({ default: () => null }))
vi.mock('./YoumaiFinishedGoodsStockDetailDrawer', () => ({ default: () => null }))

vi.mock('./YoumaiFinishedGoodsStockOutTable', () => ({
  default: (props: { onSelect: (keys: React.Key[]) => void }) => (
    <button type="button" onClick={() => props.onSelect(['out-1'])}>
      选中出库记录
    </button>
  ),
}))

vi.mock('./YoumaiDelayApplicationModal', () => ({
  default: (props: {
    open: boolean
    selectedCount: number
    error: unknown
    onSubmit: (values: { expectedDeliveryDate: string, abnormalReason: string }) => Promise<void>
  }) => {
    state.delayModalOnSubmit = props.onSubmit
    return props.open
      ? (
          <div>
            <span>延期申请表弹窗</span>
            <span>选中数:{props.selectedCount}</span>
            {props.error ? <span>弹窗错误:{String(props.error)}</span> : null}
          </div>
        )
      : null
  },
}))

vi.mock('./usePrintYoumaiFinishedGoodsStockOut', () => ({
  usePrintYoumaiFinishedGoodsStockOut: () => ({
    printSelected: vi.fn(),
    isPrinting: false,
    preloadPrint: vi.fn(),
  }),
}))
vi.mock('./usePrintYoumaiLabel', () => ({
  usePrintYoumaiLabel: () => ({
    printLabels: vi.fn(),
    isPrinting: false,
    preloadPrint: vi.fn(),
  }),
}))
vi.mock('./useYoumaiFinishedGoodsStockOut', () => ({
  useBatchUpdateYoumaiFinishedGoodsStockOutStatus: () => ({ isPending: false, mutateAsync: vi.fn() }),
  useCreateYoumaiFinishedGoodsStockOut: () => ({ isPending: false, mutateAsync: vi.fn() }),
  useDeleteYoumaiFinishedGoodsStockOut: () => ({ isPending: false, mutateAsync: vi.fn() }),
  useImportYoumaiFinishedGoodsStockOut: () => ({ isPending: false, mutateAsync: vi.fn() }),
  useSyncYoumaiUnprintedOrders: () => ({ isPending: false, mutateAsync: vi.fn() }),
  useUpdateYoumaiFinishedGoodsStockOut: () => ({ isPending: false, mutateAsync: vi.fn() }),
  useYoumaiFinishedGoodsStockOutList: () => ({
    data: { items: records, total: 1 },
    isLoading: false,
    error: null,
    refetch: vi.fn(),
  }),
}))

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/youmai-finished-goods-stock-out']}>
      <YoumaiFinishedGoodsStockOutPage />
    </MemoryRouter>,
  )
}

describe('YoumaiFinishedGoodsStockOutPage delay application export', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    state.delayModalOnSubmit = undefined
  })

  afterEach(cleanup)

  it('disables delay export button without selection, opens modal on click, and exports selected records', async () => {
    renderPage()

    const triggerBtn = screen.getByRole('button', { name: /生成延期申请表/ })
    expect(triggerBtn).toBeDisabled()

    fireEvent.click(screen.getByRole('button', { name: '选中出库记录' }))
    expect(triggerBtn).toBeEnabled()
    expect(triggerBtn).toHaveTextContent('生成延期申请表(1)')

    fireEvent.click(triggerBtn)
    expect(screen.getByText('延期申请表弹窗')).toBeInTheDocument()
    expect(screen.getByText('选中数:1')).toBeInTheDocument()

    await act(async () => {
      await state.delayModalOnSubmit?.({
        expectedDeliveryDate: '2026-12-14',
        abnormalReason: '库存不足，需加工',
      })
    })

    await waitFor(() => {
      expect(state.exportDelay).toHaveBeenCalledWith(records, {
        expectedDeliveryDate: '2026-12-14',
        abnormalReason: '库存不足，需加工',
      })
    })
    expect(state.message.success).toHaveBeenCalledWith('已导出 1 条延期申请表')
    expect(screen.queryByText('延期申请表弹窗')).not.toBeInTheDocument()
  })

  it('keeps modal open and passes error when delay export fails', async () => {
    state.exportDelay.mockRejectedValueOnce(new Error('导出失败'))
    renderPage()

    fireEvent.click(screen.getByRole('button', { name: '选中出库记录' }))
    fireEvent.click(screen.getByRole('button', { name: /生成延期申请表/ }))

    await act(async () => {
      await state.delayModalOnSubmit?.({
        expectedDeliveryDate: '2026-12-14',
        abnormalReason: '库存不足，需加工',
      })
    })

    expect(screen.getByText('延期申请表弹窗')).toBeInTheDocument()
    expect(screen.getByText(/弹窗错误:Error: 导出失败/)).toBeInTheDocument()
  })
})
