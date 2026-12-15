import { beforeEach, describe, expect, it, vi } from 'vitest'

import { getAttendanceDetails } from './apiAttendanceDetails'
import { getJintanPartsInventoryStatusSummary } from './apiJintanPartsInventory'
import { getMachineRuntimeItems, getMachineRuntimeSummary } from './apiMachineRuntime'
import {
  getMaterialTransferFilterOptions,
  getMaterialTransferQuantityStats,
  getTransferTotalByProjectNos,
} from './apiMaterialTransfers'
import { getPrecisionCuttingTransferQuantityStats } from './apiPrecisionCuttingTransfers'
import { getProductionDailyReportProductModels } from './apiProductionDailyReport'
import {
  getProductionSchedulingLengthOptions,
  getProductionSchedulingOrders,
} from './apiProductionScheduling'
import { getToolingDataMonthlySummary } from './apiToolingData'
import { getWorkshopOrders } from './apiWorkshopOrders'
import { getPrecisionFinishingCuttingQuantityStats } from './precisionFinishingCuttings/queries'

const { mockFrom, mockRpc } = vi.hoisted(() => ({
  mockFrom: vi.fn(),
  mockRpc: vi.fn(),
}))

vi.mock('./supabase', () => ({
  default: {
    from: mockFrom,
    rpc: mockRpc,
  },
}))

vi.mock('./publicSupabase', () => ({
  default: {},
}))

function createRpcQuery(result: { count?: number, data: unknown, error: unknown }) {
  const builder: Record<string, any> = {
    order: vi.fn(() => builder),
    range: vi.fn(() => builder),
    abortSignal: vi.fn(() => builder),
    then: (resolve: (val: unknown) => unknown, reject: (err: unknown) => unknown) =>
      Promise.resolve(result).then(resolve, reject),
  }
  return builder
}

function createSalesOrdersTableMock(rows: unknown[]) {
  const builder: Record<string, any> = {
    select: vi.fn(() => builder),
    eq: vi.fn(() => builder),
    filter: vi.fn(() => builder),
    in: vi.fn(() => builder),
    or: vi.fn(() => builder),
    ilike: vi.fn(() => builder),
    gte: vi.fn(() => builder),
    lte: vi.fn(() => builder),
    gt: vi.fn(() => builder),
    not: vi.fn(() => builder),
    order: vi.fn(() => builder),
    range: vi.fn(() => builder),
    abortSignal: vi.fn(() => builder),
    then: (resolve: (val: unknown) => unknown, reject: (err: unknown) => unknown) =>
      Promise.resolve({ data: rows, count: rows.length, error: null }).then(
        resolve,
        reject,
      ),
  }
  return builder
}

beforeEach(() => {
  mockFrom.mockReset()
  mockRpc.mockReset()
})

