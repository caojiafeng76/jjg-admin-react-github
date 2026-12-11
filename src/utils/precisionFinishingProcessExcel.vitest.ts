// @vitest-environment jsdom

import type { StandardTime } from '@/services/apiStandardTimes'
import JSZip from 'jszip'
import { describe, expect, it, vi } from 'vitest'

import * as XLSX from 'xlsx-js-style'
import {
  buildPrecisionFinishingProcessExcelBuffer,
  PROCESS_SHEET_HEADERS,
} from './precisionFinishingProcessExcel'
import { extractFirstWorksheetSketchFiles } from './workshopOrderSketchXlsx'

const baseRecord = {
  id: 'row-1',
  customer: '客户A',
  model: 'M-001',
  length: 31.75,
  part_no: 'P-001',
  operation: '自动切割',
  standard_seconds: 10,
  tooling_fixture: '自动切割机',
  clamping_count: 1,
  clamping_quantity: 3,
  operator_count: 1,
  process_image_path: null,
  process_image_name: null,
  process_image_mime_type: null,
  process_image_size: null,
  process_image_uploaded_at: null,
  process_note: '通用',
  remark: '备注',
} as unknown as StandardTime

describe('precision finishing process Excel export', () => {
  it('keeps the supplied 14-column order and preserves nulls as blank cells', async () => {
    const buffer = await buildPrecisionFinishingProcessExcelBuffer([baseRecord])
    const workbook = XLSX.read(buffer, { type: 'array' })
    const sheet = workbook.Sheets['精加工产品工艺表']

    expect(sheet.A1.v).toBe('精加工产品工艺明细表')
    expect(
      XLSX.utils.sheet_to_json(sheet, { header: 1, defval: null })[1],
    ).toEqual(PROCESS_SHEET_HEADERS)
    expect(
      XLSX.utils.sheet_to_json(sheet, { header: 1, defval: null })[2],
    ).toEqual([
      1,
      '客户A',
      'M-001',
      31.75,
      'P-001',
      '自动切割',
      10,
      '自动切割机',
      1,
      3,
      1,
      '',
      '通用',
      '备注',
    ])
    expect(sheet['!merges']).toEqual([
      { s: { r: 0, c: 0 }, e: { r: 0, c: 13 } },
    ])
  })

  it('embeds the row image in the image column when resolver returns one', async () => {
    const imageRecord = {
      ...baseRecord,
      process_image_path: 'row-1/image.png',
      process_image_name: 'image.png',
      process_image_mime_type: 'image/png',
    } as StandardTime

    const buffer = await buildPrecisionFinishingProcessExcelBuffer(
      [imageRecord],
      async () => ({
        rowNumber: 0,
        fileName: 'image.png',
        extension: 'png',
        mimeType: 'image/png',
        data: new Uint8Array([1, 2, 3]).buffer,
      }),
    )

    const embedded = await extractFirstWorksheetSketchFiles(buffer)
    expect(embedded.get(3)?.fileName).toBe('workshop-sketch-1.png')
    expect(new Uint8Array(embedded.get(3)?.data ?? new ArrayBuffer(0))).toEqual(
      new Uint8Array([1, 2, 3]),
    )
  })

  it('fetches process images concurrently (bounded) and skips failed images without blocking others', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const imageRecords = Array.from({ length: 8 }, (_, idx) => ({
      ...baseRecord,
      id: `row-${idx + 1}`,
      process_image_path: `row-${idx + 1}/image.png`,
      process_image_name: `image-${idx + 1}.png`,
      process_image_mime_type: 'image/png',
    } as StandardTime))

    let active = 0
    let maxConcurrent = 0

    const buffer = await buildPrecisionFinishingProcessExcelBuffer(
      imageRecords,
      async (record) => {
        active += 1
        maxConcurrent = Math.max(maxConcurrent, active)
        await new Promise(resolve => setTimeout(resolve, 10))
        active -= 1

        if (record.id === 'row-3') {
          throw new Error('storage timeout')
        }

        const rowIndex = Number(String(record.id).replace('row-', ''))
        return {
          rowNumber: 0,
          fileName: `image-${rowIndex}.png`,
          extension: 'png',
          mimeType: 'image/png',
          data: new Uint8Array([rowIndex]).buffer,
        }
      },
    )

    expect(maxConcurrent).toBeGreaterThan(1)
    expect(maxConcurrent).toBeLessThanOrEqual(5)
    expect(warnSpy).toHaveBeenCalledTimes(1)

    const embedded = await extractFirstWorksheetSketchFiles(buffer)
    expect(embedded.size).toBe(7)
    expect(embedded.get(3)?.fileName).toBe('workshop-sketch-1.png')
    expect(embedded.get(5)).toBeUndefined()
    expect(embedded.get(10)?.fileName).toBe('workshop-sketch-7.png')

    warnSpy.mockRestore()
  })

  it('memoizes universal fixture image downloads by process_image_path and reuses one OOXML media/rId', async () => {
    const resolver = vi.fn(async () => ({
      rowNumber: 0,
      fileName: 'clamp.png',
      extension: 'png',
      mimeType: 'image/png',
      data: new Uint8Array([10, 20, 30, 40]).buffer,
    }))
    const records = Array.from({ length: 5 }, (_, index) => ({
      ...baseRecord,
      id: `shared-${index + 1}`,
      process_image_path: 'common/clamp.png',
      process_image_name: 'clamp.png',
      process_image_mime_type: 'image/png',
    })) as StandardTime[]

    const buffer = await buildPrecisionFinishingProcessExcelBuffer(
      records,
      resolver,
    )

    expect(resolver).toHaveBeenCalledTimes(1)

    const zip = await JSZip.loadAsync(buffer)
    const mediaPaths = Object.keys(zip.files).filter(
      name => name.startsWith('xl/media/') && !zip.files[name].dir,
    )
    expect(mediaPaths).toEqual(['xl/media/workshop-sketch-1.png'])

    const drawingRelsXml = await zip
      .file('xl/drawings/_rels/drawing1.xml.rels')
      ?.async('string')
    const relMatches = drawingRelsXml?.match(/Id="rId\d+"/g) ?? []
    expect(relMatches).toEqual(['Id="rId1"'])

    const embedded = await extractFirstWorksheetSketchFiles(buffer)
    expect(embedded.size).toBe(5)
    for (let row = 3; row <= 7; row += 1) {
      expect(embedded.get(row)?.fileName).toBe('workshop-sketch-1.png')
    }
  })
})
