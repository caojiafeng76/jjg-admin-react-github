import { describe, expect, it, vi } from 'vitest'
import {
  applyYoumaiSearchFilters,
  normalizeYoumaiSearchFilters,
  parseYoumaiAuditStatus,
  readYoumaiSearchFilters,
  writeYoumaiAuditStatus,
  writeYoumaiSearchFilters,
  YOUMAI_FINISHED_GOODS_INVENTORY_SEARCH_FIELDS,
  YOUMAI_FINISHED_GOODS_STOCK_IN_SEARCH_FIELDS,
  YOUMAI_FINISHED_GOODS_STOCK_OUT_SEARCH_FIELDS,
  YOUMAI_PRODUCT_DATA_SEARCH_FIELDS,
  YOUMAI_RAW_MATERIAL_INVENTORY_SEARCH_FIELDS,
  YOUMAI_RAW_MATERIAL_STOCK_IN_SEARCH_FIELDS,
  YOUMAI_RAW_MATERIAL_STOCK_OUT_SEARCH_FIELDS,
} from './youmaiSearchFields'

function createQuery() {
  const query = {
    ilike: vi.fn((_column: string, _pattern: string) => query),
  }
  return query
}

describe('优迈多字段筛选', () => {
  it('每个非空字段追加一个 ilike 条件，空值跳过', () => {
    const query = createQuery()
    applyYoumaiSearchFilters(
      query,
      {
        materialCode: ' YM-001 ',
        materialName: '踏板',
        model: '  ',
        specification: undefined,
        remarks: '常用',
      },
      YOUMAI_PRODUCT_DATA_SEARCH_FIELDS,
    )

    expect(query.ilike.mock.calls).toEqual([
      ['material_code', '%YM-001%'],
      ['material_name', '%踏板%'],
      ['remarks', '%常用%'],
    ])
  })

  it('按 7 个页面映射各自数据库列，忽略不属于该页面的字段', () => {
    const finishedInventoryQuery = createQuery()
    applyYoumaiSearchFilters(
      finishedInventoryQuery,
      {
        purchaseOrderNo: 'PO-ignored',
        contractNo: 'HT-ignored',
        materialCode: 'YM-01',
        remarks: '安全库存',
      },
      YOUMAI_FINISHED_GOODS_INVENTORY_SEARCH_FIELDS,
    )
    expect(finishedInventoryQuery.ilike.mock.calls).toEqual([
      ['material_code', '%YM-01%'],
      ['remarks', '%安全库存%'],
    ])

    const finishedStockInQuery = createQuery()
    applyYoumaiSearchFilters(
      finishedStockInQuery,
      {
        materialName: '门套',
        model: 'M-10',
        contractNo: 'ignored',
      },
      YOUMAI_FINISHED_GOODS_STOCK_IN_SEARCH_FIELDS,
    )
    expect(finishedStockInQuery.ilike.mock.calls).toEqual([
      ['material_name', '%门套%'],
      ['model', '%M-10%'],
    ])

    const finishedStockOutQuery = createQuery()
    applyYoumaiSearchFilters(
      finishedStockOutQuery,
      {
        purchaseOrderNo: 'PO-2026',
        contractNo: 'HT-99',
        materialCode: 'YM-02',
        materialName: '立柱',
        model: 'A1',
        specification: '100*20',
        remarks: '加急',
      },
      YOUMAI_FINISHED_GOODS_STOCK_OUT_SEARCH_FIELDS,
    )
    expect(finishedStockOutQuery.ilike.mock.calls).toEqual([
      ['purchase_order_no', '%PO-2026%'],
      ['contract_no', '%HT-99%'],
      ['material_code', '%YM-02%'],
      ['material_name', '%立柱%'],
      ['model', '%A1%'],
      ['specification', '%100*20%'],
      ['remarks', '%加急%'],
    ])

    const rawInventoryQuery = createQuery()
    applyYoumaiSearchFilters(
      rawInventoryQuery,
      {
        model: '6063',
        specification: '50*50',
        remarks: '应忽略',
        materialCode: '应忽略',
      },
      YOUMAI_RAW_MATERIAL_INVENTORY_SEARCH_FIELDS,
    )
    expect(rawInventoryQuery.ilike.mock.calls).toEqual([
      ['model', '%6063%'],
      ['specification', '%50*50%'],
    ])

    const rawStockInQuery = createQuery()
    applyYoumaiSearchFilters(
      rawStockInQuery,
      {
        model: '6061',
        remarks: '首批',
        purchaseOrderNo: '应忽略',
      },
      YOUMAI_RAW_MATERIAL_STOCK_IN_SEARCH_FIELDS,
    )
    expect(rawStockInQuery.ilike.mock.calls).toEqual([
      ['model', '%6061%'],
      ['remarks', '%首批%'],
    ])

    const rawStockOutQuery = createQuery()
    applyYoumaiSearchFilters(
      rawStockOutQuery,
      {
        specification: '30*40',
        remarks: '领料',
        materialName: '应忽略',
      },
      YOUMAI_RAW_MATERIAL_STOCK_OUT_SEARCH_FIELDS,
    )
    expect(rawStockOutQuery.ilike.mock.calls).toEqual([
      ['specification', '%30*40%'],
      ['remarks', '%领料%'],
    ])
  })

  it('转义 LIKE 通配符，按字面匹配', () => {
    const query = createQuery()
    applyYoumaiSearchFilters(
      query,
      { specification: '50%_a\\b' },
      YOUMAI_PRODUCT_DATA_SEARCH_FIELDS,
    )
    expect(query.ilike).toHaveBeenCalledWith('specification', '%50\\%\\_a\\\\b%')
  })

  it('URL 读写往返，并清理旧的 keyword 参数', () => {
    const params = new URLSearchParams(
      'page=1&keyword=old&model=A1&status=已审核',
    )
    writeYoumaiSearchFilters(
      params,
      { materialCode: ' YM-01 ', model: '', remarks: ' 新备注 ' },
      YOUMAI_FINISHED_GOODS_STOCK_IN_SEARCH_FIELDS,
    )

    expect(params.get('keyword')).toBeNull()
    expect(params.get('model')).toBeNull()
    expect(params.get('status')).toBe('已审核')
    expect(
      readYoumaiSearchFilters(params, YOUMAI_FINISHED_GOODS_STOCK_IN_SEARCH_FIELDS),
    ).toEqual({
      materialCode: 'YM-01',
      remarks: '新备注',
    })
  })

  it('审核状态解析与写回仅保留合法值', () => {
    expect(parseYoumaiAuditStatus('待审核')).toBe('待审核')
    expect(parseYoumaiAuditStatus('已审核')).toBe('已审核')
    expect(parseYoumaiAuditStatus('其他')).toBeUndefined()
    expect(parseYoumaiAuditStatus(null)).toBeUndefined()

    const params = new URLSearchParams('page=1&status=已审核')
    writeYoumaiAuditStatus(params, '待审核')
    expect(params.get('status')).toBe('待审核')
    writeYoumaiAuditStatus(params, undefined)
    expect(params.get('status')).toBeNull()
  })

  it('归一化后键序稳定、去掉空值', () => {
    expect(
      normalizeYoumaiSearchFilters({
        remarks: ' 备 ',
        materialName: '踏板',
        model: '  ',
      }),
    ).toEqual({ materialName: '踏板', remarks: '备' })

    expect(
      Object.keys(
        normalizeYoumaiSearchFilters({
          remarks: 'r',
          materialCode: 'c',
          purchaseOrderNo: 'po',
          contractNo: 'ct',
        }),
      ),
    ).toEqual(['purchaseOrderNo', 'contractNo', 'materialCode', 'remarks'])

    expect(normalizeYoumaiSearchFilters()).toEqual({})
  })
})
