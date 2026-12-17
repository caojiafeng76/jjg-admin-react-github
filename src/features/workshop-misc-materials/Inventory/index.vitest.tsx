import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { App } from 'antd'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { workshopMiscMaterialsKeys } from '../queryKeys'
import InventoryPage from './index'

const mocks = vi.hoisted(() => ({
  role: 'warehouse_admin',
  missing: '',
  rpc: vi.fn(),
  list: vi.fn(),
}))

vi.mock('@/contexts', () => ({
  useAuth: () => ({ role: mocks.role }),
  usePermissionContext: () => ({
    can: (key: string) => key !== mocks.missing,
    permissions: { 'page:workshop-misc-materials-inventory': true },
  }),
}))
vi.mock('@/services/supabase', () => ({ default: { rpc: mocks.rpc } }))
vi.mock('@/services/apiWorkshopMiscMaterialsInventory', () => ({
  getWorkshopMiscMaterialsInventoryList: mocks.list,
  updateWorkshopMiscMaterialsInventory: vi.fn(),
  updateWorkshopMiscMaterialsInventoryBatch: vi.fn(),
}))
vi.mock('../useWorkshopMiscMaterialsCategories', () => ({ useWorkshopMiscMaterialsCategories: () => ({ data: [] }) }))

const inventory = {
  id: 'inv-1',
  model: 'M1',
  customer_model: 'C1',
  specification: '250',
  category: '成品',
  raw_material_quantity: 3,
  semi_finished_quantity: 7,
  finished_quantity: 50,
  total_quantity: 60,
  updated_at: '2026-12-16T00:00:00.000Z',
  remarks: '',
}
const target = { id: 'order-1', projectNo: 'P-001', customer: '客户甲', deliveryDate: '2026-12-31' }
const affectedQueries = [
  workshopMiscMaterialsKeys.inventory.all,
  workshopMiscMaterialsKeys.stockOut.all,
  workshopMiscMaterialsKeys.monthlyReport.all,
  ['order-status-dashboard'],
]

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: 1, retryDelay: 0 } } })
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <App><InventoryPage /></App>
      </MemoryRouter>
    </QueryClientProvider>,
  )
  return client
}

async function openAssignment() {
  fireEvent.click(await screen.findByText('M1'))
  fireEvent.click(screen.getByRole('button', { name: '调整到项目号' }))
  return screen.findByRole('dialog')
}

async function selectProject(dialog: HTMLElement) {
  const select = within(dialog).getByRole('combobox', { name: /目标项目号/ })
  await waitFor(() => expect(select).not.toBeDisabled())
  fireEvent.mouseDown(select)
  fireEvent.click(await screen.findByText(/P-001 · 客户甲/))
}

