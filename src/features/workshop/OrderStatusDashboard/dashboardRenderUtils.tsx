import type { TableProps } from 'antd'
import type {
  OrderStatusDashboardItem,
  OrderStatusExtrusionDetail,
  OrderStatusMaterialTransferDetail,
  OrderStatusPrecisionCuttingTransferDetail,
  OrderStatusProductionDetail,
  ReworkRepairInfo,
} from '@/services/apiOrderStatusDashboard'
import type { StatusTone } from '@/ui/StatusPill'

import { Button, Space, Tooltip, Typography } from 'antd'
import StatusPill from '@/ui/StatusPill'
import { DenseBodyCell, ResizableHeaderCell } from './dashboardTableCells'
import {
  REWORK_REPAIR_STATUS_COLORS,
  REWORK_REPAIR_STATUS_LABELS,
} from './useOrderStatusDashboard'

const { Text } = Typography

export type ProductionDetailRow = OrderStatusProductionDetail & {
  key: string
}

export type TransferDetailRow = OrderStatusMaterialTransferDetail & {
  key: string
}

export type PrecisionCuttingDetailRow
  = OrderStatusPrecisionCuttingTransferDetail & {
    key: string
  }

export interface OperationSummaryRow {
  detailCount: number
  key: string
  operation: string
  qualifiedQuantity: number
}

export type ExtrusionDetailRow = OrderStatusExtrusionDetail & {
  key: string
}

export interface SelectedJobDetail {
  jobName: string
  record: OrderStatusDashboardItem
}

export interface SelectedTransferDetail {
  record: OrderStatusDashboardItem
}

export interface SelectedPrecisionCuttingDetail {
  record: OrderStatusDashboardItem
}

export interface SelectedExtrusionDetail {
  record: OrderStatusDashboardItem
}

/** Viewer 角色在岗位生产工单明细弹窗中隐藏的列（工时/成本相关） */
export const VIEWER_PRODUCTION_DETAIL_HIDDEN_COLUMN_KEYS: ReadonlySet<string>
  = new Set([
    'standardSeconds',
    'qualifiedHours',
    'defectHours',
    'workHours',
    'dataCategory',
  ])

export const DENSE_TABLE_COMPONENTS = {
  body: { cell: DenseBodyCell },
  header: { cell: ResizableHeaderCell },
} satisfies NonNullable<TableProps<OrderStatusDashboardItem>['components']>

export function renderText(value: string | number | null | undefined) {
  const text
    = value === null || value === undefined || value === '' ? '-' : value

  return (
    <span
      className="block leading-tight wrap-break-word whitespace-normal"
      title={String(text)}
    >
      {text}
    </span>
  )
}

export function renderQuantity(value: number | null | undefined) {
  const normalizedValue = Number(value || 0)

  if (normalizedValue <= 0) {
    return <Text type="secondary">-</Text>
  }

  return <Text strong>{normalizedValue.toLocaleString()}</Text>
}

export function renderDetailQuantity(value: number | null | undefined) {
  return Number(value || 0).toLocaleString()
}

export function renderPercent(value: number | null) {
  if (value === null) {
    return <Text type="secondary">-</Text>
  }

  return `${value}%`
}

export function renderHours(value: number | null | undefined) {
  if (value === null || value === undefined) {
    return <Text type="secondary">-</Text>
  }

  return value.toFixed(2)
}

export function renderTransferWorkshops(value: string[]) {
  if (value.length === 0) {
    return <Text type="secondary">-</Text>
  }

  return (
    <Space size={4} wrap>
      {value.map(workshop => (
        <StatusPill key={workshop} tone="neutral" dot={false}>
          {workshop}
        </StatusPill>
      ))}
    </Space>
  )
}

export function getInventoryBreakdownText(record: OrderStatusDashboardItem) {
  const showNet = record.netTransferQuantity != null
    && record.netTransferQuantity !== record.precisionCuttingQuantity - record.transferQuantity
  return [
    showNet
      ? `项目净转入 ${renderDetailQuantity(record.netTransferQuantity)}`
      : `精切 ${renderDetailQuantity(record.precisionCuttingQuantity)}`,
    `+ 自动切 ${renderDetailQuantity(record.autoCutQuantity)}`,
    record.surplusQuantity && `+ 结余材料 ${renderDetailQuantity(record.surplusQuantity)}`,
    `- 报废 ${renderDetailQuantity(record.totalDefectQuantity)}`,
    !showNet && `- 转移 ${renderDetailQuantity(record.transferQuantity)}`,
    record.convertedQuantity && `- 已转库存料 ${renderDetailQuantity(record.convertedQuantity)}`,
  ].filter(Boolean).join(' ')
}

/** 库存：0 显示 -，负数标红（数据异常提示），悬停显示计算明细 */
export function renderInventoryQuantityCell(record: OrderStatusDashboardItem) {
  const quantity = Number(record.inventoryQuantity || 0)

  return (
    <Tooltip title={getInventoryBreakdownText(record)}>
      {quantity === 0
        ? (
            <Text type="secondary">-</Text>
          )
        : (
            <Text strong type={quantity < 0 ? 'danger' : undefined}>
              {quantity.toLocaleString()}
            </Text>
          )}
    </Tooltip>
  )
}

