import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  clearStandardSecondsCache,
  getModels,
  getOperationsByModel,
  getSalesOrderByProjectNo,
  getSalesOrdersProjectNos,
  getStandardSeconds,
  resolveStandardSecondsBatch,
} from './apiProcessStandards'

interface QueryResult {
  data: unknown
  error: { message: string } | null
}

interface QueryCall {
  args: unknown[]
  method: string
  table: string
}

interface QueryBuilder extends PromiseLike<QueryResult> {
  eq: (...args: unknown[]) => QueryBuilder
  in: (...args: unknown[]) => QueryBuilder
  limit: (...args: unknown[]) => QueryBuilder
  maybeSingle: (...args: unknown[]) => QueryBuilder
  not: (...args: unknown[]) => QueryBuilder
  order: (...args: unknown[]) => QueryBuilder
  range: (...args: unknown[]) => QueryBuilder
  select: (...args: unknown[]) => QueryBuilder
  single: (...args: unknown[]) => QueryBuilder
}

const database = vi.hoisted(() => ({
  calls: [] as QueryCall[],
  responses: [] as QueryResult[],
}))

vi.mock('./supabase', () => ({
  default: {
    from: (table: string) => {
      const response = database.responses.shift() ?? {
        data: [],
        error: null,
      }
      const builder = {} as QueryBuilder
      const chain
        = (method: string) =>
          (...args: unknown[]): QueryBuilder => {
            database.calls.push({ args, method, table })
            return builder
          }

      builder.eq = chain('eq')
      builder.in = chain('in')
      builder.limit = chain('limit')
      builder.maybeSingle = chain('maybeSingle')
      builder.not = chain('not')
      builder.order = chain('order')
      builder.range = chain('range')
      builder.select = chain('select')
      builder.single = chain('single')
      builder.then = (resolve, reject) =>
        Promise.resolve(response).then(resolve, reject)

      return builder
    },
    rpc: (fn: string, params?: Record<string, unknown>) => {
      const response = database.responses.shift() ?? {
        data: [],
        error: null,
      }
      database.calls.push({
        args: params ? [params] : [],
        method: 'rpc',
        table: fn,
      })
      const builder = {} as QueryBuilder & {
        abortSignal?: (...args: unknown[]) => QueryBuilder
      }
      builder.abortSignal = (...args: unknown[]) => {
        database.calls.push({ args, method: 'abortSignal', table: fn })
        return builder
      }
      builder.then = (resolve, reject) =>
        Promise.resolve(response).then(resolve, reject)

      return builder
    },
  },
}))

vi.mock('@/utils/errorHandler', () => ({
  handleApiError: (error: { message: string }, message: string) =>
    new Error(`${message}: ${error.message}`),
}))

function enqueue(...responses: QueryResult[]) {
  database.responses.push(...responses)
}

function callsFor(method: string) {
  return database.calls.filter(call => call.method === method)
}

