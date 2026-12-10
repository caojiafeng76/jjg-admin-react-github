import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  getAllStandardTimesForExport,
  getStandardTimes,
} from './apiStandardTimes'

const { fromMock } = vi.hoisted(() => ({
  fromMock: vi.fn(),
}))

vi.mock('./supabase', () => ({
  default: { from: fromMock },
}))

interface QueryBuilder {
  data: unknown[]
  count: number
  error: null
  select: ReturnType<typeof vi.fn>
  ilike: ReturnType<typeof vi.fn>
  is: ReturnType<typeof vi.fn>
  not: ReturnType<typeof vi.fn>
  neq: ReturnType<typeof vi.fn>
  eq: ReturnType<typeof vi.fn>
  gte: ReturnType<typeof vi.fn>
  lt: ReturnType<typeof vi.fn>
  order: ReturnType<typeof vi.fn>
  range: ReturnType<typeof vi.fn>
  abortSignal: ReturnType<typeof vi.fn>
}

function createQueryBuilder(data: unknown[] = [], count = 0): QueryBuilder {
  const builder = {
    data,
    count,
    error: null,
    select: vi.fn(),
    ilike: vi.fn(),
    is: vi.fn(),
    not: vi.fn(),
    neq: vi.fn(),
    eq: vi.fn(),
    gte: vi.fn(),
    lt: vi.fn(),
    order: vi.fn(),
    range: vi.fn(),
    abortSignal: vi.fn(),
  } as QueryBuilder

  builder.select.mockReturnValue(builder)
  builder.ilike.mockReturnValue(builder)
  builder.is.mockReturnValue(builder)
  builder.not.mockReturnValue(builder)
  builder.neq.mockReturnValue(builder)
  builder.eq.mockReturnValue(builder)
  builder.gte.mockReturnValue(builder)
  builder.lt.mockReturnValue(builder)
  builder.order.mockReturnValue(builder)
  builder.range.mockReturnValue(builder)
  builder.abortSignal.mockReturnValue(builder)

  return builder
}

describe('apiStandardTimes queries', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('getStandardTimes fetches list and exact count in one atomic query using is_zero_standard index order', async () => {
    const sampleRows = [{ id: 'st-1', operation: 'CNC', model: 'M-1' }]
    const builder = createQueryBuilder(sampleRows, 42)
    fromMock.mockReturnValue(builder)
    const signal = new AbortController().signal

    const result = await getStandardTimes({
      page: 2,
      pageSize: 20,
      updatedEndDate: '2026-12-10',
      signal,
    })

    expect(fromMock).toHaveBeenCalledTimes(1)
    expect(fromMock).toHaveBeenCalledWith('process_standards')
    expect(builder.select).toHaveBeenCalledWith('*', { count: 'exact' })
    expect(builder.order.mock.calls).toEqual([
      ['is_zero_standard', { ascending: false }],
      ['operation', { ascending: true }],
      ['model', { ascending: true }],
      ['id', { ascending: true }],
    ])
    expect(builder.range).toHaveBeenCalledWith(20, 39)
    expect(builder.lt).toHaveBeenCalledWith(
      'updated_at',
      expect.stringMatching(/^2026-12-(10|11)T/),
    )
    expect(builder.abortSignal).toHaveBeenCalledWith(signal)
    expect(result).toEqual({
      items: sampleRows,
      total: 42,
    })
  })

  it('getAllStandardTimesForExport aligns ordering with list view including id tie-breaker', async () => {
    const sampleRows = [{ id: 'st-1' }, { id: 'st-2' }]
    const builder = createQueryBuilder(sampleRows, 2)
    fromMock.mockReturnValue(builder)

    const result = await getAllStandardTimesForExport({ recordType: 'A' })

    expect(builder.eq).toHaveBeenCalledWith('record_type', 'A')
    expect(builder.order.mock.calls).toEqual([
      ['is_zero_standard', { ascending: false }],
      ['operation', { ascending: true }],
      ['model', { ascending: true }],
      ['id', { ascending: true }],
    ])
    expect(result).toEqual(sampleRows)
  })
})
