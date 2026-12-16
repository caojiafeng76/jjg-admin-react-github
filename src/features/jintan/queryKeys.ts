import type { JintanItemType } from '@/services/jintanItemType'
import type { JintanPartCategory } from '@/services/jintanPartCategory'
import type { JintanSearchFilters } from '@/services/jintanSearchFields'
import type { TableView } from '@/services/jintanTable'
import { normalizeJintanSearchFilters } from '@/services/jintanSearchFields'

export interface JintanPartsListKeyParams {
  page: number
  pageSize: number
  view?: TableView
  filters?: JintanSearchFilters
  partCategory?: JintanPartCategory
  itemType?: JintanItemType
}

export interface JintanPartsInventoryListKeyParams {
  page: number
  pageSize: number
  view?: TableView
  filters?: JintanSearchFilters
  status?: string
  partCategory?: JintanPartCategory
  itemType?: JintanItemType
}

export interface JintanPartsStockInListKeyParams {
  page: number
  pageSize: number
  view?: TableView
  filters?: JintanSearchFilters
  partCategory?: JintanPartCategory
  itemType?: JintanItemType
}

export interface JintanPartsStockOutListKeyParams {
  page: number
  pageSize: number
  view?: TableView
  filters?: JintanSearchFilters
  partCategory?: JintanPartCategory
  itemType?: JintanItemType
}

export interface JintanProfilesListKeyParams {
  page: number
  pageSize: number
  view?: TableView
  filters?: JintanSearchFilters
  itemType?: JintanItemType
}

export interface JintanProfilesInventoryListKeyParams {
  page: number
  pageSize: number
  view?: TableView
  filters?: JintanSearchFilters
  itemType?: JintanItemType
}

export interface JintanProfilesStockInListKeyParams {
  page: number
  pageSize: number
  view?: TableView
  filters?: JintanSearchFilters
  itemType?: JintanItemType
}

export interface JintanProfilesStockOutListKeyParams {
  page: number
  pageSize: number
  view?: TableView
  filters?: JintanSearchFilters
  itemType?: JintanItemType
}

export interface JintanMaterialsListKeyParams {
  page: number
  pageSize: number
  view?: TableView
  filters?: JintanSearchFilters
  itemType?: JintanItemType
}

export interface JintanMaterialsInventoryListKeyParams {
  page: number
  pageSize: number
  view?: TableView
  filters?: JintanSearchFilters
  itemType?: JintanItemType
}

export interface JintanMaterialsStockInListKeyParams {
  page: number
  pageSize: number
  view?: TableView
  filters?: JintanSearchFilters
  itemType?: JintanItemType
}

export interface JintanMaterialsStockOutListKeyParams {
  page: number
  pageSize: number
  view?: TableView
  filters?: JintanSearchFilters
  itemType?: JintanItemType
}

export interface JintanStockByInventoryKeyParams {
  inventoryId: string
  page: number
  pageSize: number
  view?: TableView
}

export interface JintanStockByDataKeyParams {
  dataId: string
  page: number
  pageSize: number
  view?: TableView
}

function normalizeKeyword(keyword?: string): string {
  return keyword?.trim() ?? ''
}

const PARTS_DATA_ROOT = 'jintan-parts-data'
const PARTS_INVENTORY_ROOT = 'jintan-parts-inventory'
const PARTS_STOCK_IN_ROOT = 'jintan-parts-stock-in'
const PARTS_STOCK_OUT_ROOT = 'jintan-parts-stock-out'

const PROFILES_DATA_ROOT = 'jintan-profiles-data'
const PROFILES_INVENTORY_ROOT = 'jintan-profiles-inventory'
const PROFILES_STOCK_IN_ROOT = 'jintan-profiles-stock-in'
const PROFILES_STOCK_OUT_ROOT = 'jintan-profiles-stock-out'

