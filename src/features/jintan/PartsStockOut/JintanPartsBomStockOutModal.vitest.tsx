import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { App } from 'antd'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as XLSX from 'xlsx-js-style'

import JintanPartsBomStockOutModal from './JintanPartsBomStockOutModal'

const mockState = vi.hoisted(() => ({
  allowed: true,
  viewerDenied: false,
  mutateAsync: vi.fn(),
  refetch: vi.fn(),
  messageSuccess: vi.fn(),
  messageWarning: vi.fn(),
  messageError: vi.fn(),
}))

const INVENTORY_OPTIONS = [
  {
    id: 'inv-st42-countersunk',
    part_category: '220U' as const,
    item_type: 'A' as const,
    part_name: '十字沉头自攻螺钉',
    specification: 'ST4.2*20',
    color: '',
    material: 'SUS304',
    supplier: '南浔螺丝店',
    quantity: 700,
  },
  {
    id: 'inv-drill-hex-black',
    part_category: '220U' as const,
    item_type: 'A' as const,
    part_name: '外六角自钻螺钉',
    specification: 'M5.5*25',
    color: '黑色',
    material: 'SUS410',
    supplier: '南浔螺丝店',
    quantity: 1080,
  },
  {
    id: 'inv-countersunk-m8',
    part_category: '220U' as const,
    item_type: 'A' as const,
    part_name: '内六角沉头螺钉',
    specification: 'M8*25',
    color: '',
    material: 'SUS304',
    supplier: '南浔螺丝店',
    quantity: 214,
  },
  {
    id: 'inv-nut-m8',
    part_category: '220U' as const,
    item_type: 'A' as const,
    part_name: '防松螺母',
    specification: 'M8',
    color: '',
    material: 'SUS304',
    supplier: '南浔螺丝店',
    quantity: 2993,
  },
  {
    id: 'inv-rivet-5',
    part_category: '220U' as const,
    item_type: 'A' as const,
    part_name: '拉铆钉',
    specification: 'M5*13mm',
    color: '',
    material: 'SUS304',
    supplier: '南浔螺丝店',
    quantity: 740,
  },
]

vi.mock('@/hooks/usePermission', () => ({
  usePermission: () => mockState.allowed,
}))

vi.mock('@/hooks/useViewerOperationGuard', () => ({
  useViewerOperationGuard: () => ({
    viewerDenied: mockState.viewerDenied,
    viewerOperationTip: '查看员无法执行此操作',
  }),
}))

vi.mock('./useJintanPartsStockOut', () => ({
  useAllJintanPartsInventoryOptions: () => ({
    data: INVENTORY_OPTIONS,
    isFetching: false,
    error: null,
    refetch: mockState.refetch,
  }),
}))