describe('Phase 3 service RPC adapters', () => {
  it('routes machine runtime list & summary through dedicated RPCs instead of runtime_seconds.sum()', async () => {
    const controller = new AbortController()
    mockRpc.mockReturnValueOnce(
      createRpcQuery({
        data: [
          {
            id: 'item-1',
            order_id: 'ord-1',
            project_no: '26010101-01',
            product_model: 'M-1',
            customer_model: 'CM-1',
            length_mm: '1200',
            operation: 'CNC',
            incoming_qualified_quantity: '10',
            theoretical_seconds: '25.5',
            machine_equipment_id: 'eq-1',
            runtime_seconds: '255',
            order_date: '2026-12-01',
            employee_id: 'emp-1',
            operator_name: '张三',
            unified_device_no: 'EQ-01',
            device_operation: 'CNC',
            machine_name: '加工中心1号',
            total_count: '1',
          },
        ],
        error: null,
      }),
    )

    const itemsRes = await getMachineRuntimeItems({
      dateFrom: '2026-12-01',
      page: 2,
      pageSize: 20,
      signal: controller.signal,
    })

    expect(mockRpc).toHaveBeenCalledWith('get_machine_runtime_items_page', {
      p_date_from: '2026-12-01',
      p_date_to: undefined,
      p_unified_device_no: undefined,
      p_device_operation: undefined,
      p_machine_name: undefined,
      p_machine_equipment_id: undefined,
      p_page: 2,
      p_page_size: 20,
    })
    expect(itemsRes).toEqual({
      items: [
        expect.objectContaining({
          id: 'item-1',
          length_mm: 1200,
          incoming_qualified_quantity: 10,
          theoretical_seconds: 25.5,
          runtime_seconds: 255,
        }),
      ],
      total: 1,
    })

    mockRpc.mockReturnValueOnce(
      createRpcQuery({
        data: [
          {
            machine_equipment_id: 'eq-1',
            unified_device_no: 'EQ-01',
            device_operation: 'CNC',
            machine_name: '加工中心1号',
            total_runtime_seconds: 3600,
          },
        ],
        error: null,
      }),
    )

    const summaryRes = await getMachineRuntimeSummary(
      { dateFrom: '2026-12-01', machineName: '加工' },
      controller.signal,
    )

    expect(mockRpc).toHaveBeenLastCalledWith('get_machine_runtime_summary', {
      p_date_from: '2026-12-01',
      p_date_to: undefined,
      p_unified_device_no: undefined,
      p_device_operation: undefined,
      p_machine_name: '加工',
    })
    expect(summaryRes[0]?.total_runtime_seconds).toBe(3600)
  })

  it('calls get_attendance_details_page RPC and extracts total_count', async () => {
    mockRpc.mockReturnValueOnce(
      createRpcQuery({
        data: [
          {
            id: 'att-1',
            name: '李四',
            date: '2026-12-01',
            time: '07:02:00',
            created_at: '2026-12-01T00:00:00Z',
            updated_at: '2026-12-01T00:00:00Z',
            shift: '白班',
            total_count: 15,
          },
        ],
        error: null,
      }),
    )

    const res = await getAttendanceDetails({
      page: 1,
      pageSize: 50,
      name: '李四',
      startDate: '2026-12-01',
    })

    expect(mockRpc).toHaveBeenCalledWith('get_attendance_details_page', {
      p_name: '李四',
      p_start_date: '2026-12-01',
      p_end_date: undefined,
      p_page: 1,
      p_page_size: 50,
    })
    expect(res).toEqual({
      items: [
        {
          id: 'att-1',
          name: '李四',
          date: '2026-12-01',
          time: '07:02:00',
          created_at: '2026-12-01T00:00:00Z',
          updated_at: '2026-12-01T00:00:00Z',
          shift: '白班',
        },
      ],
      total: 15,
    })
  })

  it('merges Jintan parts status counts into a single RPC call', async () => {
    mockRpc.mockResolvedValueOnce({
      data: { danger: 3, warning: 2, safe: 10, unset: 5 },
      error: null,
    })

    const summary = await getJintanPartsInventoryStatusSummary(
      { name: ' 螺栓 ', color: '镀锌' },
      'A',
      '通用',
    )

    expect(mockRpc).toHaveBeenCalledWith(
      'get_jintan_parts_inventory_status_summary',
      {
        p_name: '螺栓',
        p_specification: undefined,
        p_color: '镀锌',
        p_material: undefined,
        p_supplier: undefined,
        p_part_category: '通用',
        p_item_type: 'A',
      },
    )
    expect(summary).toEqual({ danger: 3, warning: 2, safe: 10, unset: 5 })
  })

  it('handles material transfer filter options, stats, project totals, precision cutting, and daily models via RPCs', async () => {
    mockRpc.mockReturnValueOnce(
      createRpcQuery({
        data: {
          projectNos: ['2601-01'],
          productModels: ['M-1'],
          lengths: [1000, 1500],
        },
        error: null,
      }),
    )
    expect(await getMaterialTransferFilterOptions()).toEqual({
      projectNos: ['2601-01'],
      productModels: ['M-1'],
      lengths: [1000, 1500],
    })

    mockRpc.mockReturnValueOnce(
      createRpcQuery({
        data: { totalQuantity: 120, totalRecords: 3 },
        error: null,
      }),
    )
    expect(
      await getMaterialTransferQuantityStats({
        filters: { projectNo: 'P1, P2', isAudited: false },
      }),
    ).toEqual({ totalQuantity: 120, totalRecords: 3 })
    expect(mockRpc).toHaveBeenLastCalledWith(
      'get_material_transfer_quantity_stats',
      expect.objectContaining({
        p_has_filters: true,
        p_project_nos: ['P1', 'P2'],
        p_is_audited: false,
      }),
    )

    mockRpc.mockReturnValueOnce(
      createRpcQuery({
        data: [{ project_no: '2601-01', total_transfer_quantity: 88 }],
        error: null,
      }),
    )
    const totals = await getTransferTotalByProjectNos(['2601-01'])
    expect(totals.get('2601-01')).toBe(88)

    mockRpc.mockResolvedValueOnce({
      data: { totalQuantity: 45, totalRecords: 2 },
      error: null,
    })
    expect(
      await getPrecisionCuttingTransferQuantityStats({ ids: ['id-1', 'id-2'] }),
    ).toEqual({ totalQuantity: 45, totalRecords: 2 })

    mockRpc.mockResolvedValueOnce({
      data: { totalQuantity: 66, totalRecords: 4 },
      error: null,
    })
    expect(
      await getPrecisionFinishingCuttingQuantityStats({
        filters: { projectNo: 'P-9' },
      }),
    ).toEqual({ totalQuantity: 66, totalRecords: 4 })

    mockRpc.mockResolvedValueOnce({
      data: ['M-B', 'M-A'],
      error: null,
    })
    expect(await getProductionDailyReportProductModels()).toEqual(['M-A', 'M-B'])
  })

  it('validates month format and calls get_tooling_monthly_summary RPC', async () => {
    await expect(
      getToolingDataMonthlySummary({ month: '2026-13' }),
    ).rejects.toThrow('导出月份格式无效')
    expect(mockRpc).not.toHaveBeenCalled()

    mockRpc.mockReturnValueOnce(createRpcQuery({
      count: 1,
      data: [
        {
          id: 't-1',
          tool_code: 'T001',
          tool_name: '铣刀',
          tool_spec: 'D10',
          material: '钨钢',
          unit_price: 50,
          usage: '开槽',
          remarks: '',
          created_at: '2026-11-01T00:00:00Z',
          updated_at: '2026-12-01T00:00:00Z',
          opening_quantity: 10,
          stock_in_quantity: 5,
          stock_out_quantity: 3,
          closing_quantity: 12,
        },
      ],
      error: null,
    }))

    const rows = await getToolingDataMonthlySummary({ month: '2026-12' })
    expect(mockRpc).toHaveBeenCalledWith('get_tooling_monthly_summary', {
      p_month: '2026-12',
    }, { count: 'exact' })
    expect(rows[0]?.closing_quantity).toBe(12)
  })

  it('uses scoped batch RPCs for production scheduling and workshop order outbound summaries', async () => {
    const orderRow = {
      id: 'so-1',
      project_no: '2601-01',
      product_model: 'M-1',
      length_mm: 1000,
      customer_model: null,
      order_quantity: 100,
      weight_per_meter_kg: 1.5,
      color_name: null,
      package_name: null,
      product_category: null,
      material_name: null,
      material_code: '02.105.304.2.263',
      created_at: '2026-12-01T00:00:00Z',
      updated_at: '2026-12-01T00:00:00Z',
      customer: 'C1',
      status: '生产中',
      process_flow: null,
      length_tolerance: null,
      row_remark: null,
      order_date: '2026-12-01',
      product_delivery_date: '2026-12-10',
      planned_start_date: null,
      planned_finish_date: null,
      delivery_review_result: null,
      process_requirement: null,
      tooling_status: null,
      capacity_per_day: null,
      bottleneck_processes: null,
      material_status: null,
      order_category: null,
      delivery_priority: null,
      scheduling_remark: null,
      process_schedules: null,
      responsible_person: null,
      responsible_person_ids: null,
      responsible_person_names: null,
      progress_status: null,
      progress_percent: null,
      sketch_file_path: null,
    }

    mockFrom.mockImplementation((table: string) =>
      table === 'sales_orders'
        ? createSalesOrdersTableMock([orderRow])
        : createSalesOrdersTableMock([]),
    )

    mockRpc
      .mockReturnValueOnce(
        createRpcQuery({
          data: {
            items: [
              {
                ...orderRow,
                processed_quantity: 40,
                transfer_quantity: 25,
                transfer_record_count: 2,
                transfer_latest_date: '2026-12-02T00:00:00Z',
                transfer_latest_workshop: '仓库',
              },
            ],
            total: 1,
          },
          error: null,
        }),
      )
      .mockReturnValueOnce(
        createRpcQuery({
          data: [2000, 1000],
          error: null,
        }),
      )

    const schedRes = await getProductionSchedulingOrders({
      filters: { progressStatus: '进行中' },
      page: 1,
      pageSize: 20,
    })
    expect(mockRpc).toHaveBeenCalledWith(
      'get_production_scheduling_orders_page',
      expect.objectContaining({
        p_page: 1,
        p_page_size: 20,
        p_progress_status: '进行中',
      }),
    )
    expect(schedRes.total).toBe(1)
    expect(schedRes.orders[0]?.processed_quantity).toBe(40)
    expect(schedRes.orders[0]?.transfer_quantity).toBe(25)

    const lengths = await getProductionSchedulingLengthOptions()
    expect(mockRpc).toHaveBeenCalledWith(
      'get_production_scheduling_length_options',
    )
    expect(lengths).toEqual([1000, 2000])

    mockRpc.mockReturnValueOnce(
      createRpcQuery({
        data: [
          {
            project_no: '2601-01',
            record_count: 2,
            total_transfer_quantity: 100,
            latest_created_at: '2026-12-02T00:00:00Z',
            latest_workshop: '仓库',
          },
        ],
        error: null,
      }),
    )

    const workshopRes = await getWorkshopOrders({
      page: 1,
      pageSize: 20,
      status: '生产中',
    })
    expect(workshopRes.items[0]?.total_outbound_quantity).toBe(100)
  })
})
