import { describe, expect, it } from 'vitest'
import {
  chunkUniqueValues,
  fetchAllByInChunks,
  runWithConcurrency,
} from './chunkedQuery'

describe('chunkedQuery', () => {
  it('chunkUniqueValues 自动 trim、过滤空值与非有限数并按分片大小切分', () => {
    expect(
      chunkUniqueValues([' A ', 'B', 'A', '', '  ', null, undefined, 'C'], 2),
    ).toEqual([['A', 'B'], ['C']])

    expect(
      chunkUniqueValues([1, 2, 1, Number.NaN, Number.POSITIVE_INFINITY, 3], 2),
    ).toEqual([[1, 2], [3]])
  })

  it('runWithConcurrency 严格限制并发上限并保持返回顺序', async () => {
    let active = 0
    let maxActive = 0

    const results = await runWithConcurrency([1, 2, 3, 4, 5, 6], 2, async (item) => {
      active += 1
      maxActive = Math.max(maxActive, active)
      await new Promise(resolve => setTimeout(resolve, (7 - item) * 2))
      active -= 1
      return item * 10
    })

    expect(maxActive).toBeLessThanOrEqual(2)
    expect(results).toEqual([10, 20, 30, 40, 50, 60])
  })

  it('fetchAllByInChunks 自动对超过单页上限的分片翻页拉全', async () => {
    const dbRows = Array.from({ length: 5 }, (_, index) => ({
      key: index < 3 ? 'K1' : 'K2',
      id: index + 1,
    }))
    const calls: Array<{ chunk: string[], from: number, to: number }> = []

    const rows = await fetchAllByInChunks<string, { key: string, id: number }>({
      values: [' K1 ', 'K1', 'K2'],
      chunkSize: 1,
      pageSize: 2,
      concurrency: 2,
      fetchChunkPage: async (chunk, from, to) => {
        calls.push({ chunk, from, to })
        const matched = dbRows.filter(row => chunk.includes(row.key))
        return matched.slice(from, to + 1)
      },
    })

    expect(rows.map(row => row.id)).toEqual([1, 2, 3, 4, 5])
    expect(calls).toEqual([
      { chunk: ['K1'], from: 0, to: 1 },
      { chunk: ['K2'], from: 0, to: 1 },
      { chunk: ['K1'], from: 2, to: 3 },
      { chunk: ['K2'], from: 2, to: 3 },
    ])
  })
})
