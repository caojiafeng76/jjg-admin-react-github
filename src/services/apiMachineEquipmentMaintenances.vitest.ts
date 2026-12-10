import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  createMachineEquipmentMaintenance,
  getMachineEquipmentMaintenances,
} from './apiMachineEquipmentMaintenances'

const { fromMock } = vi.hoisted(() => ({
  fromMock: vi.fn(),
}))

vi.mock('./supabase', () => ({
  default: { from: fromMock },
}))

interface QueryBuilder {
  data: unknown[] | null
  count: number
  error: null
  select: ReturnType<typeof vi.fn>
  eq: ReturnType<typeof vi.fn>
  neq: ReturnType<typeof vi.fn>
  ilike: ReturnType<typeof vi.fn>
  order: ReturnType<typeof vi.fn>
  range: ReturnType<typeof vi.fn>
  limit: ReturnType<typeof vi.fn>
  insert: ReturnType<typeof vi.fn>
}

function createQueryBuilder(data: unknown[] = [], count = 0): QueryBuilder {
  const builder = {
    data,
    count,
    error: null,
    select: vi.fn(),
    eq: vi.fn(),
    neq: vi.fn(),
    ilike: vi.fn(),
    order: vi.fn(),
    range: vi.fn(),
    limit: vi.fn(),
    insert: vi.fn(),
  } as QueryBuilder

  builder.select.mockReturnValue(builder)
  builder.eq.mockReturnValue(builder)
  builder.neq.mockReturnValue(builder)
  builder.ilike.mockReturnValue(builder)
  builder.order.mockReturnValue(builder)
  builder.range.mockReturnValue(builder)
  builder.limit.mockReturnValue(builder)
  builder.insert.mockReturnValue(builder)

  return builder
}

describe('apiMachineEquipmentMaintenances', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('defaults omitted annual_runtime_hours to 1 matching positive SQL check constraint', async () => {
    const checkBuilder = createQueryBuilder([])
    const insertBuilder = createQueryBuilder([])
    fromMock
      .mockReturnValueOnce(checkBuilder)
      .mockReturnValueOnce(insertBuilder)

    await createMachineEquipmentMaintenance({
      unified_device_no: 'DEV-01',
      operation: 'CNC',
      machine_name: '加工中心',
      power_kw: 10,
      sync_work_quantity: 1,
      electricity_unit_price: 1.1,
      machine_value: 100000,
      depreciation_years: 10,
      annual_runtime_hours: undefined as unknown as number,
    })

    expect(insertBuilder.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        unified_device_no: 'DEV-01',
        annual_runtime_hours: 1,
      }),
    )
  })

  it('adds id tie-breaker to paginated list queries', async () => {
    const listBuilder = createQueryBuilder([{ id: 'm-1' }], 1)
    fromMock.mockReturnValue(listBuilder)

    await getMachineEquipmentMaintenances({ page: 1, pageSize: 20 })

    expect(listBuilder.order.mock.calls).toEqual([
      ['updated_at', { ascending: false }],
      ['unified_device_no', { ascending: true }],
      ['id', { ascending: true }],
    ])
  })
})
