import { beforeEach, describe, expect, it, vi } from 'vitest'

import { getOrderQuantitiesByProjectNos } from './apiMaterialTransfers'

const inCalls: string[][] = []

vi.mock('./supabase', () => ({
  default: {
    from(table: string) {
      expect(table).toBe('sales_orders')
      let currentChunk: string[] = []
      const builder = {
        select() {
          return builder
        },
        in(column: string, values: string[]) {
          expect(column).toBe('project_no')
          currentChunk = values
          inCalls.push(values)
          return builder
        },
        abortSignal() {
          return builder
        },
        then(
          resolve: (value: {
            data: Array<{ project_no: string, order_quantity: number }>
            error: null
          }) => unknown,
        ) {
          return Promise.resolve({
            data: currentChunk.map((projectNo, index) => ({
              project_no: projectNo,
              order_quantity: index + 10,
            })),
            error: null,
          }).then(resolve)
        },
      }
      return builder
    },
  },
}))

describe('物料转移服务项目号分片查询', () => {
  beforeEach(() => {
    inCalls.length = 0
  })

  it('将超长 projectNos 去重并按 100 条分片查询 sales_orders，避免 URL 过长触发 400', async () => {
    const projectNos = [
      '',
      '  ',
      ...Array.from({ length: 245 }, (_, idx) => `PJ-${idx + 1}`),
      'PJ-1',
    ]

    const result = await getOrderQuantitiesByProjectNos(projectNos)

    expect(inCalls.map(chunk => chunk.length)).toEqual([100, 100, 45])
    expect(result.size).toBe(245)
    expect(result.get('PJ-1')).toBe(10)
    expect(result.get('PJ-245')).toBe(54)
  })
})