const MATERIALS_DATA_ROOT = 'jintan-materials-data'
const MATERIALS_INVENTORY_ROOT = 'jintan-materials-inventory'
const MATERIALS_STOCK_IN_ROOT = 'jintan-materials-stock-in'
const MATERIALS_STOCK_OUT_ROOT = 'jintan-materials-stock-out'

const MONTHLY_REPORT_ROOT = 'jintan-monthly-report'

export const jintanKeys = {
  partsData: {
    all: [PARTS_DATA_ROOT] as const,
    list: (params: JintanPartsListKeyParams) =>
      [
        PARTS_DATA_ROOT,
        'list',
        {
          page: params.page,
          pageSize: params.pageSize,
          view: params.view,
          filters: normalizeJintanSearchFilters(params.filters),
          partCategory: params.partCategory ?? '',
          itemType: params.itemType ?? '',
        },
      ] as const,
  },
  partsInventory: {
    all: [PARTS_INVENTORY_ROOT] as const,
    detail: (dataId: string) =>
      [PARTS_INVENTORY_ROOT, 'detail', dataId] as const,
    options: (keyword?: string) =>
      [PARTS_INVENTORY_ROOT, 'options', normalizeKeyword(keyword)] as const,
    allOptions: () => [PARTS_INVENTORY_ROOT, 'all-options'] as const,
    publicOptions: (keyword?: string) =>
      [
        PARTS_INVENTORY_ROOT,
        'public-options',
        normalizeKeyword(keyword),
      ] as const,
    list: (params: JintanPartsInventoryListKeyParams) =>
      [
        PARTS_INVENTORY_ROOT,
        'list',
        {
          page: params.page,
          pageSize: params.pageSize,
          view: params.view,
          filters: normalizeJintanSearchFilters(params.filters),
          status: params.status ?? '',
          partCategory: params.partCategory ?? '',
          itemType: params.itemType ?? '',
        },
      ] as const,
    summary: (
      filters?: JintanSearchFilters,
      itemType?: JintanItemType,
      partCategory?: JintanPartCategory,
      columnFilters?: TableView['filters'],
    ) =>
      [
        PARTS_INVENTORY_ROOT,
        'summary',
        columnFilters,
        normalizeJintanSearchFilters(filters),
        partCategory ?? '',
        itemType ?? '',
      ] as const,
    adjustments: (params: JintanStockByInventoryKeyParams) =>
      [
        PARTS_INVENTORY_ROOT,
        'adjustments',
        {
          inventoryId: params.inventoryId,
          page: params.page,
          pageSize: params.pageSize,
          view: params.view,
        },
      ] as const,
  },
  partsStockIn: {
    all: [PARTS_STOCK_IN_ROOT] as const,
    byInventory: (params: JintanStockByInventoryKeyParams) =>
      [
        PARTS_STOCK_IN_ROOT,
        'by-inventory',
        {
          inventoryId: params.inventoryId,
          page: params.page,
          pageSize: params.pageSize,
          view: params.view,
        },
      ] as const,
    byData: (params: JintanStockByDataKeyParams) =>
      [
        PARTS_STOCK_IN_ROOT,
        'by-data',
        {
          dataId: params.dataId,
          page: params.page,
          pageSize: params.pageSize,
          view: params.view,
        },
      ] as const,
    list: (params: JintanPartsStockInListKeyParams) =>
      [
        PARTS_STOCK_IN_ROOT,
        'list',
        {
          page: params.page,
          pageSize: params.pageSize,
          view: params.view,
          filters: normalizeJintanSearchFilters(params.filters),
          partCategory: params.partCategory ?? '',
          itemType: params.itemType ?? '',
        },
      ] as const,
  },
  partsStockOut: {
    all: [PARTS_STOCK_OUT_ROOT] as const,
    byInventory: (params: JintanStockByInventoryKeyParams) =>
      [
        PARTS_STOCK_OUT_ROOT,
        'by-inventory',
        {
          inventoryId: params.inventoryId,
          page: params.page,
          pageSize: params.pageSize,
          view: params.view,
        },
      ] as const,
    byData: (params: JintanStockByDataKeyParams) =>
      [
        PARTS_STOCK_OUT_ROOT,
        'by-data',
        {
          dataId: params.dataId,
          page: params.page,
          pageSize: params.pageSize,
          view: params.view,
        },
      ] as const,
    list: (params: JintanPartsStockOutListKeyParams) =>
      [
        PARTS_STOCK_OUT_ROOT,
        'list',
        {
          ...params,
          filters: normalizeJintanSearchFilters(params.filters),
          partCategory: params.partCategory ?? '',
          itemType: params.itemType ?? '',
        },
      ] as const,
  },
  profilesData: {
    all: [PROFILES_DATA_ROOT] as const,
    list: (params: JintanProfilesListKeyParams) =>
      [
        PROFILES_DATA_ROOT,
        'list',
        {
          page: params.page,
          pageSize: params.pageSize,
          view: params.view,
          filters: normalizeJintanSearchFilters(params.filters),
          itemType: params.itemType ?? '',
        },
      ] as const,
  },
  profilesInventory: {
    all: [PROFILES_INVENTORY_ROOT] as const,
    detail: (dataId: string) =>
      [PROFILES_INVENTORY_ROOT, 'detail', dataId] as const,
    options: (keyword?: string) =>
      [PROFILES_INVENTORY_ROOT, 'options', normalizeKeyword(keyword)] as const,
    list: (params: JintanProfilesInventoryListKeyParams) =>
      [
        PROFILES_INVENTORY_ROOT,
        'list',
        {
          page: params.page,
          pageSize: params.pageSize,
          view: params.view,
          filters: normalizeJintanSearchFilters(params.filters),
          itemType: params.itemType ?? '',
        },
      ] as const,
    adjustments: (params: JintanStockByInventoryKeyParams) =>
      [
        PROFILES_INVENTORY_ROOT,
        'adjustments',
        {
          inventoryId: params.inventoryId,
          page: params.page,
          pageSize: params.pageSize,
          view: params.view,
        },
      ] as const,
  },
  profilesStockIn: {
    all: [PROFILES_STOCK_IN_ROOT] as const,
    byInventory: (params: JintanStockByInventoryKeyParams) =>
      [
        PROFILES_STOCK_IN_ROOT,
        'by-inventory',
        {
          inventoryId: params.inventoryId,
          page: params.page,
          pageSize: params.pageSize,
          view: params.view,
        },
      ] as const,
    byData: (params: JintanStockByDataKeyParams) =>
      [
        PROFILES_STOCK_IN_ROOT,
        'by-data',
        {
          dataId: params.dataId,
          page: params.page,
          pageSize: params.pageSize,
          view: params.view,
        },
      ] as const,
    list: (params: JintanProfilesStockInListKeyParams) =>
      [
        PROFILES_STOCK_IN_ROOT,
        'list',
        {
          page: params.page,
          pageSize: params.pageSize,
          view: params.view,
          filters: normalizeJintanSearchFilters(params.filters),
          itemType: params.itemType ?? '',
        },
      ] as const,
  },
  profilesStockOut: {
    all: [PROFILES_STOCK_OUT_ROOT] as const,
    byInventory: (params: JintanStockByInventoryKeyParams) =>
      [
        PROFILES_STOCK_OUT_ROOT,
        'by-inventory',
        {
          inventoryId: params.inventoryId,
          page: params.page,
          pageSize: params.pageSize,
          view: params.view,
        },
      ] as const,
    byData: (params: JintanStockByDataKeyParams) =>
      [
        PROFILES_STOCK_OUT_ROOT,
        'by-data',
        {
          dataId: params.dataId,
          page: params.page,
          pageSize: params.pageSize,
          view: params.view,
        },
      ] as const,
    list: (params: JintanProfilesStockOutListKeyParams) =>
      [
        PROFILES_STOCK_OUT_ROOT,
        'list',
        {
          ...params,
          filters: normalizeJintanSearchFilters(params.filters),
          itemType: params.itemType ?? '',
        },
      ] as const,
  },
  materialsData: {
    all: [MATERIALS_DATA_ROOT] as const,
    list: (params: JintanMaterialsListKeyParams) =>
      [
        MATERIALS_DATA_ROOT,
        'list',
        {
          page: params.page,
          pageSize: params.pageSize,
          view: params.view,
          filters: normalizeJintanSearchFilters(params.filters),
          itemType: params.itemType ?? '',
        },
      ] as const,
  },
  materialsInventory: {
    all: [MATERIALS_INVENTORY_ROOT] as const,
    detail: (dataId: string) =>
      [MATERIALS_INVENTORY_ROOT, 'detail', dataId] as const,
    options: (keyword?: string) =>
      [MATERIALS_INVENTORY_ROOT, 'options', normalizeKeyword(keyword)] as const,
    list: (params: JintanMaterialsInventoryListKeyParams) =>
      [
        MATERIALS_INVENTORY_ROOT,
        'list',
        {
          page: params.page,
          pageSize: params.pageSize,
          view: params.view,
          filters: normalizeJintanSearchFilters(params.filters),
          itemType: params.itemType ?? '',
        },
      ] as const,
    adjustments: (params: JintanStockByInventoryKeyParams) =>
      [
        MATERIALS_INVENTORY_ROOT,
        'adjustments',
        {
          inventoryId: params.inventoryId,
          page: params.page,
          pageSize: params.pageSize,
          view: params.view,
        },
      ] as const,
  },
  materialsStockIn: {
    all: [MATERIALS_STOCK_IN_ROOT] as const,
    byInventory: (params: JintanStockByInventoryKeyParams) =>
      [
        MATERIALS_STOCK_IN_ROOT,
        'by-inventory',
        {
          inventoryId: params.inventoryId,
          page: params.page,
          pageSize: params.pageSize,
          view: params.view,
        },
      ] as const,
    byData: (params: JintanStockByDataKeyParams) =>
      [
        MATERIALS_STOCK_IN_ROOT,
        'by-data',
        {
          dataId: params.dataId,
          page: params.page,
          pageSize: params.pageSize,
          view: params.view,
        },
      ] as const,
    list: (params: JintanMaterialsStockInListKeyParams) =>
      [
        MATERIALS_STOCK_IN_ROOT,
        'list',
        {
          page: params.page,
          pageSize: params.pageSize,
          view: params.view,
          filters: normalizeJintanSearchFilters(params.filters),
          itemType: params.itemType ?? '',
        },
      ] as const,
  },
  materialsStockOut: {
    all: [MATERIALS_STOCK_OUT_ROOT] as const,
    byInventory: (params: JintanStockByInventoryKeyParams) =>
      [
        MATERIALS_STOCK_OUT_ROOT,
        'by-inventory',
        {
          inventoryId: params.inventoryId,
          page: params.page,
          pageSize: params.pageSize,
          view: params.view,
        },
      ] as const,
    byData: (params: JintanStockByDataKeyParams) =>
      [
        MATERIALS_STOCK_OUT_ROOT,
        'by-data',
        {
          dataId: params.dataId,
          page: params.page,
          pageSize: params.pageSize,
          view: params.view,
        },
      ] as const,
    list: (params: JintanMaterialsStockOutListKeyParams) =>
      [
        MATERIALS_STOCK_OUT_ROOT,
        'list',
        {
          ...params,
          filters: normalizeJintanSearchFilters(params.filters),
          itemType: params.itemType ?? '',
        },
      ] as const,
  },
  monthlyReport: {
    all: [MONTHLY_REPORT_ROOT] as const,
    detail: (month: string) => [MONTHLY_REPORT_ROOT, 'detail', month] as const,
  },
} as const
