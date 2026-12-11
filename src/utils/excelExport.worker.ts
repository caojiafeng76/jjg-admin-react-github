/// <reference lib="webworker" />

import type {
  ExcelExportWorkerRequest,
  ExcelExportWorkerResponse,
  ExcelExportWorkerResult,
} from './excelExportWorker'
import {
  buildAttendanceLateEarlyExcelBuffer,
  buildAttendanceMonthlyExcelBuffer,
  getAttendanceLateEarlyExportFilename,
  getAttendanceMonthlyExportFilename,
} from './attendanceMonthlyExcelWorkbook'
import {
  buildCostAccountingExcelBuffer,
  getCostAccountingExportFilename,
} from './costAccountingExcelWorkbook'
import {
  buildMaterialTransfersExcelBuffer,
  getMaterialTransfersExportFilename,
} from './materialTransferExcelWorkbook'
import {
  buildOrderStatusDashboardExcelBuffer,
  getOrderStatusDashboardExportFilename,
} from './orderStatusDashboardExcelWorkbook'
import {
  buildPackagingWorkOrdersExcelBuffer,
  getPackagingWorkOrdersExportFilename,
} from './packagingWorkOrdersExcelWorkbook'
import {
  buildProductionDailyReportExcelBuffer,
  getProductionDailyReportExportFilename,
} from './productionDailyReportExcelWorkbook'
import {
  buildProductionOrderExcelBuffer,
  getProductionOrderExportFilename,
} from './productionOrderExcelWorkbook'
import {
  buildProductionScheduledPlanExcelBuffer,
  getProductionScheduledPlanExportFilename,
} from './productionSchedulingPlanExcelWorkbook'
import {
  buildQualityIssueRecordsExcelBuffer,
  getQualityIssueRecordsExportFilename,
} from './qualityIssueRecordExcelWorkbook'
import {
  buildYoumaiDelayApplicationWorkbookBuffer,
  getYoumaiDelayApplicationExportFilename,
} from './youmaiDelayApplicationWorkbook'
import {
  buildWorkbookBuffer as buildYoumaiFinishedGoodsStockOutExcelBuffer,
  getYoumaiFinishedGoodsStockOutExportFilename,
} from './youmaiFinishedGoodsStockOutWorkbook'

// 所有 Excel 导出共用一个 Worker，xlsx-js-style 只打包一份
async function buildExcel(
  request: ExcelExportWorkerRequest,
): Promise<ExcelExportWorkerResult> {
  switch (request.kind) {
    case 'productionOrder':
      return {
        buffer: buildProductionOrderExcelBuffer(request.orders),
        filename: getProductionOrderExportFilename(),
      }
    case 'productionDailyReport':
      return {
        buffer: buildProductionDailyReportExcelBuffer(request.rows),
        filename: getProductionDailyReportExportFilename(),
      }
    case 'orderStatusDashboard': {
      const exportedAt = request.options?.exportedAtMs !== undefined
        ? new Date(request.options.exportedAtMs)
        : new Date()
      return {
        buffer: buildOrderStatusDashboardExcelBuffer(
          request.rows,
          request.jobColumns,
          request.startIndex,
          {
            exportedAt,
            tabLabel: request.options?.tabLabel,
          },
        ),
        filename: getOrderStatusDashboardExportFilename(
          request.rows.length,
          exportedAt,
        ),
      }
    }
    case 'attendanceMonthly':
      return {
        buffer: buildAttendanceMonthlyExcelBuffer(
          request.rows,
          request.year,
          request.month,
        ),
        filename: getAttendanceMonthlyExportFilename(
          request.year,
          request.month,
        ),
      }
    case 'attendanceLateEarly':
      return {
        buffer: buildAttendanceLateEarlyExcelBuffer(
          request.data,
          request.dateRange,
        ),
        filename: getAttendanceLateEarlyExportFilename(request.dateRange),
      }
    case 'costAccounting':
      return {
        buffer: buildCostAccountingExcelBuffer(request.records),
        filename: getCostAccountingExportFilename(),
      }
    case 'productionScheduledPlan':
      return {
        buffer: buildProductionScheduledPlanExcelBuffer(request.orders),
        filename: getProductionScheduledPlanExportFilename(),
      }
    case 'materialTransfer':
      return {
        buffer: buildMaterialTransfersExcelBuffer(
          request.records,
          request.orderProgressEntries,
        ),
        filename: getMaterialTransfersExportFilename(),
      }
    case 'youmaiFinishedGoodsStockOut':
      return {
        buffer: await buildYoumaiFinishedGoodsStockOutExcelBuffer(request.items),
        filename: getYoumaiFinishedGoodsStockOutExportFilename(
          request.items.length,
        ),
      }
    case 'youmaiDelayApplication':
      return {
        buffer: await buildYoumaiDelayApplicationWorkbookBuffer(
          request.items,
          request.input,
        ),
        filename: getYoumaiDelayApplicationExportFilename(
          request.items.length,
        ),
      }
    case 'packagingWorkOrders':
      return {
        buffer: buildPackagingWorkOrdersExcelBuffer(request.orders),
        filename: getPackagingWorkOrdersExportFilename(
          request.orders,
          request.searchParams,
        ),
      }
    case 'qualityIssueRecords':
      return {
        buffer: buildQualityIssueRecordsExcelBuffer(request.records),
        filename: getQualityIssueRecordsExportFilename(request.records.length),
      }
  }
}

self.onmessage = async (event: MessageEvent<ExcelExportWorkerRequest>) => {
  try {
    const { buffer, filename } = await buildExcel(event.data)
    const response: ExcelExportWorkerResponse = { buffer, filename }

    self.postMessage(response, [buffer])
  }
  catch (error) {
    const response: ExcelExportWorkerResponse = {
      error: error instanceof Error ? error.message : 'Excel 导出失败',
    }

    self.postMessage(response)
  }
}

export {}
