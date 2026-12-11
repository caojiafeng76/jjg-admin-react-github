import type XLSX from 'npm:xlsx-js-style@1.2.0'

const COLUMN_LETTER_CACHE: string[] = []

export function getColumnLetter(columnIndex: number): string {
  const cached = COLUMN_LETTER_CACHE[columnIndex]
  if (cached !== undefined) {
    return cached
  }

  let letter = ''
  let currentIndex = columnIndex

  while (currentIndex >= 0) {
    letter = String.fromCharCode((currentIndex % 26) + 65) + letter
    currentIndex = Math.floor(currentIndex / 26) - 1
  }

  if (columnIndex >= 0 && columnIndex < 256) {
    COLUMN_LETTER_CACHE[columnIndex] = letter
  }
  return letter
}

export function formatChinaDateYmd(date = new Date()): string {
  const shanghaiMs = date.getTime() + 8 * 60 * 60 * 1000
  return new Date(shanghaiMs).toISOString().slice(0, 10)
}

export function roundToTwoDecimals(value: number): number {
  const numeric = Number(value)
  if (!Number.isFinite(numeric) || numeric === 0) {
    return 0
  }

  const shifted = `${numeric}e2`
  const rounded = Math.round(Number(shifted))
  const unshifted = Number(`${rounded}e-2`)
  return Object.is(unshifted, -0) ? 0 : unshifted
}

function getLineDisplayWidth(text: string, start: number, end: number): number {
  let width = 0

  for (let index = start; index < end; index += 1) {
    const code = text.charCodeAt(index)

    if (
      (code >= 0x4E00 && code <= 0x9FFF)
      || (code >= 0x3400 && code <= 0x4DBF)
      || (code >= 0xF900 && code <= 0xFAFF)
      || (code >= 0x3000 && code <= 0x303F)
      || (code >= 0xFF00 && code <= 0xFFEF)
    ) {
      width += 2
    }
    else {
      width += 1
    }
  }

  return width
}

function getTextDisplayWidth(text: string): number {
  if (!text.includes('\n') && !text.includes('\r')) {
    return getLineDisplayWidth(text, 0, text.length)
  }

  let maxWidth = 0
  let lineStart = 0

  for (let index = 0; index <= text.length; index += 1) {
    if (
      index === text.length
      || text.charCodeAt(index) === 10
      || text.charCodeAt(index) === 13
    ) {
      const width = getLineDisplayWidth(text, lineStart, index)
      if (width > maxWidth) {
        maxWidth = width
      }
      if (
        index < text.length
        && text.charCodeAt(index) === 13
        && text.charCodeAt(index + 1) === 10
      ) {
        index += 1
      }
      lineStart = index + 1
    }
  }

  return maxWidth
}

export function autoFitColumnWidths(
  worksheet: XLSX.WorkSheet,
  data: ReadonlyArray<ReadonlyArray<string | number | null | undefined>>,
  minWidth = 8,
  maxWidth = 60,
): void {
  if (data.length === 0) {
    return
  }

  let columnCount = 0
  for (let rowIndex = 0; rowIndex < data.length; rowIndex += 1) {
    const len = data[rowIndex]?.length ?? 0
    if (len > columnCount) {
      columnCount = len
    }
  }
  if (columnCount === 0) {
    return
  }

  const maxLens = Array.from<number>({ length: columnCount }).fill(minWidth)
  for (let rowIndex = 0; rowIndex < data.length; rowIndex += 1) {
    const row = data[rowIndex]
    if (!row) {
      continue
    }

    for (let columnIndex = 0; columnIndex < row.length; columnIndex += 1) {
      const cell = row[columnIndex]
      if (cell === null || cell === undefined || cell === '') {
        continue
      }
      const len = getTextDisplayWidth(String(cell))
      if (len > maxLens[columnIndex]) {
        maxLens[columnIndex] = len
      }
    }
  }

  worksheet['!cols'] = maxLens.map((maxLen) => {
    const width = Math.min(Math.max(maxLen + 4, minWidth), maxWidth)
    return {
      wch: width,
      wpx: Math.round(width * 8 + 12),
    }
  })
}

export function setRowHeight(
  worksheet: XLSX.WorkSheet,
  rowHeight: number,
  rowCount: number,
): void {
  const rowConfig = { hpt: rowHeight, hpx: rowHeight }
  const rows: Array<{ hpt: number, hpx: number }> = []
  for (let i = 0; i < rowCount; i += 1) {
    rows.push(rowConfig)
  }
  worksheet['!rows'] = rows
}

function createCenterStyles() {
  const font = {
    name: '宋体',
    sz: 11,
  }
  const alignment = {
    horizontal: 'center',
    vertical: 'center',
  }
  return {
    font,
    alignment,
    style: {
      font,
      alignment,
    },
  }
}

const STYLE_WITH_NUMFMT_CACHE = new WeakMap<
  Record<string, unknown>,
  Map<string, Record<string, unknown>>
>()

export function withStyleNumberFormat<T extends Record<string, unknown>>(
  baseStyle: T,
  numFmt: string,
): T & { numFmt: string } {
  let byFmt = STYLE_WITH_NUMFMT_CACHE.get(baseStyle)
  if (!byFmt) {
    byFmt = new Map()
    STYLE_WITH_NUMFMT_CACHE.set(baseStyle, byFmt)
  }

  const cached = byFmt.get(numFmt)
  if (cached) {
    return cached as T & { numFmt: string }
  }

  const next = {
    ...baseStyle,
    numFmt,
  }
  byFmt.set(numFmt, next)
  return next as T & { numFmt: string }
}

export function applyCellNumberFormat(
  cell: XLSX.CellObject | undefined,
  numFmt: string,
) {
  if (!cell) {
    return
  }

  cell.z = numFmt
  if (cell.s && typeof cell.s === 'object') {
    const existingStyle = cell.s as Record<string, unknown>
    if (existingStyle.numFmt !== numFmt) {
      cell.s = withStyleNumberFormat(existingStyle, numFmt)
    }
  }
}

export function centerAllCells(
  worksheet: XLSX.WorkSheet,
  data: ReadonlyArray<ReadonlyArray<unknown>>,
): void {
  if (data.length === 0) {
    return
  }

  let columnCount = 0
  for (let rowIndex = 0; rowIndex < data.length; rowIndex += 1) {
    const len = data[rowIndex]?.length ?? 0
    if (len > columnCount) {
      columnCount = len
    }
  }
  if (columnCount === 0) {
    return
  }

  const colLetters = Array.from({ length: columnCount }, (_, idx) =>
    getColumnLetter(idx))
  const centerStyles = createCenterStyles()

  for (let rowIndex = 0; rowIndex < data.length; rowIndex += 1) {
    const rowSuffix = rowIndex + 1
    for (let columnIndex = 0; columnIndex < columnCount; columnIndex += 1) {
      const cellRef = `${colLetters[columnIndex]}${rowSuffix}`
      let cell = worksheet[cellRef]
      if (!cell) {
        cell = { v: '' }
        worksheet[cellRef] = cell
      }

      if (!cell.s) {
        cell.s = cell.z
          ? withStyleNumberFormat(centerStyles.style, String(cell.z))
          : centerStyles.style
        continue
      }

      cell.s = {
        ...cell.s,
        font: cell.s.font ? { ...cell.s.font, ...centerStyles.font } : centerStyles.font,
        alignment: cell.s.alignment
          ? { ...cell.s.alignment, ...centerStyles.alignment }
          : centerStyles.alignment,
        ...(cell.z && !cell.s.numFmt ? { numFmt: String(cell.z) } : {}),
      }
    }
  }
}
