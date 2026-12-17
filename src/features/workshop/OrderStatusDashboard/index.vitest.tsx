import type { OrderStatusDashboardItem } from '@/services/apiOrderStatusDashboard'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { App } from 'antd'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createDashboardOrder, createScreenshotDashboardOrders, DASHBOARD_JOB_COLUMNS } from '@/test/fixtures/orderStatusDashboard'
import OrderStatusDashboard from './index'
import { useOrderStatusDashboard } from './useOrderStatusDashboard'

const mocks = vi.hoisted(() => ({
  rpc: vi.fn(),
  canStockIn: false,
  exportExcel: vi.fn(),
  refetch: vi.fn(async () => undefined),
  role: 'admin',
  canManageStatus: false,
  pages: {} as Record<number, OrderStatusDashboardItem[]>,
  isPlaceholderData: false,
}))

vi.mock('@/utils/orderStatusDashboardExcel', () => ({ exportOrderStatusDashboardToExcel: mocks.exportExcel }))
vi.mock('@/contexts/useAuth', () => ({ useAuth: () => ({ role: mocks.role }) }))
vi.mock('@/services/supabase', () => ({ default: { rpc: mocks.rpc } }))
vi.mock('@/hooks/useViewerOperationGuard', () => ({
  useViewerOperationGuard: () => ({ viewerDenied: false }),
}))
vi.mock('@/hooks/usePermission', () => ({
  usePermission: (key: string) => key === 'page:workshop-misc-materials-stock-in' ? mocks.canStockIn : mocks.canManageStatus,
}))
vi.mock('@/features/workshop/OrderList/useWorkshopOrders', () => ({
  useBatchUpdateWorkshopOrderStatuses: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useWorkshopOrderModels: () => ({ data: ['105-268'] }),
}))
vi.mock('./useOrderStatusDashboard', () => ({
  ORDER_STATUS_DASHBOARD_KEY: 'order-status-dashboard',
  useOrderStatusDashboard: vi.fn(({ page }: { page: number }) => ({
    data: { items: mocks.pages[page] ?? [], jobColumns: DASHBOARD_JOB_COLUMNS, total: 40 },
    isLoading: false,
    isPlaceholderData: mocks.isPlaceholderData,
    refetch: mocks.refetch,
  })),
}))
vi.mock('./ExtrusionDetailModal', () => ({ ExtrusionDetailModal: () => null }))
vi.mock('./PrecisionCuttingDetailModal', () => ({ PrecisionCuttingDetailModal: () => null }))
vi.mock('./ProductionDetailModal', () => ({ ProductionDetailModal: () => null }))
vi.mock('./TransferDetailModal', () => ({ TransferDetailModal: () => null }))

function renderPage(page = 1) {
  const router = createMemoryRouter([
    { path: '/production-scheduling', element: <App><OrderStatusDashboard /></App> },
  ], { initialEntries: [`/production-scheduling?page=${page}&pageSize=20`] })
  const client = new QueryClient()
  const view = render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return { ...view, router, client }
}

