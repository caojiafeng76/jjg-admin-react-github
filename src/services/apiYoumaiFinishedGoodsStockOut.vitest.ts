import { beforeEach, describe, expect, it, vi } from 'vitest'

type TableName = 'youmai_finished_goods_stock_out' | 'youmai_product_data'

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

describe('apiYoumaiFinishedGoodsStockOut', () => {
  beforeEach(() => {
    calls.length = 0
    delete tableHandlers.youmai_finished_goods_stock_out
    delete tableHandlers.youmai_product_data
  })

  it('preserves audited rows and distinguishes __ vs separate PO/line keys when importing', async () => {
    tableHandlers.youmai_product_data = () => [
      {
        id: 'prod-1',
        material_code: 'M-1',
        material_name: '件一',
        model: 'MOD-1',
        specification: 'SPEC-1',
        specific_gravity: 1.5,
      },
    ]
    tableHandlers.youmai_finished_goods_stock_out = () => [
      {
        id: 'so-audited',
        product_data_id: 'prod-1',
        material_code: 'M-1',
        material_name: '件一',
        model: 'MOD-1',
        specification: 'SPEC-1',
        specific_gravity: 1.5,
        purchase_order_no: 'PO__1',
        purchase_order_line_no: '2',
        contract_no: 'C-1',
        delivery_date: '2026-12-01',
        status: '已审核',
        stock_out_quantity: 50,
        remarks: '原备注',
      },
    ]

    const { importYoumaiFinishedGoodsStockOut }
      = await import('./apiYoumaiFinishedGoodsStockOut')

    await importYoumaiFinishedGoodsStockOut([
      {
        purchase_order_no: 'PO__1',
        purchase_order_line_no: '2',
        contract_no: 'C-1',
        material_code: 'M-1',
        material_name: '件一',
        delivery_date: '2026-12-10',
        stock_out_quantity: 99,
        remarks: '原备注',
      },
      {
        purchase_order_no: 'PO',
        purchase_order_line_no: '1__2',
        contract_no: 'C-2',
        material_code: 'M-1',
        material_name: '件一',
        delivery_date: '2026-12-10',
        stock_out_quantity: 12,
        remarks: '新行',
      },
    ])

    const stockOutSelectCalls = calls.filter(
      c => c.table === 'youmai_finished_goods_stock_out' && c.operation === 'select',
    )
    expect(stockOutSelectCalls[0]?.filters.purchase_order_no).toEqual(['PO__1', 'PO'])
    expect(stockOutSelectCalls[0]?.filters.purchase_order_line_no).toBeUndefined()

    const updateCall = calls.find(c => c.operation === 'update')
    expect(updateCall).toBeUndefined()

    const insertCall = calls.find(c => c.operation === 'insert')
    expect(insertCall?.payload).toEqual([
      expect.objectContaining({
        purchase_order_no: 'PO',
        purchase_order_line_no: '1__2',
        stock_out_quantity: 12,
      }),
    ])
  })
})
