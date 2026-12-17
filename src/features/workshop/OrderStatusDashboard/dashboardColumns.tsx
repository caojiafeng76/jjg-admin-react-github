import type { TableColumnsType } from 'antd'
import type {
  OrderProductionStatus,
  OrderStatusDashboardItem,
  OrderStatusJobColumn,
  ReworkRepairInfo,
} from '@/services/apiOrderStatusDashboard'
import type { StatusTone } from '@/ui/StatusPill'
import { ArrowPathIcon, CheckIcon } from '@heroicons/react/16/solid'
import { Button, Space, Tooltip } from 'antd'
import { WORKSHOP_MISC_MATERIALS_STOCK_IN_PERMISSION_KEY } from '@/features/workshop-misc-materials/permissions'
import { getOrderStockConversionProblem } from '@/services/apiWorkshopOrderStock'
import PermissionButton from '@/ui/PermissionButton'
import StatusPill from '@/ui/StatusPill'
import { getDashboardJobColumns } from './dashboardJobColumns'
import {
  renderExtrusionQuantityCell,
  renderInventoryQuantityCell,
  renderJobOutputCell,
  renderPercent,
  renderPrecisionCuttingQuantityCell,
  renderQuantity,
  renderReworkRepairStatus,
  renderText,
  renderTransferQuantityCell,
  renderTransferWorkshops,
} from './dashboardRenderUtils'
import {
  canCloseDashboardOrder,
  PRODUCTION_STATUS_OPTIONS,
} from './dashboardUtils'

export const STATUS_COLOR: Record<OrderProductionStatus, string> = {
  正常: 'green',
  预警: 'gold',
  延期: 'red',
}

export const STATUS_TONE: Record<OrderProductionStatus, StatusTone> = {
  正常: 'success',
  预警: 'warning',
  延期: 'danger',
}

const JOB_OUTPUT_COLUMN_WIDTH = 72

type TextFilterOptions = Array<{ text: string, value: string }>
type NumberFilterOptions = Array<{ text: string, value: number }>

export interface DashboardColumnFilters {
  projectNo: TextFilterOptions
  productModel: TextFilterOptions
  lengthMm: NumberFilterOptions
  orderQuantity: NumberFilterOptions
  customer: TextFilterOptions
  customerModel: TextFilterOptions
  colorName: TextFilterOptions
  productDeliveryDate: TextFilterOptions
  materialCode: TextFilterOptions
  materialName: TextFilterOptions
  extrusionQuantity: NumberFilterOptions
  precisionCuttingQuantity: NumberFilterOptions
  jobOutputs: Record<string, NumberFilterOptions>
  yieldRate: NumberFilterOptions
  completionRate: NumberFilterOptions
  transferQuantity: NumberFilterOptions
  transferWorkshops: TextFilterOptions
  surplusQuantity: NumberFilterOptions
  inventoryQuantity: NumberFilterOptions
}

const DASHBOARD_TEXT_COLLATOR = new Intl.Collator('zh-CN')

function pushUniqueText(set: Set<string>, value: string | null | undefined) {
  const normalized = typeof value === 'string' ? value.trim() : value
  if (normalized) {
    set.add(normalized)
  }
}

function pushUniqueNumber(
  set: Set<number>,
  value: number | null | undefined,
) {
  if (value !== null && value !== undefined) {
    set.add(value)
  }
}

function toSortedTextFilters(set: Set<string>): TextFilterOptions {
  return Array.from(set)
    .sort((left, right) => DASHBOARD_TEXT_COLLATOR.compare(left, right))
    .map(value => ({ text: value, value }))
}

function toSortedNumberFilters(
  set: Set<number>,
  format?: (value: number) => string,
): NumberFilterOptions {
  return Array.from(set)
    .sort((left, right) => left - right)
    .map(value => ({
      text: format ? format(value) : String(value),
      value,
    }))
}

