import type { ReactNode } from 'react'
import type { ProductionOrder } from '@/services/apiProductionOrders'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook } from '@testing-library/react'
import { App } from 'antd'
import { createElement } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { useProductionOrderSubmit } from './useProductionOrderSubmit'

const save = vi.hoisted(() => vi.fn())
vi.mock('@/services/apiProductionOrderSave', () => ({ saveProductionOrder: save }))

function createWrapper(queryClient: QueryClient) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return createElement(
      QueryClientProvider,
      { client: queryClient },
      createElement(App, null, children),
    )
  }
}

describe('useProductionOrderSubmit', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    save.mockResolvedValue(undefined)
  })

  it('invalidates production-orders and production-order-items only once after syncing multiple items', async () => {
    const queryClient = new QueryClient()
    const invalidateSpy = vi
      .spyOn(queryClient, 'invalidateQueries')
      .mockResolvedValue(undefined)
    const resetFormState = vi.fn()

    const { result } = renderHook(
      () =>
        useProductionOrderSubmit({
          detailData: {
            id: 'order-1',
            updated_at: 'v1',
            items: [{ id: 'removed-1' } as never, { id: 'existing-1' } as never],
          } as unknown as NonNullable<
            Parameters<typeof useProductionOrderSubmit>[0]['detailData']
          >,
          editingRecord: { id: 'order-1', is_audited: false } as ProductionOrder,
          isEdit: true,
          isEmployeeView: false,
          resetFormState,
        }),
      { wrapper: createWrapper(queryClient) },
    )

    await act(async () => {
      await result.current({
        order: { work_hours: 11 },
        items: [
          {
            id: 'existing-1',
            project_no: 'P-1',
            product_model: 'M-1',
            length_mm: 100,
            customer_model: null,
            operation: 'CNC',
            standard_seconds: 10,
            incoming_qualified_quantity: 5,
            qualified_quantity: 5,
            defect_reason_1: null,
            defect_quantity_1: 0,
            defect_reason_2: null,
            defect_quantity_2: 0,
            outsource_defect_quantity: 0,
            outsource_defect_reason: null,
            outsource_unit: null,
            setup_defect_quantity: 0,
            setup_responsible: null,
          },
          {
            project_no: 'P-1',
            product_model: 'M-1',
            length_mm: 100,
            customer_model: null,
            operation: '切割',
            standard_seconds: 8,
            incoming_qualified_quantity: 5,
            qualified_quantity: 5,
            defect_reason_1: null,
            defect_quantity_1: 0,
            defect_reason_2: null,
            defect_quantity_2: 0,
            outsource_defect_quantity: 0,
            outsource_defect_reason: null,
            outsource_unit: null,
            setup_defect_quantity: 0,
            setup_responsible: null,
          },
          {
            project_no: 'P-1',
            product_model: 'M-1',
            length_mm: 100,
            customer_model: null,
            operation: '包装',
            standard_seconds: 6,
            incoming_qualified_quantity: 5,
            qualified_quantity: 5,
            defect_reason_1: null,
            defect_quantity_1: 0,
            defect_reason_2: null,
            defect_quantity_2: 0,
            outsource_defect_quantity: 0,
            outsource_defect_reason: null,
            outsource_unit: null,
            setup_defect_quantity: 0,
            setup_responsible: null,
          },
        ],
      })
    })

    expect(save).toHaveBeenCalledTimes(1)
    expect(save.mock.calls[0][0].removed).toEqual(['removed-1'])
    expect(save.mock.calls[0][0].items).toHaveLength(3)
    expect(invalidateSpy.mock.calls.filter(([options]) => options?.queryKey?.[0] === 'production-orders')).toHaveLength(1)
    expect(invalidateSpy.mock.calls.filter(([options]) => options?.queryKey?.[0] === 'production-order-items')).toHaveLength(1)
    expect(resetFormState).toHaveBeenCalledOnce()
  })

  it('skips unchanged existing items and updates only modified items on edit', async () => {
    const queryClient = new QueryClient()
    vi.spyOn(queryClient, 'invalidateQueries').mockResolvedValue(undefined)
    const resetFormState = vi.fn()

    const unchangedItem = {
      id: 'item-unchanged',
      project_no: 'P-1',
      product_model: 'M-1',
      length_mm: 100,
      customer_model: null,
      data_category: 'A' as const,
      operation: 'CNC',
      standard_seconds: 10,
      incoming_qualified_quantity: 5,
      qualified_quantity: 5,
      defect_reason_1: null,
      defect_quantity_1: 0,
      defect_reason_2: null,
      defect_quantity_2: 0,
      outsource_defect_quantity: 0,
      outsource_defect_reason: null,
      outsource_unit: null,
      setup_defect_quantity: 0,
      setup_responsible: null,
    }

    const changedExistingItem = {
      ...unchangedItem,
      id: 'item-changed',
      qualified_quantity: 4,
    }

    const { result } = renderHook(
      () =>
        useProductionOrderSubmit({
          detailData: {
            id: 'order-1',
            updated_at: 'v1',
            items: [unchangedItem, changedExistingItem],
          } as unknown as NonNullable<
            Parameters<typeof useProductionOrderSubmit>[0]['detailData']
          >,
          editingRecord: { id: 'order-1', is_audited: false } as ProductionOrder,
          isEdit: true,
          isEmployeeView: false,
          resetFormState,
        }),
      { wrapper: createWrapper(queryClient) },
    )

    await act(async () => {
      await result.current({
        order: { work_hours: 11 },
        items: [
          { ...unchangedItem },
          {
            ...changedExistingItem,
            qualified_quantity: 8,
          },
        ],
      })
    })

    expect(save).toHaveBeenCalledTimes(1)
    expect(save.mock.calls[0][0].items).toEqual([{ ...changedExistingItem, qualified_quantity: 8 }])
    for (const change of [{ remark: '新备注' }, { machine_equipment_id: 'machine-1' }, { theoretical_seconds: 11 }]) {
      await act(async () => result.current({ order: { work_hours: 11 }, items: [{ ...unchangedItem, ...change }, changedExistingItem] }))
      expect(save.mock.calls.at(-1)?.[0].items).toEqual([{ ...unchangedItem, ...change }])
    }
    resetFormState.mockClear()
    save.mockRejectedValueOnce(new Error('事务失败'))
    await act(async () => result.current({ order: { work_hours: 11 }, items: [] }))
    expect(resetFormState).not.toHaveBeenCalled()
  })
})
