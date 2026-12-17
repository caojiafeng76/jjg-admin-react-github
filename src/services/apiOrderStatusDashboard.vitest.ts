import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  buildJobColumns,
  buildPackagingProductionDetailsForDashboard,
  EMPTY_ORDER_STATUS_DASHBOARD_KPIS,
  getOrderStatusDashboard,
  getOrderStatusDashboardForExport,
} from './apiOrderStatusDashboard'
import {
  calculateInventoryQuantity,
  getAutoCutQuantity,
} from './apiOrderStatusDashboardCalculations'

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

function createQuery<T>(data: T[]) {
  const query = {
    in: vi.fn(),
    not: vi.fn(),
    order: vi.fn(),
    range: vi.fn(),
    select: vi.fn(),
  }

  query.in.mockReturnValue(query)
  query.not.mockReturnValue(query)
  query.order.mockReturnValue(query)
  query.select.mockReturnValue(query)
  query.range.mockResolvedValue({ data, error: null })

  return query
}

beforeEach(() => {
  mockFrom.mockReset()
  mockRpc.mockReset()
})

describe('buildJobColumns', () => {
  it('always includes the packaging process column', () => {
    expect(
      buildJobColumns({
        lastProcessJobNames: [],
        lastProcessJobOperations: new Map(),
      }),
    ).toEqual([{ key: '包装', title: '包装', operations: [] }])
  })
})

