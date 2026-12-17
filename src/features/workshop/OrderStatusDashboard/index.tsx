import type { TableProps } from 'antd'
import type { CSSProperties } from 'react'
import type {
  SelectedExtrusionDetail,
  SelectedJobDetail,
  SelectedPrecisionCuttingDetail,
  SelectedTransferDetail,
} from './dashboardRenderUtils'
import type { ColumnWidthMap, SearchValues } from './dashboardUtils'
import type { DashboardTableView } from './dashboardView'
import type {
  OrderStatusDashboardItem,
  OrderStatusJobColumn,
} from '@/services/apiOrderStatusDashboard'

import { useQueryClient } from '@tanstack/react-query'
import { App, Table, Tabs } from 'antd'
import { useCallback, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { isAdminRole, isViewerRole } from '@/config/access'
import { useAuth } from '@/contexts/useAuth'
import {
  useBatchUpdateWorkshopOrderStatuses,
  useWorkshopOrderModels,
} from '@/features/workshop/OrderList/useWorkshopOrders'
import { usePermission } from '@/hooks/usePermission'
import AppPagination from '@/ui/AppPagination'
import { TableEmpty, TableState } from '@/ui/TableState'
import { zebraRowClassName } from '@/ui/tableStyles'
import { normalizeSearchKeywords } from '@/utils/searchKeywords'
import {
  createDashboardColumnFilters,
  createOrderStatusDashboardColumns,
} from './dashboardColumns'
import {
  DENSE_TABLE_COMPONENTS,
} from './dashboardRenderUtils'
import { renderOrderStatusSummary } from './dashboardSummary'
import { applyColumnWidths, canCloseDashboardOrder, DEFAULT_PAGE_SIZE, getTableColumnWidth, normalizeProductionStatusFilter, normalizeStatusTab, STATUS_TABS } from './dashboardUtils'
import { applyDashboardTableView, EMPTY_TABLE_VIEW, getVisibleDashboardRows } from './dashboardView'
import { ExtrusionDetailModal } from './ExtrusionDetailModal'
import { OrderStatusDashboardHeader } from './OrderStatusDashboardHeader'
import { OrderStatusDashboardSearchBar } from './OrderStatusDashboardSearchBar'
import { PrecisionCuttingDetailModal } from './PrecisionCuttingDetailModal'
import { ProductionDetailModal } from './ProductionDetailModal'
import { TransferDetailModal } from './TransferDetailModal'
import {
  ORDER_STATUS_DASHBOARD_KEY,
  useOrderStatusDashboard,
} from './useOrderStatusDashboard'
import { useOrderStatusDashboardExport } from './useOrderStatusDashboardExport'
import { useOrderStockConversion } from './useOrderStockConversion'

const EMPTY_JOB_COLUMNS: OrderStatusJobColumn[] = []
const TABLE_SECTION_STYLE = {
  // 表头、汇总和横向滚动条占用实际高度，剩余空间留给表体。
  display: 'grid',
  gridTemplateColumns: 'minmax(0, 1fr)',
  gridTemplateRows: 'auto minmax(0, max-content) auto auto',
  alignContent: 'start',
  height: '100cqh',
} satisfies CSSProperties

function setOrDeleteParam(
  params: URLSearchParams,
  key: keyof SearchValues,
  value: string,
) {
  const normalizedValue = value.trim()

  if (normalizedValue) {
    params.set(key, normalizedValue)
  }
  else {
    params.delete(key)
  }
}

export default function OrderStatusDashboard() {
  const { message, modal } = App.useApp()
  const { role } = useAuth()
  const queryClient = useQueryClient()
  const canManageStatus = usePermission('feature:workshop-order.manage-status')
  const handleConvertStock = useOrderStockConversion()
  const viewer = isViewerRole(role)
  const canExportCurrentPage = isAdminRole(role)
  const { mutateAsync: updateOrderStatuses, isPending: isUpdatingOrderStatus }
    = useBatchUpdateWorkshopOrderStatuses()
  const [selectedJobDetail, setSelectedJobDetail]
    = useState<SelectedJobDetail | null>(null)
  const [selectedTransferDetail, setSelectedTransferDetail]
    = useState<SelectedTransferDetail | null>(null)
  const [selectedPrecisionCuttingDetail, setSelectedPrecisionCuttingDetail]
    = useState<SelectedPrecisionCuttingDetail | null>(null)
  const [selectedExtrusionDetail, setSelectedExtrusionDetail]
    = useState<SelectedExtrusionDetail | null>(null)
  const [columnWidths, setColumnWidths] = useState<ColumnWidthMap>({})
  const [tableView, setTableView] = useState<DashboardTableView>(EMPTY_TABLE_VIEW)
  const [closingOrderId, setClosingOrderId] = useState<string | null>(null)
  const [searchParams, setSearchParams] = useSearchParams()
  const page = Number(searchParams.get('page')) || 1
  const pageSize = Number(searchParams.get('pageSize')) || DEFAULT_PAGE_SIZE
  const activeStatus = normalizeStatusTab(searchParams.get('status'))
  const searchParamValues = useMemo<SearchValues>(
    () => ({
      customer: searchParams.get('customer')?.trim() ?? '',
      customerModel: searchParams.get('customerModel')?.trim() ?? '',
      materialCode: searchParams.get('materialCode')?.trim() ?? '',
      orderDate: searchParams.get('orderDate')?.trim() ?? '',
      productionStatus: normalizeProductionStatusFilter(
        searchParams.get('productionStatus'),
      ),
      projectNo: searchParams.get('projectNo')?.trim() ?? '',
      model: searchParams.get('model')?.trim() ?? '',
    }),
    [searchParams],
  )
  const { data: modelOptions = [] } = useWorkshopOrderModels()
  const modelFilterValues = useMemo(
    () => normalizeSearchKeywords(searchParamValues.model) ?? [],
    [searchParamValues.model],
  )
  const filters = useMemo(
    () => ({
      customer: searchParamValues.customer || undefined,
      customerModel: searchParamValues.customerModel || undefined,
      materialCode: searchParamValues.materialCode || undefined,
      orderDate: searchParamValues.orderDate || undefined,
      productionStatus: searchParamValues.productionStatus || undefined,
      projectNo: searchParamValues.projectNo || undefined,
      model: searchParamValues.model || undefined,
      status: activeStatus,
    }),
    [activeStatus, searchParamValues],
  )
  const { data, isLoading, isPlaceholderData, error, refetch }
    = useOrderStatusDashboard({
      page,
      pageSize,
      filters,
    })
  const [isManualRefreshing, setIsManualRefreshing] = useState(false)
  // 查询/翻页/手动刷新时显示遮罩；30 秒定时轮询（库存等动态更新）静默进行
  const isUserFetching = isPlaceholderData || isManualRefreshing
  const isDataLoading = isLoading || isUserFetching
  const handleRefetch = useCallback(() => {
    setIsManualRefreshing(true)
    void refetch().finally(() => setIsManualRefreshing(false))
  }, [refetch])

  const rows = useMemo(() => data?.items ?? [], [data?.items])
  const jobColumns = data?.jobColumns ?? EMPTY_JOB_COLUMNS
  const openJobDetail = useCallback(
    (record: OrderStatusDashboardItem, jobName: string) => {
      setSelectedJobDetail({ record, jobName })
    },
    [],
  )
  const openTransferDetail = useCallback((record: OrderStatusDashboardItem) => {
    setSelectedTransferDetail({ record })
  }, [])
  const openPrecisionCuttingDetail = useCallback(
    (record: OrderStatusDashboardItem) => {
      setSelectedPrecisionCuttingDetail({ record })
    },
    [],
  )
  const openExtrusionDetail = useCallback(
    (record: OrderStatusDashboardItem) => {
      setSelectedExtrusionDetail({ record })
    },
    [],
  )
  const closeDetailModals = useCallback(() => {
    setSelectedJobDetail(null)
    setSelectedPrecisionCuttingDetail(null)
    setSelectedTransferDetail(null)
    setSelectedExtrusionDetail(null)
  }, [])
  const closeJobDetail = useCallback(() => setSelectedJobDetail(null), [])
  const closeTransferDetail = useCallback(() => setSelectedTransferDetail(null), [])
  const closePrecisionCuttingDetail = useCallback(
    () => setSelectedPrecisionCuttingDetail(null),
    [],
  )
  const closeExtrusionDetail = useCallback(
    () => setSelectedExtrusionDetail(null),
    [],
  )
  const handleResizeColumn = useCallback((columnKey: string, width: number) => {
    setColumnWidths((current) => {
      if (current[columnKey] === width) {
        return current
      }

      return { ...current, [columnKey]: width }
    })
  }, [])
  const handleCloseOrder = useCallback(
    (record: OrderStatusDashboardItem) => {
      if (!record.id) {
        message.error('当前订单缺少 ID，无法结案')
        return
      }

      const orderLabel = record.project_no || '当前订单'

      modal.confirm({
        title: '确认结案',
        content:
          `确定将订单 ${orderLabel} 标记为已结案吗？`
          + '结案后新增生产工单时将无法再关联该订单。',
        okText: '确认结案',
        cancelText: '取消',
        okButtonProps: { danger: true },
        onOk: async () => {
          setClosingOrderId(record.id!)

          try {
            await updateOrderStatuses({
              ids: [record.id!],
              status: '已结案',
            })
            await queryClient.invalidateQueries({
              queryKey: [ORDER_STATUS_DASHBOARD_KEY],
            })
            message.success('订单已结案')
          }
          catch (err) {
            message.error(
              err instanceof Error
                ? err.message
                : '订单结案失败，请稍后重试',
            )
          }
          finally {
            setClosingOrderId(null)
          }
        },
      })
    },
    [message, modal, queryClient, updateOrderStatuses],
  )

  const columnFilters = useMemo(
    () =>
      createDashboardColumnFilters({
        jobColumns,
        // 表头筛选其他列时，Ant Design 只回传菜单中存在的值，需保留手输的部分型号。
        modelOptions: Array.from(new Set([...modelOptions, ...modelFilterValues])),
        rows,
      }),
    [jobColumns, modelFilterValues, modelOptions, rows],
  )

  const baseColumns = useMemo(
    () =>
      createOrderStatusDashboardColumns({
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
      }),
    [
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
    ],
  )

  const resizedColumns = useMemo(
    () => applyColumnWidths(baseColumns, columnWidths, handleResizeColumn),
    [baseColumns, columnWidths, handleResizeColumn],
  )

  const columns = useMemo(
    () => applyDashboardTableView(resizedColumns, tableView),
    [resizedColumns, tableView],
  )

  const tableWidth = getTableColumnWidth(columns)
  const visibleRows = useMemo(() => getVisibleDashboardRows(rows, columns), [rows, columns])
  const {
    handleExportCurrentPage,
    isExporting,
    preloadOrderStatusDashboardExcel,
  } = useOrderStatusDashboardExport({
    rows: visibleRows,
    jobColumns,
    startIndex: (page - 1) * pageSize,
  })

  const handleSearch = useCallback((submittedValues: SearchValues) => {
    const next = new URLSearchParams(searchParams)

    setOrDeleteParam(next, 'customer', submittedValues.customer)
    setOrDeleteParam(next, 'customerModel', submittedValues.customerModel)
    setOrDeleteParam(next, 'materialCode', submittedValues.materialCode)
    setOrDeleteParam(next, 'orderDate', submittedValues.orderDate)
    setOrDeleteParam(next, 'productionStatus', submittedValues.productionStatus)
    setOrDeleteParam(next, 'projectNo', submittedValues.projectNo)
    setOrDeleteParam(next, 'model', submittedValues.model)
    next.set('page', '1')
    setSearchParams(next)
    closeDetailModals()
  }, [closeDetailModals, searchParams, setSearchParams])

  const handleResetSearch = useCallback(() => {
    setTableView(EMPTY_TABLE_VIEW)
    const next = new URLSearchParams(searchParams)

    next.delete('customer')
    next.delete('customerModel')
    next.delete('materialCode')
    next.delete('orderDate')
    next.delete('productionStatus')
    next.delete('projectNo')
    next.delete('model')
    next.set('page', '1')
    setSearchParams(next)
    closeDetailModals()
  }, [closeDetailModals, searchParams, setSearchParams])

  const handleTableChange: TableProps<OrderStatusDashboardItem>['onChange'] = (
    _pagination,
    tableFilters,
    sorter,
    extra,
  ) => {
    const activeSorter = Array.isArray(sorter) ? sorter[0] : sorter
    setTableView({
      filters: tableFilters,
      sortColumnKey: activeSorter?.columnKey === undefined ? null : String(activeSorter.columnKey),
      sortOrder: activeSorter?.order ?? null,
    })
    if (extra.action !== 'filter') {
      return
    }

    // 其他列的筛选会按菜单顺序回传型号，顺序改变不应重写搜索文字或跳回第一页。
    const selectedModels = new Set((tableFilters.product_model ?? []).map(String).filter(Boolean))
    if (selectedModels.size === modelFilterValues.length && modelFilterValues.every(model => selectedModels.has(model))) {
      return
    }

    const next = new URLSearchParams(searchParams)
    setOrDeleteParam(next, 'model', Array.from(selectedModels).join(','))
    next.set('page', '1')
    setSearchParams(next)
    closeDetailModals()
  }

  function handleStatusTabChange(nextStatus: string) {
    const normalizedStatus = normalizeStatusTab(nextStatus)
    const next = new URLSearchParams(searchParams)

    if (normalizedStatus === '生产中') {
      next.delete('status')
    }
    else {
      next.set('status', normalizedStatus)
    }

    next.set('page', '1')
    setSearchParams(next)
    closeDetailModals()
  }

  const tabContent = (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <OrderStatusDashboardSearchBar
        isSearching={isUserFetching && !isLoading}
        onReset={handleResetSearch}
        onSearch={handleSearch}
        searchValues={searchParamValues}
      />

      <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-text-secondary tabular-nums">
        <span>岗位 {jobColumns.length}</span>
        {canManageStatus && (
          <span>
            本页 {visibleRows.filter(record => canCloseDashboardOrder({ canManageStatus, record })).length} 个订单可结案
          </span>
        )}
      </div>

      <div className="[container-type:size] min-h-0 flex-1 overflow-auto">
        <TableState loading={isLoading && !data} error={error} hasData={Boolean(data)} onRetry={handleRefetch}>
          <Table<OrderStatusDashboardItem>
            rowKey="id"
            bordered
            size="small"
            components={DENSE_TABLE_COMPONENTS}
            loading={{ spinning: isDataLoading, description: '数据加载中...' }}
            columns={columns}
            dataSource={rows}
            pagination={false}
            scroll={{
              x: tableWidth,
              y: '100%',
              scrollToFirstRowOnChange: true,
            }}
            onChange={handleTableChange}
            sticky={{ offsetHeader: 0 }}
            summary={pageData =>
              renderOrderStatusSummary({ columns, jobColumns, rows: pageData })}
            locale={{ emptyText: <TableEmpty title="暂无订单现状数据" description="请调整筛选条件后查询" /> }}
            rowClassName={(record, index) =>
              record.productionStatus === '延期'
                ? 'bg-error/5 dark:bg-error/10'
                : record.productionStatus === '预警'
                  ? 'bg-warning/5 dark:bg-warning/10'
                  : zebraRowClassName(record, index)}
            classNames={{ body: { row: 'h-6' } }}
            styles={{ section: TABLE_SECTION_STYLE }}
          />
        </TableState>
      </div>

      <div className="flex shrink-0 justify-end">
        <AppPagination
          total={data?.total ?? 0}
          defaultPageSize={DEFAULT_PAGE_SIZE}
          pageSizeOptions={['10', '20', '50', '100', '500']}
        />
      </div>
    </div>
  )

  return (
    <div className="h-full min-h-0 overflow-hidden">
      <Tabs
        className="h-full"
        classNames={{ body: 'h-full', content: 'h-full' }}
        activeKey={activeStatus}
        items={STATUS_TABS.map(tab => ({
          ...tab,
          children: tab.key === activeStatus ? tabContent : undefined,
        }))}
        onChange={handleStatusTabChange}
        styles={{ header: { marginBottom: 12 } }}
        tabBarExtraContent={(
          <OrderStatusDashboardHeader
            canExportCurrentPage={canExportCurrentPage}
            exportDisabled={isDataLoading || visibleRows.length === 0}
            isExporting={isExporting}
            isRefreshing={isUserFetching && !isLoading}
            onExport={handleExportCurrentPage}
            onPreloadExport={preloadOrderStatusDashboardExcel}
            onRefetch={handleRefetch}
          />
        )}
      />

      {selectedJobDetail
        ? (
            <ProductionDetailModal
              detail={selectedJobDetail}
              onClose={closeJobDetail}
            />
          )
        : null}

      {selectedTransferDetail
        ? (
            <TransferDetailModal
              detail={selectedTransferDetail}
              onClose={closeTransferDetail}
            />
          )
        : null}

      {selectedPrecisionCuttingDetail
        ? (
            <PrecisionCuttingDetailModal
              detail={selectedPrecisionCuttingDetail}
              onClose={closePrecisionCuttingDetail}
            />
          )
        : null}

      {selectedExtrusionDetail
        ? (
            <ExtrusionDetailModal
              detail={selectedExtrusionDetail}
              onClose={closeExtrusionDetail}
            />
          )
        : null}
    </div>
  )
}
