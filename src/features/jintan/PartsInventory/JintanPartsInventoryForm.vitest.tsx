import type { FormInstance } from 'antd'
import type { JintanPartsInventory, JintanPartsInventoryFormValues } from '@/services/apiJintanPartsInventory'
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import JintanPartsInventoryForm from './JintanPartsInventoryForm'

function createInventoryRecord(
  overrides: Partial<JintanPartsInventory> = {},
): JintanPartsInventory {
  return {
    id: 'inventory-1',
    part_data_id: 'part-1',
    part_category: '220U',
    item_type: 'A',
    part_name: '十字沉头自攻螺钉',
    specification: 'ST4.2*20',
    color: '',
    material: 'SUS304',
    supplier: '南浔螺丝店',
    quantity: -18,
    remarks: '负库存挂账',
    unit_quantity: 20,
    safety_multiple: 10,
    safety_stock: 200,
    threshold_stock: 100,
    stock_status: 'danger',
    stock_status_rank: 0,
    created_at: '2026-12-14T00:00:00.000Z',
    updated_at: '2026-12-14T00:00:00.000Z',
    ...overrides,
  }
}

describe('金檀木业配件库存表单', () => {
  afterEach(cleanup)

  it('回显并允许编辑或保留负数库存', async () => {
    let form: FormInstance<JintanPartsInventoryFormValues> | undefined
    const onFinish = vi.fn()

    render(
      <JintanPartsInventoryForm
        initialValues={createInventoryRecord()}
        onFinish={onFinish}
        setFormRef={(instance) => {
          form = instance
        }}
        isSubmitting={false}
      />,
    )

    const spinbuttons = screen.getAllByRole('spinbutton')
    expect(spinbuttons[0]).not.toHaveAttribute('aria-valuemin', '0')
    expect(spinbuttons[0]).toHaveValue('-18')
    await waitFor(() =>
      expect(
        screen.getByText(
          (_, element) =>
            element?.tagName === 'SPAN'
            && Boolean(element.textContent?.includes('当前状态：不足')),
        ),
      ).toBeInTheDocument(),
    )

    act(() => {
      form?.setFieldsValue({ quantity: -25, remarks: '更新备注后保留负库存' })
      form?.submit()
    })

    await waitFor(() =>
      expect(onFinish).toHaveBeenCalledWith({
        quantity: -25,
        remarks: '更新备注后保留负库存',
        unit_quantity: 20,
        safety_multiple: 10,
      }),
    )
  })
})
