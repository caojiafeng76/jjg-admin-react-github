import { useQuery } from '@tanstack/react-query'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { useMutationWithInvalidation } from '@/hooks/useMutationWithInvalidation'
import {
  getYoumaiProductDataOptions as getInventoryProductOptions,
  getYoumaiFinishedGoodsInventoryList,
} from '@/services/apiYoumaiFinishedGoodsInventory'
import {
  getYoumaiProductDataOptions as getStockInProductOptions,
  getYoumaiFinishedGoodsStockInList,
} from '@/services/apiYoumaiFinishedGoodsStockIn'
import {
  getYoumaiProductDataOptions as getStockOutProductOptions,
  getYoumaiFinishedGoodsStockOutList,
} from '@/services/apiYoumaiFinishedGoodsStockOut'
import { getYoumaiProductDataList } from '@/services/apiYoumaiProductData'
import {
  getYoumaiRawMaterialInventoryList,
  getYoumaiRawMaterialInventoryOptionById,
  getYoumaiRawMaterialInventoryOptions,
} from '@/services/apiYoumaiRawMaterialInventory'
import { getYoumaiRawMaterialStockInList } from '@/services/apiYoumaiRawMaterialStockIn'
import { getYoumaiRawMaterialStockOutList } from '@/services/apiYoumaiRawMaterialStockOut'

import {
  useYoumaiProductDataOptions as useInventoryProductOptions,
  useYoumaiFinishedGoodsInventoryList,
} from './FinishedGoodsInventory/useYoumaiFinishedGoodsInventory'
import {
  useYoumaiProductDataOptions as useStockInProductOptions,
  useYoumaiFinishedGoodsStockInList,
} from './FinishedGoodsStockIn/useYoumaiFinishedGoodsStockIn'
import {
  useYoumaiProductDataOptions as useStockOutProductOptions,
  useYoumaiFinishedGoodsStockOutList,
} from './FinishedGoodsStockOut/useYoumaiFinishedGoodsStockOut'
import {
  useCreateYoumaiProductData,
  useDeleteYoumaiProductData,
  useImportYoumaiProductData,
  useUpdateYoumaiProductData,
  useYoumaiProductDataList,
} from './ProductData/useYoumaiProductData'
import { youmaiKeys } from './queryKeys'
import {
  useCreateYoumaiRawMaterialInventory,
  useDeleteYoumaiRawMaterialInventory,
  useUpdateYoumaiRawMaterialInventory,
  useYoumaiRawMaterialInventoryList,
  useYoumaiRawMaterialInventoryOption,
} from './RawMaterialInventory/useYoumaiRawMaterialInventory'
import {
  useCreateYoumaiRawMaterialStockIn,
  useDeleteYoumaiRawMaterialStockIn,
  useYoumaiRawMaterialInventoryOptions,
  useYoumaiRawMaterialStockInList,
} from './RawMaterialStockIn/useYoumaiRawMaterialStockIn'
import {
  useCreateYoumaiRawMaterialStockOut,
  useDeleteYoumaiRawMaterialStockOut,
  useYoumaiRawMaterialInventoryOptionsForStockOut,
  useYoumaiRawMaterialStockOutList,
} from './RawMaterialStockOut/useYoumaiRawMaterialStockOut'

vi.mock('@tanstack/react-query', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tanstack/react-query')>()

  return {
    ...actual,
    useQuery: vi.fn(),
  }
})

vi.mock('@/hooks/useMutationWithInvalidation', () => ({
  useMutationWithInvalidation: vi.fn(),
}))

vi.mock('@/services/apiYoumaiProductData')
vi.mock('@/services/apiYoumaiRawMaterialInventory')
vi.mock('@/services/apiYoumaiFinishedGoodsInventory')
vi.mock('@/services/apiYoumaiFinishedGoodsStockIn')
vi.mock('@/services/apiYoumaiFinishedGoodsStockOut')
vi.mock('@/services/apiYoumaiRawMaterialStockIn')
vi.mock('@/services/apiYoumaiRawMaterialStockOut')

