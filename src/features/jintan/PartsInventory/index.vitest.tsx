import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { App } from 'antd'
import dayjs from 'dayjs'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import Page from './index'

const { download, report, access } = vi.hoisted(() => ({
  download: vi.fn(),
  report: vi.fn(),
  access: { viewer: false, denied: '' },
}))

vi.mock('@/hooks/usePermission', () => ({ usePermission: (key: string) => key !== access.denied }))
vi.mock('@/hooks/useViewerOperationGuard', () => ({
  useViewerOperationGuard: () => ({ viewerDenied: access.viewer, viewerOperationTip: '查看员仅可查看数据' }),
}))
vi.mock('./useJintanPartsInventory', () => ({
  useJintanPartsInventoryList: ({ page }: { page: number }) => ({
    data: { items: [{ id: String(page), part_name: `配件${page}`, stock_status: 'unset' }], total: 11 },
  }),
  useJintanPartsInventorySummary: () => ({}),
  useImportJintanPartsInventory: () => ({}),
  useUpdateJintanPartsInventory: () => ({}),
}))
vi.mock('../MonthlyReport/useJintanMonthlyReport', () => ({
  jintanMonthlyReportQueryOptions: (month: string) => ({ queryKey: [month], queryFn: () => report(month) }),
}))
vi.mock('@/utils/jintanMonthlyReportExcel', () => ({ exportJintanPartsRequisitionToExcel: download }))

function openPage() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <App><Page /></App>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}
const button = () => screen.getByRole('button', { name: /导出申购单/ })
function checkRow(page: number) {
  const row = screen.getByLabelText(`选择配件 配件${page}`)
  expect(row).toHaveRole('row')
  fireEvent.click(within(row).getByRole('checkbox'))
}

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  access.viewer = false
  access.denied = ''
})

describe('配件库存申购单', () => {
  it('跨页勾选、取消、导出当月已选记录并在搜索和重置时清空', async () => {
    report.mockResolvedValue({ parts: [] })
    openPage()
    const exportButton = button()
    expect(exportButton).toBeDisabled()
    checkRow(1)
    fireEvent.click(screen.getByText('2'))
    checkRow(2)
    expect(exportButton).toHaveTextContent('（2）')
    checkRow(2)
    expect(exportButton).toHaveTextContent('（1）')
    fireEvent.click(screen.getByText('配件2'))
    fireEvent.click(exportButton)
    await waitFor(() => expect(download).toHaveBeenCalledWith([], dayjs().format('YYYY-MM'), ['1', '2']))
    // 等待 Ant Design 异步表单校验及路由切页完成，再检查第一页的选中状态。
    const search = screen.getByRole('button', { name: /搜\s*索/ })
    await act(async () => {
      fireEvent.click(search)
    })
    await screen.findByText('配件1', {}, { timeout: 5000 })
    expect(exportButton).toBeInTheDocument()
    expect(exportButton).toBeDisabled()
    checkRow(1)
    fireEvent.click(screen.getByRole('button', { name: /重\s*置/ }))
    expect(exportButton).toBeInTheDocument()
    expect(exportButton).toBeDisabled()
  }, 20000)

  it.each(['page:jintan-monthly-report', 'page:jintan-parts-inventory', 'viewer'])('阻止无权限导出 %s', (key) => {
    access.denied = key
    access.viewer = key === 'viewer'
    openPage()
    checkRow(1)
    expect(button()).toBeDisabled()
    fireEvent.click(button())
    expect(report).not.toHaveBeenCalled()
  })
})
