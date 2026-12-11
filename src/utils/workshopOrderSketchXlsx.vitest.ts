// @vitest-environment jsdom

import JSZip from 'jszip'
import { describe, expect, it } from 'vitest'
import * as XLSX from 'xlsx-js-style'

import {
  embedSketchFilesIntoFirstWorksheet,
  extractFirstWorksheetSketchFiles,
} from './workshopOrderSketchXlsx'

function createWorkbookBuffer() {
  const workbook = XLSX.utils.book_new()
  const worksheet = XLSX.utils.aoa_to_sheet([
    ['简图', '项目号'],
    ['', '26051509-01'],
  ])
  XLSX.utils.book_append_sheet(workbook, worksheet, '车间订单')

  return XLSX.write(workbook, {
    type: 'array',
    bookType: 'xlsx',
  }) as ArrayBuffer
}

describe('workshop order sketch xlsx helpers', () => {
  it('embeds and extracts an EMF sketch anchored to the expected row', async () => {
    const sketchBytes = new Uint8Array([1, 2, 3, 4]).buffer
    const workbookBuffer = createWorkbookBuffer()
    const outputBuffer = await embedSketchFilesIntoFirstWorksheet(
      workbookBuffer,
      [
        {
          rowNumber: 2,
          columnNumber: 2,
          fileName: 'sketch.emf',
          extension: 'emf',
          mimeType: 'image/x-emf',
          data: sketchBytes,
        },
      ],
    )

    const zip = await JSZip.loadAsync(outputBuffer)
    expect(zip.file('xl/media/workshop-sketch-1.emf')).toBeTruthy()

    const contentTypes = await zip.file('[Content_Types].xml')?.async('string')
    expect(contentTypes).toContain('Extension="emf"')
    expect(contentTypes).toContain(
      'ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"',
    )

    const drawingXml = await zip
      .file('xl/drawings/drawing1.xml')
      ?.async('string')
    expect(drawingXml).toContain('<xdr:row>1</xdr:row>')

    const drawingDoc = new DOMParser().parseFromString(
      drawingXml ?? '',
      'application/xml',
    )
    const from = Array.from(drawingDoc.getElementsByTagName('*')).find(
      element => element.localName === 'from',
    )
    const blip = Array.from(drawingDoc.getElementsByTagName('*')).find(
      element => element.localName === 'blip',
    )

    expect(
      Array.from(from?.children ?? []).find(
        element => element.localName === 'col',
      )?.textContent,
    ).toBe('1')

    if (!blip) {
      throw new Error('Expected drawing blip element')
    }

    expect(
      blip.getAttributeNS(
        'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
        'embed',
      ),
    ).toBe('rId1')

    const extracted = await extractFirstWorksheetSketchFiles(outputBuffer)
    const sketch = extracted.get(2)

    expect(sketch?.fileName).toBe('workshop-sketch-1.emf')
    expect(sketch?.extension).toBe('emf')
    expect(new Uint8Array(sketch?.data ?? new ArrayBuffer(0))).toEqual(
      new Uint8Array([1, 2, 3, 4]),
    )
  })

  it('extracts oneCellAnchor drawings and deduplicates identical embedded media files', async () => {
    const sharedBytes = new Uint8Array([9, 8, 7, 6]).buffer
    const outputBuffer = await embedSketchFilesIntoFirstWorksheet(
      createWorkbookBuffer(),
      [
        {
          rowNumber: 2,
          columnNumber: 1,
          fileName: 'dup-1.png',
          extension: 'png',
          mimeType: 'image/png',
          data: sharedBytes,
        },
        {
          rowNumber: 3,
          columnNumber: 1,
          fileName: 'dup-2.png',
          extension: 'png',
          mimeType: 'image/png',
          data: new Uint8Array([9, 8, 7, 6]).buffer,
        },
      ],
    )

    const zip = await JSZip.loadAsync(outputBuffer)
    const mediaPaths = Object.keys(zip.files).filter(
      name => name.startsWith('xl/media/') && !zip.files[name].dir,
    )
    expect(mediaPaths).toEqual(['xl/media/workshop-sketch-1.png'])

    const drawingXml = await zip.file('xl/drawings/drawing1.xml')?.async('string')
    const oneCellXml = (drawingXml ?? '')
      .replace(/<(\/)?xdr:twoCellAnchor\b[^>]*>/g, '<$1xdr:oneCellAnchor>')
      .replace(/<xdr:to>[\s\S]*?<\/xdr:to>/g, '')
    zip.file('xl/drawings/drawing1.xml', oneCellXml)
    const oneCellBuffer = await zip.generateAsync({ type: 'arraybuffer' })

    const extracted = await extractFirstWorksheetSketchFiles(oneCellBuffer)
    expect(extracted.size).toBe(2)
    expect(extracted.get(2)?.fileName).toBe('workshop-sketch-1.png')
    expect(extracted.get(3)?.fileName).toBe('workshop-sketch-1.png')
  })
})
