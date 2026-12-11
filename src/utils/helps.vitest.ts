import { afterEach, describe, expect, it, vi } from 'vitest'

import { formatNumberPadded } from './helps'

describe('formatNumberPadded', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('formats numbers right-padded to 10 characters with two decimal places', () => {
    expect(formatNumberPadded(123.4)).toBe('    123.40')
    expect(formatNumberPadded(1234.56)).toBe('  1,234.56')
  })

  it('re-reads Intl.NumberFormat when tests mock the constructor', () => {
    const formatMock = vi.fn(() => 'MOCKED')
    const ctorCallSpy = vi.fn()
    class MockNumberFormat {
      constructor(...args: unknown[]) {
        ctorCallSpy(...args)
      }

      format = formatMock
    }

    vi.spyOn(Intl, 'NumberFormat').mockImplementation(
      MockNumberFormat as unknown as typeof Intl.NumberFormat,
    )

    expect(formatNumberPadded(88)).toBe('    MOCKED')
    expect(ctorCallSpy).toHaveBeenCalledTimes(1)
    expect(formatNumberPadded(99)).toBe('    MOCKED')
    expect(ctorCallSpy).toHaveBeenCalledTimes(1)
  })
})
