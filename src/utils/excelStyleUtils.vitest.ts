import { describe, expect, it } from 'vitest'
import * as XLSX from 'xlsx-js-style'

import {
  applyRegisterSheetStyles,
  autoFitColumnWidths,
  formatLocalDateYmd,
  formatLocalTimestampForFilename,
  toUniqueExcelSheetName,
} from './excelStyleUtils'

describe('excelStyleUtils', () => {
  it('applyRegisterSheetStyles reuses shared writable styles per sheet and fills jagged rows', () => {
    const data = [
      ['标题'],
      ['列A', '列B', '列C'],
      ['值1', '值2\n第二行', 123],
      ['值3', '值4', 456],
    ]
    const ws = XLSX.utils.aoa_to_sheet(data)
    ws.A3.s = { numFmt: '0.00' }

    applyRegisterSheetStyles(ws, data)

    expect(ws.A1.s).toBe(ws.B1.s)
    expect(ws.A2.s).toBe(ws.C2.s)
    expect(ws.B3.s).toBe(ws.C4.s)
    expect(Object.isFrozen(ws.B3.s)).toBe(false)
    expect(Object.isFrozen(ws.A2.s.fill)).toBe(false)
    expect(Object.isFrozen(ws.A2.s.fill.fgColor)).toBe(false)
    expect(ws.A3.s.numFmt).toBe('0.00')
    expect(ws.A3.s.border).toEqual(ws.B3.s.border)
    expect(ws['!rows']).toHaveLength(4)

    const wsSecond = XLSX.utils.aoa_to_sheet(data)
    applyRegisterSheetStyles(wsSecond, data)
    expect(wsSecond.A2.s).not.toBe(ws.A2.s)
    expect(wsSecond.A2.s.fill.fgColor).not.toBe(ws.A2.s.fill.fgColor)
  })

  it('autoFitColumnWidths handles maxRowLength and startRow skipping merged title row', () => {
    const data = [
      ['这是一个非常长的合并标题行用于跨越整张表格的顶部区域'],
      ['短', '宽中文列名'],
    ]
    const ws = XLSX.utils.aoa_to_sheet(data)

    autoFitColumnWidths(ws, data, 8, 60, 1)

    expect(ws['!cols']).toHaveLength(2)
    expect(ws['!cols']?.[0]?.wch).toBe(12)
    expect(ws['!cols']?.[1]?.wch).toBe(14)
  })

  it('toUniqueExcelSheetName strips invalid characters, clamps 31 chars, and deduplicates', () => {
    const used = new Set<string>()
    expect(toUniqueExcelSheetName('A/B:C*D?E[F]G', used)).toBe('A_B_C_D_E_F_G')
    const longPrefix = '12345678901234567890123456789012345'
    const first = toUniqueExcelSheetName(longPrefix, used)
    const second = toUniqueExcelSheetName(longPrefix, used)
    expect(first.length).toBeLessThanOrEqual(31)
    expect(second.length).toBeLessThanOrEqual(31)
    expect(first).not.toBe(second)
  })

  it('formats local date and timestamp consistently without UTC shift', () => {
    const localMidnight = new Date(2026, 11, 11, 0, 15, 5)
    expect(formatLocalDateYmd(localMidnight)).toBe('2026-12-11')
    expect(formatLocalTimestampForFilename(localMidnight)).toBe('2026-12-11T00-15-05')
  })
})
