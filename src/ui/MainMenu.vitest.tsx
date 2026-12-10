import type { MenuProps } from 'antd'
import { describe, expect, it, vi } from 'vitest'

import { preloadRouteByKey, registerRoutePreloader } from '@/routes/routePreloaders'
import {
  allMenuItems,
  ANCESTOR_KEYS_MAP,
  filterMenuByPermissions,
  findAncestorMenuKeys,
} from './mainMenuItems'

type AntdMenuItem = Required<MenuProps>['items'][number]

interface MenuNode {
  key?: string
  children?: MenuNode[]
}

const JINTAN_PERMISSION_KEYS = [
  'nav:jintan',
  'page:jintan-parts-data',
  'page:jintan-parts-inventory',
  'page:jintan-parts-stock-in',
  'page:jintan-parts-stock-out',
  'page:jintan-profiles-data',
  'page:jintan-profiles-inventory',
  'page:jintan-profiles-stock-in',
  'page:jintan-profiles-stock-out',
  'page:jintan-materials-data',
  'page:jintan-materials-inventory',
  'page:jintan-materials-stock-in',
  'page:jintan-materials-stock-out',
]

function makeCan(grantedKeys: string[]) {
  const granted = new Set(grantedKeys)
  return (key: string) => granted.has(key)
}

/** 把 antd Menu items 转成只含 key/children 的纯结构，便于断言 */
function toMenuTree(items: AntdMenuItem[]): MenuNode[] {
  return items.map((item) => {
    if (!item || typeof item !== 'object')
      return {}
    const node = item as {
      key?: string | number
      children?: AntdMenuItem[]
    }
    return {
      key: node.key === undefined ? undefined : String(node.key),
      children: node.children ? toMenuTree(node.children) : undefined,
    }
  })
}

function filterWith(keys: string[]) {
  return toMenuTree(filterMenuByPermissions(allMenuItems, makeCan(keys), false))
}

function findJintan(keys: string[]) {
  return filterWith(keys).find(node => node.key === 'jintan')
}

describe('金檀木业菜单分组', () => {
  it('全量授权时按 配件/型材/素材 三个分组展示 12 个页面', () => {
    const jintan = findJintan(JINTAN_PERMISSION_KEYS)

    expect(jintan?.children?.map(group => group.key)).toEqual([
      'jintan-parts',
      'jintan-profiles',
      'jintan-materials',
    ])
    expect(jintan?.children?.map(group => group.children?.length)).toEqual([
      4,
      4,
      4,
    ])
  })

  it('仅授予素材页面权限时只显示素材分组', () => {
    const jintan = findJintan(['nav:jintan', 'page:jintan-materials-data'])

    expect(jintan?.children?.map(group => group.key)).toEqual([
      'jintan-materials',
    ])
    expect(jintan?.children?.[0]?.children?.map(leaf => leaf.key)).toEqual([
      'jintan-materials-data',
    ])
  })

  it('无金檀木业页面权限时整个分组隐藏', () => {
    expect(findJintan(['page:dashboard'])).toBeUndefined()
  })

  it('缺失 nav:jintan 时整个分组隐藏', () => {
    expect(findJintan(['page:jintan-parts-data'])).toBeUndefined()
  })
})

describe('西尼材料库存菜单', () => {
  function findSyneyMaterials(keys: string[]) {
    return filterWith(keys).find(node => node.key === 'syney-materials')
  }

  it('全量授权时按 资料/入库/出库/库存/月报 顺序展示', () => {
    const group = findSyneyMaterials([
      'nav:syney-materials',
      'page:syney-materials-data',
      'page:syney-materials-stock-in',
      'page:syney-materials-stock-out',
      'page:syney-materials-inventory',
      'page:syney-materials-monthly-report',
    ])

    expect(group?.children?.map(leaf => leaf.key)).toEqual([
      'syney-materials-data',
      'syney-materials-stock-in',
      'syney-materials-stock-out',
      'syney-materials-inventory',
      'syney-materials-monthly-report',
    ])
  })

  it('只显示有权限的页面，缺 nav 权限时整组隐藏', () => {
    expect(
      findSyneyMaterials(['nav:syney-materials', 'page:syney-materials-stock-out'])
        ?.children
        ?.map(leaf => leaf.key),
    ).toEqual(['syney-materials-stock-out'])
    expect(findSyneyMaterials(['page:syney-materials-data'])).toBeUndefined()
  })
})

