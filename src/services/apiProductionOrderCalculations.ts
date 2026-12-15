import { roundDecimal } from '@/utils/numberPrecision'

export interface ProductionOrderHourItemInput {
  standard_seconds?: number | null
  qualified_hours?: number | null
  defect_hours?: number | null
  qualified_quantity?: number | null
}

/**
 * 按与数据库 recalculate_production_order_totals 一致的口径单遍汇总工时：
 * 先对全部明细累加 (qualified_hours - defect_hours) 并加上零工工时，最后统一做远离零 2 位舍入。
 */
export function calculateProductionOrderHourSummary(
  items: ReadonlyArray<ProductionOrderHourItemInput>,
  extraQualifiedHours?: number | null,
  workHours?: number | null,
) {
  let rawPositiveSum = 0
  let rawDefectSum = 0
  let hasZeroStandardQualifiedItem = false

  for (const item of items) {
    const qualifiedHours = Number(item.qualified_hours || 0)
    const defectHours = Number(item.defect_hours || 0)
    if (Number.isFinite(qualifiedHours)) {
      rawPositiveSum += qualifiedHours
    }
    if (Number.isFinite(defectHours)) {
      rawDefectSum += defectHours
    }
    if (Number(item.standard_seconds ?? 0) === 0 && Number(item.qualified_quantity || 0) > 0) {
      hasZeroStandardQualifiedItem = true
    }
  }

  const normalizedExtra = Number(extraQualifiedHours ?? 0)
  const safeExtra = Number.isFinite(normalizedExtra) ? normalizedExtra : 0
  const positiveQualifiedHours = roundDecimal(rawPositiveSum, 2)
  const totalDefectHours = roundDecimal(rawDefectSum, 2)
  const totalQualifiedHours = roundDecimal(
    roundDecimal(rawPositiveSum - rawDefectSum + safeExtra, 10),
    2,
  )
  const normalizedWorkHours = Number(workHours || 0)
  const efficiency
    = Number.isFinite(normalizedWorkHours) && normalizedWorkHours > 0
      ? totalQualifiedHours / normalizedWorkHours
      : 0

  return {
    positiveQualifiedHours,
    totalDefectHours,
    totalQualifiedHours,
    efficiency,
    hasZeroStandardQualifiedItem,
  }
}
