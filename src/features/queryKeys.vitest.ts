import { describe, expect, it } from 'vitest'

import { packagingProcessKeys } from '@/features/packaging-process/queryKeys'
import { syneyPoKeys } from '@/features/syney/queryKeys'
import { toolingKeys } from '@/features/tooling/queryKeys'
import { youmaiKeys } from '@/features/youmai/queryKeys'

describe('domain query-key factories', () => {
  it('normalizes list keywords into stable parameter objects', () => {
    expect(
      packagingProcessKeys.employees.list({
        page: 2,
        pageSize: 20,
        keyword: '  张三  ',
      }),
    ).toEqual([
      'packaging-employees',
      'list',
      { page: 2, pageSize: 20, keyword: '张三' },
    ])

    expect(
      toolingKeys.data.list({
        page: 1,
        pageSize: 50,
        filters: { toolName: ' 铣刀 ', toolCode: '   ' },
      }),
    ).toEqual([
      'tooling-data',
      'list',
      { page: 1, pageSize: 50, filters: { toolName: '铣刀' } },
    ])

    expect(
      youmaiKeys.finishedGoodsStockOut.list({
        page: 1,
        pageSize: 20,
        filters: { remarks: ' 加急 ', contractNo: '   ', purchaseOrderNo: ' PO-1 ' },
        status: '待审核',
      }),
    ).toEqual([
      'youmai-finished-goods-stock-out',
      'list',
      {
        page: 1,
        pageSize: 20,
        filters: { purchaseOrderNo: 'PO-1', remarks: '加急' },
        status: '待审核',
      },
    ])
  })

  it('keeps options below the corresponding master-data root', () => {
    expect(toolingKeys.data.options()).toEqual([
      ...toolingKeys.data.all,
      'options',
      { keyword: '' },
    ])
    expect(youmaiKeys.productData.options('  A-01 ')).toEqual([
      ...youmaiKeys.productData.all,
      'options',
      { keyword: 'A-01' },
    ])
    expect(youmaiKeys.rawMaterialInventory.options()).toEqual([
      ...youmaiKeys.rawMaterialInventory.all,
      'options',
      { keyword: '' },
    ])
  })

  it('uses one canonical detail key for both Syney PO detail entry points', () => {
    expect(syneyPoKeys.detail(42)).toEqual(syneyPoKeys.detail('42'))
    expect(syneyPoKeys.detail(42)).toEqual([...syneyPoKeys.all, 'detail', '42'])
  })
})
