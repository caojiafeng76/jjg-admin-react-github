import { beforeEach, describe, expect, it, vi } from 'vitest'
import { jintanKeys } from '../queryKeys'

import { useConfirmBom, useRevokeBom } from './useBom'
import {
  useCreateJintanPartsStockOut,
  useCreatePublicJintanPartsStockOut,
  useDeleteJintanPartsStockOut,
  useUpdateJintanPartsStockOutRemarks,
} from './useJintanPartsStockOut'

const mutationMock = vi.hoisted(() =>
  vi.fn(
    (options: { invalidateQueries: readonly (readonly string[])[] }) => options,
  ),
)
vi.mock('@/hooks/useMutationWithInvalidation', () => ({
  useMutationWithInvalidation: mutationMock,
}))

describe('配件出库缓存联动', () => {
  beforeEach(() => mutationMock.mockClear())

  it('新增、批量新增和删除后刷新出库列表、库存及月度报表', () => {
    useCreateJintanPartsStockOut()
    useConfirmBom()
    useRevokeBom()
    useDeleteJintanPartsStockOut()
    for (const [options] of mutationMock.mock.calls) {
      expect(options.invalidateQueries).toEqual([
        jintanKeys.partsStockOut.all,
        jintanKeys.partsInventory.all,
        jintanKeys.monthlyReport.all,
      ])
    }
  })

  it('修改备注只刷新出库列表', () => {
    useUpdateJintanPartsStockOutRemarks()
    expect(mutationMock.mock.calls[0][0].invalidateQueries).toEqual([
      jintanKeys.partsStockOut.all,
    ])
  })

  it('公开扫码新增不触发后台缓存失效', () => {
    useCreatePublicJintanPartsStockOut()
    expect(mutationMock.mock.calls[0][0].invalidateQueries ?? []).toEqual([])
  })
})
