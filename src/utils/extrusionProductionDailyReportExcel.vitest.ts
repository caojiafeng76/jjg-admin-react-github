import type { ExtrusionProductionDailyReportRow } from '@/services/apiExtrusionProductionDailyReport'

import { formatLocalDateYmd } from '@utils/excelStyleUtils'
import { describe, expect, it } from 'vitest'
import * as XLSX from 'xlsx-js-style'
import {
  createExtrusionProductionDailyReportWorkbook,
  getExtrusionProductionDailyReportExportFilename,
} from './extrusionProductionDailyReportExcel'

describe('extrusionProductionDailyReportExcel', () => {
  it('writes numeric metric cells with cell formats and local date filename', () => {
    const workbook = createExtrusionProductionDailyReportWorkbook([
      {
        id: 'ext-1',
        productionDate: '2026-06-01',
        shift: '白班',
        shiftLeaderName: '张三',
        machineName: '1号挤压机',
        unifiedDeviceNo: 'EXT-01',
        projectNo: 'P-100',
        productModel: 'M-1',
        customer: '客户A',
        customerModel: 'CM-1',
        materialName: '6063',
        orderLengthMm: 6000,
        theoreticalUnitWeightKgPerMeter: 1.23456,
        dieNo: 'DIE-01',
        billetQuantity: 10,
        billetInputWeightKg: 100.556,
        actualOutputLengthMm: 5980,
        actualUnitWeightKg: 1.24567,
        actualQuantity: 9,
        theoreticalOutputCount: 10,
        theoreticalOutputWeightKg: 88.234,
        actualOutputWeightKg: 85.123,
        scrapWeightKg: 5.432,
        tailingWeightKg: 2.1,
        materialYield: 84.654,
        remark: '正常',
        isAudited: true,
      } as unknown as ExtrusionProductionDailyReportRow,
    ])

    const buffer = XLSX.write(workbook, {
      bookType: 'xlsx',
      type: 'array',
      cellStyles: true,
    }) as ArrayBuffer
    const restored = XLSX.read(buffer, {
      type: 'array',
      cellNF: true,
      cellStyles: true,
    })
    const sheet = restored.Sheets['挤压生产日报表']

    expect(sheet.K3).toMatchObject({ t: 'n', v: 6000, z: '0' })
    expect(sheet.L3).toMatchObject({ t: 'n', v: 1.2346, z: '0.0000' })
    expect(sheet.O3).toMatchObject({ t: 'n', v: 100.56, z: '0.00' })
    expect(sheet.X3).toMatchObject({ t: 'n', v: 84.65, z: '0.00' })
    expect(getExtrusionProductionDailyReportExportFilename()).toBe(
      `挤压生产日报表_${formatLocalDateYmd()}.xlsx`,
    )
  })
})
