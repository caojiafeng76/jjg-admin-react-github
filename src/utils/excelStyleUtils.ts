import type { CellObject, WorkSheet } from 'xlsx-js-style'

export const EXCEL_WRITE_OPTIONS = {
  cellStyles: true,
}

const COLUMN_LETTER_CACHE: string[] = []

function getColumnLetter(index: number): string {
  const cached = COLUMN_LETTER_CACHE[index]
  if (cached !== undefined) {
    return cached
  }

  let current = index
  let letter = ''
  while (current >= 0) {
    letter = String.fromCharCode((current % 26) + 65) + letter
    current = Math.floor(current / 26) - 1
  }

  if (index >= 0 && index < 256) {
    COLUMN_LETTER_CACHE[index] = letter
  }
  return letter
}

function getMaxRowLength(
  data: ReadonlyArray<ReadonlyArray<unknown>>,
  startRow = 0,
): number {
  let maxLen = 0
  for (let row = startRow; row < data.length; row += 1) {
    const len = data[row]?.length ?? 0
    if (len > maxLen) {
      maxLen = len
    }
  }
  return maxLen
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
  // 绝大多数单元格无换行符，直接字符扫掠跳过正则 .split(/\r?\n/) 数组分配
  if (!text.includes('\n') && !text.includes('\r')) {
    return getLineDisplayWidth(text, 0, text.length)
  }

  let maxWidth = 0
  let lineStart = 0

  for (let index = 0; index <= text.length; index += 1) {
    if (index === text.length || text.charCodeAt(index) === 10 || text.charCodeAt(index) === 13) {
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

/**
 * 自动调整工作表列宽
 * @param ws 工作表对象
 * @param data 二维数组数据
 * @param minWidth 最小列宽（字符数）
 * @param maxWidth 最大列宽（字符数）
 * @param startRow 起始扫描行下标（默认 0，可传 1 跳过合并标题行）
 */
export function autoFitColumnWidths(
  ws: WorkSheet,
  data: ReadonlyArray<ReadonlyArray<string | number | null | undefined>>,
  minWidth = 8,
  maxWidth = 60,
  startRow = 0,
) {
  if (!data || data.length === 0 || startRow >= data.length) {
    return
  }

  const colCount = getMaxRowLength(data, startRow)
  if (colCount === 0) {
    return
  }

  const maxLens = Array.from<number>({ length: colCount }).fill(minWidth)

  for (let row = startRow; row < data.length; row += 1) {
    const rowData = data[row]
    if (!rowData) {
      continue
    }

    for (let col = 0; col < rowData.length; col += 1) {
      const cell = rowData[col]
      if (cell !== null && cell !== undefined && cell !== '') {
        const len = getTextDisplayWidth(String(cell))
        if (len > maxLens[col]) {
          maxLens[col] = len
        }
      }
    }
  }

  ws['!cols'] = maxLens.map((maxLen) => {
    // 为宋体和 Excel 单元格留出更宽松的左右空白，避免视觉上仍然被截断
    const width = Math.min(Math.max(maxLen + 4, minWidth), maxWidth)
    return {
      wch: width,
      wpx: Math.round(width * 8 + 12),
    }
  })
}

export function setColumnWidths(ws: WorkSheet, widths: number[]) {
  ws['!cols'] = widths.map(width => ({
    wch: width,
    wpx: Math.round(width * 8 + 12),
  }))
}

/**
 * 设置工作表行高
 * @param ws 工作表对象
 * @param rowHeight 行高（点数）
 * @param rowCount 总行数（包括表头）
 */
export function setRowHeight(
  ws: WorkSheet,
  rowHeight: number,
  rowCount: number,
) {
  const rows: { hpt?: number, hpx?: number }[] = []
  for (let i = 0; i < rowCount; i++) {
    // 同时设置 hpt（点）和 hpx（像素），以兼容不同版本
    rows.push({ hpt: rowHeight, hpx: rowHeight })
  }
  ws['!rows'] = rows
}

const CENTER_DEFAULT_FONT = Object.freeze({
  name: '宋体',
  sz: 11,
})

const CENTER_DEFAULT_ALIGNMENT = Object.freeze({
  horizontal: 'center',
  vertical: 'center',
})

const CENTER_DEFAULT_STYLE = Object.freeze({
  font: CENTER_DEFAULT_FONT,
  alignment: CENTER_DEFAULT_ALIGNMENT,
})

const STYLE_WITH_NUMFMT_CACHE = new WeakMap<
  Record<string, unknown>,
  Map<string, Record<string, unknown>>
>()

/**
 * 返回携带指定 numFmt 的冻结样式模板（按基样式 + numFmt 缓存），
 * 避免 xlsx-js-style 在写入阶段因尝试写入只读 cell.s.numFmt 而丢失数字格式。
 */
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

  const next = Object.freeze({
    ...baseStyle,
    numFmt,
  })
  byFmt.set(numFmt, next)
  return next as T & { numFmt: string }
}

/**
 * 为单元格同时设置 `.z` 与样式 `numFmt`，兼容冻结样式模板与 xlsx-js-style 导出。
 */
export function applyCellNumberFormat(
  cell: CellObject | undefined,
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

const REGISTER_ALIGNMENT = Object.freeze({
  horizontal: 'center',
  vertical: 'center',
  wrapText: true,
})

const REGISTER_BORDER_SIDE = Object.freeze({
  style: 'thin',
  color: Object.freeze({ rgb: '000000' }),
})

const REGISTER_BORDER = Object.freeze({
  top: REGISTER_BORDER_SIDE,
  bottom: REGISTER_BORDER_SIDE,
  left: REGISTER_BORDER_SIDE,
  right: REGISTER_BORDER_SIDE,
})

const REGISTER_WHITE_FILL = Object.freeze({
  fgColor: Object.freeze({ rgb: 'FFFFFF' }),
})

const REGISTER_HEADER_FILL = Object.freeze({
  fgColor: Object.freeze({ rgb: 'D8E4F1' }),
})

const REGISTER_TITLE_STYLE = Object.freeze({
  font: Object.freeze({ name: '宋体', sz: 16, bold: true }),
  alignment: REGISTER_ALIGNMENT,
  fill: REGISTER_WHITE_FILL,
  border: REGISTER_BORDER,
})

const REGISTER_HEADER_STYLE = Object.freeze({
  font: Object.freeze({ name: '宋体', sz: 11, bold: true }),
  alignment: REGISTER_ALIGNMENT,
  fill: REGISTER_HEADER_FILL,
  border: REGISTER_BORDER,
})

const REGISTER_BODY_STYLE = Object.freeze({
  font: Object.freeze({ name: '宋体', sz: 10.5, bold: false }),
  alignment: REGISTER_ALIGNMENT,
  fill: REGISTER_WHITE_FILL,
  border: REGISTER_BORDER,
})

export function buildColumnLetters(colCount: number): string[] {
  return Array.from({ length: colCount }, (_, col) => getColumnLetter(col))
}

/**
 * 设置工作表中所有单元格内容居中（水平和垂直居中）
 * @param ws 工作表对象
 * @param data 二维数组数据（用于确定范围）
 */
export function centerAllCells(
  ws: WorkSheet,
  data: ReadonlyArray<ReadonlyArray<unknown>>,
) {
  if (!data || data.length === 0) {
    return
  }

  const rowCount = data.length
  const colCount = getMaxRowLength(data)
  if (colCount === 0) {
    return
  }

  const colLetters = buildColumnLetters(colCount)

  for (let row = 0; row < rowCount; row += 1) {
    const rowSuffix = row + 1
    for (let col = 0; col < colCount; col += 1) {
      const cellRef = `${colLetters[col]}${rowSuffix}`
      let cell = ws[cellRef]
      if (!cell) {
        cell = { v: '' }
        ws[cellRef] = cell
      }

      const existingStyle = cell.s
      if (!existingStyle) {
        cell.s = cell.z
          ? withStyleNumberFormat(CENTER_DEFAULT_STYLE, String(cell.z))
          : CENTER_DEFAULT_STYLE
        continue
      }

      cell.s = {
        ...existingStyle,
        font: existingStyle.font
          ? { ...existingStyle.font, ...CENTER_DEFAULT_FONT }
          : CENTER_DEFAULT_FONT,
        alignment: existingStyle.alignment
          ? { ...existingStyle.alignment, ...CENTER_DEFAULT_ALIGNMENT }
          : CENTER_DEFAULT_ALIGNMENT,
        ...(cell.z && !existingStyle.numFmt ? { numFmt: String(cell.z) } : {}),
      }
    }
  }
}

interface RegisterSheetStyleOptions {
  columnWidths?: number[]
  titleRowHeight?: number
  headerRowHeight?: number
  bodyRowHeight?: number
  freezeYSplit?: number
}

export function applyRegisterSheetStyles(
  ws: WorkSheet,
  data: ReadonlyArray<ReadonlyArray<string | number | null | undefined>>,
  options: RegisterSheetStyleOptions = {},
) {
  if (!data || data.length === 0) {
    return
  }

  const {
    columnWidths,
    titleRowHeight = 34,
    headerRowHeight = 28,
    bodyRowHeight = 26,
    freezeYSplit = 2,
  } = options

  if (columnWidths?.length) {
    setColumnWidths(ws, columnWidths)
  }
  else {
    autoFitColumnWidths(ws, data)
  }

  const rowCount = data.length
  const colCount = getMaxRowLength(data)
  if (colCount === 0) {
    return
  }

  if (!ws['!rows']) {
    ws['!rows'] = []
  }

  ws['!rows'][0] = { hpt: titleRowHeight, hpx: titleRowHeight }
  if (rowCount > 1) {
    ws['!rows'][1] = { hpt: headerRowHeight, hpx: headerRowHeight }
  }

  const bodyRowConfig = { hpt: bodyRowHeight, hpx: bodyRowHeight }
  for (let row = 2; row < rowCount; row += 1) {
    ws['!rows'][row] = bodyRowConfig
  }

  const colLetters = buildColumnLetters(colCount)

  for (let row = 0; row < rowCount; row += 1) {
    const rowSuffix = row + 1
    const template
      = row === 0
        ? REGISTER_TITLE_STYLE
        : row === 1
          ? REGISTER_HEADER_STYLE
          : REGISTER_BODY_STYLE

    for (let col = 0; col < colCount; col += 1) {
      const cellRef = `${colLetters[col]}${rowSuffix}`
      let cell = ws[cellRef]
      if (!cell) {
        cell = { v: '' }
        ws[cellRef] = cell
      }

      const existingStyle = cell.s
      if (!existingStyle) {
        cell.s = cell.z
          ? withStyleNumberFormat(template, String(cell.z))
          : template
        continue
      }

      cell.s = {
        ...existingStyle,
        font: existingStyle.font
          ? { ...existingStyle.font, ...template.font }
          : template.font,
        alignment: existingStyle.alignment
          ? { ...existingStyle.alignment, ...template.alignment }
          : template.alignment,
        fill: template.fill,
        border: template.border,
        ...(cell.z && !existingStyle.numFmt ? { numFmt: String(cell.z) } : {}),
      }
    }
  }

  ws['!freeze'] = { xSplit: 0, ySplit: freezeYSplit }
}

const INVALID_EXCEL_SHEET_NAME_CHARS = /[:\\/?*[\]]/g
const MAX_EXCEL_SHEET_NAME_LENGTH = 31

/**
 * 将原始工作表名称清理为符合 Excel 规范且在当前工作簿内唯一的名称（<= 31 字符、剔除非法符号、去重）。
 */
export function toUniqueExcelSheetName(
  rawName: string | null | undefined,
  usedNames: Set<string>,
  fallback = 'Sheet',
): string {
  const sanitized = String(rawName ?? '')
    .replace(INVALID_EXCEL_SHEET_NAME_CHARS, '_')
    .replace(/^'+|'+$/g, '')
    .trim()
  const baseName = sanitized || fallback
  let candidate = baseName.slice(0, MAX_EXCEL_SHEET_NAME_LENGTH)
  let suffixIndex = 2

  while (usedNames.has(candidate.toLowerCase())) {
    const suffix = `_${suffixIndex}`
    candidate = `${baseName.slice(0, MAX_EXCEL_SHEET_NAME_LENGTH - suffix.length)}${suffix}`
    suffixIndex += 1
  }

  usedNames.add(candidate.toLowerCase())
  return candidate
}

function padTwoDigits(value: number): string {
  return value < 10 ? `0${value}` : String(value)
}

/** 按本地时区格式化 YYYY-MM-DD（避免 00:00–08:00 CST 取到前一天 UTC 日期） */
export function formatLocalDateYmd(date = new Date()): string {
  return `${date.getFullYear()}-${padTwoDigits(date.getMonth() + 1)}-${padTwoDigits(date.getDate())}`
}

/** 按本地时区格式化 YYYY-MM-DDTHH-mm-ss（文件名安全时间戳） */
export function formatLocalTimestampForFilename(date = new Date()): string {
  return `${formatLocalDateYmd(date)}T${padTwoDigits(date.getHours())}-${padTwoDigits(date.getMinutes())}-${padTwoDigits(date.getSeconds())}`
}
