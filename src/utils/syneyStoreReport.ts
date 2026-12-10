import type { ISyneyItem, ISyneySpec } from '@/types'
import { distinctItems, getItemsWithParamSpec } from '@utils/syney'
import { roundDecimal, sumScaled } from '@/utils/numberPrecision'

export interface SyneyStoreReportPayload {
  No: string
  TotalAmount: number
  items: ISyneyItem[]
}

export function buildSyneyStoreReportPayload(
  detailData: ISyneyItem[],
  syneySpecs: ISyneySpec[],
): SyneyStoreReportPayload {
  const No = detailData[0]?.No

  if (!No) {
    throw new Error('无法从详情中获取入库单号')
  }

  const items = getItemsWithParamSpec(detailData, syneySpecs || [])
  const itemsDistinct = distinctItems(items as ISyneyItem[])
  const TotalAmount = sumScaled(
    items.map((item) => {
      const qty = item.Qty || 0
      const unitPrice = roundDecimal(item.TaxUnitPrice || 0, 2)
      return qty * unitPrice
    }),
    100,
  )

  return {
    No,
    TotalAmount,
    items: itemsDistinct,
  }
}
