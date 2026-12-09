import type { AttendanceMonthlyRow } from '@/services/apiAttendanceDetails'
import { describe, expect, it } from 'vitest'

import * as XLSX from 'xlsx-js-style'
import {
  buildAttendanceLateEarlyExcelBuffer,
  buildAttendanceMonthlyExcelBuffer,
  createAttendanceMonthlyWorkbook,
} from './attendanceMonthlyExcelWorkbook'

function createRow(
  employeeName: string,
  isExternal: boolean,
): AttendanceMonthlyRow {
  return {
    employee_name: employeeName,
    job_name: '操作工',
    order_date: '2026-06-01',
    work_hours: 8,
    shift: '白班',
    remark: null,
    is_external: isExternal,
  }
}

describe('attendanceMonthlyExcelWorkbook', () => {
  it('splits monthly attendance worksheets by external employee flag', () => {
    const workbook = createAttendanceMonthlyWorkbook(
      [createRow('张三', false), createRow('李四', true)],
      2026,
      6,
    )

    expect(workbook.SheetNames).toEqual(['2026-06-非外来', '2026-06-外来'])
    expect(workbook.Sheets['2026-06-非外来'].C3?.v).toBe('张三')
    expect(workbook.Sheets['2026-06-外来'].C3?.v).toBe('李四')

    const buffer = buildAttendanceMonthlyExcelBuffer(
      [createRow('张三', false), createRow('李四', true)],
      2026,
      6,
    )
    const parsed = XLSX.read(buffer, { type: 'array' })
    expect(parsed.SheetNames).toEqual(['2026-06-非外来', '2026-06-外来'])
  })

  it('builds a valid late/early workbook buffer', () => {
    const buffer = buildAttendanceLateEarlyExcelBuffer(
      [
        {
          name: '张三',
          late_count: 1,
          late_dates: ['2026-06-01'],
          early_leave_count: 0,
          early_leave_dates: [],
        },
      ],
      { startDate: '2026-06-01', endDate: '2026-06-30' },
    )
    const parsed = XLSX.read(buffer, { type: 'array' })
    expect(parsed.SheetNames).toEqual(['迟到早退统计'])
    expect(parsed.Sheets['迟到早退统计'].B3?.v).toBe('张三')
  })
})
