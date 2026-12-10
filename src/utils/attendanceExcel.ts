import type { AttendanceDetailFormValues } from '@/services/apiAttendanceDetails'
import * as XLSX from 'xlsx-js-style'
import { readExcelWorkbook } from '@/utils/excelUtils'

/** 支持的列名映射（兼容不同列名写法） */
const NAME_ALIASES = ['姓名', '员工姓名', '员工名称', '名字', 'Name', 'name']
const DATE_ALIASES = ['日期', '考勤日期', '打卡日期']
const TIME_ALIASES = ['时间', '打卡时间', '考勤时间', '签到时间', '签退时间']
/** ZKTeco 常见合并列：日期和时间在同一列 */
const DATETIME_ALIASES = ['日期时间', '打卡日期时间', '考勤时间', 'DateTime', 'datetime']

const EXCEL_UNIX_EPOCH_OFFSET_DAYS = 25569
const SECONDS_PER_DAY = 86400

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (
    !Number.isInteger(year)
    || year < 1900
    || year > 2100
    || !Number.isInteger(month)
    || month < 1
    || month > 12
    || !Number.isInteger(day)
    || day < 1
    || day > 31
  ) {
    return false
  }
  const check = new Date(Date.UTC(year, month - 1, day))
  return (
    check.getUTCFullYear() === year
    && check.getUTCMonth() === month - 1
    && check.getUTCDate() === day
  )
}

function formatCalendarDate(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

function formatTimeFromSeconds(totalSeconds: number): string {
  const h = Math.floor(totalSeconds / 3600)
  const m = Math.floor((totalSeconds % 3600) / 60)
  const s = totalSeconds % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

function addDaysToIsoDate(isoDate: string, days: number): string {
  if (!days)
    return isoDate
  const [y, m, d] = isoDate.split('-').map(Number)
  const next = new Date(Date.UTC(y, m - 1, d + days))
  return formatCalendarDate(
    next.getUTCFullYear(),
    next.getUTCMonth() + 1,
    next.getUTCDate(),
  )
}

/** 将 "2026/3/1 6:59:29" 或 "2026-03-01 08:00" 等格式拆分为 [date, time] */
function splitDateTime(value: string): { date: string, time: string } | null {
  const s = value.trim()
  // 匹配 YYYY/M/D H:mm:ss 或 YYYY-M-D H:mm:ss 或 YYYY年M月D日 H:mm:ss
  const m = s.match(
    /^(\d{4})[/-](\d{1,2})[/-](\d{1,2})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?$/,
  ) || s.match(
    /^(\d{4})年(\d{1,2})月(\d{1,2})日\s+(\d{1,2}):(\d{2})(?::(\d{2}))?$/,
  )
  if (!m)
    return null

  const year = Number(m[1])
  const month = Number(m[2])
  const day = Number(m[3])
  if (!isValidCalendarDate(year, month, day))
    return null

  const hour = Number(m[4])
  const minute = Number(m[5])
  const second = Number(m[6] ?? '0')
  const baseDate = formatCalendarDate(year, month, day)

  if (hour === 24 && minute === 0 && second === 0) {
    return { date: addDaysToIsoDate(baseDate, 1), time: '00:00:00' }
  }
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59 || second < 0 || second > 59) {
    return null
  }

  return {
    date: baseDate,
    time: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:${String(second).padStart(2, '0')}`,
  }
}

/** 解析数值型 Excel 日期时间序列号（合并日期时间列场景） */
function splitExcelDateTimeSerial(value: number): { date: string, time: string } | null {
  if (!Number.isFinite(value) || value <= 1)
    return null
  const totalUnixSeconds = Math.round(
    (value - EXCEL_UNIX_EPOCH_OFFSET_DAYS) * SECONDS_PER_DAY,
  )
  const d = new Date(totalUnixSeconds * 1000)
  if (Number.isNaN(d.getTime()))
    return null

  const year = d.getUTCFullYear()
  const month = d.getUTCMonth() + 1
  const day = d.getUTCDate()
  if (!isValidCalendarDate(year, month, day))
    return null

  const time = `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}:${String(d.getUTCSeconds()).padStart(2, '0')}`
  return { date: formatCalendarDate(year, month, day), time }
}

/** 将各种格式的日期值规范为 YYYY-MM-DD */
function normalizeDate(value: unknown): string | null {
  if (value == null || value === '')
    return null

  if (typeof value === 'number') {
    if (!Number.isFinite(value) || value <= 1)
      return null
    // 使用 floor 取纯日期天序列，避免小数时间引起跨日漂移
    const utcMs = (Math.floor(value) - EXCEL_UNIX_EPOCH_OFFSET_DAYS) * SECONDS_PER_DAY * 1000
    const d = new Date(utcMs)
    if (Number.isNaN(d.getTime()))
      return null
    const y = d.getUTCFullYear()
    const mo = d.getUTCMonth() + 1
    const day = d.getUTCDate()
    return isValidCalendarDate(y, mo, day) ? formatCalendarDate(y, mo, day) : null
  }

  if (typeof value === 'string') {
    const s = value.trim()
    const sepMatch = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:\b|\s|T|$)/)
    if (sepMatch) {
      const y = Number(sepMatch[1])
      const mo = Number(sepMatch[2])
      const d = Number(sepMatch[3])
      return isValidCalendarDate(y, mo, d) ? formatCalendarDate(y, mo, d) : null
    }
    const cnMatch = s.match(/^(\d{4})年(\d{1,2})月(\d{1,2})日/)
    if (cnMatch) {
      const y = Number(cnMatch[1])
      const mo = Number(cnMatch[2])
      const d = Number(cnMatch[3])
      return isValidCalendarDate(y, mo, d) ? formatCalendarDate(y, mo, d) : null
    }
  }

  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    const y = value.getFullYear()
    const mo = value.getMonth() + 1
    const d = value.getDate()
    return isValidCalendarDate(y, mo, d) ? formatCalendarDate(y, mo, d) : null
  }

  return null
}

/** 将各种格式的时间值规范为 HH:mm:ss（含 24:00:00 跨日进位） */
function normalizeTimeWithCarry(value: unknown): { time: string, carryDays: number } | null {
  if (value == null || value === '')
    return null

  if (typeof value === 'number') {
    if (!Number.isFinite(value) || value < 0)
      return null
    // >=1 的整数序列号仅代表 00:00:00（小数部分），不再把整天天数当成小时乘以 24
    const dayFraction = value >= 1 ? value - Math.floor(value) : value
    const roundedSeconds = Math.round(dayFraction * SECONDS_PER_DAY)
    const carryDays = Math.floor(roundedSeconds / SECONDS_PER_DAY)
    const remainderSeconds = roundedSeconds % SECONDS_PER_DAY
    return {
      time: formatTimeFromSeconds(remainderSeconds),
      carryDays,
    }
  }

  if (typeof value === 'string') {
    const s = value.trim()
    const match = s.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/)
    if (match) {
      const h = Number(match[1])
      const m = Number(match[2])
      const sec = Number(match[3] ?? '0')
      if (h === 24 && m === 0 && sec === 0) {
        return { time: '00:00:00', carryDays: 1 }
      }
      if (h >= 0 && h <= 23 && m >= 0 && m <= 59 && sec >= 0 && sec <= 59) {
        return {
          time: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`,
          carryDays: 0,
        }
      }
    }
  }

  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return {
      time: `${String(value.getHours()).padStart(2, '0')}:${String(value.getMinutes()).padStart(2, '0')}:${String(value.getSeconds()).padStart(2, '0')}`,
      carryDays: 0,
    }
  }

  return null
}

