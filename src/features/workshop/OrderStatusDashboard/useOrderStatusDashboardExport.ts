import type {
  OrderStatusDashboardItem,
  OrderStatusJobColumn,
} from '@/services/apiOrderStatusDashboard'
import { App } from 'antd'
import { useState } from 'react'
import { getUserErrorMessage } from '@/utils/errorHandler'
import { feedbackText } from '@/utils/feedbackText'

function loadOrderStatusDashboardExcel() {
  return import('@/utils/orderStatusDashboardExcel')
}

export function preloadOrderStatusDashboardExcel() {
  void loadOrderStatusDashboardExcel()
}

function snapshotDashboardRowsForExport(
  rows: readonly OrderStatusDashboardItem[],
): OrderStatusDashboardItem[] {
  return rows.map(row => ({
    ...row,
    jobOutputs: { ...row.jobOutputs },
    transferWorkshops: row.transferWorkshops ? [...row.transferWorkshops] : [],
    reworkRepairInfo: row.reworkRepairInfo
      ? { ...row.reworkRepairInfo }
      : {
          totalQuantity: 0,
          pendingWorkshopCount: 0,
          pendingProductionCount: 0,
          pendingTechnicalCount: 0,
          pendingQualityCount: 0,
          completedCount: 0,
        },
  }))
}

function snapshotJobColumnsForExport(
  jobColumns: readonly OrderStatusJobColumn[],
): OrderStatusJobColumn[] {
  return jobColumns.map(column => ({ ...column }))
}

export function useOrderStatusDashboardExport({
  rows,
  jobColumns,
  startIndex,
}: {
  rows: readonly OrderStatusDashboardItem[]
  jobColumns: readonly OrderStatusJobColumn[]
  startIndex: number
}) {
  const { message } = App.useApp()
  const [isExporting, setIsExporting] = useState(false)

  async function handleExportCurrentPage(): Promise<void> {
    if (rows.length === 0) {
      message.warning('当前页没有可导出的订单现状数据')
      return
    }

    try {
      // 仅对导出必需字段与可变集合做轻量不可变快照，避免整页深克隆再经 Worker 二次 structuredClone。
      const exportRows = snapshotDashboardRowsForExport(rows)
      const exportJobColumns = snapshotJobColumnsForExport(jobColumns)
      setIsExporting(true)
      message.open({
        key: 'order-status-dashboard-export',
        type: 'loading',
        content: '正在导出当前页订单现状...',
        duration: 0,
      })

      const { exportOrderStatusDashboardToExcel }
        = await loadOrderStatusDashboardExcel()
      await exportOrderStatusDashboardToExcel(exportRows, exportJobColumns, startIndex)
      message.success({
        key: 'order-status-dashboard-export',
        content: feedbackText.exported('订单现状', exportRows.length),
      })
    }
    catch (error) {
      message.error({
        key: 'order-status-dashboard-export',
        content: getUserErrorMessage(error, feedbackText.failed('导出', '订单现状')),
      })
    }
    finally {
      setIsExporting(false)
    }
  }

  return {
    handleExportCurrentPage,
    isExporting,
    preloadOrderStatusDashboardExcel,
  }
}
