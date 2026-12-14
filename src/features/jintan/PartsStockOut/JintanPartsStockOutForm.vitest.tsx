import type { FormInstance } from 'antd'
import type { JintanPartsStockOutFormValues } from '@/services/apiJintanPartsStockOut'
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'

import { afterEach, describe, expect, it, vi } from 'vitest'
import JintanPartsStockOutForm from './JintanPartsStockOutForm'

vi.mock('../PartsInventory/useJintanPartsInventory', () => ({
  useJintanPartsInventoryOptions: () => ({
    data: [
      {
        id: 'inventory-1',
        part_category: '通用',
        item_type: 'A',
        part_name: '扶手配件',
        specification: 'A1',
        color: '',
        material: '木材',
        supplier: '厂家甲',
        quantity: 12,
      },
    ],
    isFetching: false,
    error: null,
  }),
}))

describe('金檀木业配件出库表单', () => {
  afterEach(cleanup)

  it('选中配件后显示资料与库存，并提交正整数数量', async () => {
    let form: FormInstance<JintanPartsStockOutFormValues> | undefined
    const onFinish = vi.fn()
    render(
      <JintanPartsStockOutForm
        onFinish={onFinish}
        setFormRef={(instance) => {
          form = instance
        }}
        isSubmitting={false}
      />,
    )

    act(() =>
      form?.setFieldsValue({
        inventory_id: 'inventory-1',
        quantity: 3,
        remarks: '到货',
      }),
    )
    await waitFor(() =>
      expect(screen.getByText(/当前库存：12/)).toBeInTheDocument(),
    )
    expect(screen.getByText(/厂家甲/)).toBeInTheDocument()

    act(() => form?.submit())
    await waitFor(() =>
      expect(onFinish).toHaveBeenCalledWith({
        inventory_id: 'inventory-1',
        quantity: 3,
        remarks: '到货',
      }),
    )
  })

  it.each([0, -1, 1.5])('拦截无效数量 %s', async (quantity) => {
    let form: FormInstance<JintanPartsStockOutFormValues> | undefined
    const onFinish = vi.fn()
    render(
      <JintanPartsStockOutForm
        onFinish={onFinish}
        setFormRef={(instance) => {
          form = instance
        }}
        isSubmitting={false}
      />,
    )

    act(() => {
      form?.setFieldsValue({
        inventory_id: 'inventory-1',
        quantity,
        remarks: '',
      })
      form?.submit()
    })
    await waitFor(() =>
      expect(screen.getByText('出库数量必须为正整数')).toBeInTheDocument(),
    )
    expect(onFinish).not.toHaveBeenCalled()
  })

  it('允许超库存出库并提示出库后负库存（含快捷建单模式）', async () => {
    let form: FormInstance<JintanPartsStockOutFormValues> | undefined
    const onFinish = vi.fn()
    render(
      <JintanPartsStockOutForm
        onFinish={onFinish}
        setFormRef={(instance) => {
          form = instance
        }}
        isSubmitting={false}
      />,
    )

    act(() => {
      form?.setFieldsValue({
        inventory_id: 'inventory-1',
        quantity: 13,
        remarks: '急单先出',
      })
    })
    await waitFor(() =>
      expect(screen.getByText('出库后库存将为 -1')).toBeInTheDocument(),
    )

    act(() => form?.submit())
    await waitFor(() =>
      expect(onFinish).toHaveBeenCalledWith({
        inventory_id: 'inventory-1',
        quantity: 13,
        remarks: '急单先出',
      }),
    )
  })

  it('快捷建单模式支持当前库存为负时继续出库并显示负结余提示', async () => {
    let form: FormInstance<JintanPartsStockOutFormValues> | undefined
    const onFinish = vi.fn()
    render(
      <JintanPartsStockOutForm
        onFinish={onFinish}
        setFormRef={(instance) => {
          form = instance
        }}
        isSubmitting={false}
        quickInventory={{
          id: 'inventory-neg',
          label: '通用 / A / 扶手配件 / A1',
          quantity: -5,
        }}
      />,
    )

    act(() => {
      form?.setFieldsValue({ quantity: 3, remarks: '补单' })
    })
    await waitFor(() =>
      expect(screen.getByText('出库后库存将为 -8')).toBeInTheDocument(),
    )

    act(() => form?.submit())
    await waitFor(() =>
      expect(onFinish).toHaveBeenCalledWith({
        inventory_id: 'inventory-neg',
        quantity: 3,
        remarks: '补单',
      }),
    )
  })

  it('编辑时锁定配件和数量，低库存不阻止修改历史记录备注', async () => {
    let form: FormInstance<JintanPartsStockOutFormValues> | undefined
    const onFinish = vi.fn()
    render(
      <JintanPartsStockOutForm
        onFinish={onFinish}
        setFormRef={(instance) => {
          form = instance
        }}
        isSubmitting={false}
        editingRecord={{
          id: 'record-1',
          inventory_id: 'inventory-1',
          quantity: 20,
          part_category: '通用',
          item_type: 'A',
          part_name: '扶手配件',
          specification: 'A1',
          color: '',
          material: '木材',
          supplier: '厂家甲',
          remarks: '',
          created_at: '2026-10-05T00:00:00Z',
          updated_at: '2026-10-05T00:00:00Z',
        }}
      />,
    )
    expect(screen.getByDisplayValue('通用 / A / 扶手配件 / A1')).toBeDisabled()
    expect(screen.getByRole('spinbutton')).toBeDisabled()
    act(() => {
      form?.setFieldValue('remarks', '修改备注')
      form?.submit()
    })
    await waitFor(() =>
      expect(onFinish).toHaveBeenCalledWith({
        inventory_id: 'inventory-1',
        quantity: 20,
        remarks: '修改备注',
      }),
    )
  })
})
