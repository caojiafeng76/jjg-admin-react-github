import { expect, it } from 'vitest'
import { readMonthlyReportPages } from './monthlyReportPages'

it.each([0, 999, 1000, 1001, 5000])('完整读取 %i 行月报', async (count) => {
  const rows = Array.from({ length: count }, (_, index) => String(index))
  expect(await readMonthlyReportPages(async (from, to) => ({
    data: rows.slice(from, to + 1),
    count,
    error: null,
  }), row => row, '月报')).toEqual(rows)
})

it.each([[2, ['a']], [3, ['b']], [2, []]] as const)('拒绝重复、变更和中断的分页结果 %i %j', async (count, data) => {
  await expect(readMonthlyReportPages(async from => ({
    data: from ? [...data] : ['a'],
    count: from ? count : 2,
    error: null,
  }), row => row, '月报')).rejects.toThrow('月报')
})
