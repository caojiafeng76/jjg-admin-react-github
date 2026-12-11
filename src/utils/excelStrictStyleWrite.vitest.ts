import type { WorkBook } from 'xlsx-js-style'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import vm from 'node:vm'
import { describe, expect, it } from 'vitest'
import * as XLSX from 'xlsx-js-style'

import { createVillaLiftOrdersWorkbook } from '@/features/villa-lift/OrderList/villaLiftOrdersExcelDocument'
import {
  createAttendanceLateEarlyWorkbook,
  createAttendanceMonthlyWorkbook,
} from './attendanceMonthlyExcelWorkbook'
import {
  applyCellNumberFormat,
  applyRegisterSheetStyles,
  centerAllCells,
  EXCEL_WRITE_OPTIONS,
} from './excelStyleUtils'
import { createExtrusionProductionDailyReportWorkbook } from './extrusionProductionDailyReportExcel'
import { createLaborProtectionRequisitionsWorkbook } from './laborProtectionRequisitionExport'
import { createOrderStatusDashboardWorkbook } from './orderStatusDashboardExcelWorkbook'
import { createProductionDailyReportWorkbook } from './productionDailyReportExcelWorkbook'
import { createProductionOrderWorkbook } from './productionOrderExcelWorkbook'
import { createProductionOrderNightSnackWorkbook } from './productionOrderNightSnackExcel'
import {
  createToolingDataExportWorkbook,
  createToolingDataMonthlySummaryWorkbook,
} from './toolingDataExcel'
import { createToolingStockOutWorkbook } from './toolingStockOutExport'
import { createYoumaiFinishedGoodsStockOutWorkbook } from './youmaiFinishedGoodsStockOutWorkbook'

function loadStrictModeXlsx(): typeof XLSX {
  const xlsxBundlePath = resolve(
    process.cwd(),
    'node_modules/xlsx-js-style/dist/xlsx.min.js',
  )
  const strictSource = `"use strict";\n${readFileSync(xlsxBundlePath, 'utf8')}`
  const mod = { exports: {} as typeof XLSX }
  vm.runInNewContext(strictSource, {
    module: mod,
    exports: mod.exports,
    require: createRequire(xlsxBundlePath),
    Buffer,
    process,
    console,
    Uint8Array,
    ArrayBuffer,
  })
  return mod.exports
}

const strictXlsx = loadStrictModeXlsx()

function assertStyleTreeWritable(value: unknown, path: string, seen = new Set<object>()) {
  if (!value || typeof value !== 'object') {
    return
  }
  if (seen.has(value)) {
    return
  }
  seen.add(value)

  expect(Object.isFrozen(value), `${path} 不应被冻结`).toBe(false)
  expect(Object.isExtensible(value), `${path} 应保持可扩展`).toBe(true)

  for (const [key, child] of Object.entries(value)) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key)
    expect(descriptor?.writable, `${path}.${key} 应可写`).toBe(true)
    assertStyleTreeWritable(child, `${path}.${key}`, seen)
  }
}

function assertWorkbookStrictWritePasses(wb: WorkBook, label: string) {
  for (const sheetName of wb.SheetNames) {
    const ws = wb.Sheets[sheetName]
    for (const [ref, cell] of Object.entries(ws)) {
      if (ref.startsWith('!') || !cell || typeof cell !== 'object') {
        continue
      }
      if ('s' in cell && cell.s) {
        assertStyleTreeWritable(cell.s, `${label}!${sheetName}!${ref}.s`)
      }
    }
  }

  const output = strictXlsx.write(wb, {
    ...EXCEL_WRITE_OPTIONS,
    bookType: 'xlsx',
    type: 'array',
  }) as Uint8Array | ArrayBuffer
  const byteLength = output instanceof ArrayBuffer ? output.byteLength : output.byteLength
  expect(byteLength, `${label} 严格模式写入应生成非空 xlsx`).toBeGreaterThan(0)
}

