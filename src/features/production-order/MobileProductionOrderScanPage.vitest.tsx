import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import MobileProductionOrderScanPage from './MobileProductionOrderScanPage'

const mocks = vi.hoisted(() => ({
  role: 'employee' as string,
  operations: vi.fn(),
  salesDetail: vi.fn(),
  isAudited: false,
  message: { error: vi.fn(), success: vi.fn(), warning: vi.fn() },
  updateProductionOrderItem: vi.fn(),
  addProductionOrderItem: vi.fn(),
  getEmployeeOrderByDate: vi.fn(),
  createProductionOrder: vi.fn(),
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
    role: mocks.role,
    employeeProfile: { id: 'emp1', name: '张三' },
  }),
}))

vi.mock('@/services/apiProductionOrders', () => ({
  createProductionOrder: mocks.createProductionOrder,
  getEmployeeOrderByDate: mocks.getEmployeeOrderByDate,
}))

vi.mock('@/services/apiProductionOrderItems', () => ({
  addProductionOrderItem: mocks.addProductionOrderItem,
  updateProductionOrderItem: mocks.updateProductionOrderItem,
}))

vi.mock('./useProductionOrders', () => ({
  useProductionOrder: () => ({ data: { is_audited: mocks.isAudited } }),
}))

vi.mock('./useProcessStandards', () => ({
  useSalesOrderByProjectNo: mocks.salesDetail,
  useSalesOrdersProjectNos: () => ({
    data: [
      {
        project_no: 'P001',
        product_model: 'M1',
        material_code: 'MAT-1',
        length_mm: 1200,
        customer_model: 'C1',
      },
    ],
  }),
  useOperationsByModel: mocks.operations,
}))

vi.mock('./useMachineEquipmentOptions', () => ({
  useMachineEquipmentOptions: () => ({ data: [] }),
}))

vi.mock('./ProjectNoScanButton', () => ({ default: () => null }))

vi.mock('@/ui/mobile/MobileBottomSelectSheet', () => ({
  default: ({
    open,
    options,
    onSelect,
    onClose,
  }: {
    open: boolean
    options: Array<{ value: string, label: string }>
    onSelect: (value: string) => void
    onClose: () => void
  }) =>
    open
      ? (
          <div>
            {options.map(option => (
              <button
                key={option.value}
                type="button"
                onClick={() => {
                  onSelect(option.value)
                  onClose()
                }}
              >
                选项:{option.label}
              </button>
            ))}
          </div>
        )
      : null,
}))

const EDITING_ITEM = {
  id: 'item1',
  order_id: 'order1',
  standard_seconds: 0,
  theoretical_seconds: 0,
  project_no: 'P001',
  product_model: 'M1',
  length_mm: 1200,
  customer_model: 'C1',
  operation: '精切',
  machine_equipment_id: 'm1',
  incoming_qualified_quantity: 10,
  qualified_quantity: 8,
  defect_quantity_1: 1,
  defect_quantity_2: 1,
  outsource_defect_quantity: 0,
  outsource_defect_reason: null,
  outsource_unit: null,
  setup_defect_quantity: 0,
  setup_responsible: null,
  remark: '原备注',
}