describe('getOrderStatusDashboard', () => {
  it.each([
    [{ model: '222-167' }, ['222-167'], []],
    [{ customerModel: '222-167' }, undefined, ['222-167']],
    [{ model: '150*3铝片,222-167', customerModel: ' 叶片，盖板 叶片 ' }, ['150*3铝片', '222-167'], ['叶片', '盖板']],
    [{ model: ' ', customerModel: '，' }, undefined, undefined],
  ] as const)('拆开两组型号关键词，翻页时同样传到服务端 %o', async (filters, model, customerModel) => {
    mockRpc.mockResolvedValueOnce({ data: { items: [], total: 0 }, error: null })
    await getOrderStatusDashboard({ page: 2, pageSize: 10, filters, processRows: [] })
    expect(mockRpc).toHaveBeenCalledExactlyOnceWith('get_order_status_dashboard_with_stock', expect.objectContaining({
      p_page: 2,
      p_page_size: 10,
      p_model_keywords: model,
      p_customer_model_keywords: customerModel,
    }))
  })

  it('未部署新参数时，型号查询不能回退到会混查客户型号的旧接口', async () => {
    mockRpc.mockResolvedValueOnce({ error: { code: 'PGRST202', message: 'missing function' } })
    await expect(getOrderStatusDashboard({
      page: 1,
      pageSize: 20,
      filters: { model: '222-167' },
      processRows: [],
    })).rejects.toThrow(/型号筛选尚未更新/)
    expect(mockRpc).toHaveBeenCalledOnce()
  })

  it('keeps a specific last CNC operation when a generic CNC standard is not last', async () => {
    mockRpc.mockResolvedValue({
      data: {
        items: [
          {
            id: 'order-1',
            length_mm: 645,
            material_code: '02.105.304.2.263',
            project_no: '26063003-02',
            productionRows: [
              {
                created_at: '2026-07-04T00:00:00.000Z',
                data_category: 'A',
                id: 'old-cnc',
                operation: 'CNC（四轴工装.2台同步）',
                product_model: '105-304',
                qualified_quantity: 1114,
              },
              {
                created_at: '2026-07-16T00:00:00.000Z',
                data_category: 'A',
                id: 'new-cnc',
                operation: 'CNC（四轴工装）2台同步',
                product_model: '105-304',
                qualified_quantity: 280,
              },
            ],
          },
        ],
        materialTransferCount: 0,
        productionItemCount: 2,
        total: 1,
      },
      error: null,
    })

    const processStandardsQuery = createQuery([
      {
        is_last_process: false,
        job_name: 'CNC',
        length: 646.1,
        model: '105-304',
        operation: 'CNC',
        part_no: null,
        record_type: 'B',
      },
      {
        is_last_process: true,
        job_name: 'CNC',
        length: 645,
        model: '105-304',
        operation: 'CNC（四轴工装.2台同步）',
        part_no: '02.105.304.1.263',
        record_type: 'A',
      },
      {
        is_last_process: true,
        job_name: 'CNC',
        length: 645,
        model: '105-304',
        operation: 'CNC（四轴工装）2台同步',
        part_no: '02.105.304.2.263',
        record_type: 'A',
      },
    ])
    const packagingWorkOrdersQuery = createQuery([])

    mockFrom.mockImplementation((table: string) =>
      table === 'process_standards'
        ? processStandardsQuery
        : packagingWorkOrdersQuery,
    )

    const result = await getOrderStatusDashboard({
      page: 1,
      pageSize: 20,
    })

    expect(result.items[0]?.jobOutputs.CNC).toBe(1394)
  })

  it('computes inventory from precision cutting, last-process auto cut, defects and transfers', async () => {
    mockRpc.mockResolvedValue({
      data: {
        items: [
          {
            id: 'order-1',
            precisionCuttingQuantity: 100,
            productionRows: [
              {
                created_at: '2026-10-01T00:00:00.000Z',
                data_category: 'A',
                id: 'cut-first',
                operation: '切割45°（第1刀）',
                product_model: '105-304',
                qualified_quantity: 30,
              },
              {
                created_at: '2026-10-02T00:00:00.000Z',
                data_category: 'A',
                id: 'cut-last',
                operation: '切割45°上',
                product_model: '105-304',
                qualified_quantity: 30,
              },
            ],
            project_no: '26100101-01',
            totalDefectQuantity: 5,
            transferQuantity: 120,
          },
        ],
        total: 1,
      },
      error: null,
    })
    mockFrom.mockImplementation(() => createQuery([]))

    const result = await getOrderStatusDashboard({
      page: 1,
      pageSize: 20,
      processRows: [
        {
          is_last_process: false,
          job_name: '切割',
          length: 0,
          model: '105-304',
          operation: '切割45°（第1刀）',
          part_no: null,
          record_type: 'B',
        },
        {
          is_last_process: true,
          job_name: '切割',
          length: 0,
          model: '105-304',
          operation: '切割45°上',
          part_no: null,
          record_type: 'B',
        },
      ],
    })

    expect(result.items[0]?.autoCutQuantity).toBe(30)
    expect(result.items[0]?.inventoryQuantity).toBe(5)
  })

  it('uses provided processRows without querying process_standards', async () => {
    mockRpc.mockResolvedValue({
      data: {
        items: [
          {
            id: 'order-1',
            length_mm: 645,
            material_code: '02.105.304.2.263',
            project_no: '26063003-02',
            productionRows: [],
          },
        ],
        materialTransferCount: 0,
        productionItemCount: 0,
        total: 1,
      },
      error: null,
    })

    const packagingWorkOrdersQuery = createQuery([])
    const fromTableCalls: string[] = []
    mockFrom.mockImplementation((table: string) => {
      fromTableCalls.push(table)
      return packagingWorkOrdersQuery
    })

    const result = await getOrderStatusDashboard({
      page: 1,
      pageSize: 20,
      processRows: [
        {
          is_last_process: true,
          job_name: 'CNC',
          length: 645,
          model: '105-304',
          operation: 'CNC（四轴工装）2台同步',
          part_no: '02.105.304.2.263',
          record_type: 'A',
        },
      ],
    })

    expect(fromTableCalls).not.toContain('process_standards')
    expect(fromTableCalls).toEqual(['packaging_work_orders'])
    expect(result.jobColumns).toEqual([
      { key: 'CNC', title: 'CNC', operations: ['CNC（四轴工装）2台同步'] },
      { key: '包装', title: '包装', operations: [] },
    ])
  })

  it('maps global kpis from the RPC result', async () => {
    mockRpc.mockResolvedValue({
      data: {
        items: [],
        kpis: {
          normalOrderCount: 10,
          warningOrderCount: 3,
          overdueOrderCount: 2,
          avgCompletionRate: 87.5,
          avgYieldRate: 96.2,
          productionItemCount: 200,
          materialTransferCount: 45,
        },
        materialTransferCount: 0,
        productionItemCount: 0,
        total: 15,
      },
      error: null,
    })

    const result = await getOrderStatusDashboard({
      page: 1,
      pageSize: 20,
      processRows: [],
    })

    expect(result.kpis).toEqual({
      totalOrderCount: 15,
      normalOrderCount: 10,
      warningOrderCount: 3,
      overdueOrderCount: 2,
      avgCompletionRate: 87.5,
      avgYieldRate: 96.2,
      productionItemCount: 200,
      materialTransferCount: 45,
    })
  })

  it('falls back to zero kpis when the RPC omits them', async () => {
    mockRpc.mockResolvedValue({
      data: {
        items: [],
        materialTransferCount: 0,
        productionItemCount: 0,
        total: 0,
      },
      error: null,
    })

    const result = await getOrderStatusDashboard({
      page: 1,
      pageSize: 20,
      processRows: [],
    })

    expect(result.kpis).toEqual(EMPTY_ORDER_STATUS_DASHBOARD_KPIS)
  })

  it('populates jobDetailCounts in a single pass and reuses processRows across export pages', async () => {
    const firstPageItems = Array.from({ length: 200 }, (_, index) => ({
      id: `order-${index}`,
      project_no: `2610-${index}`,
      productionRows: index === 0
        ? [{
            created_at: '2026-10-01T00:00:00.000Z',
            data_category: 'A',
            id: 'item-1',
            operation: 'CNC',
            product_model: '105-304',
            qualified_quantity: 12,
          }]
        : [],
    }))
    mockRpc
      .mockResolvedValueOnce({ data: { items: firstPageItems, total: 205 }, error: null })
      .mockResolvedValueOnce({ data: { items: [{ id: 'order-200', project_no: '2610-200', productionRows: [] }], total: 205 }, error: null })

    const processStandardsQuery = createQuery([
      { is_last_process: true, job_name: 'CNC', length: 0, model: '105-304', operation: 'CNC', part_no: null, record_type: 'A' },
    ])
    const packagingQuery = createQuery([])
    const tableCalls: string[] = []
    mockFrom.mockImplementation((table: string) => {
      tableCalls.push(table)
      return table === 'process_standards' ? processStandardsQuery : packagingQuery
    })

    const exported = await getOrderStatusDashboardForExport({
      total: 205,
      filters: { model: '150*3铝片', customerModel: '222-167' },
    })

    expect(mockRpc).toHaveBeenCalledTimes(2)
    for (const page of [1, 2]) {
      expect(mockRpc).toHaveBeenNthCalledWith(page, 'get_order_status_dashboard_with_stock', expect.objectContaining({
        p_page: page,
        p_model_keywords: ['150*3铝片'],
        p_customer_model_keywords: ['222-167'],
      }))
    }
    expect(exported).toHaveLength(201)
    expect(exported[0]?.jobDetailCounts?.CNC).toBe(1)
    expect(tableCalls.filter(table => table === 'process_standards')).toHaveLength(1)
  })
})

