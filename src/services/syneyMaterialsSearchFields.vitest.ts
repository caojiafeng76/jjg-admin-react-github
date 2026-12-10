import { describe, expect, it } from 'vitest'

import {
  applySyneyMaterialsKeyword,
  sanitizeSyneyMaterialsKeyword,
} from './syneyMaterialsSearchFields'

function fakeQuery() {
  const calls: string[] = []
  const query = {
    calls,
    or(filters: string) {
      calls.push(filters)
      return query
    },
  }
  return query
}

describe('西尼材料单关键词搜索', () => {
  it('同时匹配品名或规格并安全加引号转义', () => {
    const query = fakeQuery()
    applySyneyMaterialsKeyword(query, ' 1575 ')
    expect(query.calls).toEqual([
      'material_name.ilike."%1575%",specification.ilike."%1575%"',
    ])
  })

  it('空关键词不加条件', () => {
    const query = fakeQuery()
    applySyneyMaterialsKeyword(query, '   ')
    applySyneyMaterialsKeyword(query, undefined)
    expect(query.calls).toEqual([])
  })

  it('安全转义逗号、括号与 LIKE 通配符而不破坏原始字面匹配', () => {
    expect(sanitizeSyneyMaterialsKeyword(' 梳齿（扶梯）,(左) ')).toBe('梳齿（扶梯）,(左)')
    const query = fakeQuery()
    applySyneyMaterialsKeyword(query, 'M8,(x)%_')
    expect(query.calls[0]).toBe(
      String.raw`material_name.ilike."%M8,(x)\\%\\_%",specification.ilike."%M8,(x)\\%\\_%"`,
    )
  })
})