vi.mock('./queryKeys', () => {
  const normalizeFilters = (filters?: Record<string, string | undefined>) => {
    const out: Record<string, string> = {}
    if (!filters) {
      return out
    }
    for (const [key, value] of Object.entries(filters)) {
      const trimmed = value?.trim()
      if (trimmed) {
        out[key] = trimmed
      }
    }
    return out
  }

  const createKeys = (root: string, withStatus = false) => ({
    all: [`factory:${root}`] as const,
    list: ({
      page,
      pageSize,
      filters,
      status,
    }: {
      page: number
      pageSize: number
      filters?: Record<string, string | undefined>
      status?: string
    }) =>
      [
        `factory:${root}:list`,
        withStatus
          ? {
              page,
              pageSize,
              filters: normalizeFilters(filters),
              status: status ?? '',
            }
          : {
              page,
              pageSize,
              filters: normalizeFilters(filters),
            },
      ] as const,
    detail: (id: string) => [`factory:${root}:detail`, id] as const,
    options: (keyword?: string) =>
      [
        `factory:${root}:options`,
        { keyword: String(keyword ?? '').trim() },
      ] as const,
  })

  return {
    youmaiKeys: {
      productData: createKeys('product-data'),
      finishedGoodsInventory: createKeys('finished-goods-inventory'),
      finishedGoodsStockIn: createKeys('finished-goods-stock-in', true),
      finishedGoodsStockOut: createKeys('finished-goods-stock-out', true),
      rawMaterialInventory: createKeys('raw-material-inventory'),
      rawMaterialStockIn: createKeys('raw-material-stock-in'),
      rawMaterialStockOut: createKeys('raw-material-stock-out'),
    },
  }
})

const useQueryMock = vi.mocked(useQuery)
const useMutationMock = vi.mocked(useMutationWithInvalidation)

function queryKeyFromLastCall() {
  return useQueryMock.mock.calls.at(-1)?.[0].queryKey
}

async function runLastQuery(signal: AbortSignal) {
  const queryFn = useQueryMock.mock.calls.at(-1)?.[0].queryFn

  if (typeof queryFn !== 'function') {
    throw new TypeError('Expected the latest query to define a query function')
  }

  await queryFn({ signal } as never)
}

function invalidationKeysFromLastCall() {
  return useMutationMock.mock.calls.at(-1)?.[0].invalidateQueries
}

