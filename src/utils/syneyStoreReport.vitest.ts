import type { ISyneyItem, ISyneySpec } from '@/types'
import { describe, expect, it } from 'vitest'

import { buildSyneyStoreReportPayload } from './syneyStoreReport'

describe('buildSyneyStoreReportPayload', () => {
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
