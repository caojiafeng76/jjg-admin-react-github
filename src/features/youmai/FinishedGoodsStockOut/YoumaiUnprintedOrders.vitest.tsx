import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { App } from 'antd'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { youmaiKeys } from '../queryKeys'
import YoumaiUnprintedOrders from './YoumaiUnprintedOrders'

const permission = vi.hoisted(() => ({ allowed: true }))
vi.mock('@/hooks/usePermission', () => ({ usePermission: () => permission.allowed }))
vi.mock('@/hooks/useViewerOperationGuard', () => ({
  useViewerOperationGuard: () => ({ viewerDenied: false }),
}))
vi.mock('@/services/proxyAuth', () => ({ getAuthenticatedProxyHeaders: async () => ({ Authorization: 'Bearer test' }) }))
vi.mock('@/services/supabase', () => ({ default: {} }))

function open() {
  const client = new QueryClient()
  const invalidate = vi.spyOn(client, 'invalidateQueries')
  render(<QueryClientProvider client={client}><App><YoumaiUnprintedOrders disabled={false} /></App></QueryClientProvider>)
  const button = screen.getByRole('button', { name: '获取未打印订单' })
  fireEvent.click(button)
  return { invalidate, button }
}

const existing = { orderNo: 'P1', status: 'existing', lines: [] }
const row = {
  purchase_order_no: 'P2',
  purchase_order_line_no: '2',
  material_code: 'M-22',
  material_name: '踏板',
  stock_out_quantity: 6,
  delivery_date: '2026-12-18',
  contract_no: 'HT-2',
}

describe('获取未打印订单按钮', () => {
  beforeEach(() => {
    permission.allowed = true
    vi.stubEnv('VITE_YOUMAI_PURCHASE_ORDER_API_URL', '/api/youmai-purchase-order')
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })
  it('无操作权限时禁用，不发请求', () => {
    permission.allowed = false
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    expect(open().button).toBeDisabled()
    expect(fetchMock).not.toHaveBeenCalled()
  })
  it.each([[], [existing]].map(results => ({ results })))('空结果或全部已存在只提示没有新订单', async ({ results }) => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ results, remaining: [] }))
    vi.stubGlobal('fetch', fetchMock)
    const { button } = open()
    fireEvent.click(button)
    await waitFor(() => expect(screen.getByText('没有新订单')).toBeVisible())
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
  it('分批汇总明细、差异、失败和补标结果，刷新出库及库存', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(Response.json({ results: [existing], remaining: ['P2', 'P3', 'P4'] }))
      .mockResolvedValueOnce(Response.json({ results: [
        { orderNo: 'P2', status: 'pending', lines: [row], reason: '未确认打印' },
        { orderNo: 'P3', status: 'conflict', lines: [], reason: '行 2 数量 2 → 6' },
        { orderNo: 'P4', status: 'failed', lines: [], reason: '物料 M4 未维护' },
      ], remaining: [] }))
    vi.stubGlobal('fetch', fetchMock)
    const { invalidate } = open()
    expect(await screen.findByRole('dialog', { name: '未打印订单处理结果' })).toBeInTheDocument()
    expect(screen.getByText('M-22')).toBeInTheDocument()
    expect(screen.getByText('HT-2')).toBeInTheDocument()
    expect(screen.getByText(/行 2 数量 2 → 6/)).toBeInTheDocument()
    expect(screen.getByText(/物料 M4 未维护/)).toBeInTheDocument()
    expect(screen.getByText(/下次获取时自动重试/)).toBeInTheDocument()
    expect(JSON.parse(fetchMock.mock.calls[1]![1].body)).toEqual({ action: 'syncUnprinted', orderNos: ['P2', 'P3', 'P4'] })
    for (const queryKey of [youmaiKeys.finishedGoodsStockOut.all, youmaiKeys.finishedGoodsInventory.all])
      expect(invalidate).toHaveBeenCalledWith({ queryKey })
  })
  it('批次中断仍展示前面已处理结果和剩余数量', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(Response.json({ results: [existing], remaining: ['P2'] }))
      .mockResolvedValueOnce(Response.json({ error: '请求过于频繁' }, { status: 429 })))
    open()
    expect(await screen.findByRole('alert')).toHaveTextContent('还有 1 张订单未确认')
    expect(screen.getByText('P1')).toBeInTheDocument()
  })
  it('不把格式异常的结果当作没有新订单', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ items: [] })))
    const { invalidate } = open()
    await waitFor(() => expect(invalidate).toHaveBeenCalledTimes(2))
    await waitFor(() => expect(screen.getByText(/未打印订单响应异常/)).toBeVisible())
    expect(screen.queryByText('没有新订单')).toBeNull()
  })
})
