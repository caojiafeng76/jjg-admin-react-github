import { beforeEach, describe, expect, it, vi } from 'vitest'

type TableName = 'tooling_inventory' | 'tooling_data'

interface QueryCall {
  table: TableName
  operation?: 'select' | 'update' | 'insert'
  filters: Record<string, unknown>
  payload?: unknown
}

const calls: QueryCall[] = []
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
    range(from: number, to: number) {
      rangeStart = from
      rangeEnd = to
      return builder
    },
    select() {
      call.operation = 'select'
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
    then(resolve: (value: { data: unknown, error: null }) => void) {
      const resolvedData = tableHandlers[table] ? tableHandlers[table]() : []
      const sliced = Array.isArray(resolvedData) && rangeStart !== null && rangeEnd !== null
        ? resolvedData.slice(rangeStart, rangeEnd + 1)
        : resolvedData
      return Promise.resolve({
        data: sliced,
        error: null,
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

describe('apiToolingInventory', () => {
  beforeEach(() => {
    calls.length = 0
    delete tableHandlers.tooling_inventory
    delete tableHandlers.tooling_data
  })

  it('importToolingInventory updates existing rows without pending_stock_* and inserts new rows', async () => {
    tableHandlers.tooling_data = () => [
      {
        id: 't-1',
        tool_code: 'D-001',
        tool_name: '铣刀',
        tool_spec: '10mm',
        material: '钨钢',
        unit_price: 50,
      },
      {
        id: 't-2',
        tool_code: 'D-002',
        tool_name: '钻头',
        tool_spec: '8mm',
        material: '高速钢',
        unit_price: 20,
      },
    ]
    tableHandlers.tooling_inventory = () => [
      { id: 'inv-1', tooling_data_id: 't-1' },
    ]

    const { importToolingInventory } = await import('./apiToolingInventory')

    await importToolingInventory([
      { tool_code: 'D-001', current_stock: 18, remarks: '盘点' },
      { tool_code: 'D-002', current_stock: 5, remarks: '新导入' },
    ])

    const updateCall = calls.find(c => c.operation === 'update')
    expect(updateCall?.filters.id).toBe('inv-1')
    expect(updateCall?.payload).not.toHaveProperty('pending_stock_in')
    expect(updateCall?.payload).not.toHaveProperty('pending_stock_out')
    expect(updateCall?.payload).toMatchObject({
      tool_code: 'D-001',
      current_stock: 18,
      remarks: '盘点',
    })

    const insertCall = calls.find(c => c.operation === 'insert')
    expect(insertCall?.payload).toEqual([
      expect.objectContaining({
        tooling_data_id: 't-2',
        tool_code: 'D-002',
        pending_stock_in: 0,
        pending_stock_out: 0,
        current_stock: 5,
        remarks: '新导入',
      }),
    ])
  })
})
