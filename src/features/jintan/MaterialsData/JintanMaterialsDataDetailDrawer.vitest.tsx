import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import JintanMaterialsDataDetailDrawer from './JintanMaterialsDataDetailDrawer'

const record = {
  id: 'material-1',
  item_type: 'A' as const,
  material_model: '140U',
  material_name: '横梁',
  specification: '2米',
  material: '6063铝合金',
  remarks: '',
  created_at: '2026-01-01T00:00:00.000Z',
  updated_at: '2026-01-01T00:00:00.000Z',
}

const inventory = {
  id: 'inv-1',
  material_data_id: 'material-1',
  item_type: 'A' as const,
  material_model: '140U',
  material_name: '横梁',
  specification: '2米',
  material: '6063铝合金',
  quantity: 40,
  remarks: '',
  created_at: '2026-01-01T00:00:00.000Z',
  updated_at: '2026-01-01T00:00:00.000Z',
}

const state = vi.hoisted(() => ({
  stockInQuick: undefined as unknown,
  stockInFinish: undefined as ((values: unknown) => void) | undefined,
  stockOutQuick: undefined as unknown,
  stockOutFinish: undefined as ((values: unknown) => void) | undefined,
  createStockIn: vi.fn().mockResolvedValue(undefined),
  createStockOut: vi.fn().mockResolvedValue(undefined),
  adjustProps: undefined as
  | {
    currentQuantity: number
    initialRemarks: string
    onFinish: (values: unknown) => Promise<void>
  }
  | undefined,
  updateInventory: vi.fn().mockResolvedValue(undefined),
  denyInventory: false,
  inventoryLoading: false,
  inventoryData: undefined as typeof inventory | undefined,
  stockInTabProps: undefined as Record<string, unknown> | undefined,
  stockOutTabProps: undefined as Record<string, unknown> | undefined,
  message: { warning: vi.fn(), success: vi.fn(), error: vi.fn() },
}))

vi.mock('antd', () => ({
  Alert: (props: { title?: React.ReactNode }) => <div>{props.title}</div>,
  App: {
    useApp: () => ({ message: state.message }),
  },
  Button: (props: {
    children?: React.ReactNode
    disabled?: boolean
    onClick?: () => void
  }) => (
    <button type="button" disabled={props.disabled} onClick={props.onClick}>
      {props.children}
    </button>
  ),
  Drawer: (props: { title?: React.ReactNode, children?: React.ReactNode }) => (
    <div>
      <div>{props.title}</div>
      {props.children}
    </div>
  ),
  FormInstance: class {},
  Modal: (props: {
    title?: React.ReactNode
    children?: React.ReactNode
    open?: boolean
  }) =>
    props.open
      ? (
          <div>
            <div>{props.title}</div>
            {props.children}
          </div>
        )
      : null,
  Tabs: (props: {
    items?: { key: string, label: React.ReactNode, children?: React.ReactNode }[]
  }) => (
    <div>
      {props.items?.map((item, index) => (
        <div key={item.key}>
          <div>{item.label}</div>
          {index === 0 ? item.children : null}
        </div>
      ))}
    </div>
  ),
  Tooltip: (props: { children?: React.ReactNode }) => props.children,
}))

vi.mock('@/hooks/usePermission', () => ({
  usePermission: (key: string) =>
    !(state.denyInventory && key.endsWith('-inventory')),
}))
vi.mock('@/ui/FormErrorAlert', () => ({
  default: (props: { error: unknown }) =>
    props.error ? <div>表单错误提示</div> : null,
}))
vi.mock('@/hooks/useViewerOperationGuard', () => ({
  useViewerOperationGuard: () => ({
    viewerDenied: false,
    viewerOperationTip: '无操作权限',
  }),
}))

vi.mock('./useJintanMaterialsDataDetail', () => ({
  useJintanMaterialsInventoryDetail: () => ({
    data: state.inventoryData,
    isLoading: state.inventoryLoading,
    error: null,
    refetch: vi.fn(),
  }),
}))

vi.mock('./JintanMaterialsStockRecordsTabs', () => ({
  JintanMaterialsStockInRecordsTab: (props: Record<string, unknown>) => {
    state.stockInTabProps = props
    return <div>入库记录表格</div>
  },
  JintanMaterialsStockOutRecordsTab: (props: Record<string, unknown>) => {
    state.stockOutTabProps = props
    return <div>出库记录表格</div>
  },
}))

vi.mock('../MaterialsInventory/useJintanMaterialsInventory', () => ({
  useUpdateJintanMaterialsInventory: () => ({
    isPending: false,
    mutateAsync: state.updateInventory,
  }),
}))
vi.mock('../JintanInventoryAdjustmentRecordsTab', () => ({
  default: () => <div>调整记录表格</div>,
}))
vi.mock('../JintanInventoryAdjustForm', () => ({
  default: (props: NonNullable<typeof state.adjustProps>) => {
    state.adjustProps = props
    return <div>调整库存表单</div>
  },
}))

vi.mock('../MaterialsStockIn/useJintanMaterialsStockIn', () => ({
  useCreateJintanMaterialsStockIn: () => ({
    isPending: false,
    mutateAsync: state.createStockIn,
  }),
}))
vi.mock('../MaterialsStockOut/useJintanMaterialsStockOut', () => ({
  useCreateJintanMaterialsStockOut: () => ({
    isPending: false,
    mutateAsync: state.createStockOut,
  }),
}))