describe('车间杂项材料库存菜单', () => {
  function findWorkshopMiscMaterials(keys: string[]) {
    return filterWith(keys).find(node => node.key === 'workshop-misc-materials')
  }

  it('全量授权时按 资料/入库/出库/库存/月报 顺序展示', () => {
    const group = findWorkshopMiscMaterials([
      'nav:workshop-misc-materials',
      'page:workshop-misc-materials-data',
      'page:workshop-misc-materials-stock-in',
      'page:workshop-misc-materials-stock-out',
      'page:workshop-misc-materials-inventory',
      'page:workshop-misc-materials-monthly-report',
    ])

    expect(group?.children?.map(leaf => leaf.key)).toEqual([
      'workshop-misc-materials-data',
      'workshop-misc-materials-stock-in',
      'workshop-misc-materials-stock-out',
      'workshop-misc-materials-inventory',
      'workshop-misc-materials-monthly-report',
    ])
  })

  it('只显示有权限的页面，缺 nav 权限时整组隐藏', () => {
    expect(
      findWorkshopMiscMaterials([
        'nav:workshop-misc-materials',
        'page:workshop-misc-materials-inventory',
      ])
        ?.children
        ?.map(leaf => leaf.key),
    ).toEqual(['workshop-misc-materials-inventory'])
    expect(
      findWorkshopMiscMaterials(['page:workshop-misc-materials-data']),
    ).toBeUndefined()
  })
})

describe('findAncestorMenuKeys', () => {
  it('三级菜单叶子返回完整祖先链', () => {
    const items = filterMenuByPermissions(
      allMenuItems,
      makeCan(['nav:jintan', 'page:jintan-parts-data']),
      false,
    )

    expect(findAncestorMenuKeys('jintan-parts-data', items)).toEqual([
      'jintan',
      'jintan-parts',
    ])
  })

  it('素材分组叶子返回素材祖先链', () => {
    const items = filterMenuByPermissions(
      allMenuItems,
      makeCan(['nav:jintan', 'page:jintan-materials-stock-out']),
      false,
    )

    expect(findAncestorMenuKeys('jintan-materials-stock-out', items)).toEqual([
      'jintan',
      'jintan-materials',
    ])
  })

  it('顶层叶子与未知 key 返回空数组', () => {
    const items = filterMenuByPermissions(
      allMenuItems,
      makeCan(['page:dashboard', 'nav:jintan', 'page:jintan-parts-data']),
      false,
    )

    expect(findAncestorMenuKeys('dashboard', items)).toEqual([])
    expect(findAncestorMenuKeys('not-exist', items)).toEqual([])
    expect(ANCESTOR_KEYS_MAP.get('jintan-parts-data')).toEqual([
      'jintan',
      'jintan-parts',
    ])
  })

  it('filterMenuByPermissions 对无权限父分组短路，不再递归检测子项权限', () => {
    const queriedKeys: string[] = []
    const can = (key: string) => {
      queriedKeys.push(key)
      return key === 'page:syney-po-list'
    }

    const items = filterMenuByPermissions(allMenuItems, can, false)
    expect(items.find(node => node?.key === 'syney')).toBeUndefined()
    expect(queriedKeys).toContain('nav:syney')
    expect(queriedKeys).not.toContain('page:syney-po-list')
  })
})

describe('菜单悬停路由预加载', () => {
  it('叶子菜单项携带 onMouseEnter 并在悬停时触发对应路由 preloader', async () => {
    const preload = vi.fn().mockResolvedValue(undefined)
    registerRoutePreloader('jintan-parts-data', preload)

    const items = filterMenuByPermissions(
      allMenuItems,
      makeCan(['nav:jintan', 'page:jintan-parts-data']),
      false,
    )
    const jintan = items.find(node => node?.key === 'jintan') as {
      children?: Array<{
        key?: string
        children?: Array<{
          key?: string
          onMouseEnter?: (info: { key: string, domEvent: unknown }) => void
        }>
      }>
    } | undefined
    const leaf = jintan?.children?.[0]?.children?.[0]

    expect(leaf?.key).toBe('jintan-parts-data')
    leaf?.onMouseEnter?.({ key: 'jintan-parts-data', domEvent: {} })
    await Promise.resolve()

    expect(preload).toHaveBeenCalledTimes(1)
    expect(preloadRouteByKey('unknown-route')).toBeUndefined()
  })
})
