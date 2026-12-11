import { handleApiError } from '@/utils/errorHandler'
import supabase from './supabase'

interface AttendanceDetailsTable {
  from: (table: string) => any
  rpc: (fn: string, params?: Record<string, unknown>) => any
}

function attendanceTable() {
  return (supabase as unknown as AttendanceDetailsTable).from(
    'attendance_details',
  )
}

export interface AttendanceDetail {
  id: string
  name: string
  date: string
  time: string
  created_at: string
  updated_at: string
  shift: string
}

export interface AttendanceShiftStat {
  name: string
  total_days: number
  day_shift_days: number
  night_shift_days: number
}

export interface AttendanceLateEarlyStat {
  name: string
  late_count: number
  late_dates: string[]
  early_leave_count: number
  early_leave_dates: string[]
}

export interface AttendanceDetailFormValues {
  name: string
  date: string
  time: string
}

function normalizePayload(
  values: AttendanceDetailFormValues,
): Record<string, string> {
  return {
    name: values.name.trim(),
    date: values.date,
    time: values.time,
  }
}

function formatMonthDate(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

export async function getAttendanceDetails({
  page,
  pageSize,
  name,
  startDate,
  endDate,
  signal,
}: {
  page: number
  pageSize: number
  name?: string
  startDate?: string
  endDate?: string
  signal?: AbortSignal
}) {
  let query = supabase.rpc('get_attendance_details_page', {
    p_name: name || undefined,
    p_start_date: startDate || undefined,
    p_end_date: endDate || undefined,
    p_page: page,
    p_page_size: pageSize,
  })

  if (signal) {
    query = query.abortSignal(signal)
  }

  const { data, error } = await query

  if (error) {
    throw handleApiError(error, '获取考勤明细列表失败')
  }

  const rows = (data || []) as Array<
    AttendanceDetail & { total_count?: number | string | null }
  >

  return {
    items: rows.map(
      ({ total_count: _totalCount, ...item }) => item as AttendanceDetail,
    ),
    total: Number(rows[0]?.total_count || 0),
  }
}

export async function createAttendanceDetail(
  values: AttendanceDetailFormValues,
) {
  const { data, error } = await attendanceTable()
    .insert(normalizePayload(values))
    .select()
    .single()

  if (error) {
    throw handleApiError(error, '创建考勤明细失败')
  }

  return data as AttendanceDetail
}

export async function updateAttendanceDetail({
  id,
  ...values
}: AttendanceDetailFormValues & { id: string }) {
  const { data, error } = await attendanceTable()
    .update(normalizePayload(values))
    .eq('id', id)
    .select()
    .single()

  if (error) {
    throw handleApiError(error, '更新考勤明细失败')
  }

  return data as AttendanceDetail
}

export async function deleteAttendanceDetails(ids: string[]) {
  const { error } = await attendanceTable().delete().in('id', ids)

  if (error) {
    throw handleApiError(error, '删除考勤明细失败')
  }
}

export async function createAttendanceDetailsBatch(
  rows: AttendanceDetailFormValues[],
) {
  const payload = rows.map(normalizePayload)
  const { error } = await attendanceTable().insert(payload)

  if (error) {
    throw handleApiError(error, '批量导入考勤明细失败')
  }
}

export async function getAttendanceShiftStats({
  startDate,
  endDate,
  name,
  signal,
}: {
  startDate?: string
  endDate?: string
  name?: string
  signal?: AbortSignal
}) {
  const db = supabase as unknown as AttendanceDetailsTable
  let query = db.rpc('get_attendance_shift_stats', {
    p_start_date: startDate || null,
    p_end_date: endDate || null,
    p_name: name || null,
  })

  if (signal) {
    query = query.abortSignal(signal)
  }

  const { data, error } = await query

  if (error) {
    throw handleApiError(error, '获取考勤统计失败')
  }

  return (data || []) as AttendanceShiftStat[]
}

export async function getAttendanceLateEarlyStats({
  startDate,
  endDate,
  name,
  signal,
}: {
  startDate?: string
  endDate?: string
  name?: string
  signal?: AbortSignal
}) {
  const db = supabase as unknown as AttendanceDetailsTable
  let query = db.rpc('get_attendance_late_early_stats', {
    p_start_date: startDate || null,
    p_end_date: endDate || null,
    p_name: name || null,
  })

  if (signal) {
    query = query.abortSignal(signal)
  }

  const { data, error } = await query

  if (error) {
    throw handleApiError(error, '获取迟到早退统计失败')
  }

  return (data || []) as AttendanceLateEarlyStat[]
}

export interface AttendanceMonthlyRow {
  employee_name: string
  job_name: string
  order_date: string
  work_hours: number
  shift: string
  remark?: string | null
  is_external?: boolean | null
}

const EMPLOYEE_NAME_COLLATOR = new Intl.Collator('zh-CN')

export async function getAttendanceMonthlyExportData({
  year,
  month,
  name,
  signal,
}: {
  year: number
  month: number
  name?: string
  signal?: AbortSignal
}) {
  const startDate = formatMonthDate(year, month, 1)
  const endDate = formatMonthDate(
    year,
    month,
    new Date(year, month, 0).getDate(),
  )
  const normalizedName = name?.trim()
  const PAGE_SIZE = 1000

  interface AttendanceQueryRow {
    order_date: string
    work_hours: number
    shift: string
    remark?: string | null
    employee?: {
      name?: string | null
      job_name?: string | null
      is_external?: boolean | null
    } | null
  }

  let employeeIds: string[] | null = null

  if (normalizedName) {
    let employeeQuery = supabase
      .from('employees')
      .select('id')
      .ilike('name', `%${normalizedName}%`)

    if (signal) {
      employeeQuery = employeeQuery.abortSignal(signal)
    }

    const { data: employees, error: employeeError } = await employeeQuery

    if (employeeError) {
      throw handleApiError(employeeError, '获取月度出勤数据失败')
    }

    employeeIds = (employees || []).map(employee => employee.id)

    if (!employeeIds.length) {
      return [] as AttendanceMonthlyRow[]
    }
  }

  const rows: AttendanceQueryRow[] = []
  let from = 0

  while (true) {
    const to = from + PAGE_SIZE - 1
    let query = supabase
      .from('production_orders')
      .select(
        'order_date, work_hours, shift, remark, employee:employees!inner(name, job_name, is_external)',
      )
      .gte('order_date', startDate)
      .lte('order_date', endDate)
      .order('order_date', { ascending: true })
      .range(from, to)

    if (employeeIds) {
      query = query.in('employee_id', employeeIds)
    }

    if (signal) {
      query = query.abortSignal(signal)
    }

    const { data, error } = await query

    if (error) {
      throw handleApiError(error, '获取月度出勤数据失败')
    }

    const pageRows = (data || []) as AttendanceQueryRow[]
    rows.push(...pageRows)

    if (pageRows.length < PAGE_SIZE) {
      break
    }

    from += PAGE_SIZE
  }

  // 查询已按 order_date 升序返回；按员工分桶后仅对唯一员工姓名做一次 zh-CN 排序，避免对全量明细行重复调用 localeCompare。
  const employeeBuckets = new Map<string, AttendanceMonthlyRow[]>()

  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index]
    const employeeName = row.employee?.name
    if (!employeeName) {
      continue
    }

    const mappedRow: AttendanceMonthlyRow = {
      employee_name: employeeName,
      job_name: row.employee?.job_name || '',
      order_date: row.order_date,
      work_hours: Number(row.work_hours || 0),
      shift: row.shift,
      remark: row.remark,
      is_external: row.employee?.is_external ?? false,
    }
    const bucket = employeeBuckets.get(employeeName)
    if (bucket) {
      bucket.push(mappedRow)
    }
    else {
      employeeBuckets.set(employeeName, [mappedRow])
    }
  }

  const sortedEmployeeNames = Array.from(employeeBuckets.keys()).sort((left, right) =>
    EMPLOYEE_NAME_COLLATOR.compare(left, right),
  )
  const result: AttendanceMonthlyRow[] = []

  for (let index = 0; index < sortedEmployeeNames.length; index += 1) {
    const bucket = employeeBuckets.get(sortedEmployeeNames[index])!
    result.push(...bucket)
  }

  return result
}
