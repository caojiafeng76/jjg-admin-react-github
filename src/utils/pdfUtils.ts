/**
 * PDF 生成工具函数
 * 提供通用的 PDF 处理功能，减少代码重复
 */

import type { ISyneyItem } from '@services/types'
import dayjs from 'dayjs'
import jsPDF from 'jspdf'

import autoTable from 'jspdf-autotable'
import { formatLocalTimestampForFilename } from './excelStyleUtils'
import { GOOGLE_FONT_CONFIG, loadGoogleFont } from './googleFontLoader'
import { formatNumberPadded } from './helps'
import {
  CACHE_CONFIG,
  FILENAME_CONFIG,
  LAYOUT_CONFIG,
  TABLE_CONFIG,
} from './pdfConstants'

/**
 * 初始化 PDF 文档（异步版本，使用 Google Font）
 * @param orientation 页面方向，默认横向
 * @returns 初始化后的 jsPDF 实例
 */
export async function initializePDF(orientation: 'p' | 'l' = 'l') {
  const doc = new jsPDF({ orientation })

  // 动态加载 Google Font
  const fontData = await loadGoogleFont()

  // 设置中文字体
  doc.addFileToVFS(GOOGLE_FONT_CONFIG.FONT_NAME, fontData)
  doc.addFont(
    GOOGLE_FONT_CONFIG.FONT_NAME,
    GOOGLE_FONT_CONFIG.FONT_FAMILY,
    GOOGLE_FONT_CONFIG.FONT_STYLE,
  )
  doc.setFont(GOOGLE_FONT_CONFIG.FONT_FAMILY, GOOGLE_FONT_CONFIG.FONT_STYLE)

  return doc
}

/**
 * 创建标准表格样式
 * @returns 表格样式配置对象
 */
export function createTableStyles() {
  return {
    headStyles: TABLE_CONFIG.HEAD_STYLES,
    styles: TABLE_CONFIG.STYLES,
    theme: TABLE_CONFIG.THEME,
    margin: TABLE_CONFIG.MARGIN,
  }
}

/**
 * 格式化数字（带缓存）
 * @param number 要格式化的数字
 * @returns 格式化后的字符串
 */
const PART_NO_COLLATOR = new Intl.Collator()

export function formatNumberWithCache(number: number): string {
  const key = number.toString()

  // O(1) Map LRU 命中时删除重插，刷新最近使用顺序
  const cached = CACHE_CONFIG.FORMATTED_NUMBERS.get(key)
  if (cached !== undefined) {
    CACHE_CONFIG.FORMATTED_NUMBERS.delete(key)
    CACHE_CONFIG.FORMATTED_NUMBERS.set(key, cached)
    return cached
  }

  const formatted = formatNumberPadded(number)

  if (CACHE_CONFIG.FORMATTED_NUMBERS.size >= CACHE_CONFIG.MAX_CACHE_SIZE) {
    const oldestKey = CACHE_CONFIG.FORMATTED_NUMBERS.keys().next().value
    if (oldestKey !== undefined) {
      CACHE_CONFIG.FORMATTED_NUMBERS.delete(oldestKey)
    }
  }

  CACHE_CONFIG.FORMATTED_NUMBERS.set(key, formatted)
  return formatted
}

/**
 * 处理并排序表格数据
 * @param items 原始项目数据
 * @returns 处理后的表格行数据
 */
export function processTableData(items: readonly ISyneyItem[]): string[][] {
  // 先拷贝再按严格弱序比较器排序与映射，避免原地打乱调用方传入数组
  return [...items]
    .sort((a, b) =>
      PART_NO_COLLATOR.compare(a.PartNo || '', b.PartNo || ''),
    )
    .map((item: ISyneyItem, index: number) => [
      (index + 1).toString(),
      item.PartNo || '',
      item.PartName || '',
      item.Spec || '',
      item.ParamSpec || '',
      item.Unit || '',
      formatNumberWithCache(item.TaxUnitPrice || 0),
      (item.Qty || 0).toString(),
      formatNumberWithCache(item.TaxTotalPrice || 0),
    ])
}

/**
 * 计算表格总计行
 * @param items 原始项目数据
 * @param totalAmount 总金额
 * @returns 总计行数据
 */
export function calculateTotals(
  items: ISyneyItem[],
  totalAmount?: number,
): string[] {
  const totalQty = items.reduce((sum, item) => (sum || 0) + (item.Qty || 0), 0)

  return [
    '*',
    '合计',
    '',
    '',
    '',
    '',
    '',
    totalQty.toString(),
    formatNumberWithCache(totalAmount || 0),
  ]
}

