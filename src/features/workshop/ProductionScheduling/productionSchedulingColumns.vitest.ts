import type { ProductionSchedulingOrder } from '@/services/apiProductionScheduling'
import { describe, expect, it, vi } from 'vitest'
import { makeOrderColumns } from './productionSchedulingColumns'

describe('makeOrderColumns', () => {
  it('excludes 订单编号, places 序号 first with continuous page numbering, followed by 订单日期 and 项目号', () => {
    const columns = makeOrderColumns({ onEdit: vi.fn(), page: 2, pageSize: 20 })
    const titles = columns.map(column => column.title)
    const keys = columns.map(column => column.key)

    expect(titles).not.toContain('订单编号')
    expect(keys).not.toContain('order_code')
    expect(titles.slice(0, 3)).toEqual(['序号', '订单日期', '项目号'])

    const indexColumn = columns[0]
    expect(indexColumn.fixed).toBe('left')
    expect(indexColumn.align).toBe('center')
    expect(indexColumn.render?.(undefined, {} as ProductionSchedulingOrder, 0)).toBe(21)
    expect(indexColumn.render?.(undefined, {} as ProductionSchedulingOrder, 4)).toBe(25)
  })
})