function findKey(row: Record<string, unknown>, aliases: string[]): unknown {
  for (const alias of aliases) {
    if (alias in row)
      return row[alias]
  }
  return undefined
}

function hasNonEmptyCell(value: unknown): boolean {
  if (value == null)
    return false
  if (typeof value === 'string')
    return value.trim() !== ''
  return true
}

/** HH:mm:ss → 秒数 */
function timeToSeconds(time: string): number {
  const parts = time.split(':')
  return (
    parseInt(parts[0], 10) * 3600
    + parseInt(parts[1], 10) * 60
    + parseInt(parts[2] ?? '0', 10)
  )
}

/**
 * 去重：同一人同一天，相邻两条时间差 ≤ 10 分钟视为同一次打卡，保留最晚那条。
 */
function deduplicateRows(rows: AttendanceDetailFormValues[]): {
  rows: AttendanceDetailFormValues[]
  removedCount: number
} {
  const THRESHOLD = 10 * 60 // 10 分钟（秒）

  // 按 姓名+日期 分组并预计算秒数
  const map = new Map<string, Array<{ row: AttendanceDetailFormValues, seconds: number }>>()
  rows.forEach((row) => {
    const key = `${row.name}\x00${row.date}`
    const item = { row, seconds: timeToSeconds(row.time) }
    const list = map.get(key)
    if (list)
      list.push(item)
    else map.set(key, [item])
  })

  const result: AttendanceDetailFormValues[] = []
  let removedCount = 0

  map.forEach((group) => {
    // 组内按数值秒数升序
    group.sort((a, b) => a.seconds - b.seconds)

    // 滑动窗口：连续两条差 ≤ 阈值 → 同簇，保留最晚
    let clusterLatest = group[0]
    for (let i = 1; i < group.length; i++) {
      const diff = group[i].seconds - clusterLatest.seconds
      if (diff <= THRESHOLD) {
        clusterLatest = group[i]
        removedCount++
      }
      else {
        result.push(clusterLatest.row)
        clusterLatest = group[i]
      }
    }
    result.push(clusterLatest.row)
  })

  return { rows: result, removedCount }
}