export function createDashboardColumnFilters({
  jobColumns,
  modelOptions,
  rows,
}: {
  jobColumns: OrderStatusJobColumn[]
  modelOptions: string[]
  rows: OrderStatusDashboardItem[]
}): DashboardColumnFilters {
  const sortedJobColumns = getDashboardJobColumns(jobColumns)
  const jobOutputSets = sortedJobColumns.map(() => new Set<number>())

  const projectNoSet = new Set<string>()
  const lengthMmSet = new Set<number>()
  const orderQuantitySet = new Set<number>()
  const customerSet = new Set<string>()
  const customerModelSet = new Set<string>()
  const colorNameSet = new Set<string>()
  const productDeliveryDateSet = new Set<string>()
  const materialCodeSet = new Set<string>()
  const materialNameSet = new Set<string>()
  const extrusionQuantitySet = new Set<number>()
  const precisionCuttingQuantitySet = new Set<number>()
  const yieldRateSet = new Set<number>()
  const completionRateSet = new Set<number>()
  const transferQuantitySet = new Set<number>()
  const transferWorkshopsSet = new Set<string>()
  const surplusQuantitySet = new Set<number>()
  const inventoryQuantitySet = new Set<number>()

  for (let rowIndex = 0; rowIndex < rows.length; rowIndex += 1) {
    const row = rows[rowIndex]
    pushUniqueText(projectNoSet, row.project_no)
    lengthMmSet.add(Number(row.length_mm || 0))
    orderQuantitySet.add(Number(row.order_quantity || 0))
    pushUniqueText(customerSet, row.customer)
    pushUniqueText(customerModelSet, row.customer_model)
    pushUniqueText(colorNameSet, row.color_name)
    pushUniqueText(productDeliveryDateSet, row.product_delivery_date)
    pushUniqueText(materialCodeSet, row.material_code)
    pushUniqueText(materialNameSet, row.material_name)
    extrusionQuantitySet.add(Number(row.extrusionQuantity || 0))
    precisionCuttingQuantitySet.add(Number(row.precisionCuttingQuantity || 0))
    pushUniqueNumber(yieldRateSet, row.yieldRate)
    pushUniqueNumber(completionRateSet, row.completionRate)
    transferQuantitySet.add(Number(row.transferQuantity || 0))
    if (row.transferWorkshops?.length) {
      pushUniqueText(transferWorkshopsSet, row.transferWorkshops.join('、'))
    }
    surplusQuantitySet.add(row.surplusQuantity)
    inventoryQuantitySet.add(Number(row.inventoryQuantity || 0))

    for (let colIndex = 0; colIndex < sortedJobColumns.length; colIndex += 1) {
      const colKey = sortedJobColumns[colIndex].key
      jobOutputSets[colIndex].add(Number(row.jobOutputs[colKey] || 0))
    }
  }

  const jobOutputs: Record<string, NumberFilterOptions> = {}
  for (let colIndex = 0; colIndex < sortedJobColumns.length; colIndex += 1) {
    jobOutputs[sortedJobColumns[colIndex].key] = toSortedNumberFilters(
      jobOutputSets[colIndex],
    )
  }

  return {
    projectNo: toSortedTextFilters(projectNoSet),
    productModel: modelOptions.map(model => ({ text: model, value: model })),
    lengthMm: toSortedNumberFilters(lengthMmSet),
    orderQuantity: toSortedNumberFilters(orderQuantitySet),
    customer: toSortedTextFilters(customerSet),
    customerModel: toSortedTextFilters(customerModelSet),
    colorName: toSortedTextFilters(colorNameSet),
    productDeliveryDate: toSortedTextFilters(productDeliveryDateSet),
    materialCode: toSortedTextFilters(materialCodeSet),
    materialName: toSortedTextFilters(materialNameSet),
    extrusionQuantity: toSortedNumberFilters(extrusionQuantitySet),
    precisionCuttingQuantity: toSortedNumberFilters(precisionCuttingQuantitySet),
    jobOutputs,
    yieldRate: toSortedNumberFilters(yieldRateSet, v => `${v}%`),
    completionRate: toSortedNumberFilters(completionRateSet, v => `${v}%`),
    transferQuantity: toSortedNumberFilters(transferQuantitySet),
    transferWorkshops: toSortedTextFilters(transferWorkshopsSet),
    surplusQuantity: toSortedNumberFilters(surplusQuantitySet),
    inventoryQuantity: toSortedNumberFilters(inventoryQuantitySet),
  }
}