describe('apiProcessStandards', () => {
  beforeEach(() => {
    database.calls.length = 0
    database.responses.length = 0
    clearStandardSecondsCache()
  })

  it('returns no match without querying when the model is blank', async () => {
    await expect(
      getOperationsByModel({ model: '   ', length: 100, partNo: 'P-1' }),
    ).resolves.toEqual({ records: [], matchLevel: null })
    await expect(
      getStandardSeconds({ model: '', operation: '切割' }),
    ).resolves.toBe(0)

    expect(database.calls).toEqual([])
  })

  it('normalizes inputs and prefers an exact type A match', async () => {
    const exactRecord = {
      id: 'standard-a',
      model: 'M-1',
      operation: '切割',
      part_no: 'P-1',
      record_type: 'A',
      standard_seconds: 42,
    }
    enqueue({ data: [exactRecord], error: null })

    await expect(
      getOperationsByModel({
        model: ' M-1 ',
        length: 1200,
        partNo: ' P-1 ',
      }),
    ).resolves.toEqual({ records: [exactRecord], matchLevel: 'type-a' })

    expect(callsFor('eq').map(call => call.args)).toEqual([
      ['model', 'M-1'],
      ['record_type', 'A'],
      ['part_no', 'P-1'],
      ['length', 1200],
    ])
  })

  it('falls back to a type B match when the exact query is empty', async () => {
    const fallbackRecord = {
      id: 'standard-b',
      model: 'M-2',
      operation: '包装',
      record_type: 'B',
      standard_seconds: 18,
    }
    enqueue({ data: [], error: null }, { data: [fallbackRecord], error: null })

    await expect(
      getOperationsByModel({ model: 'M-2', length: 900, partNo: 'P-2' }),
    ).resolves.toEqual({ records: [fallbackRecord], matchLevel: 'type-b' })

    expect(
      callsFor('eq').filter(call => call.args[0] === 'record_type'),
    ).toEqual([
      expect.objectContaining({ args: ['record_type', 'A'] }),
      expect.objectContaining({ args: ['record_type', 'B'] }),
    ])
  })

  it('uses the normalized operation when loading standard seconds', async () => {
    enqueue({ data: [{ standard_seconds: 37 }], error: null })

    await expect(
      getStandardSeconds({
        model: 'M-3',
        operation: ' 组装 ',
        length: 600,
        partNo: 'P-3',
      }),
    ).resolves.toBe(37)

    expect(callsFor('select')[0]?.args).toEqual(['standard_seconds'])
    expect(callsFor('eq')).toContainEqual(
      expect.objectContaining({ args: ['operation', '组装'] }),
    )
  })

  it('returns zero when neither type A nor type B has a match', async () => {
    enqueue({ data: [], error: null }, { data: [], error: null })

    await expect(
      getStandardSeconds({
        model: 'M-4',
        operation: '检验',
        length: -1,
        partNo: '   ',
      }),
    ).resolves.toBe(0)

    expect(callsFor('eq').some(call => call.args[0] === 'part_no')).toBe(
      false,
    )
  })

  it('deduplicates the model list and translates query errors', async () => {
    enqueue({
      data: ['M-1', 'M-2', 'M-1'],
      error: null,
    })
    await expect(getModels()).resolves.toEqual(['M-1', 'M-2'])
    expect(callsFor('rpc')[0]?.table).toBe('get_process_standard_models')

    enqueue({ data: null, error: { message: 'offline' } })
    await expect(getModels()).rejects.toThrow('获取型号列表失败: offline')
  })

  it('loads sales-order project options across pages with dedup', async () => {
    // 第一页 1000 条（含 null 项目号与重复项目号），第二页不足 1000 条触发终止
    const firstPage = Array.from({ length: 1000 }, (_, index) => ({
      created_at: `2026-07-13T00:${String(index % 60).padStart(2, '0')}:00Z`,
      customer: '客户',
      customer_model: null,
      length_mm: 1000,
      material_code: `MAT-${index}`,
      product_model: 'M-1',
      project_no: index === 500 ? null : index === 999 ? 'P-0' : `P-${index}`,
    }))
    const secondPage = [
      {
        created_at: '2026-07-13T01:00:00Z',
        customer: '客户2',
        customer_model: null,
        length_mm: 2000,
        material_code: 'MAT-1001',
        product_model: 'M-2',
        project_no: 'P-1001',
      },
      // 跨页重复项目号应被去重
      {
        created_at: '2026-07-13T01:00:00Z',
        customer: '客户2',
        customer_model: null,
        length_mm: 2000,
        material_code: 'MAT-1001',
        product_model: 'M-2',
        project_no: 'P-1001',
      },
    ]
    enqueue({ data: firstPage, error: null }, { data: secondPage, error: null })

    const result = await getSalesOrdersProjectNos()

    expect(result).toHaveLength(998 + 1)
    expect(result).not.toContainEqual(
      expect.objectContaining({ project_no: null }),
    )
    expect(result.filter(item => item.project_no === 'P-0')).toHaveLength(1)
    expect(result.filter(item => item.project_no === 'P-1001')).toHaveLength(1)
    // 分页循环拉取（PostgREST 默认 db-max-rows=1000），两页 range 连续
    expect(callsFor('range')).toEqual([
      expect.objectContaining({ args: [0, 999] }),
      expect.objectContaining({ args: [1000, 1999] }),
    ])
    expect(callsFor('select')[0]?.table).toBe(
      'v_sales_order_project_options',
    )
    expect(callsFor('eq')[0]?.args).toEqual(['status', '生产中'])
  })

  it('returns a sales order by project number and rejects missing data', async () => {
    const detail = {
      customer: '客户',
      customer_model: null,
      length_mm: 1000,
      material_code: 'MAT-1',
      product_model: 'M-1',
      project_no: 'P-1',
    }
    enqueue({ data: detail, error: null })

    await expect(getSalesOrderByProjectNo('P-1')).resolves.toEqual(detail)
    expect(callsFor('eq').at(-1)?.args).toEqual(['project_no', 'P-1'])
    expect(callsFor('order')).toContainEqual(
      expect.objectContaining({
        args: ['created_at', { ascending: false }],
      }),
    )
    expect(callsFor('limit')).toContainEqual(
      expect.objectContaining({ args: [1] }),
    )
    expect(callsFor('maybeSingle')).toHaveLength(1)

    enqueue({ data: null, error: null })
    await expect(getSalesOrderByProjectNo('missing')).rejects.toThrow(
      '销售订单项目号不存在',
    )
  })

  it('surfaces matching and pagination query failures', async () => {
    enqueue({ data: null, error: { message: 'match failed' } })
    await expect(
      getOperationsByModel({ model: 'M-5', length: 100, partNo: 'P-5' }),
    ).rejects.toThrow('获取成本核算匹配数据失败: match failed')

    enqueue({ data: null, error: { message: 'sales failed' } })
    await expect(getSalesOrdersProjectNos()).rejects.toThrow(
      '获取项目号列表失败: sales failed',
    )
  })

  it('resolves a batch of standard seconds with one query and reuses the cache', async () => {
    enqueue({
      data: [
        {
          model: 'M-A',
          operation: '切割',
          record_type: 'A',
          part_no: 'P-1',
          length: 1200,
          standard_seconds: 42,
        },
        {
          model: 'M-A',
          operation: '切割',
          record_type: 'B',
          part_no: null,
          length: null,
          standard_seconds: 18,
        },
        {
          model: 'M-B',
          operation: '包装',
          record_type: 'B',
          part_no: null,
          length: null,
          standard_seconds: 7,
        },
      ],
      error: null,
    })

    await expect(
      resolveStandardSecondsBatch([
        { model: 'M-A', operation: '切割', length: 1200, partNo: 'P-1' },
        { model: 'M-A', operation: '切割', length: 900, partNo: 'P-9' },
        { model: 'M-B', operation: '包装', length: 1200, partNo: 'P-1' },
        { model: 'M-X', operation: '检验' },
      ]),
    ).resolves.toEqual([42, 18, 7, 0])

    // 组合去重后一次预取查询：M-A 切割、M-B 包装、M-X 检验
    expect(callsFor('select')[0]?.args).toEqual([
      'model, operation, record_type, part_no, length, standard_seconds',
    ])
    expect(callsFor('in').map(call => call.args)).toEqual([
      ['model', ['M-A', 'M-B', 'M-X']],
      ['operation', ['切割', '包装', '检验']],
      ['record_type', ['A', 'B']],
    ])

    // 第二次调用全部命中模块级缓存，不再查询
    await expect(
      resolveStandardSecondsBatch([
        { model: 'M-A', operation: '切割', length: 1200, partNo: 'P-1' },
      ]),
    ).resolves.toEqual([42])
    expect(callsFor('select')).toHaveLength(1)

    // 显式清缓存后重新查询，取到更新后的值
    clearStandardSecondsCache()
    enqueue({
      data: [
        {
          model: 'M-A',
          operation: '切割',
          record_type: 'A',
          part_no: 'P-1',
          length: 1200,
          standard_seconds: 99,
        },
      ],
      error: null,
    })
    await expect(
      resolveStandardSecondsBatch([
        { model: 'M-A', operation: '切割', length: 1200, partNo: 'P-1' },
      ]),
    ).resolves.toEqual([99])
    expect(callsFor('select')).toHaveLength(2)
  })

  it('degrades the whole batch to zero when the prefetch fails without poisoning cache', async () => {
    enqueue({ data: null, error: { message: 'batch failed' } })

    await expect(
      resolveStandardSecondsBatch([
        { model: 'M-D', operation: '检验' },
        { model: 'M-E', operation: '包装' },
      ]),
    ).resolves.toEqual([0, 0])

    enqueue({
      data: [
        {
          model: 'M-D',
          operation: '检验',
          record_type: 'B',
          part_no: null,
          length: null,
          standard_seconds: 25,
        },
      ],
      error: null,
    })

    await expect(
      resolveStandardSecondsBatch([{ model: 'M-D', operation: '检验' }]),
    ).resolves.toEqual([25])
  })

  it('paginates batches exceeding 1000 rows without truncating trailing models', async () => {
    const firstPage = Array.from({ length: 1000 }, (_, index) => ({
      model: 'M-BIG',
      operation: '切割',
      record_type: 'A',
      part_no: `P-${index}`,
      length: 1000,
      standard_seconds: 10,
    }))
    const secondPage = [
      {
        model: 'M-TAIL',
        operation: '切割',
        record_type: 'B',
        part_no: null,
        length: null,
        standard_seconds: 88,
      },
    ]

    enqueue({ data: firstPage, error: null }, { data: secondPage, error: null })

    await expect(
      resolveStandardSecondsBatch([
        { model: 'M-BIG', operation: '切割', length: 1000, partNo: 'P-1' },
        { model: 'M-TAIL', operation: '切割' },
      ]),
    ).resolves.toEqual([10, 88])
    expect(callsFor('range')).toHaveLength(2)
  })
})
