// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from 'vitest'
import { exportWorkOrdersAsExcel } from '@/features/packaging-process/WorkOrderList/workOrdersExcelDocument'
import * as apiPackagingWorkOrders from '@/services/apiPackagingWorkOrders'
import { exportAttendanceLateEarlyExcel, exportAttendanceMonthlyExcel } from './attendanceMonthlyExcel'
import { exportCostAccountingToExcel } from './costAccountingExcel'
import * as excelExportWorkerModule from './excelExportWorker'
import { exportMaterialTransfersToExcel } from './materialTransferExcel'
import { exportOrderStatusDashboardToExcel } from './orderStatusDashboardExcel'
import { exportProductionScheduledPlanToExcel } from './productionSchedulingPlanExcel'
import { exportQualityIssueRecordsToExcel } from './qualityIssueRecordExcel'
import {
  exportYoumaiDelayApplicationToExcel,
  exportYoumaiFinishedGoodsStockOutToExcel,
} from './youmaiFinishedGoodsStockOutExport'

describe('excel export worker dispatch and fallback', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('dispatches all worker-enabled exports through buildExcelInWorker when Worker succeeds', async () => {
    const buildSpy = vi
      .spyOn(excelExportWorkerModule, 'buildExcelInWorker')
      .mockResolvedValue({
        buffer: new ArrayBuffer(8),
        filename: 'mock.xlsx',
      })
    const downloadSpy = vi
      .spyOn(excelExportWorkerModule, 'downloadExcelBuffer')
      .mockImplementation(() => {})
    vi.spyOn(apiPackagingWorkOrders, 'getAllPackagingWorkOrders').mockResolvedValue([
      {
        id: 'pack-1',
        work_date: '2026-12-01',
        employee_id: 'emp-1',
        employee_name: '张三',
        project_no: 'P-1',
        product_model: 'M-1',
        quantity: 10,
      } as never,
    ])

    await exportOrderStatusDashboardToExcel([{} as never], [])
    await exportAttendanceMonthlyExcel([], 2026, 12)
    await exportAttendanceLateEarlyExcel([])
    await exportCostAccountingToExcel([])
    await exportProductionScheduledPlanToExcel([])
    await exportMaterialTransfersToExcel([], new Map([['P-1', { transferTotal: 1, orderQuantity: 2, completionRate: 50, isCompleted: false }]]))
    await exportYoumaiFinishedGoodsStockOutToExcel([])
    await exportYoumaiDelayApplicationToExcel([], {
      expectedDeliveryDate: '2026-12-14',
      abnormalReason: '库存不足，需加工',
    })
    await exportWorkOrdersAsExcel({ searchParams: {} })
    await exportQualityIssueRecordsToExcel([])

    expect(buildSpy.mock.calls.map(([req]) => req.kind)).toEqual([
      'orderStatusDashboard',
      'attendanceMonthly',
      'attendanceLateEarly',
      'costAccounting',
      'productionScheduledPlan',
      'materialTransfer',
      'youmaiFinishedGoodsStockOut',
      'youmaiDelayApplication',
      'packagingWorkOrders',
      'qualityIssueRecords',
    ])
    expect(downloadSpy).toHaveBeenCalledTimes(10)
  })

  it('falls back cleanly to main-thread workbook builders when Worker fails', async () => {
    vi.spyOn(excelExportWorkerModule, 'buildExcelInWorker').mockRejectedValue(
      new Error('worker unavailable'),
    )
    const downloadSpy = vi
      .spyOn(excelExportWorkerModule, 'downloadExcelBuffer')
      .mockImplementation(() => {})
    vi.spyOn(apiPackagingWorkOrders, 'getAllPackagingWorkOrders').mockResolvedValue([
      {
        id: 'pack-1',
        work_date: '2026-12-01',
        employee_id: 'emp-1',
        employee_name: '张三',
        project_no: 'P-1',
        product_model: 'M-1',
        quantity: 10,
      } as never,
    ])

    await exportCostAccountingToExcel([])
    await exportAttendanceLateEarlyExcel([])
    await exportProductionScheduledPlanToExcel([])
    await exportMaterialTransfersToExcel([])
    await exportYoumaiFinishedGoodsStockOutToExcel([])
    await exportYoumaiDelayApplicationToExcel([], {
      expectedDeliveryDate: '2026-12-14',
      abnormalReason: '库存不足，需加工',
    })
    await exportWorkOrdersAsExcel({ searchParams: {} })
    await exportQualityIssueRecordsToExcel([])

    expect(downloadSpy).toHaveBeenCalledTimes(8)
    for (const [buffer, filename] of downloadSpy.mock.calls) {
      expect(buffer.byteLength).toBeGreaterThan(0)
      expect(filename).toMatch(/\.xlsx$/)
    }
  })
})
