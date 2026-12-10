import type { MenuProps } from 'antd'
import type { ReactNode } from 'react'
import {
  DocumentChartBarIcon,
  HomeIcon,
  KeyIcon,
  Square3Stack3DIcon,
} from '@heroicons/react/16/solid'
import { preloadRouteByKey } from '@/routes/routePreloaders'

// ----------------------------------------------------------------
// 菜单项类型扩展：新增可选 permission 字段
// ----------------------------------------------------------------
type MenuItemBase = Required<MenuProps>['items'][number]

export interface MenuItemDef {
  key: string
  label: string
  icon?: ReactNode
  /** 对应 nav:* 权限 key；父级分组填写 nav:* 权限，无则根据子项决定是否显示 */
  permission?: string
  /** 查看员专用隐藏项：用于没有独立权限 key 的父级分组 */
  hiddenForViewer?: boolean
  children?: MenuItemDef[]
}

// ----------------------------------------------------------------
// 全量菜单定义（所有角色的可见菜单统一在此声明）
// ----------------------------------------------------------------
export const allMenuItems: MenuItemDef[] = [
  {
    key: 'dashboard',
    label: '首页',
    icon: <HomeIcon className="size-4" />,
    permission: 'page:dashboard',
  },
  {
    key: 'syney',
    label: '西尼',
    icon: <Square3Stack3DIcon className="size-4" />,
    permission: 'nav:syney',
    children: [
      {
        key: 'syney-po-list',
        label: '订单列表',
        permission: 'page:syney-po-list',
      },
      {
        key: 'syney-store-report-list',
        label: '入库单列表',
        permission: 'page:syney-store-report-list',
      },
      {
        key: 'syney-safe-part-setting',
        label: '件号配置',
        permission: 'page:syney-safe-part-setting',
      },
      {
        key: 'syney-spec-list',
        label: '踏板规格列表',
        permission: 'page:syney-spec-list',
      },
      {
        key: 'syney-setting',
        label: '编号设置',
        permission: 'page:syney-setting',
      },
    ],
  },
  {
    key: 'workshop-order-list',
    label: '订单管理',
    icon: <Square3Stack3DIcon className="size-4" />,
    permission: 'page:workshop-order-production',
  },
  {
    key: 'production-scheduling',
    label: '订单现状',
    icon: <Square3Stack3DIcon className="size-4" />,
    permission: 'nav:production-scheduling',
  },
  {
    key: 'order-scheduling',
    label: '订单排产',
    icon: <Square3Stack3DIcon className="size-4" />,
    permission: 'nav:order-scheduling',
  },
  {
    key: 'standard-time-list',
    label: '成本核算',
    icon: <Square3Stack3DIcon className="size-4" />,
    permission: 'nav:standard-time-list',
  },
  {
    key: 'workshop',
    label: '基础资料',
    icon: <Square3Stack3DIcon className="size-4" />,
    permission: 'nav:workshop-basic',
    children: [
      {
        key: 'employee-list',
        label: '员工管理',
        permission: 'page:employee-list',
      },
      {
        key: 'job-base-setting',
        label: '岗位基础数值设定',
        permission: 'page:job-base-setting',
      },
      {
        key: 'machine-equipment-maintenance',
        label: '机器设备维护',
        permission: 'page:machine-equipment-maintenance',
      },
      {
        key: 'machine-runtime',
        label: '设备运行时间',
        permission: 'page:machine-runtime',
      },
    ],
  },
  {
    key: 'reports',
    label: '报表',
    icon: <DocumentChartBarIcon className="size-4" />,
    permission: 'nav:reports',
    children: [
      {
        key: 'material-transfer',
        label: '物料转移单',
        permission: 'page:material-transfer',
      },
      {
        key: 'production-order',
        label: '生产工单',
        permission: 'page:production-order',
      },
      {
        key: 'production-daily-report',
        label: '生产日报表',
        permission: 'page:production-daily-report',
      },
    ],
  },
  {
    key: 'quality',
    label: '质量',
    icon: <Square3Stack3DIcon className="size-4" />,
    permission: 'nav:quality',
    children: [
      {
        key: 'quality-rework-repair',
        label: '返工返修',
        permission: 'page:quality-rework-repair',
      },
      {
        key: 'quality-issue-record',
        label: '质量问题记录',
        permission: 'page:quality-issue-record',
      },
    ],
  },
  {
    key: 'precision-cutting',
    label: '精切',
    icon: <Square3Stack3DIcon className="size-4" />,
    permission: 'nav:precision-cutting',
    children: [
      {
        key: 'precision-cutting-transfer',
        label: '精切转移单',
        permission: 'page:precision-cutting-transfer',
      },
      {
        key: 'precision-finishing-cutting',
        label: '精加工切割单',
        permission: 'page:precision-finishing-cutting',
      },
    ],
  },
  {
    key: 'consumables',
    label: '刀具',
    icon: <Square3Stack3DIcon className="size-4" />,
    permission: 'nav:consumables',
    children: [
      {
        key: 'tooling-data',
        label: '刀具资料',
        permission: 'page:tooling-data',
      },
      {
        key: 'tooling-inventory',
        label: '刀具库存',
        permission: 'page:tooling-inventory',
      },
      {
        key: 'tooling-stock-in',
        label: '刀具入库',
        permission: 'page:tooling-stock-in',
      },
      {
        key: 'tooling-stock-out',
        label: '刀具出库',
        permission: 'page:tooling-stock-out',
      },
    ],
  },
  {
    key: 'labor-protection',
    label: '劳保',
    icon: <Square3Stack3DIcon className="size-4" />,
    permission: 'nav:labor-protection',
    children: [
      {
        key: 'labor-protection-data',
        label: '劳保资料',
        permission: 'page:labor-protection-data',
      },
      {
        key: 'labor-protection-requisition',
        label: '领料单',
        permission: 'page:labor-protection-requisition',
      },
    ],
  },
  {
    key: 'tooling-fixture',
    label: '工装管理',
    icon: <Square3Stack3DIcon className="size-4" />,
    permission: 'nav:tooling-fixture',
    children: [
      {
        key: 'fixture-data',
        label: '工装资料',
        permission: 'page:fixture-data',
      },
      {
        key: 'fixture-records',
        label: '出入记录',
        permission: 'page:fixture-records',
      },
    ],
  },
  {
    key: 'villa-lift',
    label: '别墅梯',
    icon: <Square3Stack3DIcon className="size-4" />,
    permission: 'nav:villa-lift',
    children: [
      {
        key: 'villa-lift-order-list',
        label: '订单管理',
        permission: 'page:villa-lift-order-list',
      },
      {
        key: 'villa-lift-cutting-process',
        label: '切割工序',
        permission: 'page:villa-lift-cutting-process',
      },
      {
        key: 'villa-lift-processing',
        label: '加工工序',
        permission: 'page:villa-lift-processing',
      },
    ],
  },
  {
    key: 'packaging-process',
    label: '包装工序',
    icon: <Square3Stack3DIcon className="size-4" />,
    permission: 'nav:packaging-process',
    children: [
      {
        key: 'packaging-process-employee-list',
        label: '员工管理',
        permission: 'page:packaging-process-employee-list',
      },
      {
        key: 'packaging-process-standard-time-list',
        label: '标准工时',
        permission: 'page:packaging-process-standard-time-list',
      },
      {
        key: 'packaging-process-work-order-list',
        label: '生产工单',
        permission: 'page:packaging-process-work-order-list',
      },
    ],
  },
  {
    key: 'extrusion-production',
    label: '挤压生产',
    icon: <Square3Stack3DIcon className="size-4" />,
    permission: 'nav:extrusion-production',
    children: [
      {
        key: 'extrusion-production-order',
        label: '挤压生产单',
        permission: 'page:extrusion-production',
      },
      {
        key: 'extrusion-production-daily-report',
        label: '挤压生产日报表',
        permission: 'page:extrusion-production-daily-report',
      },
    ],
  },
  {
    key: 'youmai',
    label: '优迈',
    icon: <Square3Stack3DIcon className="size-4" />,
    permission: 'nav:youmai',
    children: [
      {
        key: 'youmai-product-data',
        label: '货品资料',
        permission: 'page:youmai-product-data',
      },
      {
        key: 'youmai-finished-goods-inventory',
        label: '成品库存',
        permission: 'page:youmai-finished-goods-inventory',
      },
      {
        key: 'youmai-finished-goods-stock-in',
        label: '成品入库',
        permission: 'page:youmai-finished-goods-stock-in',
      },
      {
        key: 'youmai-finished-goods-stock-out',
        label: '成品出库',
        permission: 'page:youmai-finished-goods-stock-out',
      },
      {
        key: 'youmai-raw-material-inventory',
        label: '原料库存',
        permission: 'page:youmai-raw-material-inventory',
      },
      {
        key: 'youmai-raw-material-stock-in',
        label: '原料入库',
        permission: 'page:youmai-raw-material-stock-in',
      },
      {
        key: 'youmai-raw-material-stock-out',
        label: '原料出库',
        permission: 'page:youmai-raw-material-stock-out',
      },
    ],
  },
  {
    key: 'jintan',
    label: '金檀木业',
    icon: <Square3Stack3DIcon className="size-4" />,
    permission: 'nav:jintan',
    children: [
      {
        key: 'jintan-parts',
        label: '配件',
        children: [
          {
            key: 'jintan-parts-data',
            label: '配件资料',
            permission: 'page:jintan-parts-data',
          },
          {
            key: 'jintan-parts-inventory',
            label: '配件库存',
            permission: 'page:jintan-parts-inventory',
          },
          {
            key: 'jintan-parts-stock-in',
            label: '配件入库',
            permission: 'page:jintan-parts-stock-in',
          },
          {
            key: 'jintan-parts-stock-out',
            label: '配件出库',
            permission: 'page:jintan-parts-stock-out',
          },
        ],
      },
      {
        key: 'jintan-profiles',
        label: '型材',
        children: [
          {
            key: 'jintan-profiles-data',
            label: '型材资料',
            permission: 'page:jintan-profiles-data',
          },
          {
            key: 'jintan-profiles-inventory',
            label: '型材库存',
            permission: 'page:jintan-profiles-inventory',
          },
          {
            key: 'jintan-profiles-stock-in',
            label: '型材入库',
            permission: 'page:jintan-profiles-stock-in',
          },
          {
            key: 'jintan-profiles-stock-out',
            label: '型材出库',
            permission: 'page:jintan-profiles-stock-out',
          },
        ],
      },
      {
        key: 'jintan-materials',
        label: '素材',
        children: [
          {
            key: 'jintan-materials-data',
            label: '素材资料',
            permission: 'page:jintan-materials-data',
          },
          {
            key: 'jintan-materials-inventory',
            label: '素材库存',
            permission: 'page:jintan-materials-inventory',
          },
          {
            key: 'jintan-materials-stock-in',
            label: '素材入库',
            permission: 'page:jintan-materials-stock-in',
          },
          {
            key: 'jintan-materials-stock-out',
            label: '素材出库',
            permission: 'page:jintan-materials-stock-out',
          },
        ],
      },
      {
        key: 'jintan-monthly-report',
        label: '月度报表',
        permission: 'page:jintan-monthly-report',
      },
    ],
  },
  {
    key: 'syney-materials',
    label: '西尼材料库存',
    icon: <Square3Stack3DIcon className="size-4" />,
    permission: 'nav:syney-materials',
    children: [
      {
        key: 'syney-materials-data',
        label: '材料资料',
        permission: 'page:syney-materials-data',
      },
      {
        key: 'syney-materials-stock-in',
        label: '材料入库',
        permission: 'page:syney-materials-stock-in',
      },
      {
        key: 'syney-materials-stock-out',
        label: '材料出库',
        permission: 'page:syney-materials-stock-out',
      },
      {
        key: 'syney-materials-inventory',
        label: '材料库存',
        permission: 'page:syney-materials-inventory',
      },
      {
        key: 'syney-materials-monthly-report',
        label: '月度报表',
        permission: 'page:syney-materials-monthly-report',
      },
    ],
  },
  {
    key: 'workshop-misc-materials',
    label: '车间杂项材料库存',
    icon: <Square3Stack3DIcon className="size-4" />,
    permission: 'nav:workshop-misc-materials',
    children: [
      {
        key: 'workshop-misc-materials-data',
        label: '材料资料',
        permission: 'page:workshop-misc-materials-data',
      },
      {
        key: 'workshop-misc-materials-stock-in',
        label: '材料入库',
        permission: 'page:workshop-misc-materials-stock-in',
      },
      {
        key: 'workshop-misc-materials-stock-out',
        label: '材料出库',
        permission: 'page:workshop-misc-materials-stock-out',
      },
      {
        key: 'workshop-misc-materials-inventory',
        label: '材料库存',
        permission: 'page:workshop-misc-materials-inventory',
      },
      {
        key: 'workshop-misc-materials-monthly-report',
        label: '月度报表',
        permission: 'page:workshop-misc-materials-monthly-report',
      },
    ],
  },
  {
    key: 'attendance',
    label: '考勤',
    icon: <Square3Stack3DIcon className="size-4" />,
    permission: 'nav:attendance',
    children: [
      {
        key: 'attendance-detail',
        label: '考勤明细',
        permission: 'page:attendance-detail',
      },
      {
        key: 'attendance-summary',
        label: '考勤统计',
        permission: 'page:attendance-summary',
      },
    ],
  },
  {
    key: 'access-management',
    label: '权限管理',
    icon: <KeyIcon className="size-4" />,
    permission: 'nav:access-management',
    hiddenForViewer: true,
  },
]