export interface OrderStatusDashboardColumnsOptions {
  canManageStatus: boolean
  closingOrderId: string | null
  columnFilters: DashboardColumnFilters
  handleCloseOrder: (record: OrderStatusDashboardItem) => void
  handleConvertStock: (record: OrderStatusDashboardItem) => void
  isDataLoading: boolean
  viewer: boolean
  isUpdatingOrderStatus: boolean
  jobColumns: OrderStatusJobColumn[]
  modelFilterValues: string[]
  openExtrusionDetail: (record: OrderStatusDashboardItem) => void
  openJobDetail: (record: OrderStatusDashboardItem, jobName: string) => void
  openPrecisionCuttingDetail: (record: OrderStatusDashboardItem) => void
  openTransferDetail: (record: OrderStatusDashboardItem) => void
  page: number
  pageSize: number
}

export function createOrderStatusDashboardColumns({
  canManageStatus,
  closingOrderId,
  columnFilters,
  handleCloseOrder,
  handleConvertStock,
  isDataLoading,
  viewer,
  isUpdatingOrderStatus,
  jobColumns,
  modelFilterValues,
  openExtrusionDetail,
  openJobDetail,
  openPrecisionCuttingDetail,
  openTransferDetail,
  page,
  pageSize,
}: OrderStatusDashboardColumnsOptions): TableColumnsType<OrderStatusDashboardItem> {
  const baseColumns: TableColumnsType<OrderStatusDashboardItem> = [
    {
      title: '序号',
      key: 'index',
      width: 46,
      fixed: 'left',
      align: 'center',
      render: (_value, _record, index) => (page - 1) * pageSize + index + 1,
    },
    {
      title: '项目号',
      dataIndex: 'project_no',
      key: 'project_no',
      width: 132,
      fixed: 'left',
      filters: columnFilters.projectNo,
      onFilter: (value, record) =>
        (record.project_no?.trim() ?? '') === (value as string),
      filterSearch: true,
      sorter: (left, right) =>
        String(left.project_no || '').localeCompare(
          String(right.project_no || ''),
          'zh-CN',
          {
            numeric: true,
            sensitivity: 'base',
          },
        ),
      sortDirections: ['ascend', 'descend'],
      render: renderText,
    },
    {
      title: '型号',
      dataIndex: 'product_model',
      key: 'product_model',
      width: 94,
      fixed: 'left',
      filters: columnFilters.productModel,
      filteredValue: modelFilterValues.length ? modelFilterValues : null,
      filterMultiple: true,
      filterSearch: true,
      render: renderText,
    },
    {
      title: '长度',
      dataIndex: 'length_mm',
      key: 'length_mm',
      width: 64,
      fixed: 'left',
      align: 'right',
      filters: columnFilters.lengthMm,
      onFilter: (value, record) =>
        Number(record.length_mm || 0) === (value as number),
      filterSearch: true,
      render: renderText,
    },
    {
      title: '订单数量',
      dataIndex: 'order_quantity',
      key: 'order_quantity',
      width: 76,
      fixed: 'left',
      align: 'right',
      filters: columnFilters.orderQuantity,
      onFilter: (value, record) =>
        Number(record.order_quantity || 0) === (value as number),
      filterSearch: true,
      render: renderQuantity,
    },
    {
      title: '客户',
      dataIndex: 'customer',
      key: 'customer',
      width: 88,
      filters: columnFilters.customer,
      onFilter: (value, record) =>
        (record.customer?.trim() ?? '') === (value as string),
      filterSearch: true,
      render: renderText,
    },
    {
      title: '客户型号',
      dataIndex: 'customer_model',
      key: 'customer_model',
      width: 108,
      filters: columnFilters.customerModel,
      onFilter: (value, record) =>
        (record.customer_model?.trim() ?? '') === (value as string),
      filterSearch: true,
      render: renderText,
    },
    {
      title: '颜色',
      dataIndex: 'color_name',
      key: 'color_name',
      width: 108,
      filters: columnFilters.colorName,
      onFilter: (value, record) =>
        (record.color_name?.trim() ?? '') === (value as string),
      filterSearch: true,
      render: renderText,
    },
    {
      title: '交货日期',
      dataIndex: 'product_delivery_date',
      key: 'product_delivery_date',
      width: 88,
      filters: columnFilters.productDeliveryDate,
      onFilter: (value, record) =>
        (record.product_delivery_date ?? '') === (value as string),
      filterSearch: true,
      render: renderText,
    },
    {
      title: '料号',
      dataIndex: 'material_code',
      key: 'material_code',
      width: 112,
      filters: columnFilters.materialCode,
      onFilter: (value, record) =>
        (record.material_code?.trim() ?? '') === (value as string),
      filterSearch: true,
      render: renderText,
    },
    {
      title: '图材质',
      dataIndex: 'material_name',
      key: 'material_name',
      width: 88,
      filters: columnFilters.materialName,
      onFilter: (value, record) =>
        (record.material_name?.trim() ?? '') === (value as string),
      filterSearch: true,
      render: renderText,
    },
  ]

  const sortedJobColumns = getDashboardJobColumns(jobColumns)
  const sortedJobOutputColumns: TableColumnsType<OrderStatusDashboardItem>
    = sortedJobColumns.map(column => ({
      title: column.title,
      key: `job-${column.key}`,
      width: JOB_OUTPUT_COLUMN_WIDTH,
      align: 'right',
      filters: columnFilters.jobOutputs[column.key] ?? [],
      onFilter: (value, record) =>
        Number(record.jobOutputs[column.key] || 0) === (value as number),
      filterSearch: true,
      render: (_value: unknown, record: OrderStatusDashboardItem) =>
        renderJobOutputCell({
          jobName: column.key,
          onOpen: openJobDetail,
          record,
        }),
    }))

  const outputColumns: TableColumnsType<OrderStatusDashboardItem> = [
    {
      title: '挤压',
      dataIndex: 'extrusionQuantity',
      key: 'extrusionQuantity',
      width: 68,
      align: 'right',
      filters: columnFilters.extrusionQuantity,
      onFilter: (value, record) =>
        Number(record.extrusionQuantity || 0) === (value as number),
      filterSearch: true,
      render: (_value, record) =>
        renderExtrusionQuantityCell({
          onOpen: openExtrusionDetail,
          record,
        }),
    },
    {
      title: '精切',
      dataIndex: 'precisionCuttingQuantity',
      key: 'precisionCuttingQuantity',
      width: 68,
      align: 'right',
      filters: columnFilters.precisionCuttingQuantity,
      onFilter: (value, record) =>
        Number(record.precisionCuttingQuantity || 0) === (value as number),
      filterSearch: true,
      render: (_value, record) =>
        renderPrecisionCuttingQuantityCell({
          onOpen: openPrecisionCuttingDetail,
          record,
        }),
    },
    ...sortedJobOutputColumns,
  ]

  const statusColumns: TableColumnsType<OrderStatusDashboardItem> = [
    {
      title: '返工返修',
      key: 'reworkRepairStatus',
      width: 260,
      align: 'center',
      filters: [
        { text: '待生产', value: 'pendingProductionCount' },
        { text: '待技术', value: 'pendingTechnicalCount' },
        { text: '待品质', value: 'pendingQualityCount' },
        { text: '已完成', value: 'completedCount' },
      ],
      onFilter: (value, record) => {
        const key = value as keyof ReworkRepairInfo
        return Number(record.reworkRepairInfo[key] || 0) > 0
      },
      render: (_value, record) =>
        renderReworkRepairStatus(record.reworkRepairInfo),
    },
    {
      title: '成品率',
      dataIndex: 'yieldRate',
      key: 'yieldRate',
      width: 68,
      align: 'right',
      filters: columnFilters.yieldRate,
      onFilter: (value, record) => record.yieldRate === (value as number),
      filterSearch: true,
      render: renderPercent,
    },
    {
      title: '完工率（%）',
      dataIndex: 'completionRate',
      key: 'completionRate',
      width: 82,
      align: 'right',
      filters: columnFilters.completionRate,
      onFilter: (value, record) => record.completionRate === (value as number),
      filterSearch: true,
      render: renderPercent,
    },
    {
      title: '物料转移数量',
      dataIndex: 'transferQuantity',
      key: 'transferQuantity',
      width: 94,
      align: 'right',
      filters: columnFilters.transferQuantity,
      onFilter: (value, record) =>
        Number(record.transferQuantity || 0) === (value as number),
      filterSearch: true,
      render: (_value, record) =>
        renderTransferQuantityCell({
          onOpen: openTransferDetail,
          record,
        }),
    },
    {
      title: '接收车间',
      dataIndex: 'transferWorkshops',
      key: 'transferWorkshops',
      width: 118,
      filters: columnFilters.transferWorkshops,
      onFilter: (value, record) =>
        (record.transferWorkshops?.length
          ? record.transferWorkshops.join('、')
          : '') === (value as string),
      filterSearch: true,
      render: renderTransferWorkshops,
    },
    {
      title: <Tooltip title="杂项成品累计调入数量，撤销出库后扣除，转为库存料时不扣除">结余材料</Tooltip>,
      dataIndex: 'surplusQuantity',
      key: 'surplusQuantity',
      width: 92,
      align: 'right',
      fixed: 'right',
      filters: columnFilters.surplusQuantity,
      onFilter: (value, record) => record.surplusQuantity === Number(value),
      filterSearch: true,
      render: renderQuantity,
    },
    {
      title: '库存',
      dataIndex: 'inventoryQuantity',
      key: 'inventoryQuantity',
      width: 80,
      align: 'right',
      fixed: 'right',
      filters: columnFilters.inventoryQuantity,
      onFilter: (value, record) =>
        Number(record.inventoryQuantity || 0) === (value as number),
      filterSearch: true,
      render: (_value, record) => renderInventoryQuantityCell(record),
    },
    {
      title: '库存操作',
      key: 'convertStock',
      width: 96,
      align: 'center',
      fixed: 'right',
      render: (_value, record) => {
        const problem = viewer ? '查看员仅可查看数据' : getOrderStockConversionProblem(record)
        if (problem) {
          return (
            <Tooltip placement="left" title={problem}>
              <Button type="link" size="small" disabled>转为库存料</Button>
            </Tooltip>
          )
        }
        return (
          <PermissionButton
            permissionKey={WORKSHOP_MISC_MATERIALS_STOCK_IN_PERMISSION_KEY}
            noPermissionTip="需要车间杂项材料入库权限"
            type="link"
            size="small"
            disabled={isDataLoading}
            onClick={() => handleConvertStock(record)}
          >
            转为库存料
          </PermissionButton>
        )
      },
    },
    {
      title: '生产状态',
      dataIndex: 'productionStatus',
      key: 'productionStatus',
      width: 156,
      fixed: 'right',
      align: 'center',
      filters: PRODUCTION_STATUS_OPTIONS.map(opt => ({
        text: opt.label,
        value: opt.value,
      })),
      onFilter: (value, record) =>
        record.productionStatus === (value as string),
      render: (value: OrderProductionStatus, record) => {
        const canCloseOrder = canCloseDashboardOrder({
          canManageStatus,
          record,
        })

        return (
          <Space size={3} wrap>
            <StatusPill tone={STATUS_TONE[value]}>
              {value}
            </StatusPill>
            {record.status && (
              <StatusPill tone="neutral" dot={false}>
                {record.status}
              </StatusPill>
            )}
            {canCloseOrder
              ? (
                  <Button
                    size="small"
                    type="primary"
                    loading={isUpdatingOrderStatus && closingOrderId === record.id}
                    icon={
                      isUpdatingOrderStatus && closingOrderId === record.id
                        ? <ArrowPathIcon className="size-3 animate-spin" />
                        : <CheckIcon className="size-3" />
                    }
                    onClick={(event) => {
                      event.stopPropagation()
                      handleCloseOrder(record)
                    }}
                  >
                    结案
                  </Button>
                )
              : null}
          </Space>
        )
      },
    },
  ]

  return [...baseColumns, ...outputColumns, ...statusColumns]
}