vi.mock('./useBom', () => ({ useConfirmBom: () => ({ mutateAsync: mockState.mutateAsync, isPending: false }) }))
vi.mock('@/services/apiJintanBom', () => ({ checkBom: async () => ({ orders: [], rules: {} }) }))
function buildExcelFile(): File {
  const wb = XLSX.utils.book_new()

  const ws1 = XLSX.utils.aoa_to_sheet([
    ['220U凉亭3.125米*3.5米清单'],
    ['', '', '', '', '', '', '', '订单号：', '', '295576'],
    ['序号', '', '', '', '型号', '名称', '规格', '材质', '颜色', '数量', '备注'],
    ['1', '', '', '', '', '十字沉头自攻螺钉', 'ST4.2*20', 'SUS304', '', 408, '外购'],
    ['2', '', '', '', '', '内六角平头螺钉', 'M8*25', 'SUS304', '', 12, '外购'],
    ['3', '', '', '', '', '防松螺母', 'M8', 'SUS304', '', 46, '外购'],
    ['4', '', '', '', '', '5MM抽芯铆钉', '', 'SUS304', '', 12, ''],
    ['6', '', '', '', '', '润滑油', '', '', '', 1, '外购'],
    ['7', '', '', '', '', 'D字型橡胶条', 2890, '', '', 34, '外购'],
    ['5', '', '', '', '', '十字沉头自攻螺钉', 'ST4.2*20', 'SUS304', '', 0, ''],
  ])
  XLSX.utils.book_append_sheet(wb, ws1, '295576')

  const ws2 = XLSX.utils.aoa_to_sheet([
    ['220U凉亭4.39米*4.8米清单'],
    ['', '', '', '', '', '', '', '订单号：', '', '295228'],
    ['序号', '', '', '', '型号', '名称', '规格', '材质', '颜色', '数量', '备注'],
    ['1', '', '', '', '', '十字沉头自攻螺钉', 'ST4.2*20', 'SUS304', '', 400, '外购'],
    ['2', '', '', '', '', '外六角自钻螺钉', 'ST5.5*25', 'SUS304黑*', '', 100, '外购'],
  ])
  XLSX.utils.book_append_sheet(wb, ws2, '295228')

  const buffer = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer
  const file = new File([buffer], '220U凉亭清单.xlsx', {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
  if (typeof file.arrayBuffer !== 'function') {
    Object.defineProperty(file, 'arrayBuffer', {
      value: async () => buffer,
    })
  }
  return file
}

function renderWithApp(ui: React.ReactElement) {
  return render(<App>{ui}</App>)
}

describe('JintanPartsBomStockOutModal', () => {
  beforeEach(() => {
    mockState.allowed = true
    mockState.viewerDenied = false
    mockState.mutateAsync.mockReset().mockResolvedValue({ count: 4 })
    mockState.refetch.mockReset().mockResolvedValue({ data: INVENTORY_OPTIONS, error: null })
    mockState.messageSuccess.mockReset()
    mockState.messageWarning.mockReset()
    mockState.messageError.mockReset()
  })

  afterEach(cleanup)

  it('无权限或查看员时禁用清单导入出库按钮', () => {
    mockState.allowed = false
    renderWithApp(<JintanPartsBomStockOutModal permissionKey="page:jintan-parts-stock-out" />)
    expect(screen.getByRole('button', { name: /清单导入出库/ })).toBeDisabled()
  })

  it.each([true, false])('异常确认后提交完整来源，失败保留现场 %s', async (fail) => {
    if (fail)
      mockState.mutateAsync.mockRejectedValueOnce(new Error('批量保存超时，请稍后重试'))
    renderWithApp(<JintanPartsBomStockOutModal />)
    fireEvent.click(screen.getByText('清单导入出库'))
    fireEvent.change(document.querySelector('input[type=file]')!, { target: { files: [buildExcelFile()] } })
    const accept = await screen.findByText('全部确认并记住')
    expect(screen.getByText('-108')).toBeInTheDocument()
    expect(screen.getByText(/98.260 米/)).toBeInTheDocument()
    expect(screen.getByText(/仅统计 35/)).toBeInTheDocument()
    const submit = screen.getByRole('button', { name: /确认出库.*978/ })
    expect(submit).toBeDisabled()
    if (!fail) {
      const header = screen.getByRole('columnheader', { name: '规格' })
      fireEvent.click(header.querySelector('[role=button]')!)
      fireEvent.change(await screen.findByPlaceholderText('输入关键词'), { target: { value: '无匹配规格' } })
      fireEvent.click(screen.getByRole('button', { name: /确\s*定/ }))
      expect(await screen.findByText(/当前显示 0/)).toBeInTheDocument()
    }
    fireEvent.click(accept)
    fireEvent.click(submit)
    await waitFor(() => expect(mockState.mutateAsync).toHaveBeenCalledTimes(1))
    expect(mockState.mutateAsync.mock.calls[0][0].lines).toHaveLength(8)
    expect(mockState.mutateAsync.mock.calls[0][0].lines.slice(-2)).toMatchObject([{ inventoryId: null, remember: false }, { inventoryId: null, remember: false }])
    if (fail)
      expect(await screen.findByText('批量保存超时，请稍后重试')).toBeInTheDocument()
  })
})
