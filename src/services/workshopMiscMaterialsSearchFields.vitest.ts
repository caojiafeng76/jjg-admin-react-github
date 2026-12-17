import { describe, expect, it } from 'vitest'

import {
  applyWorkshopMiscMaterialsKeyword,
  applyWorkshopMiscMaterialsSearchFilters,
  normalizeWorkshopMiscMaterialsSearchFilters,
  readWorkshopMiscMaterialsSearchFilters,
  sanitizeWorkshopMiscMaterialsKeyword,
  STOCK_IN_SEARCH_FIELDS,
  STOCK_OUT_SEARCH_FIELDS,
  writeWorkshopMiscMaterialsSearchFilters,
} from './workshopMiscMaterialsSearchFields'

function fakeQuery() {
  const orCalls: string[] = []
  const ilikeCalls: Array<[string, string]> = []
  const query = {
    orCalls,
    ilikeCalls,
    or(filters: string) {
      orCalls.push(filters)
      return query
    },
    ilike(column: string, pattern: string) {
      ilikeCalls.push([column, pattern])
      return query
    },
  }
  return query
}

describe('车间杂项材料筛选与关键词搜索', () => {
  it('出库只按目标项目号筛选，入库和库存不会使用目标列，重置可清空', () => {
    const params = new URLSearchParams()
    writeWorkshopMiscMaterialsSearchFilters(params, { targetProjectNo: ' T_01 ' })
    const filters = readWorkshopMiscMaterialsSearchFilters(params)
    expect(normalizeWorkshopMiscMaterialsSearchFilters(filters)).toEqual({ targetProjectNo: 'T_01' })
    const query = fakeQuery()
    applyWorkshopMiscMaterialsSearchFilters(query, filters)
    applyWorkshopMiscMaterialsSearchFilters(query, filters, STOCK_IN_SEARCH_FIELDS)
    expect(query.ilikeCalls).toEqual([])
    applyWorkshopMiscMaterialsSearchFilters(query, { ...filters, sourceProjectNo: 'X' }, STOCK_OUT_SEARCH_FIELDS)
    expect(query.ilikeCalls).toEqual([['target_project_no', '%T\\_01%']])
    writeWorkshopMiscMaterialsSearchFilters(params)
    expect(params.has('targetProjectNo')).toBe(false)
  })

  it('仅入库列表筛选来源项目号，保留 URL 与缓存键中的项目号', () => {
    const params = new URLSearchParams()
    writeWorkshopMiscMaterialsSearchFilters(params, { sourceProjectNo: ' P_01 ' })
    const filters = readWorkshopMiscMaterialsSearchFilters(params)
    expect(normalizeWorkshopMiscMaterialsSearchFilters(filters)).toEqual({ sourceProjectNo: 'P_01' })
    const query = fakeQuery()
    applyWorkshopMiscMaterialsSearchFilters(query, filters)
    expect(query.ilikeCalls).toEqual([])
    applyWorkshopMiscMaterialsSearchFilters(query, filters, STOCK_IN_SEARCH_FIELDS)
    expect(query.ilikeCalls).toEqual([['source_project_no', '%P\\_01%']])
  })

  it('按固定键序归一化并去除空白筛选值', () => {
    expect(
      normalizeWorkshopMiscMaterialsSearchFilters({
        category: ' 五金 ',
        model: ' 196-001 ',
        specification: '   ',
        customerModel: ' C-1 ',
      }),
    ).toEqual({
      model: '196-001',
      customerModel: 'C-1',
      category: '五金',
    })
  })

  it('组合筛选对非空字段追加 ilike 并转义通配符', () => {
    const query = fakeQuery()
    applyWorkshopMiscMaterialsSearchFilters(query, {
      model: '196-100%',
      category: '板_材',
      colorName: ' 银色 ',
    })
    expect(query.ilikeCalls).toEqual([
      ['model', '%196-100\\%%'],
      ['color_name', '%银色%'],
      ['category', '%板\\_材%'],
    ])
  })

  it('URL 参数读写并清理旧 keyword 与空参数', () => {
    const params = new URLSearchParams('keyword=old&model=196&category=五金')
    expect(readWorkshopMiscMaterialsSearchFilters(params)).toEqual({
      model: '196',
      category: '五金',
    })

    writeWorkshopMiscMaterialsSearchFilters(params, {
      model: ' 267-01 ',
      customerModel: '',
      specification: '2mm',
    })
    expect(params.get('keyword')).toBeNull()
    expect(params.get('model')).toBe('267-01')
    expect(params.get('customerModel')).toBeNull()
    expect(params.get('specification')).toBe('2mm')
    expect(params.get('category')).toBeNull()
  })

  it('单关键词同时匹配型号、客户型号、规格、颜色或类别并安全加引号转义', () => {
    const query = fakeQuery()
    applyWorkshopMiscMaterialsKeyword(query, ' 196 ')
    expect(query.orCalls).toEqual([
      'model.ilike."%196%",customer_model.ilike."%196%",specification.ilike."%196%",category.ilike."%196%",color_name.ilike."%196%"',
    ])
  })

  it('空关键词不加条件且安全转义逗号、括号与 LIKE 通配符', () => {
    const emptyQuery = fakeQuery()
    applyWorkshopMiscMaterialsKeyword(emptyQuery, '   ')
    applyWorkshopMiscMaterialsKeyword(emptyQuery, undefined)
    expect(emptyQuery.orCalls).toEqual([])

    expect(sanitizeWorkshopMiscMaterialsKeyword(' 196,(左) ')).toBe('196,(左)')
    const query = fakeQuery()
    applyWorkshopMiscMaterialsKeyword(query, 'M8,(x)%')
    expect(query.orCalls[0]).toBe(
      String.raw`model.ilike."%M8,(x)\\%%",customer_model.ilike."%M8,(x)\\%%",specification.ilike."%M8,(x)\\%%",category.ilike."%M8,(x)\\%%",color_name.ilike."%M8,(x)\\%%"`,
    )
  })
})
