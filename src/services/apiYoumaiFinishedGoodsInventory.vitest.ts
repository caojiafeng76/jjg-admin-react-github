import { beforeEach, describe, expect, it, vi } from 'vitest'

type TableName = 'youmai_finished_goods_inventory' | 'youmai_product_data'

interface QueryCall {
  table: TableName
  operation?: 'select' | 'update' | 'insert'
  filters: Record<string, unknown>
  payload?: unknown
  columns?: string
}

const calls: QueryCall[] = []
const mockResponses: {
  data: unknown
  error: unknown
} = {
  data: null,
  error: null,
}
const tableHandlers: Partial<Record<TableName, () => unknown[]>> = {}

function createQueryBuilder(table: TableName) {
  const call: QueryCall = {
    table,
    filters: {},
  }
  calls.push(call)

  let rangeStart: number | null = null
  let rangeEnd: number | null = null

  const builder = {
    eq(column: string, value: unknown) {
      call.filters[column] = value
      return builder
    },
    in(column: string, value: unknown[]) {
      call.filters[column] = value
      return builder
    },
    order() {
      return builder
    },
    limit(value: number) {
      call.filters.limit = value
      return builder
    },
    range(from: number, to: number) {
      rangeStart = from
      rangeEnd = to
      return builder
    },
    abortSignal() {
      return builder
    },
    select(columns: string) {
      call.operation ??= 'select'
      call.columns = columns
      return builder
    },
    update(payload: unknown) {
      call.operation = 'update'
      call.payload = payload
      return builder
    },
    insert(payload: unknown) {
      call.operation = 'insert'
      call.payload = payload
      return builder
    },
    maybeSingle() {
      return Promise.resolve({
        data: mockResponses.data,
        error: mockResponses.error,
      })
    },
    then(resolve: (value: { data: unknown, error: unknown }) => void) {
      const resolvedData = tableHandlers[table] ? tableHandlers[table]() : mockResponses.data
      const sliced = Array.isArray(resolvedData) && rangeStart !== null && rangeEnd !== null
        ? resolvedData.slice(rangeStart, rangeEnd + 1)
        : resolvedData
      return Promise.resolve({
        data: sliced,
        error: mockResponses.error,
      }).then(resolve)
    },
  }

  return builder
}

vi.mock('./supabase', () => ({
  default: {
    from: (table: TableName) => createQueryBuilder(table),
  },
}))

vi.mock('@/utils/errorHandler', () => ({
  handleApiError: vi.fn((error: unknown, message: string) => {
    if (error instanceof Error) {
      return new Error(`${message}: ${error.message}`)
    }

    return new Error(message)
  }),
}))

describe('apiYoumaiFinishedGoodsInventory', () => {
  beforeEach(() => {
    calls.length = 0
    mockResponses.data = null
    mockResponses.error = null
    delete tableHandlers.youmai_finished_goods_inventory
    delete tableHandlers.youmai_product_data
  })

  it('adjustYoumaiFinishedGoodsInventory only updates current_stock and trimmed remarks', async () => {
    const { adjustYoumaiFinishedGoodsInventory }
      = await import('./apiYoumaiFinishedGoodsInventory')

    mockResponses.data = { id: 'inv-1' }
    await adjustYoumaiFinishedGoodsInventory({
      expectedUpdatedAt: 'v1',
      id: 'inv-1',
      current_stock: 42,
      remarks: '  月底盘点修正  ',
    })

    expect(calls).toHaveLength(1)
    expect(calls[0]).toMatchObject({
      table: 'youmai_finished_goods_inventory',
      operation: 'update',
      filters: { id: 'inv-1', updated_at: 'v1' },
      payload: {
        current_stock: 42,
        remarks: '月底盘点修正',
      },
    })
  })

  it('rejects stale adjustments', async () => {
    const { adjustYoumaiFinishedGoodsInventory } = await import('./apiYoumaiFinishedGoodsInventory')
    await expect(adjustYoumaiFinishedGoodsInventory({ id: 'inv-1', expectedUpdatedAt: 'old', current_stock: 1, remarks: '' })).rejects.toThrow('库存已变更')
  })

  it('rejects negative stock before sending an update request', async () => {
    const { adjustYoumaiFinishedGoodsInventory }
      = await import('./apiYoumaiFinishedGoodsInventory')

    await expect(
      adjustYoumaiFinishedGoodsInventory({
        expectedUpdatedAt: 'v1',
        id: 'inv-1',
        current_stock: -1,
        remarks: '',
      }),
    ).rejects.toThrow('调整后库存不能小于 0')

    expect(calls).toHaveLength(0)
  })

  it('fetches a single finished goods inventory row by product_data_id', async () => {
    const row = {
      id: 'inv-1',
      product_data_id: 'prod-1',
      current_stock: 20,
      pending_stock_in: 5,
      pending_stock_out: 3,
      final_stock: 22,
    }
    mockResponses.data = row

    const { getYoumaiFinishedGoodsInventoryByProductDataId }
      = await import('./apiYoumaiFinishedGoodsInventory')

    const result = await getYoumaiFinishedGoodsInventoryByProductDataId('prod-1')

    expect(result).toEqual(row)
    expect(calls[0]).toMatchObject({
      table: 'youmai_finished_goods_inventory',
      operation: 'select',
      filters: { product_data_id: 'prod-1', limit: 1 },
    })
  })

  it('importYoumaiFinishedGoodsInventory updates existing rows without overwriting pending_stock_* and inserts new rows', async () => {
    tableHandlers.youmai_product_data = () => [
      {
        id: 'prod-1',
        material_code: 'YM-001',
        material_name: '板一',
        model: 'M-1',
        specification: 'S-1',
        specific_gravity: 1.5,
      },
      {
        id: 'prod-2',
        material_code: 'YM-002',
        material_name: '板二',
        model: 'M-2',
        specification: 'S-2',
        specific_gravity: 2.0,
      },
    ]
    tableHandlers.youmai_finished_goods_inventory = () => [
      { id: 'inv-1', product_data_id: 'prod-1' },
    ]

    const { importYoumaiFinishedGoodsInventory }
      = await import('./apiYoumaiFinishedGoodsInventory')

    await importYoumaiFinishedGoodsInventory([
      { material_code: 'YM-001', current_stock: 15, remarks: '盘点更新' },
      { material_code: 'YM-002', current_stock: 30, remarks: '新增' },
    ])

    const updateCall = calls.find(c => c.operation === 'update')
    expect(updateCall).toBeDefined()
    expect(updateCall?.filters.id).toBe('inv-1')
    expect(updateCall?.payload).not.toHaveProperty('pending_stock_in')
    expect(updateCall?.payload).not.toHaveProperty('pending_stock_out')
    expect(updateCall?.payload).toMatchObject({
      material_code: 'YM-001',
      current_stock: 15,
      remarks: '盘点更新',
    })

    const insertCall = calls.find(c => c.operation === 'insert')
    expect(insertCall?.payload).toEqual([
      expect.objectContaining({
        product_data_id: 'prod-2',
        material_code: 'YM-002',
        pending_stock_in: 0,
        pending_stock_out: 0,
        current_stock: 30,
        remarks: '新增',
      }),
    ])
  })
})
