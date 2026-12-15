import type { ISyneyItem, ISyneySpec } from '@/types'
import { describe, expect, it } from 'vitest'

import { buildSyneyStoreReportPayload } from './syneyStoreReport'

describe('buildSyneyStoreReportPayload', () => {
  it('先转换字符串数量再合并，拒绝混单及非法单价', () => {
    const row = { No: 'RK', PartNo: 'P', Qty: '2', TaxUnitPrice: '10', Spec: 'A', ParamSpec: '1' }
    const build = (other: Partial<typeof row>) => buildSyneyStoreReportPayload([row, { ...row, Qty: '3', ...other }] as unknown as ISyneyItem[], [])
    expect(build({})).toMatchObject({ TotalAmount: 50, items: [{ Qty: 5 }] })
    expect(() => build({ No: 'B' })).toThrow('单号')
    expect(() => build({ TaxUnitPrice: '' })).toThrow('单价')
  })

  it('sums line amounts in integer cents without binary float drift', () => {
    const payload = buildSyneyStoreReportPayload(
      [
        {
          No: 'RK-2026-001',
          PartNo: 'XN-1',
          PartName: '测试件1',
          Spec: '1000型',
          ParamSpec: '100',
          Unit: 'EA',
          Qty: 1,
          TaxUnitPrice: 0.1,
        },
        {
          No: 'RK-2026-001',
          PartNo: 'XN-2',
          PartName: '测试件2',
          Spec: '1000型',
          ParamSpec: '200',
          Unit: 'EA',
          Qty: 1,
          TaxUnitPrice: 0.2,
        },
      ] as ISyneyItem[],
      [] as ISyneySpec[],
    )

    expect(payload.No).toBe('RK-2026-001')
    expect(payload.TotalAmount).toBe(0.3)
    expect(payload.items).toHaveLength(2)
  })
})