describe('buildPackagingProductionDetailsForDashboard', () => {
  it('groups packaging work orders with the daily report dimensions', () => {
    const details = buildPackagingProductionDetailsForDashboard([
      {
        id: 'wo-1',
        work_date: '2026-07-07',
        employee_name: '张三',
        project_no: '26070701-01',
        product_model: 'M-1',
        color_name: '银色',
        process_name: '氧化',
        length_mm: 1200,
        part_no: 'PN-1',
        weight_per_meter_kg: 1.25,
        quantity: 10.2,
        defective_quantity: 1,
        defective_weight_kg: 1.5,
        defect_reason: '划伤',
        standard_seconds: 30,
        work_hours: 0.08,
        extra_qualified_hours: 0.25,
        remark: null,
      },
      {
        id: 'wo-2',
        work_date: '2026-07-07',
        employee_name: '李四',
        project_no: '26070701-01',
        product_model: 'M-1',
        color_name: '银色',
        process_name: '氧化',
        length_mm: 1200,
        part_no: 'PN-1',
        weight_per_meter_kg: 1.25,
        quantity: 20.4,
        defective_quantity: 2,
        defective_weight_kg: 3,
        defect_reason: '碰伤',
        standard_seconds: 30,
        work_hours: 0.17,
        extra_qualified_hours: 0,
        remark: '加急',
      },
      {
        id: 'wo-3',
        work_date: '2026-07-07',
        employee_name: '王五',
        project_no: '26070701-01',
        product_model: 'M-1',
        color_name: '银色',
        process_name: '喷砂',
        length_mm: 1200,
        part_no: 'PN-1',
        weight_per_meter_kg: 1.25,
        quantity: 5,
        defective_quantity: 0,
        defective_weight_kg: 0,
        defect_reason: null,
        standard_seconds: 20,
        work_hours: 0.03,
        extra_qualified_hours: 0,
        remark: null,
      },
    ])

    expect(details).toHaveLength(2)
    expect(details[0]).toMatchObject({
      jobName: '包装',
      operation: '氧化',
      operatorName: '张三、李四',
      orderDate: '2026-07-07',
      projectNo: '26070701-01',
      productModel: 'M-1',
      lengthMm: 1200,
      qualifiedQuantity: 31,
      defectQuantity: 3,
      defectQuantity1: 3,
      defectReason1: '划伤\n碰伤',
      qualifiedHours: 0.5,
      workHours: 0.5,
      remark: '加急',
    })
    expect(details[1]).toMatchObject({
      operation: '喷砂',
      operatorName: '王五',
      qualifiedQuantity: 5,
    })
  })
})

