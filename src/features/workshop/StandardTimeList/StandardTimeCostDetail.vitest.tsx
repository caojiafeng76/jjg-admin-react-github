import type { StandardTime } from '@/services/apiStandardTimes'
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import StandardTimeCostDetail from './StandardTimeCostDetail'

describe('StandardTimeCostDetail', () => {
  it('displays 4 decimal places for cost rates and unit costs while keeping 2 decimals for capacity and daily totals', () => {
    const record = {
      id: 'st-1',
      record_type: 'A',
      is_last_process: true,
      model: 'M-800',
      operation: '精切',
      standard_seconds: 36,
      theoretical_seconds: 24,
      inspection_seconds: 6,
      labor_rate: 18.5,
      labor_cost_coefficient: 1.25,
      equipment_rate: 12.1234,
      tool_rate: 0.0123,
      cutting_fluid_rate: 0.0045,
      fixture_rate: 0.0067,
      daily_management_cost: 2400,
      daily_total_hours: 400,
      labor_cost: 0.2313,
      equipment_cost: 0.0808,
      tooling_consumable_cost: 0.0235,
      inspection_cost: 0.0308,
      overhead_cost: 0.06,
      total_cost: 0.4264,
      uploaded_by_name: '管理员',
      remark: null,
      created_at: '2026-12-10T00:00:00Z',
      updated_at: '2026-12-10T00:00:00Z',
    } as StandardTime

    render(<StandardTimeCostDetail selectedRecord={record} />)

    expect(screen.getByText('1100.00 件')).toBeInTheDocument()
    expect(screen.getByText('0.2313')).toBeInTheDocument()
    expect(screen.getByText('费率 18.5000 × 系数 1.2500')).toBeInTheDocument()
    expect(screen.getByText('0.0808')).toBeInTheDocument()
    expect(screen.getByText('费率 12.1234')).toBeInTheDocument()
    expect(screen.getByText('0.0235')).toBeInTheDocument()
    expect(screen.getByText('刀具 0.0123 + 切削液 0.0045 + 工装 0.0067')).toBeInTheDocument()
    expect(screen.getByText('0.0308')).toBeInTheDocument()
    expect(screen.getByText('0.0600')).toBeInTheDocument()
    expect(screen.getByText('0.4264')).toBeInTheDocument()
    expect(screen.getByText('2400.00')).toBeInTheDocument()
    expect(screen.getByText('400.00 h')).toBeInTheDocument()
  })
})
