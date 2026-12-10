import JSZip from 'jszip'

export interface ExcelPrintMargins {
  left: number
  right: number
  top: number
  bottom: number
  header: number
  footer: number
}

export interface ExcelPrintSetupOptions {
  /** ECMA-376 纸张代码，9 = A4 */
  paperSize?: number
  orientation?: 'portrait' | 'landscape'
  /** 打印缩放比例（10~400），默认不写入 */
  scale?: number
  margins?: ExcelPrintMargins
  horizontalCentered?: boolean
  verticalCentered?: boolean
  /** 冻结前 N 行（例如 1 表示冻结首行表头） */
  freezeRowCount?: number
  /** 目标工作表在 xlsx 压缩包内的路径，默认 xl/worksheets/sheet1.xml */
  sheetPath?: string
}

const DEFAULT_SHEET_PATH = 'xl/worksheets/sheet1.xml'

const PRINT_OPTIONS_TAG_PATTERN
  = /<(?:\w+:)?printOptions\b[^>]*\/>|<(?:\w+:)?printOptions\b[^>]*>[\s\S]*?<\/(?:\w+:)?printOptions>/g
const PAGE_MARGINS_TAG_PATTERN
  = /<(?:\w+:)?pageMargins\b[^>]*\/>|<(?:\w+:)?pageMargins\b[^>]*>[\s\S]*?<\/(?:\w+:)?pageMargins>/g
const PAGE_SETUP_TAG_PATTERN
  = /<(?:\w+:)?pageSetup\b[^>]*\/>|<(?:\w+:)?pageSetup\b[^>]*>[\s\S]*?<\/(?:\w+:)?pageSetup>/g

/**
 * ECMA-376 CT_Worksheet 中位于 printOptions / pageMargins / pageSetup 之后的节点。
 * 保持规范子元素顺序，避免 Excel 打开时触发内容修复提示。
 */
const TRAILING_WORKSHEET_TAG_PATTERN
  = /<(?:\w+:)?(?:headerFooter|rowBreaks|colBreaks|customProperties|cellWatches|ignoredErrors|smartTags|drawing|drawingHF|legacyDrawing|legacyDrawingHF|picture|oleObjects|controls|webPublishItems|tableParts|extLst)\b|<\/(?:\w+:)?worksheet>/

const PANE_TAG_PATTERN
  = /<(?:\w+:)?pane\b[^>]*\/>|<(?:\w+:)?pane\b[^>]*>[\s\S]*?<\/(?:\w+:)?pane>/g

function buildFreezePaneXml(freezeRowCount: number): string {
  return `<pane ySplit="${freezeRowCount}" topLeftCell="A${freezeRowCount + 1}" activePane="bottomLeft" state="frozen"/>`
}

/**
 * 向工作表 XML 注入冻结前 N 行的 <pane> 配置，并清理旧节点以保证幂等。
 */
export function injectWorksheetFreezeRowsXml(
  worksheetXml: string,
  freezeRowCount?: number,
): string {
  if (!freezeRowCount || !Number.isInteger(freezeRowCount) || freezeRowCount <= 0) {
    return worksheetXml
  }

  const paneXml = buildFreezePaneXml(freezeRowCount)
  const openMatch = /<(?:\w+:)?sheetView\b/.exec(worksheetXml)

  if (openMatch) {
    const tagEnd = worksheetXml.indexOf('>', openMatch.index)
    if (tagEnd === -1) {
      return worksheetXml
    }

    const prefix = openMatch[0].includes(':')
      ? openMatch[0].slice(1, openMatch[0].indexOf(':') + 1)
      : ''
    const tagName = `${prefix}sheetView`

    if (worksheetXml[tagEnd - 1] === '/') {
      const openTagWithoutSlash = worksheetXml.slice(openMatch.index, tagEnd - 1).trimEnd()
      return (
        `${worksheetXml.slice(0, openMatch.index)
        }${openTagWithoutSlash}>${paneXml}</${tagName}>${
          worksheetXml.slice(tagEnd + 1)}`
      )
    }

    const restXml = worksheetXml.slice(tagEnd + 1)
    const closeMatch = /<\/(?:\w+:)?sheetView>/.exec(restXml)
    if (!closeMatch) {
      return worksheetXml
    }

    const innerXml = restXml.slice(0, closeMatch.index).replace(PANE_TAG_PATTERN, '')
    return (
      worksheetXml.slice(0, tagEnd + 1)
      + paneXml
      + innerXml
      + restXml.slice(closeMatch.index)
    )
  }

  const sheetDataMatch = /<(?:\w+:)?sheetData\b/.exec(worksheetXml)
  if (!sheetDataMatch) {
    return worksheetXml
  }

  const sheetViewsXml = `<sheetViews><sheetView workbookViewId="0">${paneXml}</sheetView></sheetViews>`
  return (
    worksheetXml.slice(0, sheetDataMatch.index)
    + sheetViewsXml
    + worksheetXml.slice(sheetDataMatch.index)
  )
}

