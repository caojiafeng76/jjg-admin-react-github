import type { ISyneyItem, ISyneySpec } from '@/types'
import { distinctItems, getItemsWithParamSpec } from '@utils/syney'
import { sumScaled } from '@/utils/numberPrecision'

export interface SyneyStoreReportPayload {
  No: string
  TotalAmount: number
  items: ISyneyItem[]
}

function parseAmount(raw: unknown, label: string) {
  const value = typeof raw === 'string' && /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(raw.trim()) ? Number(raw) : raw
  if (typeof value !== 'number' || !Number.isFinite(value))
    throw new Error(`${label}无效，请核对入库单`)
  return value
}

export function buildSyneyStoreReportPayload(
  detailData: ISyneyItem[],
  syneySpecs: ISyneySpec[],
): SyneyStoreReportPayload {
  const No = detailData[0]?.No?.trim()

  if (!No) {
    throw new Error('无法从详情中获取入库单号')
  }

  const items = getItemsWithParamSpec(detailData.map((item, index) => {
    if (item.No?.trim() !== No || !item.PartNo?.trim())
      throw new Error(`第 ${index + 1} 行单号不一致或缺少件号`)
    return { ...item, No, Qty: parseAmount(item.Qty, `第 ${index + 1} 行数量`), TaxUnitPrice: parseAmount(item.TaxUnitPrice, `第 ${index + 1} 行单价`) }
  }), syneySpecs || [])
  const itemsDistinct = distinctItems(items as ISyneyItem[])
  const TotalAmount = sumScaled(
    itemsDistinct.map(item => item.TaxTotalPrice),
    100,
  )

  return {
    No,
    TotalAmount,
    items: itemsDistinct,
  }
}