vi.mock('../MaterialsStockIn/JintanMaterialsStockInForm', () => ({
  default: (props: {
    quickInventory?: unknown
    onFinish: (values: unknown) => void
  }) => {
    state.stockInQuick = props.quickInventory
    state.stockInFinish = props.onFinish
    return <div>入库表单</div>
  },
}))
vi.mock('../MaterialsStockOut/JintanMaterialsStockOutForm', () => ({
  default: (props: {
    quickInventory?: unknown
    onFinish: (values: unknown) => void
  }) => {
    state.stockOutQuick = props.quickInventory
    state.stockOutFinish = props.onFinish
    return <div>出库表单</div>
  },
}))

function renderDrawer() {
  return render(
    <JintanMaterialsDataDetailDrawer open record={record} onClose={() => {}} />,
  )
}

describe('JintanMaterialsDataDetailDrawer', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    state.stockInQuick = undefined
    state.stockInFinish = undefined
    state.stockOutQuick = undefined
    state.stockOutFinish = undefined
    state.adjustProps = undefined
    state.denyInventory = false
    state.inventoryLoading = false
    state.inventoryData = inventory
    state.stockInTabProps = undefined
    state.stockOutTabProps = undefined
  })

  afterEach(() => cleanup())

  it('renders the record header, inventory quantity and record tabs', () => {
    renderDrawer()

    expect(screen.getByText('素材详情')).toBeInTheDocument()
    expect(screen.getByText('A / 140U / 横梁 / 2米')).toBeInTheDocument()
    expect(screen.getByText('40')).toBeInTheDocument()
    expect(screen.getByText('入库记录')).toBeInTheDocument()
    expect(screen.getByText('出库记录')).toBeInTheDocument()
    expect(screen.getByText('调整记录')).toBeInTheDocument()
  })

  it('quick stock-in locks the inventory and submits through the create mutation', async () => {
    renderDrawer()

    fireEvent.click(screen.getByRole('button', { name: '新建入库' }))

    expect(screen.getByText('新建素材入库')).toBeInTheDocument()
    expect(state.stockInQuick).toMatchObject({ id: 'inv-1', quantity: 40 })

    state.stockInFinish?.({ inventory_id: 'inv-1', quantity: 5, remarks: '' })
    await vi.waitFor(() =>
      expect(state.createStockIn).toHaveBeenCalledWith({
        inventory_id: 'inv-1',
        quantity: 5,
        remarks: '',
      }),
    )
  })

  it('quick stock-out locks the inventory and submits through the create mutation', async () => {
    renderDrawer()

    fireEvent.click(screen.getByRole('button', { name: '新建出库' }))

    expect(screen.getByText('新建素材出库')).toBeInTheDocument()
    expect(state.stockOutQuick).toMatchObject({ id: 'inv-1', quantity: 40 })

    state.stockOutFinish?.({ inventory_id: 'inv-1', quantity: 2, remarks: '' })
    await vi.waitFor(() =>
      expect(state.createStockOut).toHaveBeenCalledWith({
        inventory_id: 'inv-1',
        quantity: 2,
        remarks: '',
      }),
    )
  })

  it('adjusts the inventory directly through the update mutation', async () => {
    renderDrawer()

    fireEvent.click(screen.getByRole('button', { name: '调整库存' }))

    expect(screen.getByText('调整素材库存')).toBeInTheDocument()
    expect(state.adjustProps).toMatchObject({
      currentQuantity: 40,
      initialRemarks: '',
    })

    await act(async () => {
      await state.adjustProps?.onFinish({ quantity: 45, remarks: '月底盘点' })
    })

    expect(state.updateInventory).toHaveBeenCalledWith({
      id: 'inv-1',
      values: { quantity: 45, remarks: '月底盘点' },
    })
    expect(state.createStockIn).not.toHaveBeenCalled()
    expect(state.createStockOut).not.toHaveBeenCalled()
    expect(state.message.success).toHaveBeenCalledWith('素材库存调整成功')
    expect(screen.queryByText('调整素材库存')).not.toBeInTheDocument()
  })

  it('keeps the adjust modal open and shows the error when saving fails', async () => {
    state.updateInventory.mockRejectedValueOnce(new Error('保存失败'))
    renderDrawer()

    fireEvent.click(screen.getByRole('button', { name: '调整库存' }))
    await act(async () => {
      await state.adjustProps?.onFinish({ quantity: 45, remarks: '' })
    })

    expect(screen.getByText('调整素材库存')).toBeInTheDocument()
    expect(screen.getByText('表单错误提示')).toBeInTheDocument()
    expect(state.message.success).not.toHaveBeenCalled()
  })

  it('hides the adjust button without the inventory permission', () => {
    state.denyInventory = true
    renderDrawer()

    expect(
      screen.queryByRole('button', { name: '调整库存' }),
    ).not.toBeInTheDocument()
    expect(screen.queryByText('调整记录')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: '新建入库' })).toBeInTheDocument()
  })

  it('mounts record tabs with materialDataId immediately before inventory finishes loading', () => {
    state.inventoryData = undefined
    state.inventoryLoading = true
    renderDrawer()

    expect(screen.getByText('入库记录')).toBeInTheDocument()
    expect(screen.getByText('出库记录')).toBeInTheDocument()
    expect(screen.getByText('调整记录')).toBeInTheDocument()
    expect(state.stockInTabProps).toEqual({ materialDataId: 'material-1' })
  })
})
