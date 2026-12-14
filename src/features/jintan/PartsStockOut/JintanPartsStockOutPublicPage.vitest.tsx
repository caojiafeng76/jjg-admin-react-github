import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { App } from 'antd'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import JintanPartsStockOutPublicPage from './JintanPartsStockOutPublicPage'

const mockState = vi.hoisted(() => ({
  mutateAsync: vi.fn(),
  refetch: vi.fn(),
}))

vi.mock('../PartsInventory/useJintanPartsInventory', () => ({
  usePublicJintanPartsInventoryOptions: () => ({
    data: [
      {
        id: 'inventory-1',
        part_category: '220U' as const,
        item_type: 'A' as const,
        part_name: '十字沉头自攻螺钉',
        specification: 'ST4.2*20',
        color: '',
        material: 'SUS304',
        supplier: '南浔螺丝店',
        quantity: 5,
      },
    ],
    isLoading: false,
    isFetching: false,
    error: null,
    refetch: mockState.refetch,
  }),
}))

vi.mock('./useJintanPartsStockOut', () => ({
  useCreatePublicJintanPartsStockOut: () => ({
    isPending: false,
    mutateAsync: mockState.mutateAsync,
  }),
}))

describe('金檀木业配件出库公开扫码页', () => {
  beforeEach(() => {
    mockState.mutateAsync.mockReset().mockResolvedValue(undefined)
    mockState.refetch.mockReset()
  })

  afterEach(cleanup)

  it('允许超当前库存扫码出库，提示出库后负库存并完成登记', async () => {
    render(
      <App>
        <JintanPartsStockOutPublicPage />
      </App>,
    )

    fireEvent.mouseDown(screen.getByRole('combobox'))
    fireEvent.click(
      await screen.findByText('220U / A / 十字沉头自攻螺钉 / ST4.2*20（库存 5）'),
    )

    expect(await screen.findByText('当前库存：5')).toBeInTheDocument()

    const qtyInput = screen.getByRole('spinbutton')
    fireEvent.change(qtyInput, { target: { value: '12' } })
    expect(await screen.findByText('出库后库存将为 -7')).toBeInTheDocument()

    fireEvent.change(screen.getByPlaceholderText('备注（可选）'), {
      target: { value: '现场补料' },
    })
    fireEvent.click(screen.getByRole('button', { name: /确认登记/ }))

    await waitFor(() => {
      expect(mockState.mutateAsync).toHaveBeenCalledWith({
        inventory_id: 'inventory-1',
        quantity: 12,
        remarks: '现场补料',
      })
    })

    expect(await screen.findByText('登记成功')).toBeInTheDocument()
  })
})
