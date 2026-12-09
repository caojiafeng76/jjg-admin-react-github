import type { ReactNode } from 'react'
import type { ProductionOrder } from '@/services/apiProductionOrders'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook } from '@testing-library/react'
import { App } from 'antd'
import { createElement } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { useProductionOrderSubmit } from './useProductionOrderSubmit'

const mocks = vi.hoisted(() => ({
  createOrder: vi.fn(async () => ({ id: 'order-new' })),
  updateOrder: vi.fn(async () => ({ id: 'order-1' })),
  addItem: vi.fn(async () => ({})),
  updateItem: vi.fn(async () => ({})),
  deleteItems: vi.fn(async () => undefined),
  useCreateOptions: [] as Array<{ skipInvalidation?: boolean } | undefined>,
  useAddItemOptions: [] as Array<{ skipInvalidation?: boolean } | undefined>,
}))

vi.mock('@/services/apiProductionOrders', () => ({
  checkEmployeeOrderExistsOnDate: vi.fn(async () => false),
}))

vi.mock('./useProductionOrders', () => ({
  useCreateProductionOrder: (opts?: { skipInvalidation?: boolean }) => {
    mocks.useCreateOptions.push(opts)
    return { mutateAsync: mocks.createOrder }
  },
  useUpdateProductionOrder: () => ({ mutateAsync: mocks.updateOrder }),
}))

vi.mock('./useProductionOrderItems', () => ({
  useAddProductionOrderItem: (opts?: { skipInvalidation?: boolean }) => {
    mocks.useAddItemOptions.push(opts)
    return { mutateAsync: mocks.addItem }
  },
  useUpdateProductionOrderItem: () => ({ mutateAsync: mocks.updateItem }),
  useDeleteProductionOrderItems: () => ({ mutateAsync: mocks.deleteItems }),
}))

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
    mocks.useCreateOptions.length = 0
    mocks.useAddItemOptions.length = 0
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
            items: [{ id: 'removed-1' } as never],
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

    expect(mocks.useAddItemOptions.at(-1)).toEqual({ skipInvalidation: true })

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

    expect(mocks.deleteItems).toHaveBeenCalledWith(['removed-1'])
    expect(mocks.updateItem).toHaveBeenCalledTimes(1)
    expect(mocks.addItem).toHaveBeenCalledTimes(2)
    expect(invalidateSpy).toHaveBeenCalledTimes(2)
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: ['production-orders'],
    })
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: ['production-order-items'],
    })
    expect(resetFormState).toHaveBeenCalledOnce()
  })
})
