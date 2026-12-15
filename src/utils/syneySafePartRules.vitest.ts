import type { SyneySafePartRule } from './syneySafePartRules'
import type { ISyneyItem } from '@/services/types'
import { describe, expect, it } from 'vitest'

import { buildDecompositionCells } from './syneyDecomposition'
import {
  findSafePartRule,
  hasDownFlag,
  hasUpFlag,
} from './syneySafePartRules'

describe('西尼安全件规则缓存与方向正则匹配', () => {
  it('正确识别上下头部关键词与独立方向字符（无正则状态泄漏）', () => {
    expect(hasUpFlag('上头部 L1=648mm')).toBe(true)
    expect(hasUpFlag('[上], 加强')).toBe(true)
    expect(hasUpFlag('仅（上）使用')).toBe(true)
    expect(hasUpFlag('水上')).toBe(false)

    expect(hasDownFlag('下头部 L1=684mm')).toBe(true)
    expect(hasDownFlag('右件/下 ')).toBe(true)
    expect(hasDownFlag('不下')).toBe(false)
  })

  it('按件号长度降序匹配最长前缀并缓存同引用数组规则', () => {
    const settings: SyneySafePartRule[] = [
      { part_no: '', is_safe_part: true },
      { part_no: 'XN2808', name: '短前缀', is_safe_part: true },
      {
        part_no: 'XN2808AF',
        name: '后板组件',
        decomposition_role: 'rear_upper',
      },
    ]

    expect(findSafePartRule('*XN2808AF998', settings)?.name).toBe('后板组件')
    expect(
      findSafePartRule('XN2808AF998', settings, rule => Boolean(rule.is_safe_part))
        ?.name,
    ).toBe('短前缀')

    // 若数组发生原地追加，sourceLength 检查会失效缓存并重算
    settings.push({ part_no: 'XN2808AF998', name: '精确件号' })
    expect(findSafePartRule('XN2808AF998', settings)?.name).toBe('精确件号')
  })

  it('分解矩阵单次查表即可区分侧框与普通角色', () => {
    const settings: SyneySafePartRule[] = [
      { part_no: 'CUSTOM_SIDE', decomposition_role: 'side_frame' },
      { part_no: 'CUSTOM_FRONT', decomposition_role: 'front_plate' },
      { part_no: 'CUSTOM_REAR', decomposition_role: 'rear_upper' },
    ]
    const items = [
      {
        No: 'P1',
        PartNo: 'CUSTOM_SIDE_01',
        PartName: '定制侧框',
        Spec: '1000型',
        ParamSpec: '900*300',
        Qty: 2,
        Unit: 'EA',
        Remark: '上头部',
        SONo: 'SO-1',
      },
      {
        No: 'P1',
        PartNo: 'CUSTOM_FRONT_01',
        PartName: '定制前沿板',
        Spec: '1000型',
        ParamSpec: '1325*400',
        Qty: 1,
        Unit: 'EA',
        Remark: '',
        SONo: 'SO-1',
      },
      {
        No: 'P1',
        PartNo: 'CUSTOM_REAR_01',
        PartName: '定制后板',
        Spec: '1000型',
        ParamSpec: '1325*648',
        Qty: 1,
        Unit: 'EA',
        Remark: '下',
        SONo: 'SO-1',
      },
    ] as ISyneyItem[]

    const cells = buildDecompositionCells(items, settings)
    expect(cells.sideFrameUpper).toEqual([{ spec: '900*300', qty: 2 }])
    expect(cells.frontPlate).toEqual([{ spec: '1325*400', qty: 1 }])
    expect(cells.rearLower).toEqual([{ spec: '1325*648', qty: 1 }])
  })

  it('按归一化后件号长度降序排序并忽略仅含符号的空规则', () => {
    const settings: SyneySafePartRule[] = [
      { part_no: ' *  ', name: '空通配', is_safe_part: true },
      { part_no: ' **XN28 ', name: '带前缀星号短规则', is_safe_part: true },
      { part_no: 'XN2808', name: '长归一化规则', is_safe_part: true },
    ]

    expect(findSafePartRule('OTHER999', settings)).toBeNull()
    expect(findSafePartRule('XN2808AF', settings)?.name).toBe('长归一化规则')
  })
})