describe('订单现状转库存料', () => {
  beforeEach(() => {
    mocks.rpc.mockReset()
    mocks.role = 'warehouse_admin'
    mocks.canManageStatus = false
    mocks.canStockIn = true
    mocks.isPlaceholderData = false
    mocks.pages = {
      1: [createDashboardOrder({ inventoryQuantity: 17, convertedQuantity: 3, color_name: '银色', status: '已结案' })],
    }
  })

  it('确认时按已选项目整行转入，重复点击只打开一次，刷新来源和目标库存', async () => {
    mocks.rpc.mockResolvedValue({ data: 'stock-in-id', error: null })
    const { client } = renderPage()
    const invalidation = vi.spyOn(client, 'invalidateQueries')
    const convert = screen.getByRole('button', { name: '转为库存料' })
    fireEvent.click(convert)
    fireEvent.click(convert)
    const dialog = await screen.findByRole('dialog')
    expect(dialog).toHaveTextContent('P-1')
    expect(dialog).toHaveTextContent('17 支')
    expect(dialog).toHaveTextContent('250')
    expect(within(dialog).getByRole('radio', { name: '半成品' })).toBeChecked()
    expect(within(dialog).getByRole('textbox', { name: '颜色' })).toHaveValue('银色')
    expect(mocks.rpc).not.toHaveBeenCalled()
    fireEvent.click(within(dialog).getByText('确认转入'))
    await waitFor(() => expect(invalidation).toHaveBeenCalledTimes(6))
    expect(mocks.rpc).toHaveBeenCalledOnce()
    expect(mocks.rpc).toHaveBeenCalledWith('convert_workshop_order_stock', {
      p_order_id: 'order-1',
      p_expected: {
        projectNo: 'P-1',
        model: '105-268',
        customerModel: mocks.pages[1][0].customer_model,
        orderColor: '银色',
        color: '银色',
        stage: '半成品',
        lengthMm: 250,
        quantity: 17,
        converted: 3,
      },
    })
    expect(invalidation.mock.calls.map(([args]) => args?.queryKey?.[0])).toEqual(expect.arrayContaining([
      'order-status-dashboard',
      'workshop-misc-materials-data',
      'workshop-misc-materials-categories',
      'workshop-misc-materials-stock-in',
      'workshop-misc-materials-inventory',
      'workshop-misc-materials-monthly-report',
    ]))
    expect(await screen.findByText(/项目 P-1 的半成品入库记录（17 支）创建成功/)).toBeTruthy()
  })

  it.each([['原材料', ' 黑色 ', '黑色'], ['成品', '', '']])('转入%s可改色或清空，原订单颜色独立校验', async (stage, input, color) => {
    mocks.rpc.mockResolvedValue({ data: 'stock-in-id', error: null })
    renderPage()
    expect(screen.getByText('银色')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '转为库存料' }))
    const dialog = within(await screen.findByRole('dialog'))
    fireEvent.click(dialog.getByRole('radio', { name: stage }))
    fireEvent.change(dialog.getByRole('textbox', { name: '颜色' }), { target: { value: input } })
    fireEvent.click(dialog.getByText('确认转入'))
    await waitFor(() => expect(mocks.rpc).toHaveBeenCalledWith('convert_workshop_order_stock', expect.objectContaining({
      p_expected: expect.objectContaining({ stage, color, orderColor: '银色' }),
    })))
    expect(mocks.pages[1][0].color_name).toBe('银色')
  })

  it('生产中未达到结案条件也可转入，取消不提交', async () => {
    const user = userEvent.setup()
    mocks.pages[1][0].status = '生产中'
    renderPage()
    await user.click(screen.getByRole('button', { name: '转为库存料' }))
    const dialog = await screen.findByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: /取.*消/ }))
    // jsdom 不会自动触发离场过渡事件。
    await waitFor(() => {
      fireEvent.transitionEnd(dialog)
      expect(screen.queryByRole('dialog')).toBeNull()
    })
    expect(mocks.rpc).not.toHaveBeenCalled()
  })

  it('库存已变化时不重试，提示核对并重新取得项目库存', async () => {
    mocks.rpc.mockResolvedValue({ error: { code: 'P0001', message: '项目库存已变化' } })
    const { client } = renderPage()
    const invalidation = vi.spyOn(client, 'invalidateQueries')
    fireEvent.click(screen.getByRole('button', { name: '转为库存料' }))
    fireEvent.click(await screen.findByText('确认转入'))
    expect(await screen.findByText(/项目库存已变化/)).toBeTruthy()
    expect(invalidation).toHaveBeenCalledExactlyOnceWith({ queryKey: ['order-status-dashboard'] })
    expect(mocks.rpc).toHaveBeenCalledOnce()
  })

  it.each([
    ['viewer', true, false],
    ['employee', false, false],
    ['warehouse_admin', true, true],
  ] as const)('禁用查看员、无入库权限和翻页中操作 %s', (role, canStockIn, loading) => {
    mocks.role = role
    mocks.canStockIn = canStockIn
    mocks.isPlaceholderData = loading
    renderPage()
    expect(screen.getByRole('button', { name: '转为库存料' })).toBeDisabled()
  })
})