export interface AttendanceExcelParseResult {
  rows: AttendanceDetailFormValues[]
  errors: string[]
  removedCount: number
}

export async function parseAttendanceExcel(
  file: File,
): Promise<AttendanceExcelParseResult> {
  // codepage 936 = GBK/GB2312，解决 ZKTeco 导出的老 XLS 中文乱码，同时通过 readExcelWorkbook 支持 ZIP64
  const workbook = await readExcelWorkbook(file, { codepage: 936 })
  const sheet = workbook.Sheets[workbook.SheetNames[0]]

  // 以 header:1 读取原始行，找含"姓名"的标题行（最多扫前 10 行）
  const rawRows = XLSX.utils.sheet_to_json<string[]>(sheet, {
    header: 1,
    defval: '',
  })

  let headerRowIdx = -1
  let headerCells: string[] = []
  for (let i = 0; i < Math.min(rawRows.length, 10); i++) {
    const cells = (rawRows[i] as unknown[]).map(c => String(c ?? '').trim())
    if (NAME_ALIASES.some(n => cells.includes(n))) {
      headerRowIdx = i
      headerCells = cells
      break
    }
  }

  if (headerRowIdx === -1) {
    throw new Error(
      '未找到包含"姓名"列的标题行，请确认 Excel 格式（第一行需有"姓名"列）',
    )
  }

  const hasSeparateDateColumn = DATE_ALIASES.some(alias =>
    headerCells.includes(alias),
  )

  const jsonRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(
    sheet,
    { range: headerRowIdx, defval: '' },
  )

  const rows: AttendanceDetailFormValues[] = []
  const errors: string[] = []

  jsonRows.forEach((row, idx) => {
    const rowNum = headerRowIdx + idx + 2

    const nameRaw = findKey(row, NAME_ALIASES)
    const name = typeof nameRaw === 'string' ? nameRaw.trim() : ''
    if (!name)
      return // 空行跳过

    const dateRaw = findKey(row, DATE_ALIASES)
    const datetimeRaw = hasSeparateDateColumn
      ? undefined
      : findKey(row, DATETIME_ALIASES)

    // 优先处理无独立日期列时的合并列 "日期时间"
    if (hasNonEmptyCell(datetimeRaw)) {
      if (typeof datetimeRaw === 'number') {
        const parsed = splitExcelDateTimeSerial(datetimeRaw)
        if (parsed) {
          rows.push({ name, date: parsed.date, time: parsed.time })
          return
        }
      }
      else if (datetimeRaw instanceof Date && !Number.isNaN(datetimeRaw.getTime())) {
        const date = normalizeDate(datetimeRaw)
        const timeInfo = normalizeTimeWithCarry(datetimeRaw)
        if (date && timeInfo) {
          rows.push({
            name,
            date: addDaysToIsoDate(date, timeInfo.carryDays),
            time: timeInfo.time,
          })
          return
        }
      }
      else {
        const parsed = splitDateTime(String(datetimeRaw))
        if (parsed) {
          rows.push({ name, date: parsed.date, time: parsed.time })
          return
        }
      }

      errors.push(
        `第 ${rowNum} 行 ${name}：日期时间格式无法识别（值：${String(datetimeRaw)}）`,
      )
      return
    }

    // 分开的日期 + 时间列（避免独立日期列场景把「考勤时间」当作合并列解析）
    const timeRaw = findKey(row, TIME_ALIASES)
    const date = normalizeDate(dateRaw)

    if (!date) {
      errors.push(
        `第 ${rowNum} 行：日期格式无法识别（值：${String(dateRaw)}）`,
      )
      return
    }

    const timeInfo = normalizeTimeWithCarry(timeRaw)
    if (!timeInfo) {
      errors.push(
        `第 ${rowNum} 行 ${name}：时间格式无法识别（值：${String(timeRaw)}）`,
      )
      return
    }

    rows.push({
      name,
      date: addDaysToIsoDate(date, timeInfo.carryDays),
      time: timeInfo.time,
    })
  })

  const deduped = deduplicateRows(rows)
  return { rows: deduped.rows, errors, removedCount: deduped.removedCount }
}
