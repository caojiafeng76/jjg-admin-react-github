import type { StandardTime } from '@/services/apiStandardTimes'
import { describe, expect, it } from 'vitest'
import * as XLSX from 'xlsx-js-style'

import { calculateStandardCostBreakdown } from './costAccounting'
import { createCostAccountingWorkbook } from './costAccountingExcelWorkbook'

describe('costAccounting formulas & Excel workbook', () => {
  it('computes 4-decimal rounded unit cost breakdown matching SQL formula', () => {
    const breakdown = calculateStandardCostBreakdown({
      standard_seconds: 36,
      theoretical_seconds: 24,
      labor_rate: 18,
      labor_cost_coefficient: 1.25,
      equipment_rate: 15,
      tool_rate: 0.0125,
      cutting_fluid_rate: 0.0033,
      fixture_rate: 0.0042,
      inspection_seconds: 6,
      daily_management_cost: 2400,
      daily_total_hours: 400,
    })

    expect(breakdown).toEqual({
      dailyStandardCapacity: 1100,
      laborCost: 0.225,
      equipmentCost: 0.1,
      toolingConsumableCost: 0.02,
      inspectionCost: 0.03,
      overheadCost: 0.06,
      totalCost: 0.435,
    })
  })

  it('writes raw numeric cells with 0.0000 format for cost columns in Excel workbook', () => {
    const record = {
      id: 'st-1',
      customer: '西尼',
      operation: '精切',
      model: 'M-100',
      length: 1234.5,
      part_no: 'P-001',
      standard_seconds: 36,
      labor_rate: 18.1234,
      labor_cost_coefficient: 1.25,
      labor_cost: 0.2265,
      theoretical_seconds: 24,
      equipment_rate: 15.5678,
      equipment_cost: 0.1038,
      tool_rate: 0.0123,
      cutting_fluid_rate: 0.0045,
      fixture_rate: 0.0067,
      tooling_consumable_cost: 0.0235,
      inspection_seconds: 6,
      inspection_cost: 0.0302,
      daily_management_cost: 2400.5,
      daily_total_hours: 400.25,
      overhead_cost: 0.06,
      total_cost: 0.444,
      remark: '测试',
      is_last_process: true,
    } as StandardTime

    const workbook = createCostAccountingWorkbook([record])
    const worksheet = workbook.Sheets['成本核算']
    expect(worksheet).toBeDefined()

    const checkNumericCell = (
      colIndex: number,
      expectedValue: number,
      expectedNumFmt: string,
    ) => {
      const ref = XLSX.utils.encode_cell({ r: 3, c: colIndex })
      const cell = worksheet[ref]
      expect(cell.t).toBe('n')
      expect(cell.v).toBe(expectedValue)
      expect((cell.s as { numFmt?: string }).numFmt).toBe(expectedNumFmt)
    }

    checkNumericCell(4, 1234.5, '0.00')
    checkNumericCell(7, 18.1234, '0.0000')
    checkNumericCell(8, 1.25, '0.0000')
    checkNumericCell(9, 0.2265, '0.0000')
    checkNumericCell(11, 15.5678, '0.0000')
    checkNumericCell(12, 0.1038, '0.0000')
    checkNumericCell(13, 0.0123, '0.0000')
    checkNumericCell(14, 0.0045, '0.0000')
    checkNumericCell(15, 0.0067, '0.0000')
    checkNumericCell(16, 0.0235, '0.0000')
    checkNumericCell(18, 0.0302, '0.0000')
    checkNumericCell(19, 2400.5, '0.00')
    checkNumericCell(20, 400.25, '0.00')
    checkNumericCell(21, 0.06, '0.0000')
    checkNumericCell(22, 0.444, '0.0000')
  })
})
