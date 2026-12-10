import type { ISyneyItem } from '@/types'
import { describe, expect, it } from 'vitest'

import { distinctItems, getItemsWithParamSpec, inferParamSpecFromRemark, jsonToArray } from './syney'

function makeItem(overrides: Partial<ISyneyItem>): ISyneyItem {
  return {
    PartNo: 'XN2808AF998',
    PartName: '前沿后板组件',
    SONo: 'XNJD-FZ26-148-0374',
    Qty: 1,
    TaxUnitPrice: 12.5,
    ...overrides,
  } as ISyneyItem
}

describe('distinctItems（入库单汇总口径）', () => {
  it('按件号和单价合并数量并重算总价', () => {
    const result = distinctItems([
      makeItem({ ParamSpec: '1325*648' }),
      makeItem({ ParamSpec: '1325*684' }),
    ])

    expect(result).toHaveLength(1)
    expect(result[0].Qty).toBe(2)
    expect(result[0].TaxTotalPrice).toBe(25)
  })

  it('单价不同不合并', () => {
    const result = distinctItems([
      makeItem({}),
      makeItem({ TaxUnitPrice: 13 }),
    ])

    expect(result).toHaveLength(2)
  })
})

describe('jsonToArray（粘贴 JSON 解析）', () => {
  it('能解析备注中含未配对方括号的包裹文本与纯数组', () => {
    const wrapped = 'prefix {"total": 2, "data": [{"PartNo": "XN1", "PartName": "板", "Qty": 2, "Unit": "EA", "SONo": "SO-1", "Remark": "注意[仅上头部"}, {"PartNo": "XN2", "PartName": "框", "Qty": 1, "Unit": "EA", "SONo": "SO-1", "Remark": "右侧]加强"}]} trailing'
    const parsed = jsonToArray(wrapped)

    expect(parsed).toHaveLength(2)
    expect(parsed[0]).toMatchObject({ PartNo: 'XN1', Remark: '注意[仅上头部' })
    expect(parsed[1]).toMatchObject({ PartNo: 'XN2', Remark: '右侧]加强' })

    const directArray = jsonToArray('[{"PartNo": "XN3", "PartName": "件", "Qty": 1, "Unit": "EA", "SONo": "SO-2", "Remark": "[测试]"}]')
    expect(directArray).toHaveLength(1)
    expect(directArray[0].PartNo).toBe('XN3')

    const withMetadataPrefix = '{"metadata": {"count": 1}, "updateDate": "2026: [x]", "data": [{"PartNo": "XN4", "PartName": "板", "Qty": 1, "Unit": "EA", "SONo": "SO-3", "Remark": "\\"data\\":[99]"}]}'
    const parsedMeta = jsonToArray(withMetadataPrefix)
    expect(parsedMeta).toHaveLength(1)
    expect(parsedMeta[0].PartNo).toBe('XN4')
  })
})

describe('inferParamSpecFromRemark 与 getItemsWithParamSpec 边界', () => {
  it('支持小数长度、边界 L=/L1= 与单号剥离，并 trim 件号匹配规格缓存', () => {
    expect(
      inferParamSpecFromRemark({
        PartNo: 'XN2808AF1',
        PartName: '后板组件',
        Spec: '1000型',
        Remark: 'XNJD-FZ26-071-0186 后板 宽=648.5 XL=99',
      } as ISyneyItem),
    ).toEqual({ paramSpec: '1525*648.5', inferred: true })

    expect(
      inferParamSpecFromRemark({
        PartNo: 'XN2808AF1',
        PartName: '后板组件',
        Spec: '1000型',
        Remark: 'XNJD-FZ26-071-0186 后板 540',
      } as ISyneyItem),
    ).toEqual({ paramSpec: '1525*540', inferred: true })

    const matched = getItemsWithParamSpec(
      [{ PartNo: ' XN2808BP1 ', PartName: '中板', Remark: 'L=1525 L1=548.5', Qty: 3, TaxUnitPrice: 10.1 } as ISyneyItem],
      [{ id: 1, PartNo: 'XN2808BP1 ', ParamSpec: '实际宽度*实际长度', PartName: '中板', Spec: '', Unit: '件', created_at: '' }],
    )
    expect(matched[0].ParamSpec).toBe('1525*548.5')
    expect(matched[0].TaxTotalPrice).toBe(30.3)
  })
})