// ----------------------------------------------------------------
// filterMenuByPermissions：根据 can 函数过滤菜单
// ----------------------------------------------------------------
const handleLeafMenuMouseEnter: NonNullable<
  Extract<MenuItemBase, { onMouseEnter?: unknown }>['onMouseEnter']
> = ({ key }) => {
  preloadRouteByKey(key)
}

export function filterMenuByPermissions(
  items: MenuItemDef[],
  can: (key: string) => boolean,
  isViewer: boolean,
): MenuItemBase[] {
  const result: MenuItemBase[] = []

  for (const item of items) {
    if (isViewer && item.hiddenForViewer)
      continue

    // 有子菜单
    if (item.children && item.children.length > 0) {
      // 父分组有 permission 时先短路检查，避免无权限还遍历整棵子树
      if (item.permission && !can(item.permission))
        continue

      const filteredChildren = filterMenuByPermissions(
        item.children,
        can,
        isViewer,
      )
      // 子项全被过滤掉 → 隐藏父分组
      if (filteredChildren.length === 0)
        continue

      result.push({
        key: item.key,
        // A7: 分组（submenu）标题 12px 灰字弱化，与叶子导航项区分
        label: (
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {item.label}
          </span>
        ),
        icon: item.icon,
        children: filteredChildren,
      } as MenuItemBase)
      continue
    }

    // 叶子节点
    if (item.permission && !can(item.permission))
      continue
    result.push({
      key: item.key,
      label: item.label,
      icon: item.icon,
      onMouseEnter: handleLeafMenuMouseEnter,
    } as MenuItemBase)
  }

  return result
}