describe('Youmai hooks query-key integration', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('uses normalized factory keys and forwards AbortSignal for all 7 list hooks', async () => {
    const signal = new AbortController().signal

    useYoumaiProductDataList({
      page: 2,
      pageSize: 20,
      searchParams: { filters: { materialCode: '  A-01  ', remarks: '  ' } },
    })
    expect(queryKeyFromLastCall()).toEqual(
      youmaiKeys.productData.list({
        page: 2,
        pageSize: 20,
        filters: { materialCode: 'A-01' },
      }),
    )
    await runLastQuery(signal)
    expect(getYoumaiProductDataList).toHaveBeenLastCalledWith({
      page: 2,
      pageSize: 20,
      filters: { materialCode: '  A-01  ', remarks: '  ' },
      signal,
    })

    useYoumaiFinishedGoodsInventoryList({
      page: 1,
      pageSize: 10,
      searchParams: { filters: { materialName: ' 踏板 ' } },
    })
    expect(queryKeyFromLastCall()).toEqual(
      youmaiKeys.finishedGoodsInventory.list({
        page: 1,
        pageSize: 10,
        filters: { materialName: '踏板' },
      }),
    )
    await runLastQuery(signal)
    expect(getYoumaiFinishedGoodsInventoryList).toHaveBeenLastCalledWith({
      page: 1,
      pageSize: 10,
      filters: { materialName: ' 踏板 ' },
      signal,
    })

    useYoumaiFinishedGoodsStockInList({
      page: 1,
      pageSize: 10,
      searchParams: { filters: { model: ' M1 ' }, status: '待审核' },
    })
    expect(queryKeyFromLastCall()).toEqual(
      youmaiKeys.finishedGoodsStockIn.list({
        page: 1,
        pageSize: 10,
        filters: { model: 'M1' },
        status: '待审核',
      }),
    )
    await runLastQuery(signal)
    expect(getYoumaiFinishedGoodsStockInList).toHaveBeenLastCalledWith({
      page: 1,
      pageSize: 10,
      filters: { model: ' M1 ' },
      status: '待审核',
      signal,
    })

    useYoumaiFinishedGoodsStockOutList({
      page: 1,
      pageSize: 10,
      searchParams: {
        filters: { purchaseOrderNo: 'PO-1', contractNo: 'HT-2' },
        status: '已审核',
      },
    })
    expect(queryKeyFromLastCall()).toEqual(
      youmaiKeys.finishedGoodsStockOut.list({
        page: 1,
        pageSize: 10,
        filters: { purchaseOrderNo: 'PO-1', contractNo: 'HT-2' },
        status: '已审核',
      }),
    )
    await runLastQuery(signal)
    expect(getYoumaiFinishedGoodsStockOutList).toHaveBeenLastCalledWith({
      page: 1,
      pageSize: 10,
      filters: { purchaseOrderNo: 'PO-1', contractNo: 'HT-2' },
      status: '已审核',
      signal,
    })

    useYoumaiRawMaterialInventoryList({
      page: 3,
      pageSize: 50,
      searchParams: { filters: { model: '   ' } },
    })
    expect(queryKeyFromLastCall()).toEqual(
      youmaiKeys.rawMaterialInventory.list({
        page: 3,
        pageSize: 50,
        filters: {},
      }),
    )
    await runLastQuery(signal)
    expect(getYoumaiRawMaterialInventoryList).toHaveBeenLastCalledWith({
      page: 3,
      pageSize: 50,
      filters: { model: '   ' },
      signal,
    })

    useYoumaiRawMaterialStockInList({
      page: 1,
      pageSize: 10,
      searchParams: { filters: { specification: '50*50', remarks: '新进' } },
    })
    expect(queryKeyFromLastCall()).toEqual(
      youmaiKeys.rawMaterialStockIn.list({
        page: 1,
        pageSize: 10,
        filters: { specification: '50*50', remarks: '新进' },
      }),
    )
    await runLastQuery(signal)
    expect(getYoumaiRawMaterialStockInList).toHaveBeenLastCalledWith({
      page: 1,
      pageSize: 10,
      filters: { specification: '50*50', remarks: '新进' },
      signal,
    })

    useYoumaiRawMaterialStockOutList({
      page: 2,
      pageSize: 20,
      searchParams: { filters: { remarks: '领用' } },
    })
    expect(queryKeyFromLastCall()).toEqual(
      youmaiKeys.rawMaterialStockOut.list({
        page: 2,
        pageSize: 20,
        filters: { remarks: '领用' },
      }),
    )
    await runLastQuery(signal)
    expect(getYoumaiRawMaterialStockOutList).toHaveBeenLastCalledWith({
      page: 2,
      pageSize: 20,
      filters: { remarks: '领用' },
      signal,
    })
  })

  it('places every product and raw-material option query below its master-data root', () => {
    useInventoryProductOptions()
    expect(queryKeyFromLastCall()).toEqual(youmaiKeys.productData.options())

    useStockInProductOptions()
    expect(queryKeyFromLastCall()).toEqual(youmaiKeys.productData.options())

    useStockOutProductOptions()
    expect(queryKeyFromLastCall()).toEqual(youmaiKeys.productData.options())

    useYoumaiRawMaterialInventoryOptions()
    expect(queryKeyFromLastCall()).toEqual(
      youmaiKeys.rawMaterialInventory.options(),
    )

    useYoumaiRawMaterialInventoryOptionsForStockOut()
    expect(queryKeyFromLastCall()).toEqual(
      youmaiKeys.rawMaterialInventory.options(),
    )
  })

  it('keeps option keywords in sync with the query key and forwards cancellation', async () => {
    const signal = new AbortController().signal

    useInventoryProductOptions('  inventory  ')
    expect(queryKeyFromLastCall()).toEqual(
      youmaiKeys.productData.options('inventory'),
    )
    await runLastQuery(signal)
    expect(getInventoryProductOptions).toHaveBeenLastCalledWith(
      'inventory',
      signal,
    )

    useStockInProductOptions('  stock-in  ')
    expect(queryKeyFromLastCall()).toEqual(
      youmaiKeys.productData.options('stock-in'),
    )
    await runLastQuery(signal)
    expect(getStockInProductOptions).toHaveBeenLastCalledWith(
      'stock-in',
      signal,
    )

    useStockOutProductOptions('  stock-out  ')
    expect(queryKeyFromLastCall()).toEqual(
      youmaiKeys.productData.options('stock-out'),
    )
    await runLastQuery(signal)
    expect(getStockOutProductOptions).toHaveBeenLastCalledWith(
      'stock-out',
      signal,
    )

    useYoumaiRawMaterialInventoryOptions('  raw-in  ')
    expect(queryKeyFromLastCall()).toEqual(
      youmaiKeys.rawMaterialInventory.options('raw-in'),
    )
    await runLastQuery(signal)
    expect(getYoumaiRawMaterialInventoryOptions).toHaveBeenLastCalledWith(
      'raw-in',
      signal,
    )

    useYoumaiRawMaterialInventoryOptionsForStockOut('  raw-out  ')
    expect(queryKeyFromLastCall()).toEqual(
      youmaiKeys.rawMaterialInventory.options('raw-out'),
    )
    await runLastQuery(signal)
    expect(getYoumaiRawMaterialInventoryOptions).toHaveBeenLastCalledWith(
      'raw-out',
      signal,
    )
  })

  it('uses the raw-material detail key for an exact editable option', async () => {
    const signal = new AbortController().signal

    useYoumaiRawMaterialInventoryOption('raw-over-1000')

    expect(queryKeyFromLastCall()).toEqual(
      youmaiKeys.rawMaterialInventory.detail('raw-over-1000'),
    )
    expect(useQueryMock.mock.calls.at(-1)?.[0].enabled).toBe(true)
    await runLastQuery(signal)
    expect(
      getYoumaiRawMaterialInventoryOptionById,
    ).toHaveBeenLastCalledWith('raw-over-1000', signal)

    useYoumaiRawMaterialInventoryOption()
    expect(useQueryMock.mock.calls.at(-1)?.[0].enabled).toBe(false)
  })

  it('invalidates the product-data root after every product-data mutation', () => {
    useCreateYoumaiProductData()
    expect(invalidationKeysFromLastCall()).toEqual([youmaiKeys.productData.all])

    useUpdateYoumaiProductData()
    expect(invalidationKeysFromLastCall()).toEqual([youmaiKeys.productData.all])

    useImportYoumaiProductData()
    expect(invalidationKeysFromLastCall()).toEqual([youmaiKeys.productData.all])

    useDeleteYoumaiProductData()
    expect(invalidationKeysFromLastCall()).toEqual([youmaiKeys.productData.all])
  })

  it('invalidates the raw-material root after master-data and stock mutations', () => {
    useCreateYoumaiRawMaterialInventory()
    expect(invalidationKeysFromLastCall()).toEqual([
      youmaiKeys.rawMaterialInventory.all,
    ])

    useUpdateYoumaiRawMaterialInventory()
    expect(invalidationKeysFromLastCall()).toEqual([
      youmaiKeys.rawMaterialInventory.all,
    ])

    useDeleteYoumaiRawMaterialInventory()
    expect(invalidationKeysFromLastCall()).toEqual([
      youmaiKeys.rawMaterialInventory.all,
    ])

    useCreateYoumaiRawMaterialStockIn()
    expect(invalidationKeysFromLastCall()).toContainEqual(
      youmaiKeys.rawMaterialInventory.all,
    )

    useDeleteYoumaiRawMaterialStockIn()
    expect(invalidationKeysFromLastCall()).toContainEqual(
      youmaiKeys.rawMaterialInventory.all,
    )

    useCreateYoumaiRawMaterialStockOut()
    expect(invalidationKeysFromLastCall()).toContainEqual(
      youmaiKeys.rawMaterialInventory.all,
    )

    useDeleteYoumaiRawMaterialStockOut()
    expect(invalidationKeysFromLastCall()).toContainEqual(
      youmaiKeys.rawMaterialInventory.all,
    )
  })
})
