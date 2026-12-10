import { describe, expect, it } from 'vitest'

import {
  calculateActualOutputWeight,
  calculateBilletInputWeight,
  calculateMaterialYield,
  calculateTheoreticalOutputCount,
  calculateTheoreticalOutputWeight,
} from './extrusionCalculations'

describe('extrusion calculations', () => {
  it('floors theoretical output count only at the final step', () => {
    expect(
      calculateTheoreticalOutputCount({
        actualLengthMm: 5275,
        orderLengthMm: 200,
        actualQuantity: 158,
      }),
    ).toBe(4167)
  })

  it('avoids IEEE-754 divide-first floor undercount on exact ratios', () => {
    expect(
      calculateTheoreticalOutputCount({
        actualLengthMm: 1500,
        orderLengthMm: 1100,
        actualQuantity: 11,
      }),
    ).toBe(15)

    expect(
      calculateTheoreticalOutputCount({
        actualLengthMm: 1500,
        orderLengthMm: 1300,
        actualQuantity: 13,
      }),
    ).toBe(15)

    expect(
      calculateTheoreticalOutputCount({
        actualLengthMm: 1200,
        orderLengthMm: 1100,
        actualQuantity: 55,
      }),
    ).toBe(60)
  })

  it('converts millimeters to meters when calculating theoretical output weight', () => {
    expect(
      calculateTheoreticalOutputWeight({
        theoreticalOutputCount: 151,
        orderLengthMm: 200,
        theoreticalUnitWeightKgPerMeter: 5.23,
      }),
    ).toBeCloseTo(157.95, 2)
  })

  it('calculates actual output weight from actual unit weight and quantity', () => {
    expect(
      calculateActualOutputWeight({
        actualUnitWeightKg: 5.23,
        actualQuantity: 158,
      }),
    ).toBeCloseTo(826.34, 2)
  })

  it('calculates material yield as a percentage', () => {
    expect(
      calculateMaterialYield({
        actualOutputWeightKg: 826.34,
        inputWeightKg: 970.56,
      }),
    ).toBeCloseTo(85.14, 2)
  })

  it('returns 0 for zero quantity or invalid lengths in theoretical output count', () => {
    expect(
      calculateTheoreticalOutputCount({
        actualLengthMm: 5275,
        orderLengthMm: 200,
        actualQuantity: 0,
      }),
    ).toBe(0)

    expect(
      calculateTheoreticalOutputCount({
        actualLengthMm: null,
        orderLengthMm: 200,
        actualQuantity: 158,
      }),
    ).toBe(0)

    expect(
      calculateTheoreticalOutputCount({
        actualLengthMm: 5275,
        orderLengthMm: 0,
        actualQuantity: 158,
      }),
    ).toBe(0)
  })

  it('returns 0 for invalid denominators and empty inputs in derived weight and yield calculations', () => {
    expect(
      calculateTheoreticalOutputWeight({
        theoreticalOutputCount: 151,
        orderLengthMm: undefined,
        theoreticalUnitWeightKgPerMeter: 5.23,
      }),
    ).toBe(0)

    expect(
      calculateActualOutputWeight({
        actualUnitWeightKg: Number.NaN,
        actualQuantity: 158,
      }),
    ).toBe(0)

    expect(
      calculateMaterialYield({
        actualOutputWeightKg: 826.34,
        inputWeightKg: 0,
      }),
    ).toBe(0)
  })

  it('calculates billet input weight from diameter, length, quantity with aluminum density 2.7g/cm3', () => {
    const result = calculateBilletInputWeight({
      billetDiameterMm: 127,
      billetLengthMm: 7600,
      billetQuantity: 4,
    })
    const expected = 127 / 2 * (127 / 2) * Math.PI * 2.7 * 7600 * 4 / 1000000
    expect(result).toBeCloseTo(expected, 10)
  })

  it('returns 0 for invalid diameter, length, or quantity in billet input weight', () => {
    expect(
      calculateBilletInputWeight({
        billetDiameterMm: null,
        billetLengthMm: 7600,
        billetQuantity: 4,
      }),
    ).toBe(0)

    expect(
      calculateBilletInputWeight({
        billetDiameterMm: 127,
        billetLengthMm: undefined,
        billetQuantity: 4,
      }),
    ).toBe(0)

    expect(
      calculateBilletInputWeight({
        billetDiameterMm: 127,
        billetLengthMm: 7600,
        billetQuantity: 0,
      }),
    ).toBe(0)
  })
})
