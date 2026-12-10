import { describe, expect, it } from 'vitest'
import {
  calculateExactPercentage,
  roundDecimal,
  sumScaled,
  toScaledInt,
} from './numberPrecision'

describe('numberPrecision', () => {
  it('roundDecimal 与 PostgreSQL NUMERIC half-away-from-zero 一致且消除 -0', () => {
    expect(roundDecimal(1.005, 2)).toBe(1.01)
    expect(roundDecimal(0.145, 2)).toBe(0.15)
    expect(roundDecimal(35.855, 2)).toBe(35.86)
    expect(roundDecimal(5e-7, 6)).toBe(0.000001)
    expect(roundDecimal(-1.005, 2)).toBe(-1.01)
    expect(Object.is(roundDecimal(-0.001, 2), 0)).toBe(true)
    expect(roundDecimal(Number.NaN, 2)).toBe(0)
    expect(roundDecimal(Number.POSITIVE_INFINITY, 2)).toBe(0)
  })

  it('sumScaled 消除二进制浮点累加漂移', () => {
    expect(sumScaled([0.1, 0.2], 1000)).toBe(0.3)
    expect(Object.is(sumScaled([-0.1, -0.2, 0.3], 1000), 0)).toBe(true)
    expect(sumScaled([100.1, 200.2], 100)).toBe(300.3)
    expect(sumScaled([null, undefined, Number.NaN, 1.25], 100)).toBe(1.25)
  })

  it('toScaledInt 安全缩放为整数便于精确比较', () => {
    expect(toScaledInt(0.1, 1000) + toScaledInt(0.2, 1000)).toBe(
      toScaledInt(0.3, 1000),
    )
    expect(toScaledInt(null, 1000)).toBe(0)
  })

  it('calculateExactPercentage 在整数与小数半数边界均与 SQL round(numeric, 2) 一致', () => {
    expect(calculateExactPercentage(201, 20000, 2)).toBe(1.01)
    expect(calculateExactPercentage(7171, 20000, 2)).toBe(35.86)
    expect(calculateExactPercentage(0.3, 0.6, 2)).toBe(50)
    expect(calculateExactPercentage(0, 100, 2)).toBe(0)
    expect(calculateExactPercentage(10, 0, 2)).toBe(0)
  })
})