/**
 * 生成文档标题
 * @param doc PDF 文档实例
 * @param title 标题文本
 * @param x X 坐标偏移
 * @param y Y 坐标偏移
 */
export function addDocumentTitle(
  doc: jsPDF,
  title: string,
  x: number = LAYOUT_CONFIG.TITLE.X_OFFSET,
  y: number = LAYOUT_CONFIG.TITLE.Y_OFFSET,
) {
  doc.setFontSize(LAYOUT_CONFIG.TITLE.FONT_SIZE)
  doc.text(title, x, y)
}

/**
 * 生成页码信息
 * @param doc PDF 文档实例
 * @param currentPage 当前页码
 * @param totalPages 总页数
 */
export function addPageNumber(
  doc: jsPDF,
  currentPage: number,
  totalPages: number,
) {
  const text = `第${currentPage}页，共${totalPages}页`
  const pageSize = doc.internal.pageSize
  const pageWidth
    = typeof pageSize.getWidth === 'function'
      ? pageSize.getWidth()
      : pageSize.width
  const pageHeight
    = typeof pageSize.getHeight === 'function'
      ? pageSize.getHeight()
      : pageSize.height
  const { X_OFFSET = -150, Y_OFFSET = 10 } = LAYOUT_CONFIG.PAGE_NUMBER

  const x = pageWidth + X_OFFSET
  const y = pageHeight - Y_OFFSET

  doc.text(text, x, y, { align: 'center' })
}

/**
 * 生成智能文件名
 * @param type 文件类型 ('detail' | 'summary')
 * @param count 数据条数
 * @param reportNos 对账单号列表（可选）
 * @returns 生成的文件名
 */
export function generateFilename(
  type: 'detail' | 'summary',
  count: number,
  reportNos?: string[],
): string {
  const timestamp = formatLocalTimestampForFilename()
  const prefix
    = FILENAME_CONFIG.PREFIX[type.toUpperCase() as 'DETAIL' | 'SUMMARY']
      || FILENAME_CONFIG.PREFIX.SUMMARY
  const suffix = FILENAME_CONFIG.SUFFIX

  if (type === 'detail' && reportNos && reportNos.length > 0) {
    // 详细对账单：包含对账单号
    const reportNoStr
      = reportNos.length === 1 ? reportNos[0] : `${reportNos.length}条记录`
    return `${prefix}_${reportNoStr}_${timestamp}${suffix}`
  }
  else {
    // 汇总表：包含数量
    return `${prefix}_${count}条_${timestamp}${suffix}`
  }
}

/**
 * 带进度回调的批次处理
 * @param array 要处理的数组
 * @param batchSize 批次大小
 * @param processor 处理函数
 * @param onProgress 进度回调函数
 */
export async function processBatchWithProgress<T, R>(
  array: T[],
  batchSize: number,
  processor: (batch: T[]) => Promise<R[]>,
  onProgress?: (processed: number, total: number) => void,
): Promise<R[]> {
  const results: R[] = []
  const total = array.length
  let processed = 0

  for (let i = 0; i < array.length; i += batchSize) {
    const batch = array.slice(i, i + batchSize)
    const batchResults = await processor(batch)
    results.push(...batchResults)

    processed += batch.length
    onProgress?.(processed, total)

    // 让出控制权，避免阻塞UI
    await new Promise(resolve => setTimeout(resolve, 0))
  }

  return results
}

const FALLBACK_OBJECT_URL_REVOKE_MS = 60_000

function attachWindowUrlRevoke(url: string, targetWindow: Window | null) {
  let revoked = false
  const revokeOnce = () => {
    if (revoked) {
      return
    }
    revoked = true
    URL.revokeObjectURL(url)
  }

  if (targetWindow && typeof targetWindow.addEventListener === 'function') {
    targetWindow.addEventListener('beforeunload', revokeOnce, { once: true })
    targetWindow.addEventListener('pagehide', revokeOnce, { once: true })
    return revokeOnce
  }

  window.setTimeout(revokeOnce, FALLBACK_OBJECT_URL_REVOKE_MS)
  return revokeOnce
}

/**
 * 在新窗口中打开 PDF
 * @param doc PDF 文档实例
 */
export function openPDFInNewWindow(doc: jsPDF) {
  const url = URL.createObjectURL(doc.output('blob'))
  const openedWindow = window.open('', '_blank')

  if (!openedWindow) {
    const fallbackWindow = window.open(url, '_blank')
    attachWindowUrlRevoke(url, fallbackWindow)
    return
  }

  attachWindowUrlRevoke(url, openedWindow)
  openedWindow.document.title = 'PDF 预览'
  openedWindow.document.body.style.margin = '0'
  openedWindow.document.body.style.height = '100vh'
  openedWindow.document.body.innerHTML = `
    <iframe
      src="${url}"
      title="PDF 预览"
      style="border:0; width:100%; height:100%;"
    ></iframe>
  `
}