const EXCEL_STYLE_SOURCE_FILES = [
  'src/utils/excelStyleUtils.ts',
  'src/utils/youmaiFinishedGoodsStockOutWorkbook.ts',
  'src/utils/toolingStockOutExport.ts',
  'src/utils/extrusionProductionDailyReportExcel.ts',
  'src/utils/attendanceMonthlyExcelWorkbook.ts',
  'src/utils/toolingDataExcel.ts',
  'src/utils/laborProtectionRequisitionExport.ts',
  'src/utils/productionOrderNightSnackExcel.ts',
  'src/utils/productionOrderExcelWorkbook.ts',
  'src/utils/productionDailyReportSummaryWorksheet.ts',
  'src/utils/productionDailyReportExcelWorkbook.ts',
  'src/utils/orderStatusDashboardExcelWorkbook.ts',
  'src/features/villa-lift/OrderList/villaLiftOrdersExcelDocument.ts',
  'supabase/functions/_shared/production-order-export-workbook.ts',
  'supabase/functions/_shared/production-daily-report-summary-worksheet.ts',
  'supabase/functions/_shared/production-daily-report-export-workbook.ts',
  'supabase/functions/_shared/production-daily-report-excel-style.ts',
] as const

describe('xlsx-js-style 严格模式写入回归校验', () => {
  it('严格模式 xlsx-js-style 写入冻结 6 位 rgb 样式时必然抛出 read only property rgb', () => {
    const wb = strictXlsx.utils.book_new()
    const ws = strictXlsx.utils.aoa_to_sheet([['测试']])
    ws.A1.s = Object.freeze({
      fill: Object.freeze({
        fgColor: Object.freeze({ rgb: 'D8E4F1' }),
      }),
    })
    strictXlsx.utils.book_append_sheet(wb, ws, 'Frozen')

    expect(() =>
      strictXlsx.write(wb, {
        ...EXCEL_WRITE_OPTIONS,
        bookType: 'xlsx',
        type: 'array',
      }),
    ).toThrow(/read only property 'rgb'/i)
  })

  it('所有前后端 Excel 样式模块均不使用 Object.freeze', () => {
    for (const relativePath of EXCEL_STYLE_SOURCE_FILES) {
      const content = readFileSync(resolve(process.cwd(), relativePath), 'utf8')
      expect(content, `${relativePath} 不应冻结 xlsx-js-style 样式对象`).not.toMatch(
        /Object\.freeze\s*\(/,
      )
    }
  })

  it('excelStyleUtils 辅助函数生成的工作表在严格模式 XLSX.write 下可安全写入且无跨表泄漏', () => {
    const buildSheetWorkbook = () => {
      const data = [
        ['台账标题'],
        ['列1', '列2', '金额'],
        ['A', 'B', 12.34],
      ]
      const wb = XLSX.utils.book_new()
      const ws = XLSX.utils.aoa_to_sheet(data)
      applyRegisterSheetStyles(ws, data)
      applyCellNumberFormat(ws.C3, '0.00')
      XLSX.utils.book_append_sheet(wb, ws, 'Register')

      const wsCenter = XLSX.utils.aoa_to_sheet([['X', 99]])
      centerAllCells(wsCenter, [['X', 99]])
      applyCellNumberFormat(wsCenter.B1, '0')
      XLSX.utils.book_append_sheet(wb, wsCenter, 'Center')
      return wb
    }

    const first = buildSheetWorkbook()
    assertWorkbookStrictWritePasses(first, 'excelStyleUtils#1')

    const second = buildSheetWorkbook()
    expect(second.Sheets.Register.A2.s.fill.fgColor.rgb).toBe('D8E4F1')
    assertWorkbookStrictWritePasses(second, 'excelStyleUtils#2')
  })

  it('全部 13 个业务工作簿构建器均可通过严格模式 xlsx-js-style 写入且互不污染', () => {
    const cases: Array<{ label: string, build: () => WorkBook }> = [
      {
        label: 'youmaiFinishedGoodsStockOut',
        build: () =>
          createYoumaiFinishedGoodsStockOutWorkbook([
            {
              id: 'y-1',
              stock_out_date: '2026-12-11',
              po_number: 'PO-001',
              contract_no: 'HT-001',
              material_code: 'M-01',
              material_name: '成品A',
              model: 'M1',
              specification: '100mm',
              length: '100',
              stock_out_quantity: 10,
              weight_kg: 12.345,
              box_count: 2,
              remarks: '测试',
              status: '已审核',
            } as never,
          ]),
      },
      {
        label: 'toolingStockOut',
        build: () =>
          createToolingStockOutWorkbook([
            {
              id: 't-1',
              stock_out_date: '2026-12-11',
              recipient: '张三',
              purpose: '精加工',
              collection_method: '领用',
              machine_no: 'M01',
              machine_name: 'CNC-1',
              tool_code: 'T001',
              tool_name: '铣刀',
              tool_spec: 'D10',
              material: '硬质合金',
              stock_out_quantity: 3,
              current_stock: 15,
              remarks: '',
            } as never,
          ]),
      },
      {
        label: 'extrusionProductionDailyReport',
        build: () =>
          createExtrusionProductionDailyReportWorkbook([
            {
              id: 'e-1',
              productionDate: '2026-12-11',
              shift: '白班',
              shiftLeaderName: '李四',
              machineName: '挤压1号',
              unifiedDeviceNo: 'EQ-1',
              projectNo: '2612-01',
              productModel: 'A1',
              customer: '客户A',
              customerModel: 'CA1',
              materialName: '6063',
              orderLengthMm: 6000,
              theoreticalUnitWeightKgPerMeter: 1.2345,
              dieNo: 'D1',
              billetQuantity: 10,
              billetInputWeightKg: 100.5,
              actualOutputLengthMm: 6000,
              actualUnitWeightKg: 1.2345,
              actualQuantity: 12,
              theoreticalOutputCount: 13,
              theoreticalOutputWeightKg: 96.3,
              actualOutputWeightKg: 88.9,
              scrapWeightKg: 4.2,
              tailingWeightKg: 3.1,
              materialYield: 88.46,
              remark: '',
              isAudited: true,
            } as never,
          ]),
      },
      {
        label: 'attendanceMonthly',
        build: () =>
          createAttendanceMonthlyWorkbook(
            [
              {
                employee_name: '张三',
                job_name: '精加工',
                order_date: '2026-12-01',
                shift: '夜班',
                work_hours: 10,
                is_external: false,
                remark: null,
              } as never,
            ],
            2026,
            12,
          ),
      },
      {
        label: 'attendanceLateEarly',
        build: () =>
          createAttendanceLateEarlyWorkbook(
            [
              {
                name: '张三',
                late_count: 1,
                late_dates: ['2026-12-01'],
                early_leave_count: 1,
                early_leave_dates: ['2026-12-02'],
              } as never,
            ],
            { startDate: '2026-12-01', endDate: '2026-12-11' },
          ),
      },
      {
        label: 'toolingDataExport',
        build: () =>
          createToolingDataExportWorkbook([
            {
              id: 'td-1',
              tool_code: 'T001',
              tool_name: '铣刀',
              tool_spec: 'D10',
              material: '合金',
              usage: '精加工',
              unit_price: 25.5,
              remarks: '',
            } as never,
          ]),
      },
      {
        label: 'toolingDataMonthlySummary',
        build: () =>
          createToolingDataMonthlySummaryWorkbook(
            [
              {
                id: 'tm-1',
                tool_code: 'T001',
                tool_name: '铣刀',
                tool_spec: 'D10',
                material: '合金',
                usage: '精加工',
                unit_price: 25.5,
                opening_quantity: 10,
                stock_in_quantity: 5,
                stock_out_quantity: 2,
                closing_quantity: 13,
                remarks: '',
              } as never,
            ],
            '2026-12',
          ),
      },
      {
        label: 'laborProtectionRequisitions',
        build: () =>
          createLaborProtectionRequisitionsWorkbook(
            [
              {
                id: 'lp-1',
                category: '手套',
                job_title: '精加工',
                machine_no: 'M01',
                machine_name: 'CNC-1',
                quantity: 2,
                recipient: '张三',
                collection_method: '领用',
                updated_at: '2026-12-11T08:00:00Z',
              } as never,
              {
                id: 'lp-2',
                category: '锯片',
                job_title: '精切',
                machine_no: 'M02',
                machine_name: '精切1号',
                quantity: 1,
                recipient: '李四',
                collection_method: '以旧换新',
                updated_at: '2026-12-11T09:00:00Z',
              } as never,
            ],
            { keyword: '测试' },
          ),
      },
      {
        label: 'productionOrderNightSnack',
        build: () => {
          const result = createProductionOrderNightSnackWorkbook([
            {
              id: 'po-n1',
              employee_id: 'emp-1',
              employee_name: '张三',
              job_name: '精加工',
              order_date: '2026-12-11',
              shift: '夜班',
              work_hours: 10,
              remark: '',
              items: [],
            } as never,
          ])
          if (!result.workbook) {
            throw new Error('Expected non-null night snack workbook')
          }
          return result.workbook
        },
      },
      {
        label: 'productionOrderWorkbook',
        build: () =>
          createProductionOrderWorkbook([
            {
              id: 'po-1',
              employee_id: 'emp-1',
              employee_name: '张三',
              employee_is_external: false,
              job_name: '精加工',
              order_date: '2026-12-11',
              shift: '白班',
              work_hours: 8,
              overtime_hours: 2,
              remark: '',
              items: [
                {
                  id: 'poi-1',
                  project_no: '2612-01',
                  product_model: 'M1',
                  customer_model: 'CM1',
                  operation: '加工',
                  length_mm: 1000,
                  incoming_qualified_quantity: 100,
                  qualified_quantity: 98,
                  raw_material_defect_quantity: 1,
                  processing_defect_quantity: 1,
                  outsource_defect_quantity: 0,
                  setup_defect_quantity: 0,
                  standard_seconds: 60,
                  extra_qualified_hours: 0,
                },
              ],
            } as never,
          ]),
      },
      {
        label: 'productionDailyReport',
        build: () =>
          createProductionDailyReportWorkbook([
            {
              id: 'dr-1',
              orderDate: '2026-12-11',
              shift: '白班',
              jobName: '精加工',
              machineName: 'CNC-1',
              projectNo: '2612-01',
              productModel: 'M1',
              customer: '客户A',
              customerModel: 'CM1',
              operation: '铣面',
              lengthMm: 1000,
              incomingQualifiedCount: 100,
              qualifiedCount: 98,
              defectCount: 2,
              qualifiedRate: 98,
              workHours: 8,
              rawMaterialDefectCount: 1,
              rawMaterialDefectReason: '划伤',
              rawMaterialDefectWeightKg: 0.5,
              processingDefectCount: 1,
              processingDefectReason: '尺寸超差',
              processingDefectWeightKg: 0.5,
              outsourceDefectCount: 0,
              outsourceDefectReason: '',
              outsourceUnit: '',
              outsourceDefectWeightKg: 0,
              setupDefectCount: 0,
              setupResponsible: '',
              setupDefectWeightKg: 0,
              employeeName: '张三',
              remark: '',
            } as never,
          ]),
      },
      {
        label: 'orderStatusDashboard',
        build: () =>
          createOrderStatusDashboardWorkbook(
            [
              {
                id: 'os-1',
                projectNo: '2612-01',
                customer: '客户A',
                productModel: 'M1',
                customerModel: 'CM1',
                materialCode: 'MC1',
                lengthMm: 1000,
                orderQuantity: 100,
                orderDate: '2026-12-11',
                deliveryDate: '2026-12-20',
                status: '生产中',
                productionStatus: '正常',
                yieldRate: 98.5,
                completionRate: 50,
                warehouseTransferQuantity: 50,
                remainingQuantity: 50,
                inventoryQuantity: 10,
                jobOutputs: { 'job-1': 50 },
                transferQuantity: 50,
                transferWorkshops: ['成品仓'],
                extrusionQuantity: 100,
                precisionCuttingQuantity: 100,
                reworkRepairInfo: {
                  pendingProductionCount: 0,
                  pendingTechnicalCount: 0,
                  pendingQualityCount: 0,
                  completedCount: 0,
                  rejectedCount: 0,
                  totalCount: 0,
                },
              } as never,
            ],
            [{ key: 'job-1', label: '精加工' } as never],
          ),
      },
      {
        label: 'villaLiftOrders',
        build: () => {
          const wb = createVillaLiftOrdersWorkbook([
            {
              id: 'vl-1',
              project_no: 'VL-01',
              customer: '客户B',
              status: 'open',
            } as never,
          ])
          if (!wb) {
            throw new Error('Expected non-null villa lift workbook')
          }
          return wb
        },
      },
    ]

    for (const item of cases) {
      const wb1 = item.build()
      assertWorkbookStrictWritePasses(wb1, `${item.label}#1`)
      const wb2 = item.build()
      assertWorkbookStrictWritePasses(wb2, `${item.label}#2`)
    }
  })
})
