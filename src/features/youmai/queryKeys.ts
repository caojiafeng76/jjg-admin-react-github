import type {
  YoumaiAuditStatus,
  YoumaiSearchFilters,
} from '@/services/youmaiSearchFields'
import { normalizeYoumaiSearchFilters } from '@/services/youmaiSearchFields'

type QueryId = number | string

export interface YoumaiListKeyParams {
  page: number
  pageSize: number
  filters?: YoumaiSearchFilters
}

export interface YoumaiAuditedListKeyParams extends YoumaiListKeyParams {
  status?: YoumaiAuditStatus
}

export interface YoumaiByProductKeyParams {
  productDataId: string
  page: number
  pageSize: number
}

function normalizeKeyword(keyword?: string): string {
  return keyword?.trim() ?? ''
}

function createMasterDataKeys<const TRoot extends string>(root: TRoot) {
  const all = [root] as const

  return {
    all,
    lists: () => [...all, 'list'] as const,
    list: (params: YoumaiListKeyParams) =>
      [
        ...all,
        'list',
        {
          page: params.page,
          pageSize: params.pageSize,
          filters: normalizeYoumaiSearchFilters(params.filters),
        },
      ] as const,
    details: () => [...all, 'detail'] as const,
    detail: (id: QueryId) => [...all, 'detail', String(id)] as const,
    options: (keyword?: string) =>
      [...all, 'options', { keyword: normalizeKeyword(keyword) }] as const,
  } as const
}

function createRawMaterialMovementKeys<const TRoot extends string>(root: TRoot) {
  const all = [root] as const

  return {
    all,
    lists: () => [...all, 'list'] as const,
    list: (params: YoumaiListKeyParams) =>
      [
        ...all,
        'list',
        {
          page: params.page,
          pageSize: params.pageSize,
          filters: normalizeYoumaiSearchFilters(params.filters),
        },
      ] as const,
  } as const
}

function createFinishedGoodsMovementKeys<const TRoot extends string>(
  root: TRoot,
) {
  const all = [root] as const

  return {
    all,
    lists: () => [...all, 'list'] as const,
    list: (params: YoumaiAuditedListKeyParams) =>
      [
        ...all,
        'list',
        {
          page: params.page,
          pageSize: params.pageSize,
          filters: normalizeYoumaiSearchFilters(params.filters),
          status: params.status ?? '',
        },
      ] as const,
    byProduct: (params: YoumaiByProductKeyParams) =>
      [
        ...all,
        'by-product',
        {
          productDataId: params.productDataId,
          page: params.page,
          pageSize: params.pageSize,
        },
      ] as const,
  } as const
}

const FINISHED_GOODS_INVENTORY_ROOT = 'youmai-finished-goods-inventory'
const FINISHED_GOODS_STOCK_IN_ROOT = 'youmai-finished-goods-stock-in'
const FINISHED_GOODS_STOCK_OUT_ROOT = 'youmai-finished-goods-stock-out'
const RAW_MATERIAL_STOCK_IN_ROOT = 'youmai-raw-material-stock-in'
const RAW_MATERIAL_STOCK_OUT_ROOT = 'youmai-raw-material-stock-out'

export const youmaiKeys = {
  productData: createMasterDataKeys('youmai-product-data'),
  rawMaterialInventory: createMasterDataKeys('youmai-raw-material-inventory'),
  rawMaterialStockIn: createRawMaterialMovementKeys(RAW_MATERIAL_STOCK_IN_ROOT),
  rawMaterialStockOut: createRawMaterialMovementKeys(
    RAW_MATERIAL_STOCK_OUT_ROOT,
  ),
  finishedGoodsInventory: {
    all: [FINISHED_GOODS_INVENTORY_ROOT] as const,
    lists: () => [FINISHED_GOODS_INVENTORY_ROOT, 'list'] as const,
    list: (params: YoumaiListKeyParams) =>
      [
        FINISHED_GOODS_INVENTORY_ROOT,
        'list',
        {
          page: params.page,
          pageSize: params.pageSize,
          filters: normalizeYoumaiSearchFilters(params.filters),
        },
      ] as const,
    detail: (productDataId: string) =>
      [FINISHED_GOODS_INVENTORY_ROOT, 'detail', productDataId] as const,
    adjustments: (params: YoumaiByProductKeyParams) =>
      [
        FINISHED_GOODS_INVENTORY_ROOT,
        'adjustments',
        {
          productDataId: params.productDataId,
          page: params.page,
          pageSize: params.pageSize,
        },
      ] as const,
  },
  finishedGoodsStockIn: createFinishedGoodsMovementKeys(
    FINISHED_GOODS_STOCK_IN_ROOT,
  ),
  finishedGoodsStockOut: createFinishedGoodsMovementKeys(
    FINISHED_GOODS_STOCK_OUT_ROOT,
  ),
} as const
