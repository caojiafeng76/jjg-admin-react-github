import { describe, expect, it } from 'vitest'
import { calculateQualityIssueDefectRate } from './apiQualityIssueRecords'

describe('calculateQualityIssueDefectRate', () => {
  it('uses exact decimal half-up rounding matching PostgreSQL numeric(8,2)', () => {
    expect(
      calculateQualityIssueDefectRate({
        defectiveQuantity: 201,
        processedQuantity: 20000,
      }),
    ).toBe(1.01)

    expect(
      calculateQualityIssueDefectRate({
        defectiveQuantity: 200,
        processedQuantity: 0,
      }),
    ).toBe(0)
  })
})
