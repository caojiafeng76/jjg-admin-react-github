import { describe, expect, it } from 'vitest'
import * as XLSX from 'xlsx-js-style'
import { parseAttendanceExcel } from './attendanceExcel'

function createAttendanceFile(rows: Array<Array<unknown>>): File {
  const worksheet = XLSX.utils.aoa_to_sheet(rows)
  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, worksheet, '考勤记录')
  const buffer = XLSX.write(workbook, { type: 'array', bookType: 'xlsx' })
  return new File([buffer], 'attendance.xlsx', {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
}

describe('parseAttendanceExcel', () => {
  it('avoids datetime alias conflict when separate 考勤日期 and 考勤时间 columns exist', async () => {
    const file = createAttendanceFile([
      ['姓名', '考勤日期', '考勤时间'],
      ['张三', '2026-03-01', '08:00:00'],
      ['李四', '2026/3/1 8:00:00', 0.5],
    ])

    const result = await parseAttendanceExcel(file)

    expect(result.errors).toEqual([])
    expect(result.rows).toEqual([
      { name: '张三', date: '2026-03-01', time: '08:00:00' },
      { name: '李四', date: '2026-03-01', time: '12:00:00' },
    ])
  })

  it('handles integer serial time (46082), 24:00:00 day carry, and invalid calendar dates safely', async () => {
    const file = createAttendanceFile([
      ['姓名', '日期', '时间'],
      ['王五', 46082, 46082],
      ['赵六', '2026-03-01', '24:00:00'],
      ['钱七', '2026-02-31', '09:00:00'],
    ])

    const result = await parseAttendanceExcel(file)

    expect(result.rows).toEqual([
      { name: '王五', date: '2026-03-01', time: '00:00:00' },
      { name: '赵六', date: '2026-03-02', time: '00:00:00' },
    ])
    expect(result.errors).toEqual(['第 4 行：日期格式无法识别（值：2026-02-31）'])
  })

  it('parses merged numeric serials and deduplicates punches within 10 minutes', async () => {
    const serialMidnightPlus8h = 46083 + 8 / 24
    const file = createAttendanceFile([
      ['姓名', '日期时间'],
      ['孙八', serialMidnightPlus8h],
      ['孙八', '2026-03-02 08:05:00'],
      ['孙八', '2026-03-02 17:30:00'],
    ])

    const result = await parseAttendanceExcel(file)

    expect(result.errors).toEqual([])
    expect(result.removedCount).toBe(1)
    expect(result.rows).toEqual([
      { name: '孙八', date: '2026-03-02', time: '08:05:00' },
      { name: '孙八', date: '2026-03-02', time: '17:30:00' },
    ])
  })
})