function getExportButton(): HTMLElement {
  return screen.getByText('导出当前页').closest('button')!
}

async function exportPage(): Promise<void> {
  const count = mocks.exportExcel.mock.calls.length
  fireEvent.click(getExportButton())
  await waitFor(() => expect(mocks.exportExcel).toHaveBeenCalledTimes(count + 1))
  await waitFor(() => expect(getExportButton()).not.toHaveClass('ant-btn-loading'))
}

async function filterColumn(header: string, value: string): Promise<void> {
  const column = screen.getByRole('columnheader', { name: new RegExp(`^${header}(?:\\s|$)`) })
  fireEvent.click(within(column).getByRole('button', { name: 'filter' }))
  const menu = await screen.findByRole('menu')
  fireEvent.click(within(menu).getByText(value, { exact: true }))
  fireEvent.click(screen.getByRole('button', { name: /OK|确.*定/ }))
}

describe('OrderStatusDashboard current-page export', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.role = 'admin'
    mocks.canManageStatus = false
    mocks.isPlaceholderData = false
    mocks.pages = {
      1: createScreenshotDashboardOrders(),
      2: [createDashboardOrder({ id: 'page-2-a', project_no: 'P-20', customer: '客户A' }), createDashboardOrder({ id: 'page-2-b', project_no: 'P-10', customer: '客户B' })],
    }
  })

  it('exports only the loaded page, preserves sorting and switches pages with correct numbering', async () => {
    renderPage(2)
    await exportPage()
    expect(mocks.exportExcel).toHaveBeenLastCalledWith(mocks.pages[2], DASHBOARD_JOB_COLUMNS, 20)
    fireEvent.click(screen.getByRole('columnheader', { name: /项目号/ }))
    await exportPage()
    expect(mocks.exportExcel.mock.calls.at(-1)![0].map((row: OrderStatusDashboardItem) => row.project_no)).toEqual(['P-10', 'P-20'])
    fireEvent.click(screen.getByRole('button', { name: '页 1' }))
    await exportPage()
    expect(mocks.exportExcel.mock.calls.at(-1)![0]).toHaveLength(5)
    expect(mocks.exportExcel.mock.calls.at(-1)![2]).toBe(0)
    expect(mocks.exportExcel.mock.calls.at(-1)![0].every((row: OrderStatusDashboardItem) => row.id.startsWith('order-'))).toBe(true)
  }, 20000)

  it('exports column-filtered rows and recomputes them after refresh; reset restores the page', async () => {
    renderPage(2)
    await filterColumn('客户', '客户A')
    await exportPage()
    expect(mocks.exportExcel.mock.calls.at(-1)![0].map((row: OrderStatusDashboardItem) => row.id)).toEqual(['page-2-a'])
    expect(mocks.exportExcel.mock.calls.at(-1)![2]).toBe(20)
    mocks.refetch.mockImplementationOnce(async () => {
      mocks.pages[2] = [createDashboardOrder({ id: 'refreshed', project_no: 'NEW', customer: '客户A', order_quantity: 999 })]
    })
    fireEvent.click(screen.getByRole('button', { name: /刷.*新/ }))
    await waitFor(() => expect(mocks.refetch).toHaveBeenCalledOnce())
    await waitFor(() => expect(getExportButton()).not.toBeDisabled())
    await exportPage()
    expect(mocks.exportExcel.mock.calls.at(-1)![0][0]).toMatchObject({ id: 'refreshed', order_quantity: 999 })
    fireEvent.click(screen.getByRole('button', { name: /重.*置/ }))
    await exportPage()
    expect(mocks.exportExcel.mock.calls.at(-1)![0]).toHaveLength(5)
    expect(mocks.exportExcel.mock.calls.at(-1)![2]).toBe(0)
  }, 20000)

  it('disables export when a persisted column filter leaves the next page empty', async () => {
    renderPage(2)
    await filterColumn('客户', '客户A')
    fireEvent.click(screen.getByRole('button', { name: '页 1' }))
    await waitFor(() => expect(getExportButton()).toBeDisabled())
    expect(mocks.exportExcel).not.toHaveBeenCalled()
  }, 20000)

  it('disables export while switching pages and preserves administrator-only access', () => {
    mocks.isPlaceholderData = true
    const view = renderPage()
    expect(getExportButton()).toBeDisabled()
    view.unmount()
    mocks.role = 'employee'
    renderPage()
    expect(screen.queryByRole('button', { name: '导出当前页' })).not.toBeInTheDocument()
  })

  it('submits a filter with Enter and preserves it when switching status tabs', () => {
    const { router } = renderPage(2)

    const closedTab = screen.getByRole('tab', { name: '已结案' })
    expect(screen.getByRole('tab', { name: '生产中' })).toHaveAttribute('aria-selected', 'true')
    const productionPanel = screen.getByRole('tabpanel', { name: '生产中' })
    const projectInput = within(productionPanel).getByRole('textbox', { name: '项目号' })
    fireEvent.change(projectInput, { target: { value: 'P-10' } })
    fireEvent.keyDown(projectInput, { key: 'Enter', code: 'Enter' })
    expect(new URLSearchParams(router.state.location.search).get('projectNo')).toBe('P-10')

    fireEvent.click(closedTab)
    expect(closedTab).toHaveAttribute('aria-selected', 'true')
    const params = new URLSearchParams(router.state.location.search)
    expect(params.get('status')).toBe('已结案')
    expect(params.get('page')).toBe('1')
    const closedPanel = screen.getByRole('tabpanel', { name: '已结案' })
    expect(within(closedPanel).getByRole('textbox', { name: '项目号' })).toHaveValue('P-10')
  })

  it('型号与客户型号分别提交，换页签保留条件，单独清空不影响另一栏，重置清除两栏', () => {
    const { router } = renderPage(2)
    const params = () => new URLSearchParams(router.state.location.search)
    const model = screen.getByRole('textbox', { name: '型号' })
    const customerModel = screen.getByRole('textbox', { name: '客户型号' })
    fireEvent.change(model, { target: { value: ' 150*3铝片 ' } })
    fireEvent.change(customerModel, { target: { value: ' 222-167 ' } })
    fireEvent.keyDown(customerModel, { key: 'Enter', code: 'Enter' })
    expect(params().get('model')).toBe('150*3铝片')
    expect(params().get('customerModel')).toBe('222-167')
    expect(params().get('page')).toBe('1')
    expect(vi.mocked(useOrderStatusDashboard).mock.lastCall?.[0].filters).toMatchObject({
      model: '150*3铝片',
      customerModel: '222-167',
      status: '生产中',
    })

    fireEvent.change(model, { target: { value: '' } })
    fireEvent.click(screen.getByRole('button', { name: /搜.*索/ }))
    expect(params().has('model')).toBe(false)
    expect(params().get('customerModel')).toBe('222-167')
    fireEvent.click(screen.getByRole('tab', { name: '已结案' }))
    const panel = within(screen.getByRole('tabpanel', { name: '已结案' }))
    expect(panel.getByRole('textbox', { name: '客户型号' })).toHaveValue('222-167')
    expect(vi.mocked(useOrderStatusDashboard).mock.lastCall?.[0].filters).toMatchObject({
      model: undefined,
      customerModel: '222-167',
      status: '已结案',
    })
    fireEvent.click(panel.getByRole('button', { name: /重.*置/ }))
    expect(params().has('customerModel')).toBe(false)
    expect(params().has('model')).toBe(false)
    expect(panel.getByRole('textbox', { name: '客户型号' })).toHaveValue('')
  }, 20000)

  it('使用型号表头筛选时保留客户型号条件', async () => {
    const { router } = renderPage()
    const params = () => new URLSearchParams(router.state.location.search)
    const input = screen.getByRole('textbox', { name: '客户型号' })
    fireEvent.change(input, { target: { value: '222-167' } })
    fireEvent.keyDown(input, { key: 'Enter', code: 'Enter' })
    await filterColumn('型号', '105-268')
    expect(params().get('model')).toBe('105-268')
    expect(params().get('customerModel')).toBe('222-167')
  }, 20000)

  it('按颜色精筛同型号订单，导出只保留指定颜色', async () => {
    mocks.pages[1] = [
      createDashboardOrder({ id: 'silver', color_name: '银色' }),
      createDashboardOrder({ id: 'blue', color_name: '蓝色' }),
      createDashboardOrder({ id: 'empty', color_name: null }),
    ]
    renderPage()
    await filterColumn('颜色', '银色')
    await exportPage()
    expect(mocks.exportExcel.mock.calls.at(-1)![0]).toEqual([mocks.pages[1][0]])
  }, 20000)

  it('客户型号本页精筛不丢失手输的部分型号，导出只包含可见订单', async () => {
    mocks.pages[1] = [
      createDashboardOrder({ id: 'keep', product_model: '105-268', customer_model: '222-167叶片3孔盖板' }),
      createDashboardOrder({ id: 'omit', product_model: '105-268', customer_model: '222-167叶片1孔盖板' }),
    ]
    const { router } = renderPage()
    const params = () => new URLSearchParams(router.state.location.search)
    fireEvent.change(screen.getByRole('textbox', { name: '客户型号' }), { target: { value: '222-167' } })
    const model = screen.getByRole('textbox', { name: '型号' })
    fireEvent.change(model, { target: { value: '105- 105-268' } })
    fireEvent.keyDown(model, { key: 'Enter', code: 'Enter' })
    await filterColumn('客户型号', '222-167叶片3孔盖板')
    expect(params().get('model')).toBe('105- 105-268')
    expect(params().get('customerModel')).toBe('222-167')
    await exportPage()
    expect(mocks.exportExcel.mock.calls.at(-1)![0]).toEqual([mocks.pages[1][0]])
  }, 20000)

  it('omits external field labels in the search bar while keeping placeholders and accessible names on both tabs', () => {
    renderPage(1)

    const assertSearchBarWithoutExternalLabels = (tabName: '生产中' | '已结案') => {
      const panel = screen.getByRole('tabpanel', { name: tabName })
      const filterRegion = within(panel).getByRole('region', { name: '筛选条件' })

      expect(filterRegion.querySelectorAll('label')).toHaveLength(0)
      for (const labelText of ['交货日期', '项目号', '客户', '型号', '客户型号', '料号', '状态']) {
        expect(within(filterRegion).queryByText(labelText, { exact: true })).not.toBeInTheDocument()
      }

      expect(within(filterRegion).getByRole('textbox', { name: '交货日期' })).toHaveAttribute('placeholder', '交货日期')
      for (const fieldName of ['项目号', '客户', '型号', '客户型号', '料号']) {
        expect(within(filterRegion).getByRole('textbox', { name: fieldName })).toHaveAttribute('placeholder', fieldName)
      }
      expect(within(filterRegion).getByRole('combobox', { name: '生产状态' })).toBeInTheDocument()
      expect(within(filterRegion).getByText('生产状态')).toBeInTheDocument()
    }

    assertSearchBarWithoutExternalLabels('生产中')
    fireEvent.click(screen.getByRole('tab', { name: '已结案' }))
    assertSearchBarWithoutExternalLabels('已结案')
  })

  it('counts only shown orders that can be closed and gates the count by permission', async () => {
    mocks.pages[2][0].order_quantity = 100
    mocks.pages[2][0].transferQuantity = 100
    mocks.pages[2][0].completionRate = 100
    const readOnly = renderPage(2)
    expect(screen.queryByText(/本页.*可结案/)).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^结案$/ })).not.toBeInTheDocument()
    readOnly.unmount()

    mocks.canManageStatus = true
    renderPage(2)
    expect(screen.getByText('本页 1 个订单可结案')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^结案$/ })).toBeInTheDocument()
    await filterColumn('客户', '客户B')
    expect(screen.getByText('本页 0 个订单可结案')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^结案$/ })).not.toBeInTheDocument()
  }, 20000)
})
