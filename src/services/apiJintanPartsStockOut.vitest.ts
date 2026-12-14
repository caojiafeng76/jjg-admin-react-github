import { beforeEach, describe, expect, it, vi } from 'vitest'
import { checkBom, confirmBom, getBomDetail, getBomHistory, revokeBom } from './apiJintanBom'

import {
  createJintanPartsStockOut,
  deleteJintanPartsStockOut,
  updateJintanPartsStockOutRemarks,
} from './apiJintanPartsStockOut'

const calls: Array<{ table: string, operation: string, payload?: unknown }> = []

vi.mock('./supabase', () => ({
  default: {
    rpc: vi.fn(),
    from(table: string) {
      const query = {
        insert(payload: unknown) {
          calls.push({ table, operation: 'insert', payload })
          return Promise.resolve({ error: null })
        },
        update(payload: unknown) {
          calls.push({ table, operation: 'update', payload })
          return query
        },
        delete() {
          calls.push({ table, operation: 'delete' })
          return query
        },
        eq() {
          return query
        },
        select() {
          return query
        },
        single() {
          return Promise.resolve({ error: null, data: { id: 'record-1' } })
        },
      }
      return query
    },
  },
}))

describe('金檀木业配件出库服务', () => {
  beforeEach(() => {
    calls.length = 0
  })

  it.each([0, -1, 1.5, Number.NaN])('拒绝无效出库数量 %s', async (quantity) => {
    await expect(
      createJintanPartsStockOut({
        inventory_id: 'inventory-1',
        quantity,
        remarks: '',
      }),
    ).rejects.toThrow('出库数量必须为正整数')
    expect(calls).toHaveLength(0)
  })

  it('只写入出库流水，库存由数据库事务联动', async () => {
    await createJintanPartsStockOut({
      inventory_id: 'inventory-1',
      quantity: 4,
      remarks: ' 到货 ',
    })
    expect(calls).toEqual([
      {
        table: 'jintan_parts_stock_out',
        operation: 'insert',
        payload: {
          inventory_id: 'inventory-1',
          quantity: 4,
          remarks: '到货',
        },
      },
    ])
  })

  it('编辑仅提交备注，删除仅删除流水', async () => {
    await updateJintanPartsStockOutRemarks({
      id: 'record-1',
      remarks: ' 修正 ',
    })
    await deleteJintanPartsStockOut('record-1')
    expect(calls).toEqual([
      {
        table: 'jintan_parts_stock_out',
        operation: 'update',
        payload: { remarks: '修正' },
      },
      { table: 'jintan_parts_stock_out', operation: 'delete' },
    ])
  })

  it('清单预检、提交、追溯和撤销均经受保护的 RPC', async () => {
    const { default: client } = await import('./supabase')
    const rpc = vi.mocked(client.rpc)
    const send = (data: unknown) => {
      const response = Promise.resolve({ data, error: null })
      rpc.mockReturnValueOnce(Object.assign(response, { abortSignal: () => response }) as unknown as ReturnType<typeof rpc>)
    }
    const signal = new AbortController().signal
    const batch = { id: 'id', filename: 'a.xlsx', total: 4 }
    send({ orders: [], rules: {} })
    await checkBom(['1-2'], ['key'])
    await expect(confirmBom({ filename: 'a.xlsx', lines: [] })).rejects.toThrow('无有效')
    send(batch)
    await confirmBom({ filename: 'a.xlsx', lines: [{ item: { partName: '螺钉', quantity: 4, orderNo: '1-2', sheetName: 'a', sheetCategory: '220U', rowNumber: 5, fastenerCategory: 'screw', specification: 'M5', colorText: '', material: '', remarks: '' }, inventoryId: 'a', key: 'key', version: null, target: ['220U', 'A', '螺钉', 'M5', '', ''], remember: true }] })
    send([batch])
    await getBomHistory(0, signal)
    send({ ...batch, lines: [] })
    await getBomDetail('id', signal)
    send(batch)
    await revokeBom({ id: 'id', reason: '更正' })
    expect(rpc.mock.calls.map(c => (c[1] as { op?: string }).op)).toEqual(['preview', 'confirm', 'history', 'detail', 'revoke'])
    expect(calls).toHaveLength(0)
  })
})