describe('inventory calculations', () => {
  it('结余材料只累计未撤销的调入，转回只扣库存，不计入转移、产出和完工率', async () => {
    const items = [{ id: 'A', transferQuantity: 9, precisionCuttingQuantity: 15, totalDefectQuantity: 2, completionRate: 60, yieldRate: 99, totalQualifiedQuantity: 11 }]
    const read = async (surplus: number, converted: number) => {
      mockRpc.mockResolvedValueOnce({
        data: { items, packagingRows: [], stockByOrder: { A: { netTransfer: 2, converted, surplus } } },
        error: null,
      })
      const result = await getOrderStatusDashboard({ page: 1, pageSize: 20, processRows: [] })
      return result.items[0]
    }
    expect(await read(30, 0)).toMatchObject({ inventoryQuantity: 30, surplusQuantity: 30 })
    expect(await read(30, 10)).toMatchObject({
      surplusQuantity: 30,
      inventoryQuantity: 20,
      convertedQuantity: 10,
      transferQuantity: 9,
      totalQualifiedQuantity: 11,
      completionRate: 60,
      yieldRate: 99,
    })
    expect(await read(30, 30)).toMatchObject({ inventoryQuantity: 0, surplusQuantity: 30 })
    expect(await read(0, 0)).toMatchObject({ inventoryQuantity: 0, surplusQuantity: 0 })
    expect(calculateInventoryQuantity({
      precisionCuttingQuantity: 20,
      autoCutQuantity: 3,
      defectQuantity: 2,
      transferQuantity: 10,
      surplusQuantity: 7,
      convertedQuantity: 1,
    })).toBe(17)
  })

  it('按项目扣减有效入库，新增产出可再转，删除入库恢复库存且完工率不变', async () => {
    const items = [{ id: 'A', transferQuantity: 12, precisionCuttingQuantity: 20, totalDefectQuantity: 2, completionRate: 60 }]
    const read = async (netTransfer: number, converted: number) => {
      mockRpc.mockResolvedValueOnce({
        data: { items, packagingRows: [], stockByOrder: { A: { netTransfer, converted } } },
        error: null,
      })
      const result = await getOrderStatusDashboard({ page: 1, pageSize: 20, processRows: [] })
      return result.items[0]
    }
    expect(await read(8, 6)).toMatchObject({
      inventoryQuantity: 0,
      convertedQuantity: 6,
      transferQuantity: 12,
      completionRate: 60,
    })
    expect((await read(11, 6)).inventoryQuantity).toBe(3)
    expect((await read(11, 9)).inventoryQuantity).toBe(0)
    expect((await read(11, 3)).inventoryQuantity).toBe(6)
    expect((await read(1, 3)).inventoryQuantity).toBe(-4)
  })

  it('只有新 RPC 尚未部署才兼容旧查询，权限错误不能绕过', async () => {
    mockRpc.mockResolvedValueOnce({ error: { code: 'PGRST202' } })
      .mockResolvedValueOnce({ data: { items: [{ id: 'A', precisionCuttingQuantity: 3 }] }, error: null })
    const args = { page: 1, pageSize: 20, processRows: [] }
    const result = await getOrderStatusDashboard(args)
    expect(result.items[0].inventoryQuantity).toBe(3)
    expect(result.items[0].convertedQuantity).toBeUndefined()
    expect(result.items[0].surplusQuantity).toBe(0)
    expect(mockRpc.mock.calls.map(([name]) => name)).toEqual(['get_order_status_dashboard_with_stock', 'get_order_status_dashboard_v2'])
    mockRpc.mockResolvedValueOnce({ error: { code: '42501', message: 'permission denied' } })
    await expect(getOrderStatusDashboard(args)).rejects.toThrow(/权限/)
    expect(mockRpc).toHaveBeenCalledTimes(3)
  })

  it('sums 切割 and 自动切 job outputs as auto cut quantity', () => {
    expect(getAutoCutQuantity({ 切割: 12, 自动切: 3, CNC: 99 })).toBe(15)
    expect(getAutoCutQuantity({ CNC: 99 })).toBe(0)
  })

  it('keeps negative inventory and treats missing values as zero', () => {
    expect(
      calculateInventoryQuantity({
        autoCutQuantity: 50,
        defectQuantity: 5,
        precisionCuttingQuantity: 100,
        transferQuantity: 120,
      }),
    ).toBe(25)
    expect(
      calculateInventoryQuantity({
        autoCutQuantity: Number.NaN,
        defectQuantity: 2,
        precisionCuttingQuantity: 10,
        transferQuantity: 12,
      }),
    ).toBe(-4)
  })

  it('uses packagingRows folded into get_order_status_dashboard_v2 without querying packaging_work_orders again', async () => {
    mockRpc.mockResolvedValue({
      data: {
        items: [
          {
            id: 'order-pkg-1',
            project_no: '26110101-01',
            productionRows: [],
          },
        ],
        packagingRows: [
          {
            id: 'pkg-row-1',
            work_date: '2026-11-01',
            employee_name: '张三',
            project_no: '26110101-01',
            product_model: 'M-100',
            color_name: '白色',
            process_name: '装袋',
            length_mm: 1000,
            part_no: 'P-1',
            quantity: 50,
            standard_seconds: 12,
            work_hours: 1.5,
            remark: null,
          },
        ],
        materialTransferCount: 0,
        productionItemCount: 0,
        total: 1,
      },
      error: null,
    })

    const result = await getOrderStatusDashboard({
      page: 1,
      pageSize: 20,
      processRows: [],
    })

    expect(mockFrom).not.toHaveBeenCalled()
    expect(result.productionItemCount).toBe(1)
    expect(result.items[0]?.jobOutputs.包装).toBe(50)
    expect(result.items[0]?.productionDetails).toHaveLength(1)
  })

  it('computes fallback defective weight when defective_weight_kg is null and merges details in descending date order', async () => {
    const details = buildPackagingProductionDetailsForDashboard([
      {
        id: 'pkg-null-weight',
        work_date: '2026-11-02',
        employee_name: '赵六',
        project_no: ' 26110101-02 ',
        product_model: ' M-200 ',
        color_name: '黑色',
        process_name: '',
        length_mm: 1000,
        part_no: 'P-2',
        weight_per_meter_kg: 2,
        quantity: 10,
        defective_quantity: 3,
        defective_weight_kg: null,
        defect_reason: null,
        standard_seconds: 15,
        work_hours: 1,
        extra_qualified_hours: 0,
        remark: null,
      },
    ])

    expect(details[0]?.defectHours).toBe(6)
    expect(details[0]?.projectNo).toBe('26110101-02')

    mockRpc.mockResolvedValue({
      data: {
        items: [
          {
            id: 'order-merge-1',
            project_no: '26110101-02',
            productionRows: [
              {
                id: 'prod-new',
                created_at: '2026-11-03T08:00:00.000Z',
                data_category: 'A',
                operation: 'CNC',
                product_model: 'M-200',
                qualified_quantity: 10,
                production_orders: { order_date: '2026-11-03', shift: '白班', work_hours: 1 },
              },
              {
                id: 'prod-old',
                created_at: '2026-11-01T08:00:00.000Z',
                data_category: 'A',
                operation: 'CNC',
                product_model: 'M-200',
                qualified_quantity: 5,
                production_orders: { order_date: '2026-11-01', shift: '白班', work_hours: 1 },
              },
            ],
          },
        ],
        packagingRows: [
          {
            id: 'pkg-mid',
            work_date: '2026-11-02',
            employee_name: '赵六',
            project_no: '26110101-02',
            product_model: 'M-200',
            color_name: '黑色',
            process_name: '',
            length_mm: 1000,
            part_no: 'P-2',
            weight_per_meter_kg: 2,
            quantity: 10,
            defective_quantity: 0,
            defective_weight_kg: 0,
            defect_reason: null,
            standard_seconds: 15,
            work_hours: 1,
            extra_qualified_hours: 0,
            remark: null,
          },
        ],
        total: 1,
      },
      error: null,
    })

    const result = await getOrderStatusDashboard({
      page: 1,
      pageSize: 20,
      processRows: [],
    })

    expect(result.items[0]?.productionDetails.map(detail => detail.id)).toEqual([
      'prod-new',
      'packaging:pkg-mid',
      'prod-old',
    ])
  })
})
