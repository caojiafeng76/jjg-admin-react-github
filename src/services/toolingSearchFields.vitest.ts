import { describe, expect, it, vi } from 'vitest'
import {
  applyToolingSearchFilters,
  normalizeToolingSearchFilters,
  parseToolingAuditStatus,
  readToolingSearchFilters,
  TOOLING_DATA_SEARCH_FIELDS,
  TOOLING_INVENTORY_SEARCH_FIELDS,
  TOOLING_STOCK_IN_SEARCH_FIELDS,
  TOOLING_STOCK_OUT_SEARCH_FIELDS,
  writeToolingAuditStatus,
  writeToolingSearchFilters,
} from './toolingSearchFields'

function createQuery() {
  const query = {
    ilike: vi.fn((_column: string, _pattern: string) => query),
  }
  return query
}

describe('刀具多字段筛选', () => {
  it('每个非空字段追加一个 ilike 条件，空值跳过', () => {
    const query = createQuery()
    applyToolingSearchFilters(
      query,
      {
        toolCode: ' T-001 ',
        toolName: '铣刀',
        toolSpec: '  ',
        material: undefined,
        usage: '精加工',
        remarks: '备用',
      },
      TOOLING_DATA_SEARCH_FIELDS,
    )

    expect(query.ilike.mock.calls).toEqual([
      ['tool_code', '%T-001%'],
      ['tool_name', '%铣刀%'],
      ['usage', '%精加工%'],
      ['remarks', '%备用%'],
    ])
  })

  it('按页面映射各自数据库列，忽略不属于该页面的字段', () => {
    const inventoryQuery = createQuery()
    applyToolingSearchFilters(
      inventoryQuery,
      {
        toolCode: 'T-01',
        usage: '开槽',
        recipient: '张三',
        remarks: '常用',
      },
      TOOLING_INVENTORY_SEARCH_FIELDS,
    )
    expect(inventoryQuery.ilike.mock.calls).toEqual([
      ['tool_code', '%T-01%'],
      ['remarks', '%常用%'],
    ])

    const stockInQuery = createQuery()
    applyToolingSearchFilters(
      stockInQuery,
      {
        toolName: '钻头',
        material: '合金',
        purpose: '测试',
      },
      TOOLING_STOCK_IN_SEARCH_FIELDS,
    )
    expect(stockInQuery.ilike.mock.calls).toEqual([
      ['tool_name', '%钻头%'],
      ['material', '%合金%'],
    ])

    const stockOutQuery = createQuery()
    applyToolingSearchFilters(
      stockOutQuery,
      {
        recipient: '李四',
        purpose: '外框加工',
        toolSpec: 'D10',
        usage: '应忽略',
      },
      TOOLING_STOCK_OUT_SEARCH_FIELDS,
    )
    expect(stockOutQuery.ilike.mock.calls).toEqual([
      ['recipient', '%李四%'],
      ['purpose', '%外框加工%'],
      ['tool_spec', '%D10%'],
    ])
  })

  it('转义 LIKE 通配符，按字面匹配', () => {
    const query = createQuery()
    applyToolingSearchFilters(
      query,
      { toolSpec: '50%_a\\b' },
      TOOLING_DATA_SEARCH_FIELDS,
    )
    expect(query.ilike).toHaveBeenCalledWith('tool_spec', '%50\\%\\_a\\\\b%')
  })

  it('URL 读写往返，并清理旧的 keyword 参数', () => {
    const params = new URLSearchParams(
      'page=1&keyword=old&material=高速钢&status=已审核',
    )
    writeToolingSearchFilters(
      params,
      { toolCode: ' T-01 ', toolName: '', remarks: ' 新备注 ' },
      TOOLING_DATA_SEARCH_FIELDS,
    )

    expect(params.get('keyword')).toBeNull()
    expect(params.get('material')).toBeNull()
    expect(params.get('status')).toBe('已审核')
    expect(
      readToolingSearchFilters(params, TOOLING_DATA_SEARCH_FIELDS),
    ).toEqual({
      toolCode: 'T-01',
      remarks: '新备注',
    })
  })

  it('审核状态解析与写回仅保留合法值', () => {
    expect(parseToolingAuditStatus('待审核')).toBe('待审核')
    expect(parseToolingAuditStatus('已审核')).toBe('已审核')
    expect(parseToolingAuditStatus('其他')).toBeUndefined()
    expect(parseToolingAuditStatus(null)).toBeUndefined()

    const params = new URLSearchParams('page=1&status=已审核')
    writeToolingAuditStatus(params, '待审核')
    expect(params.get('status')).toBe('待审核')
    writeToolingAuditStatus(params, undefined)
    expect(params.get('status')).toBeNull()
  })

  it('归一化后键序稳定、去掉空值', () => {
    expect(
      normalizeToolingSearchFilters({
        remarks: ' 备 ',
        toolName: '铣刀',
        material: '  ',
      }),
    ).toEqual({ toolName: '铣刀', remarks: '备' })

    expect(
      Object.keys(
        normalizeToolingSearchFilters({
          remarks: 'r',
          recipient: 'u',
          toolCode: 'c',
        }),
      ),
    ).toEqual(['toolCode', 'recipient', 'remarks'])

    expect(normalizeToolingSearchFilters()).toEqual({})
  })
})