function serializeAttributes(
  attributes: Array<[string, string | number | undefined]>,
): string {
  return attributes
    .filter(([, value]) => value !== undefined)
    .map(([key, value]) => `${key}="${value}"`)
    .join(' ')
}

function buildPrintOptionsXml(options: ExcelPrintSetupOptions): string {
  const attrs = serializeAttributes([
    ['horizontalCentered', options.horizontalCentered ? '1' : undefined],
    ['verticalCentered', options.verticalCentered ? '1' : undefined],
  ])
  return attrs ? `<printOptions ${attrs}/>` : ''
}

function buildPageMarginsXml(margins?: ExcelPrintMargins): string {
  if (!margins) {
    return ''
  }

  const attrs = serializeAttributes([
    ['left', margins.left],
    ['right', margins.right],
    ['top', margins.top],
    ['bottom', margins.bottom],
    ['header', margins.header],
    ['footer', margins.footer],
  ])
  return `<pageMargins ${attrs}/>`
}

function buildPageSetupXml(options: ExcelPrintSetupOptions): string {
  const attrs = serializeAttributes([
    ['paperSize', options.paperSize],
    ['scale', options.scale],
    ['orientation', options.orientation],
  ])
  return attrs ? `<pageSetup ${attrs}/>` : ''
}

/**
 * 向工作表 XML 注入 printOptions / pageMargins / pageSetup 配置，并清理旧节点以保证幂等。
 */
export function injectWorksheetPrintSetupXml(
  worksheetXml: string,
  options: ExcelPrintSetupOptions,
): string {
  const withFreezeXml = injectWorksheetFreezeRowsXml(
    worksheetXml,
    options.freezeRowCount,
  )
  const printOptionsXml = buildPrintOptionsXml(options)
  const pageMarginsXml = buildPageMarginsXml(options.margins)
  const pageSetupXml = buildPageSetupXml(options)
  const injectedXml = `${printOptionsXml}${pageMarginsXml}${pageSetupXml}`

  if (!injectedXml) {
    return withFreezeXml
  }

  const cleanedXml = withFreezeXml
    .replace(PRINT_OPTIONS_TAG_PATTERN, '')
    .replace(PAGE_MARGINS_TAG_PATTERN, '')
    .replace(PAGE_SETUP_TAG_PATTERN, '')

  const match = TRAILING_WORKSHEET_TAG_PATTERN.exec(cleanedXml)
  if (!match || match.index === undefined) {
    throw new Error('工作表 XML 缺少结束标签 </worksheet>')
  }

  return (
    cleanedXml.slice(0, match.index)
    + injectedXml
    + cleanedXml.slice(match.index)
  )
}

/**
 * 为已生成的 xlsx 二进制缓冲区写入页面打印设置与页边距。
 */
export async function applyExcelPrintSetup(
  workbookBuffer: ArrayBuffer,
  options: ExcelPrintSetupOptions,
): Promise<ArrayBuffer> {
  const sheetPath = options.sheetPath ?? DEFAULT_SHEET_PATH
  const zip = await JSZip.loadAsync(workbookBuffer)
  const sheetFile = zip.file(sheetPath)

  if (!sheetFile) {
    throw new Error(`未在工作簿中找到工作表文件：${sheetPath}`)
  }

  const worksheetXml = await sheetFile.async('string')
  const updatedXml = injectWorksheetPrintSetupXml(worksheetXml, options)
  zip.file(sheetPath, updatedXml)

  return zip.generateAsync({
    type: 'arraybuffer',
    compression: 'DEFLATE',
  })
}