interface MenuNodeWithChildren {
  key?: React.Key
  children?: unknown[]
}

function buildAncestorKeysMap(
  nodes: ReadonlyArray<MenuItemDef | MenuItemBase>,
  ancestors: readonly string[] = [],
  map = new Map<string, string[]>(),
): Map<string, string[]> {
  for (const rawNode of nodes) {
    if (!rawNode || typeof rawNode !== 'object') {
      continue
    }

    const node = rawNode as MenuNodeWithChildren
    const nodeKey = node.key !== undefined && node.key !== null ? String(node.key) : ''
    if (nodeKey) {
      map.set(nodeKey, [...ancestors])
    }

    if (Array.isArray(node.children) && node.children.length > 0) {
      const nextAncestors = nodeKey ? [...ancestors, nodeKey] : ancestors
      buildAncestorKeysMap(
        node.children as ReadonlyArray<MenuItemDef | MenuItemBase>,
        nextAncestors,
        map,
      )
    }
  }

  return map
}

export const ANCESTOR_KEYS_MAP: ReadonlyMap<string, readonly string[]>
  = buildAncestorKeysMap(allMenuItems)

const filteredAncestorCache = new WeakMap<
  readonly MenuItemBase[],
  ReadonlyMap<string, string[]>
>()

// ----------------------------------------------------------------
// findAncestorMenuKeys：找出菜单项的祖先分组 key 链（支持多级）
// 例：'jintan-parts-data' → ['jintan', 'jintan-parts']
// ----------------------------------------------------------------
export function findAncestorMenuKeys(
  menuKey: string,
  menuItems: MenuItemBase[],
): string[] {
  if (!ANCESTOR_KEYS_MAP.has(menuKey) && menuItems.length === 0) {
    return []
  }

  let index = filteredAncestorCache.get(menuItems)
  if (!index) {
    index = buildAncestorKeysMap(menuItems)
    filteredAncestorCache.set(menuItems, index)
  }

  return index.get(menuKey) ?? []
}