describe('材料库存调整到项目号', () => {
  beforeEach(() => {
    mocks.role = 'warehouse_admin'
    mocks.missing = ''
    mocks.list.mockReset().mockResolvedValue({ items: [inventory], total: 1 })
    mocks.rpc.mockReset().mockReturnValueOnce({
      abortSignal: vi.fn().mockResolvedValue({ data: [target], error: null }),
    })
  })

  it.each([
    ['viewer', ''],
    ['warehouse_admin', 'page:production-scheduling'],
    ['warehouse_admin', 'page:workshop-misc-materials-stock-out'],
    ['warehouse_admin', 'page:workshop-misc-materials-inventory'],
  ])('查看员或缺少任一权限时禁用入口 %s %s', async (role, missing) => {
    mocks.role = role
    mocks.missing = missing
    renderPage()
    await screen.findByText('M1')
    expect(screen.getByRole('button', { name: '调整到项目号' })).toBeDisabled()
    expect(mocks.rpc).not.toHaveBeenCalled()
  })

  it('同型号不同颜色独立显示，调整到项目号时保留所选颜色', async () => {
    const blue = { ...inventory, id: 'inv-blue', color_name: '蓝色' }
    mocks.list.mockResolvedValue({ items: [inventory, blue], total: 2 })
    renderPage()
    fireEvent.click(await screen.findByText('蓝色'))
    fireEvent.click(screen.getByRole('button', { name: '调整到项目号' }))
    expect(await screen.findByRole('dialog')).toHaveTextContent('250 / 蓝色（成品）')
  })

  it('未选择或只有原料、半成品时不能发起调整', async () => {
    mocks.list.mockResolvedValue({ items: [{ ...inventory, finished_quantity: 0, total_quantity: 10 }], total: 1 })
    renderPage()
    const button = screen.getByRole('button', { name: '调整到项目号' })
    fireEvent.click(button)
    await screen.findByText('请先选择一条材料库存')
    fireEvent.click(await screen.findByText('M1'))
    fireEvent.click(button)
    await screen.findByText('当前没有可调的成品库存')
    expect(mocks.rpc).not.toHaveBeenCalled()
  })

  it('无匹配时提示核对客户型号并禁止提交', async () => {
    mocks.rpc.mockReset().mockReturnValueOnce({ abortSignal: vi.fn().mockResolvedValue({ data: [], error: null }) })
    renderPage()
    const dialog = await openAssignment()
    await within(dialog).findByText('没有匹配的生产中项目')
    expect(dialog).toHaveTextContent('请核对材料与订单的客户型号')
    expect(within(dialog).getByRole('button', { name: '核对调整' })).toBeDisabled()
    expect(mocks.rpc).toHaveBeenCalledOnce()
  })

  it('打开弹窗发现库存有变化时，可刷新后按最新数量和版本重新匹配', async () => {
    const latest = { ...inventory, finished_quantity: 40, total_quantity: 50, updated_at: '2026-12-16T01:00:00.000Z' }
    mocks.list.mockResolvedValueOnce({ items: [inventory], total: 1 }).mockResolvedValue({ items: [latest], total: 1 })
    mocks.rpc.mockReset().mockReturnValueOnce({
      abortSignal: vi.fn().mockResolvedValue({ error: { code: 'P0001', message: '成品库存已变化，请刷新库存后重新选择' } }),
    }).mockReturnValueOnce({ abortSignal: vi.fn().mockResolvedValue({ data: [target], error: null }) })
    renderPage()
    const dialog = await openAssignment()
    await within(dialog).findByText(/成品库存已变化/)
    expect(mocks.rpc).toHaveBeenCalledOnce()
    expect(within(dialog).getByRole('button', { name: '核对调整' })).toBeDisabled()
    fireEvent.click(within(dialog).getByRole('button', { name: '刷新库存' }))
    await screen.findByText('40')
    expect(dialog).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '调整到项目号' }))
    const reopened = await screen.findByRole('dialog')
    await selectProject(reopened)
    expect(reopened).toHaveTextContent('可调成品 40 支')
    expect(mocks.rpc).toHaveBeenLastCalledWith('get_workshop_stock_targets', {
      p_inventory_id: latest.id,
      p_inventory_updated_at: latest.updated_at,
    })
  })

  it('管理人员可全调，修改为部分后核对并提交一次，刷新出库、库存、月报和看板', async () => {
    mocks.role = 'admin'
    mocks.missing = 'page:production-scheduling'
    mocks.rpc.mockResolvedValueOnce({ data: 'out-1', error: null })
    const client = renderPage()
    const invalidate = vi.spyOn(client, 'invalidateQueries')
    const dialog = await openAssignment()
    await selectProject(dialog)
    const input = within(dialog).getByRole('spinbutton')
    fireEvent.click(within(dialog).getByText('全部调入'))
    expect(input).toHaveValue('50')
    await waitFor(() => expect(dialog).toHaveTextContent('调整后剩余 0 支'))
    const review = within(dialog).getByRole('button', { name: '核对调整' })
    fireEvent.change(input, { target: { value: '51' } })
    fireEvent.click(review)
    await within(dialog).findByText('请输入 1 至 50 之间的整数')
    fireEvent.change(input, { target: { value: '30' } })
    fireEvent.click(review)
    fireEvent.click(review)
    const submit = await screen.findByText('确认调整')
    expect(screen.getByText(/调整后杂项成品剩余/)).toHaveTextContent('调整后杂项成品剩余 20 支')
    expect(mocks.rpc).toHaveBeenCalledOnce()
    fireEvent.click(submit)
    await waitFor(() => expect(invalidate).toHaveBeenCalledTimes(4))
    expect(mocks.rpc).toHaveBeenCalledTimes(2)
    expect(mocks.rpc).toHaveBeenLastCalledWith('assign_workshop_stock_to_order', {
      p_inventory_id: inventory.id,
      p_inventory_updated_at: inventory.updated_at,
      p_order_id: target.id,
      p_project_no: target.projectNo,
      p_quantity: 30,
    })
    expect(invalidate.mock.calls.map(([args]) => args?.queryKey)).toEqual(expect.arrayContaining(affectedQueries))
    await waitFor(() => expect(dialog).not.toBeInTheDocument())
    expect(mocks.list).toHaveBeenCalledTimes(2)
  })

  it('取消二次确认不出库，版本冲突不自动重试，保留填写内容', async () => {
    mocks.rpc.mockResolvedValueOnce({ error: { code: 'P0001', message: '成品库存已变化，请刷新库存后重新选择' } })
    const client = renderPage()
    const invalidate = vi.spyOn(client, 'invalidateQueries')
    const dialog = await openAssignment()
    await selectProject(dialog)
    fireEvent.click(within(dialog).getByText('全部调入'))
    fireEvent.click(within(dialog).getByText('核对调整'))
    const submit = await screen.findByText('确认调整')
    const confirmation = submit.closest<HTMLElement>('[role="dialog"]')!
    fireEvent.click(within(confirmation).getByRole('button', { name: /取\s*消/ }))
    // jsdom 不自动发出离场动画结束事件。
    await waitFor(() => {
      fireEvent.transitionEnd(confirmation)
      expect(screen.queryByText('确认调整')).toBeNull()
    })
    expect(mocks.rpc).toHaveBeenCalledOnce()
    fireEvent.click(within(dialog).getByText('核对调整'))
    fireEvent.click(await screen.findByText('确认调整'))
    await within(dialog).findByText(/调整到项目号失败：成品库存已变化/)
    expect(within(dialog).getByRole('spinbutton')).toHaveValue('50')
    expect(mocks.rpc).toHaveBeenCalledTimes(2)
    expect(invalidate.mock.calls.map(([args]) => args?.queryKey)).toEqual(expect.arrayContaining(affectedQueries))
  })
})