export function renderTransferQuantityCell({
  onOpen,
  record,
}: {
  onOpen: (record: OrderStatusDashboardItem) => void
  record: OrderStatusDashboardItem
}) {
  const quantity = Number(record.transferQuantity || 0)

  if (quantity <= 0) {
    return <Text type="secondary">-</Text>
  }

  if (record.transferDetails.length === 0) {
    return <Text strong>{quantity.toLocaleString()}</Text>
  }

  return (
    <Button
      type="link"
      size="small"
      className="h-auto! px-0! text-xs! font-semibold!"
      onClick={(event) => {
        event.stopPropagation()
        onOpen(record)
      }}
    >
      {quantity.toLocaleString()}
    </Button>
  )
}

export function renderPrecisionCuttingQuantityCell({
  onOpen,
  record,
}: {
  onOpen: (record: OrderStatusDashboardItem) => void
  record: OrderStatusDashboardItem
}) {
  const quantity = Number(record.precisionCuttingQuantity || 0)

  if (quantity <= 0) {
    return <Text type="secondary">-</Text>
  }

  if (record.precisionCuttingDetails.length === 0) {
    return <Text strong>{quantity.toLocaleString()}</Text>
  }

  return (
    <Button
      type="link"
      size="small"
      className="h-auto! px-0! text-xs! font-semibold!"
      onClick={(event) => {
        event.stopPropagation()
        onOpen(record)
      }}
    >
      {quantity.toLocaleString()}
    </Button>
  )
}

export function renderExtrusionQuantityCell({
  onOpen,
  record,
}: {
  onOpen: (record: OrderStatusDashboardItem) => void
  record: OrderStatusDashboardItem
}) {
  const quantity = Number(record.extrusionQuantity || 0)

  if (quantity <= 0) {
    return <Text type="secondary">-</Text>
  }

  if (record.extrusionDetails.length === 0) {
    return <Text strong>{quantity.toLocaleString()}</Text>
  }

  return (
    <Button
      type="link"
      size="small"
      className="h-auto! px-0! text-xs! font-semibold!"
      onClick={(event) => {
        event.stopPropagation()
        onOpen(record)
      }}
    >
      {quantity.toLocaleString()}
    </Button>
  )
}

const REWORK_REPAIR_STATUS_KEYS = [
  'pendingProductionCount',
  'pendingTechnicalCount',
  'pendingQualityCount',
  'completedCount',
] as const

const REWORK_REPAIR_COLOR_TO_TONE: Record<string, StatusTone> = {
  success: 'success',
  green: 'success',
  processing: 'info',
  blue: 'info',
  warning: 'warning',
  orange: 'warning',
  danger: 'danger',
  error: 'danger',
  red: 'danger',
  default: 'neutral',
}

export function renderReworkRepairStatus(reworkRepairInfo: ReworkRepairInfo) {
  const total
    = reworkRepairInfo.pendingProductionCount
      + reworkRepairInfo.pendingTechnicalCount
      + reworkRepairInfo.pendingQualityCount
      + reworkRepairInfo.completedCount

  if (total === 0) {
    return <Text type="secondary">-</Text>
  }

  return (
    <Space size={2} wrap>
      {REWORK_REPAIR_STATUS_KEYS.map((key) => {
        const count = reworkRepairInfo[key]

        if (count <= 0) {
          return null
        }

        const colorKey = REWORK_REPAIR_STATUS_COLORS[key]
        const tone: StatusTone = REWORK_REPAIR_COLOR_TO_TONE[colorKey] ?? 'warning'

        return (
          <StatusPill
            key={key}
            dot={false}
            tone={tone}
          >
            {REWORK_REPAIR_STATUS_LABELS[key]} {count}
          </StatusPill>
        )
      })}
    </Space>
  )
}

export function renderJobOutputCell({
  jobName,
  onOpen,
  record,
}: {
  jobName: string
  onOpen: (record: OrderStatusDashboardItem, jobName: string) => void
  record: OrderStatusDashboardItem
}) {
  const quantity = Number(record.jobOutputs[jobName] || 0)
  const detailCount
    = record.jobDetailCounts?.[jobName]
      ?? record.productionDetails.filter(
        item => item.jobName === jobName,
      ).length

  if (quantity <= 0) {
    if (detailCount === 0) {
      return <Text type="secondary">-</Text>
    }

    // 该订单在此岗位只有非末道工序数据：主列表不显示数字，但保留点击查看入口
    return (
      <Button
        type="link"
        size="small"
        className="h-auto! px-0! text-xs!"
        onClick={(event) => {
          event.stopPropagation()
          onOpen(record, jobName)
        }}
      >
        查看
      </Button>
    )
  }

  if (detailCount === 0) {
    return <Text strong>{quantity.toLocaleString()}</Text>
  }

  return (
    <Button
      type="link"
      size="small"
      className="h-auto! px-0! text-xs! font-semibold!"
      onClick={(event) => {
        event.stopPropagation()
        onOpen(record, jobName)
      }}
    >
      {quantity.toLocaleString()}
    </Button>
  )
}
