import { roundDecimal } from './numberPrecision'

export const DAILY_STANDARD_CAPACITY_WORK_SECONDS = 11 * 3600

export interface CostAccountingInputs {
  standard_seconds?: number | null
  theoretical_seconds?: number | null
  labor_rate?: number | null
  labor_cost_coefficient?: number | null
  equipment_rate?: number | null
  tool_rate?: number | null
  cutting_fluid_rate?: number | null
  fixture_rate?: number | null
  inspection_seconds?: number | null
  daily_management_cost?: number | null
  daily_total_hours?: number | null
}

export interface CostAccountingBreakdown {
  dailyStandardCapacity: number
  laborCost: number
  equipmentCost: number
  toolingConsumableCost: number
  inspectionCost: number
  overheadCost: number
  totalCost: number
}

function toFiniteNumber(
  value: number | null | undefined,
  fallback = 0,
): number {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return fallback
  }

  const normalized = Number(value)
  return Number.isFinite(normalized) ? normalized : fallback
}

export function calculateDailyStandardCapacity(
  standardSeconds?: number | null,
): number {
  const normalizedStandardSeconds = Number(standardSeconds || 0)

  if (!Number.isFinite(normalizedStandardSeconds) || normalizedStandardSeconds <= 0) {
    return 0
  }

  return DAILY_STANDARD_CAPACITY_WORK_SECONDS / normalizedStandardSeconds
}

export function calculateStandardCostBreakdown(
  values?: CostAccountingInputs | null,
): CostAccountingBreakdown {
  const standardSeconds = toFiniteNumber(values?.standard_seconds)
  const theoreticalSeconds = toFiniteNumber(values?.theoretical_seconds)
  const laborRate = toFiniteNumber(values?.labor_rate)
  const laborCostCoefficient = toFiniteNumber(values?.labor_cost_coefficient, 1)
  const equipmentRate = toFiniteNumber(values?.equipment_rate)
  const toolRate = toFiniteNumber(values?.tool_rate)
  const cuttingFluidRate = toFiniteNumber(values?.cutting_fluid_rate)
  const fixtureRate = toFiniteNumber(values?.fixture_rate)
  const inspectionSeconds = toFiniteNumber(values?.inspection_seconds)
  const dailyManagementCost = toFiniteNumber(values?.daily_management_cost)
  const dailyTotalHours = toFiniteNumber(values?.daily_total_hours)

  const rawLaborCost
    = ((standardSeconds * laborRate) / 3600) * laborCostCoefficient
  const rawEquipmentCost = (theoreticalSeconds * equipmentRate) / 3600
  const rawToolingConsumableCost = toolRate + cuttingFluidRate + fixtureRate
  const rawInspectionCost = (inspectionSeconds * laborRate) / 3600
  const rawOverheadCost
    = dailyTotalHours > 0
      ? (dailyManagementCost * standardSeconds) / (3600 * dailyTotalHours)
      : 0

  return {
    dailyStandardCapacity: calculateDailyStandardCapacity(standardSeconds),
    laborCost: roundDecimal(rawLaborCost, 4),
    equipmentCost: roundDecimal(rawEquipmentCost, 4),
    toolingConsumableCost: roundDecimal(rawToolingConsumableCost, 4),
    inspectionCost: roundDecimal(rawInspectionCost, 4),
    overheadCost: roundDecimal(rawOverheadCost, 4),
    totalCost: roundDecimal(
      rawLaborCost
      + rawEquipmentCost
      + rawToolingConsumableCost
      + rawInspectionCost
      + rawOverheadCost,
      4,
    ),
  }
}
