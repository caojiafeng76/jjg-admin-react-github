import { beforeEach, describe, expect, it, vi } from 'vitest'

import { getQualityIssueRecordOrderOptions } from './apiQualityIssueRecords'
import { getQualityReworkRepairOrderOptions } from './apiQualityReworkRepair'

const { fromMock } = vi.hoisted(() => ({
  fromMock: vi.fn(),
}))

vi.mock('./supabase', () => ({
  default: { from: fromMock },
}))

interface QueryBuilder {
  data: unknown[]
  error: null
  select: ReturnType<typeof vi.fn>
  or: ReturnType<typeof vi.fn>
  order: ReturnType<typeof vi.fn>
  limit: ReturnType<typeof vi.fn>
  abortSignal: ReturnType<typeof vi.fn>
}

function createQueryBuilder(data: unknown[] = []): QueryBuilder {
  const builder = {
    data,
    error: null,
    select: vi.fn(),
    or: vi.fn(),
    order: vi.fn(),
    limit: vi.fn(),
    abortSignal: vi.fn(),
  } as QueryBuilder

  builder.select.mockReturnValue(builder)
  builder.or.mockReturnValue(builder)
  builder.order.mockReturnValue(builder)
  builder.limit.mockReturnValue(builder)
  builder.abortSignal.mockReturnValue(builder)

  return builder
}

describe('quality remote sales order project options', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('质量问题订单选项使用 pg_trgm 列远端检索、限制 50 条并去重', async () => {
    const sampleRows = Array.from({ length: 65 }, (_, index) => ({
      project_no: index < 2 ? 'P-DUP' : `P-${String(index).padStart(3, '0')}`,
      customer: '西尼',
      product_model: 'X200',
      length_mm: 2400,
      customer_model: 'XM-1',
      order_quantity: 100,
      created_at: '2026-12-01T00:00:00Z',
    }))
    const builder = createQueryBuilder(sampleRows)
    fromMock.mockReturnValue(builder)
    const signal = new AbortController().signal

    const result = await getQualityIssueRecordOrderOptions({
      keyword: '  P-01  ',
      limit: 500,
      signal,
    })

    expect(fromMock).toHaveBeenCalledWith('v_sales_order_project_options')
    expect(builder.or).toHaveBeenCalledWith(
      'project_no.ilike."%P-01%",customer.ilike."%P-01%",product_model.ilike."%P-01%",customer_model.ilike."%P-01%"',
    )
    expect(builder.order.mock.calls).toEqual([
      ['created_at', { ascending: false }],
      ['project_no', { ascending: true }],
    ])
    expect(builder.limit).toHaveBeenCalledWith(100)
    expect(builder.abortSignal).toHaveBeenCalledWith(signal)
    expect(result).toHaveLength(50)
    expect(result.filter(item => item.project_no === 'P-DUP')).toHaveLength(1)
  })

  it('返工返修订单选项对纯数字关键字追加 length_mm 精确匹配，空关键字跳过 or 过滤', async () => {
    const numericBuilder = createQueryBuilder()
    fromMock.mockReturnValueOnce(numericBuilder)

    await getQualityReworkRepairOrderOptions({ keyword: '2400', limit: 20 })

    expect(numericBuilder.or).toHaveBeenCalledWith(
      'project_no.ilike."%2400%",product_model.ilike."%2400%",customer_model.ilike."%2400%",customer.ilike."%2400%",material_code.ilike."%2400%",length_mm.eq.2400',
    )
    expect(numericBuilder.limit).toHaveBeenCalledWith(40)

    const emptyBuilder = createQueryBuilder()
    fromMock.mockReturnValueOnce(emptyBuilder)

    await getQualityReworkRepairOrderOptions({ keyword: '   ' })
    expect(emptyBuilder.or).not.toHaveBeenCalled()
    expect(emptyBuilder.limit).toHaveBeenCalledWith(100)
  })
})