function renderPage(state?: Record<string, unknown>) {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[{ pathname: '/scan', state }]}>
        <Routes>
          <Route path="/scan" element={<MobileProductionOrderScanPage />} />
          <Route path="/back" element={<div>已返回</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

// 覆盖率模式下 userEvent 多步表单交互偶发超过默认 5s，单独放宽
describe('MobileProductionOrderScanPage', { timeout: 15_000 }, () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.role = 'employee'
    mocks.isAudited = false
    mocks.salesDetail.mockReturnValue({ data: undefined })
    mocks.operations.mockImplementation(({ partNo }) => ({
      data: partNo === 'MAT-1'
        ? {
            matchLevel: 'type-a',
            records: [
              { operation: '精切', standard_seconds: 12, theoretical_seconds: 10 },
              { operation: '切割', standard_seconds: 0, theoretical_seconds: 20 },
            ],
          }
        : { matchLevel: 'type-b', records: [] },
    }))
  })

  afterEach(() => {
    cleanup()
  })

  it('非员工端账号显示不可使用提示', () => {
    mocks.role = 'admin'
    renderPage()

    expect(screen.getByText('当前账号不可使用扫码录入')).toBeTruthy()
  })

  it('编辑模式带出原明细，保存后调用更新并返回', async () => {
    const user = userEvent.setup()
    mocks.updateProductionOrderItem.mockResolvedValue(undefined)
    renderPage({ editingItem: EDITING_ITEM, returnTo: '/back' })

    expect(screen.getByText('编辑工序明细')).toBeTruthy()
    expect(screen.getByText('P001')).toBeTruthy()
    expect(screen.getByDisplayValue('原备注')).toBeTruthy()

    await user.click(screen.getByRole('button', { name: /保存工序明细/ }))

    await waitFor(() =>
      expect(mocks.updateProductionOrderItem).toHaveBeenCalledWith({
        id: 'item1',
        values: expect.objectContaining({
          project_no: 'P001',
          operation: '精切',
          machine_equipment_id: 'm1',
          incoming_qualified_quantity: 10,
          qualified_quantity: 8,
          standard_seconds: 12,
          theoretical_seconds: 10,
          remark: '原备注',
        }),
      }),
    )
    expect(mocks.message.success).toHaveBeenCalledWith('工序明细已更新')
    expect(await screen.findByText('已返回')).toBeTruthy()
  })

  it('编辑机器编号为「无」的明细时显示「无」，可直接保存', async () => {
    const user = userEvent.setup()
    mocks.updateProductionOrderItem.mockResolvedValue(undefined)
    renderPage({
      editingItem: { ...EDITING_ITEM, machine_equipment_id: null },
      returnTo: '/back',
    })

    expect(screen.getByRole('button', { name: /^无/ })).toBeTruthy()

    await user.click(screen.getByRole('button', { name: /保存工序明细/ }))

    await waitFor(() =>
      expect(mocks.updateProductionOrderItem).toHaveBeenCalledWith({
        id: 'item1',
        values: expect.objectContaining({ machine_equipment_id: null }),
      }),
    )
    expect(mocks.message.error).not.toHaveBeenCalledWith('请选择机器编号')
  })

  it('列表缺少项目时按项目号补查料号，带入唯一标准并保留已有理论秒数', async () => {
    const user = userEvent.setup()
    mocks.salesDetail.mockImplementation(projectNo => ({
      data: projectNo === 'P002' ? { ...EDITING_ITEM, project_no: projectNo, material_code: 'MAT-1' } : undefined,
    }))
    renderPage({ editingItem: { ...EDITING_ITEM, project_no: 'P002', theoretical_seconds: 17 }, returnTo: '/back' })
    await user.click(screen.getByRole('button', { name: /保存工序明细/ }))
    expect(mocks.operations).toHaveBeenCalledWith({ model: 'M1', length: 1200, partNo: 'MAT-1' })
    expect(mocks.updateProductionOrderItem).toHaveBeenCalledWith({
      id: 'item1',
      values: expect.objectContaining({ standard_seconds: 12, theoretical_seconds: 17 }),
    })
  })

  it('匹配失败也不会把原有工时清零', async () => {
    const user = userEvent.setup()
    mocks.operations.mockReturnValue({ isError: true })
    renderPage({ editingItem: { ...EDITING_ITEM, standard_seconds: 100, theoretical_seconds: 327 }, returnTo: '/back' })
    await user.click(screen.getByRole('button', { name: /保存工序明细/ }))
    expect(mocks.updateProductionOrderItem).toHaveBeenCalledWith({
      id: 'item1',
      values: expect.objectContaining({ standard_seconds: 100, theoretical_seconds: 327 }),
    })
  })

  it('更换工序时可使用明确维护的零秒标准，理论秒数随工序更新', async () => {
    const user = userEvent.setup()
    renderPage({ editingItem: { ...EDITING_ITEM, standard_seconds: 100, theoretical_seconds: 327 }, returnTo: '/back' })
    await user.click(screen.getByRole('button', { name: /^精切/ }))
    await user.click(screen.getByRole('button', { name: '选项:切割' }))
    await user.click(screen.getByRole('button', { name: /请选择机器编号/ }))
    await user.click(screen.getByRole('button', { name: '选项:无' }))
    await user.click(screen.getByRole('button', { name: /保存工序明细/ }))
    expect(mocks.updateProductionOrderItem).toHaveBeenCalledWith({
      id: 'item1',
      values: expect.objectContaining({ operation: '切割', standard_seconds: 0, theoretical_seconds: 20 }),
    })
  })

  it('已审核的工单不能通过员工编辑页提交', async () => {
    const user = userEvent.setup()
    mocks.isAudited = true
    renderPage({ editingItem: EDITING_ITEM })
    await user.click(screen.getByRole('button', { name: /保存工序明细/ }))
    expect(mocks.updateProductionOrderItem).not.toHaveBeenCalled()
    expect(mocks.message.error).toHaveBeenCalledWith(expect.stringContaining('已审核'))
  })

  it('新建时依次校验项目号、工序、机器与来料数量', async () => {
    const user = userEvent.setup()
    renderPage()

    const submit = screen.getByRole('button', { name: /提交工序明细/ })

    await user.click(submit)
    expect(mocks.message.error).toHaveBeenLastCalledWith('请选择项目号')

    await user.click(screen.getByRole('button', { name: /请选择项目号/ }))
    await user.click(screen.getByRole('button', { name: '选项:P001' }))
    await user.click(submit)
    expect(mocks.message.error).toHaveBeenLastCalledWith('请选择工序')

    await user.click(screen.getByRole('button', { name: /请选择工序/ }))
    await user.click(screen.getByRole('button', { name: '选项:精切' }))
    await user.click(submit)
    expect(mocks.message.error).toHaveBeenLastCalledWith('请选择机器编号')

    await user.click(screen.getByRole('button', { name: /请选择机器编号/ }))
    await user.click(screen.getByRole('button', { name: '选项:无' }))

    const [, qualifiedInput] = screen.getAllByRole('spinbutton')
    await user.type(qualifiedInput, '5')
    await user.click(submit)
    expect(mocks.message.error).toHaveBeenLastCalledWith(
      '来料接收数不能小于成品合格数与不良数之和',
    )
    expect(mocks.addProductionOrderItem).not.toHaveBeenCalled()
  })
})