/**
 * 在新窗口中打开 PDF，并尽量保留文件名用于浏览器标签页展示
 * @param doc PDF 文档实例
 * @param filename 文件名
 */
export function previewPDF(doc: jsPDF, filename: string) {
  const url = URL.createObjectURL(doc.output('blob'))
  const openedWindow = window.open('', '_blank')

  if (!openedWindow) {
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    link.click()
    attachWindowUrlRevoke(url, null)
    return
  }

  const safeTitle = escapeHtml(filename)
  attachWindowUrlRevoke(url, openedWindow)
  openedWindow.document.write(`
    <!DOCTYPE html>
    <html lang="zh-CN">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>${safeTitle}</title>
        <style>
          html, body {
            height: 100%;
            margin: 0;
            background: #f5f5f5;
          }

          iframe {
            width: 100%;
            height: 100%;
            border: 0;
            background: #fff;
          }
        </style>
      </head>
      <body>
        <iframe src="${url}" title="${safeTitle}"></iframe>
      </body>
    </html>
  `)
  openedWindow.document.close()
}

function escapeHtml(value: string) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll('\'', '&#39;')
}

/**
 * 直接触发浏览器打印 PDF
 * @param doc PDF 文档实例
 * @param filename 文件名
 * @param targetWindow 可选的预打开窗口，避免异步流程被浏览器拦截弹窗
 */
export function printPDF(
  doc: jsPDF,
  filename: string,
  targetWindow?: Window | null,
) {
  const openedWindow
    = targetWindow && !targetWindow.closed
      ? targetWindow
      : window.open('', '_blank')

  if (!openedWindow) {
    previewPDF(doc, filename)
    return false
  }

  const url = URL.createObjectURL(doc.output('blob'))
  const safeTitle = escapeHtml(filename)
  const revokeUrl = () => URL.revokeObjectURL(url)

  openedWindow.document.open()
  openedWindow.document.write(`
    <!DOCTYPE html>
    <html lang="zh-CN">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>${safeTitle}</title>
        <style>
          html, body {
            height: 100%;
            margin: 0;
            background: #f5f5f5;
          }

          iframe {
            width: 100%;
            height: 100%;
            border: 0;
            background: #fff;
          }
        </style>
      </head>
      <body>
        <iframe id="pdf-print-frame" src="${url}" title="${safeTitle}"></iframe>
      </body>
    </html>
  `)
  openedWindow.document.close()

  const iframe = openedWindow.document.getElementById(
    'pdf-print-frame',
  ) as HTMLIFrameElement | null

  const triggerPrint = () => {
    const frameWindow = iframe?.contentWindow

    if (frameWindow) {
      frameWindow.focus()
      frameWindow.print()
      return
    }

    openedWindow.focus()
    openedWindow.print()
  }

  iframe?.addEventListener(
    'load',
    () => {
      openedWindow.setTimeout(() => {
        triggerPrint()
      }, 250)
    },
    { once: true },
  )

  openedWindow.addEventListener(
    'afterprint',
    () => {
      revokeUrl()
      openedWindow.close()
    },
    { once: true },
  )
  openedWindow.addEventListener('beforeunload', revokeUrl, { once: true })

  return true
}

/**
 * 生成表格表头信息
 * @param doc PDF 文档实例
 * @param reportNo 报告编号
 * @param createdAt 创建时间
 */
export function addTableHeader(
  doc: jsPDF,
  reportNo: string,
  createdAt: string,
) {
  autoTable(doc, {
    margin: LAYOUT_CONFIG.HEADER_INFO.MARGIN,
    styles: TABLE_CONFIG.STYLES,
    theme: 'plain',
    headStyles: TABLE_CONFIG.HEAD_STYLES,
    head: LAYOUT_CONFIG.HEADER_INFO.HEAD,
    body: [[reportNo, dayjs(new Date(createdAt)).format('YYYY-MM-DD')]],
  })
}

/**
 * 生成汇总表格数据
 * @param data 汇总数据数组
 * @returns 表格数据
 */
export function generateSummaryTableData(
  data: Array<{ No: string, totalAmount: number }>,
) {
  const totalAmount = data.reduce((sum, item) => sum + item.totalAmount, 0)

  return data
    .map((item, index) => [
      (index + 1).toString(),
      item.No,
      formatNumberWithCache(item.totalAmount),
    ])
    .concat([['*', '合计', formatNumberWithCache(totalAmount)]])
}
