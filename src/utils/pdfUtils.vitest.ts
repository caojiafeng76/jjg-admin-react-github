import type { ISyneyItem } from '@services/types'
import type jsPDF from 'jspdf'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  CACHE_CONFIG,
} from './pdfConstants'
import {
  formatNumberWithCache,
  generateFilename,
  openPDFInNewWindow,
  previewPDF,
  printPDF,
  processTableData,
} from './pdfUtils'

describe('pdfUtils', () => {
  const originalCreateObjectURL = URL.createObjectURL
  const originalRevokeObjectURL = URL.revokeObjectURL
  const originalOpen = window.open

  beforeEach(() => {
    vi.useFakeTimers()
    URL.createObjectURL = vi.fn(() => 'blob:mock-pdf-url')
    URL.revokeObjectURL = vi.fn()
  })

  afterEach(() => {
    vi.useRealTimers()
    URL.createObjectURL = originalCreateObjectURL
    URL.revokeObjectURL = originalRevokeObjectURL
    window.open = originalOpen
    vi.restoreAllMocks()
  })

  it('does not mutate caller items array in processTableData', () => {
    const items = [
      { PartNo: 'B-02', PartName: '件2', Qty: 2 },
      { PartNo: 'A-01', PartName: '件1', Qty: 1 },
    ] as ISyneyItem[]

    const rows = processTableData(items)

    expect(items.map(item => item.PartNo)).toEqual(['B-02', 'A-01'])
    expect(rows.map(row => row[1])).toEqual(['A-01', 'B-02'])
  })

  it('revokes object URL on beforeunload when opening or previewing in a popup window', () => {
    const listeners = new Map<string, () => void>()
    const mockWindow = {
      addEventListener: vi.fn((event: string, listener: () => void) => {
        listeners.set(event, listener)
      }),
      document: {
        body: { style: {}, innerHTML: '' },
        close: vi.fn(),
        title: '',
        write: vi.fn(),
      },
    } as unknown as Window
    window.open = vi.fn(() => mockWindow)

    const mockDoc = {
      output: vi.fn(() => new Blob(['pdf'], { type: 'application/pdf' })),
    } as unknown as jsPDF

    openPDFInNewWindow(mockDoc)
    expect(listeners.has('beforeunload')).toBe(true)
    listeners.get('beforeunload')?.()
    expect(URL.revokeObjectURL).toHaveBeenCalledTimes(1)

    listeners.clear()
    previewPDF(mockDoc, '<script>test</script>.pdf')
    expect(mockWindow.document.write).toHaveBeenCalledWith(
      expect.stringContaining('&lt;script&gt;test&lt;/script&gt;.pdf'),
    )
    listeners.get('pagehide')?.()
    expect(URL.revokeObjectURL).toHaveBeenCalledTimes(2)
  })

  it('revokes fallback object URL after timeout and avoids duplicate blob creation when print popup is blocked', () => {
    window.open = vi.fn(() => null)
    const linkClick = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined)
    const mockDoc = {
      output: vi.fn(() => new Blob(['pdf'], { type: 'application/pdf' })),
    } as unknown as jsPDF

    const ok = printPDF(mockDoc, 'report.pdf')

    expect(ok).toBe(false)
    expect(URL.createObjectURL).toHaveBeenCalledTimes(1)
    expect(linkClick).toHaveBeenCalledTimes(1)

    vi.advanceTimersByTime(60_000)
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:mock-pdf-url')
  })

  it('maintains bounded LRU cache in formatNumberWithCache and uses local timestamp in generateFilename', () => {
    CACHE_CONFIG.FORMATTED_NUMBERS.clear()
    for (let i = 0; i < CACHE_CONFIG.MAX_CACHE_SIZE + 5; i += 1) {
      formatNumberWithCache(i)
    }
    expect(CACHE_CONFIG.FORMATTED_NUMBERS.size).toBe(CACHE_CONFIG.MAX_CACHE_SIZE)
    // 最早的 5 个键应被 O(1) 逐出
    expect(CACHE_CONFIG.FORMATTED_NUMBERS.has('0')).toBe(false)
    expect(CACHE_CONFIG.FORMATTED_NUMBERS.has(String(CACHE_CONFIG.MAX_CACHE_SIZE + 4))).toBe(true)

    vi.setSystemTime(new Date(2026, 11, 11, 0, 5, 9))
    expect(generateFilename('summary', 3)).toBe('对账单汇总_3条_2026-12-11T00-05-09.pdf')
    CACHE_CONFIG.FORMATTED_NUMBERS.clear()
  })
})
