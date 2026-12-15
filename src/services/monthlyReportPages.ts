import { handleApiError } from '@/utils/errorHandler'

export async function readMonthlyReportPages<T>(
  fetchPage: (from: number, to: number) => PromiseLike<{ data: T[] | null, error: unknown, count: number | null }>,
  key: (row: T) => string,
  context: string,
): Promise<T[]> {
  const rows: T[] = []
  const seen = new Set<string>()
  let total: number | undefined
  do {
    const { data, error, count } = await fetchPage(rows.length, rows.length + 999)
    if (error)
      throw handleApiError(error, context)
    if (count == null || !data || (total !== undefined && total !== count)
      || rows.length + data.length > count || (!data.length && rows.length < count)) {
      throw new Error('月报数据不完整或已变更，请刷新后重试')
    }
    total = count
    for (const row of data) {
      const id = key(row)
      if (!id || seen.has(id))
        throw new Error('月报数据重复或缺少编号，请刷新后重试')
      seen.add(id)
      rows.push(row)
    }
  } while (rows.length < total)
  return rows
}
