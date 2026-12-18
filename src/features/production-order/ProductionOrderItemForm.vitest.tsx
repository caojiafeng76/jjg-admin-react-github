import type { ProductionOrderItem } from '@/services/apiProductionOrderItems'
import { cleanup, render, renderHook, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { calculateProductionOrderHourSummary } from '@/services/apiProductionOrderCalculations'
import ProductionOrderItemForm from './ProductionOrderItemForm'
import { useProductionOrderStandard } from './useProductionOrderStandard'

const mocks = vi.hoisted(() => ({
  operations: vi.fn(),
  project: { project_no: 'P', material_code: 'MAT', product_model: '105-304', length_mm: 645, customer_model: null },
}))
vi.mock('@/contexts/useAuth', () => ({ useAuth: () => ({ role: 'admin' }) }))
vi.mock('./useMachineEquipmentOptions', () => ({ useMachineEquipmentOptions: () => ({ data: [] }) }))
vi.mock('./ProjectNoScanButton', () => ({ default: () => null }))
vi.mock('./useProcessStandards', () => ({
  useOperationsByModel: mocks.operations,
  useSalesOrderByProjectNo: () => ({}),
  useSalesOrdersProjectNos: () => ({ data: [mocks.project] }),
}))

const records = [
  { operation: 'CNC（四轴工装）', standard_seconds: 100, theoretical_seconds: 327 },
  { operation: 'CNC（四轴工装.）', standard_seconds: 100, theoretical_seconds: 321 },
]
const original = {
  id: 'item',
  project_no: 'P',
  product_model: '105-304',
  length_mm: 645,
  operation: records[0].operation,
  standard_seconds: 0,
  theoretical_seconds: 0,
  machine_equipment_id: null,
  incoming_qualified_quantity: 200,
  qualified_quantity: 200,
  data_category: 'A',
} as ProductionOrderItem

describe('工单标准工时', () => {
  beforeEach(() => {
    mocks.operations.mockReturnValue({ data: { matchLevel: 'type-a', records } })
  })
  afterEach(cleanup)

  it('直接编辑两行时，显示值和提交的标准、理论秒数一致', async () => {
    const user = userEvent.setup()
    const items = []
    for (const record of records) {
      const onSubmit = vi.fn()
      const { unmount } = render(
        <ProductionOrderItemForm
          open
          orderId="order"
          isAudited={false}
          initialValues={{ ...original, operation: record.operation }}
          onSubmit={onSubmit}
          onCancel={vi.fn()}
        />,
      )
      expect(await screen.findByDisplayValue('100')).toBeDisabled()
      expect(onSubmit).not.toHaveBeenCalled()
      await user.click(screen.getByRole('button', { name: /OK|确\s*定/ }))
      await waitFor(() => expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining(record)))
      const [item] = onSubmit.mock.calls[0]
      items.push({ ...item, qualified_hours: Number((item.qualified_quantity * item.standard_seconds / 3600).toFixed(2)) })
      unmount()
    }
    const summary = calculateProductionOrderHourSummary(items, 0, 12)
    expect(summary.totalQualifiedHours).toBe(11.12)
    expect(summary.efficiency).toBeCloseTo(0.9267, 4)
  })

  it.each([
    { isAudited: true, standard_seconds: 0, theoretical_seconds: 0 },
    { isAudited: false, standard_seconds: 72, theoretical_seconds: 12 },
  ])('已审核或已有非零秒数时保持快照 $standard_seconds', ({ isAudited, ...times }) => {
    const { result } = renderHook(() => useProductionOrderStandard({
      project: mocks.project,
      projectNo: 'P',
      operation: original.operation,
      original: { ...original, ...times },
      isAudited,
    }))
    expect(result.current.times).toEqual(times)
  })

  it.each([
    { isFetching: true, data: { records } },
    { isError: true, data: { records } },
    { data: { records: [] } },
    { data: { records: [...records, records[0]] } },
  ])('未得到唯一有效结果时禁止新增或换项目，现有值仍保留 %#', (query) => {
    mocks.operations.mockReturnValue(query)
    const { result } = renderHook(() => {
      const input = { project: mocks.project, projectNo: 'P', operation: original.operation, isAudited: false }
      return [
        useProductionOrderStandard(input),
        useProductionOrderStandard({ ...input, original, projectNo: 'Q' }),
        useProductionOrderStandard({ ...input, original }),
      ]
    })
    expect(result.current[0].times).toBeUndefined()
    expect(result.current[1].times).toBeUndefined()
    expect(result.current[2].times).toEqual({ standard_seconds: 0, theoretical_seconds: 0 })
  })
})
