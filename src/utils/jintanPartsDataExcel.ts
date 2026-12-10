import type {
  JintanPartsData,
  JintanPartsDataFormValues,
} from '@/services/apiJintanPartsData'
import type { JintanItemType } from '@/services/jintanItemType'
import type { JintanPartCategory } from '@/services/jintanPartCategory'
import dayjs from 'dayjs'

import * as XLSX from 'xlsx-js-style'
import {
  DEFAULT_JINTAN_ITEM_TYPE,
  parseJintanItemType,
} from '@/services/jintanItemType'
import {
  DEFAULT_JINTAN_PART_CATEGORY,
  getJintanPartSheetGroups,
  parseJintanPartCategory,
} from '@/services/jintanPartCategory'
import {
  applyRegisterSheetStyles,
  autoFitColumnWidths,
  centerAllCells,
  EXCEL_WRITE_OPTIONS,
  setRowHeight,
} from '@/utils/excelStyleUtils'
import { readExcelWorkbook } from '@/utils/excelUtils'

const TEMPLATE_HEADERS = ['名称', '规格', '材质', '采购厂家', '备注', '类型', '颜色', '类别'] as const
const ITEM_TYPE_COLUMN_INDEX = TEMPLATE_HEADERS.indexOf('类型')
const COLOR_COLUMN_INDEX = TEMPLATE_HEADERS.indexOf('颜色')
const PART_CATEGORY_COLUMN_INDEX = TEMPLATE_HEADERS.indexOf('类别')
const OPTIONAL_COLUMN_INDEXES: readonly number[] = [
  ITEM_TYPE_COLUMN_INDEX,
  COLOR_COLUMN_INDEX,
  PART_CATEGORY_COLUMN_INDEX,
]

const TEMPLATE_FILE_NAME = '金檀木业配件资料模板.xlsx'
const TEMPLATE_SHEET_NAME = '配件资料导入模板'

const EXPORT_TITLE_PREFIX = '金檀木业配件资料'
const EXPORT_HEADERS = [
  '#',
  '类别',
  '类型',
  '名称',
  '规格',
  '颜色',
  '材质',
  '采购厂家',
  '备注',
  '更新时间',
] as const
const EXPORT_COLUMN_WIDTHS = [6, 8, 6, 20, 18, 10, 14, 18, 28, 20]

export interface ParseJintanPartsDataExcelResult {
  rows: JintanPartsDataFormValues[]
  errors: string[]
}

export interface JintanPartsExportOptions {
  partCategory?: JintanPartCategory
  itemType?: JintanItemType
}

export function downloadJintanPartsDataTemplate() {
  const workbook = XLSX.utils.book_new()
  const worksheetData = [Array.from(TEMPLATE_HEADERS)]
  const worksheet = XLSX.utils.aoa_to_sheet(worksheetData)

  autoFitColumnWidths(worksheet, worksheetData)
  setRowHeight(worksheet, 20, worksheetData.length)
  centerAllCells(worksheet, worksheetData)

  XLSX.utils.book_append_sheet(workbook, worksheet, TEMPLATE_SHEET_NAME)
  XLSX.writeFile(workbook, TEMPLATE_FILE_NAME, EXCEL_WRITE_OPTIONS)
}

function createPartsDataSheet(
  items: JintanPartsData[],
  title: string,
): XLSX.WorkSheet {
  const columnCount = EXPORT_HEADERS.length
  const titleRow = Array.from({ length: columnCount }, () => '')
  titleRow[0] = title

  const bodyRows = items.map((item, index) => [
    index + 1,
    item.part_category,
    item.item_type,
    item.part_name,
    item.specification,
    item.color,
    item.material,
    item.supplier,
    item.remarks,
    formatDateTime(item.updated_at),
  ])

  const worksheetData = [titleRow, Array.from(EXPORT_HEADERS), ...bodyRows]
  const worksheet = XLSX.utils.aoa_to_sheet(worksheetData)

  worksheet['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: columnCount - 1 } },
  ]

  applyRegisterSheetStyles(worksheet, worksheetData, {
    columnWidths: EXPORT_COLUMN_WIDTHS,
    freezeYSplit: 2,
  })

  return worksheet
}

export function createJintanPartsDataExportWorkbook(
  items: JintanPartsData[],
  options?: JintanPartsExportOptions,
): XLSX.WorkBook {
  const workbook = XLSX.utils.book_new()
  const groups = getJintanPartSheetGroups(options)

  for (const group of groups) {
    const groupItems = items.filter(
      item => item.part_category === group.partCategory && item.item_type === group.itemType,
    )
    const worksheet = createPartsDataSheet(
      groupItems,
      `${EXPORT_TITLE_PREFIX}（${group.label}）`,
    )
    XLSX.utils.book_append_sheet(workbook, worksheet, group.label)
  }

  return workbook
}

export function exportJintanPartsDataToExcel(
  items: JintanPartsData[],
  options?: JintanPartsExportOptions,
) {
  const workbook = createJintanPartsDataExportWorkbook(items, options)
  const filename = `金檀木业配件资料_${items.length}条_${dayjs(new Date()).format('YYYY-MM-DD_HH-mm-ss')}.xlsx`
  XLSX.writeFile(workbook, filename, EXCEL_WRITE_OPTIONS)
}

export async function parseJintanPartsDataExcel(
  file: File,
): Promise<ParseJintanPartsDataExcelResult> {
  const workbook = await readExcelWorkbook(file)
  const sheet = workbook.Sheets[workbook.SheetNames[0]]

  const rawRows = XLSX.utils.sheet_to_json<Array<string | number | null>>(
    sheet,
    {
      header: 1,
      raw: true,
      defval: '',
      blankrows: true,
    },
  )

  validateTemplateHeaders(rawRows[0])
  const hasItemTypeColumn = Boolean(
    normalizeText(rawRows[0]?.[ITEM_TYPE_COLUMN_INDEX]),
  )
  const hasColorColumn = Boolean(
    normalizeText(rawRows[0]?.[COLOR_COLUMN_INDEX]),
  )
  const hasPartCategoryColumn = Boolean(
    normalizeText(rawRows[0]?.[PART_CATEGORY_COLUMN_INDEX]),
  )

  const rows: JintanPartsDataFormValues[] = []
  const errors: string[] = []
  const seenKeys = new Set<string>()

  rawRows.slice(1).forEach((cells, index) => {
    const rowNumber = index + 2
    const partName = normalizeText(cells[0])
    const specification = normalizeText(cells[1])
    const material = normalizeText(cells[2])
    const supplier = normalizeText(cells[3])
    const remarks = normalizeText(cells[4])

    const isEmptyRow
      = !partName && !specification && !material && !supplier && !remarks

    if (isEmptyRow) {
      return
    }

    if (!partName) {
      errors.push(`第 ${rowNumber} 行缺少名称`)
      return
    }

    const itemTypeText = hasItemTypeColumn
      ? normalizeText(cells[ITEM_TYPE_COLUMN_INDEX])
      : ''
    const itemType = itemTypeText
      ? parseJintanItemType(itemTypeText)
      : DEFAULT_JINTAN_ITEM_TYPE
    if (!itemType) {
      errors.push(`第 ${rowNumber} 行类型只能填 A 或 B`)
      return
    }

    const color = hasColorColumn
      ? normalizeText(cells[COLOR_COLUMN_INDEX])
      : ''

    const partCategoryText = hasPartCategoryColumn
      ? normalizeText(cells[PART_CATEGORY_COLUMN_INDEX])
      : ''
    const partCategory = partCategoryText
      ? parseJintanPartCategory(partCategoryText)
      : DEFAULT_JINTAN_PART_CATEGORY
    if (!partCategory) {
      errors.push(`第 ${rowNumber} 行类别只能填 140U、220U 或 通用`)
      return
    }

    const dedupeKey = `${partCategory}\u0000${itemType}\u0000${partName}\u0000${specification}\u0000${color}`
    if (seenKeys.has(dedupeKey)) {
      errors.push(
        `第 ${rowNumber} 行类别“${partCategory}”类型“${itemType}”名称“${partName}”规格“${specification}”${color ? `颜色“${color}”` : ''}在 Excel 中重复`,
      )
      return
    }

    seenKeys.add(dedupeKey)
    rows.push({
      part_category: partCategory,
      item_type: itemType,
      part_name: partName,
      specification,
      color,
      material,
      supplier,
      remarks,
    })
  })

  if (rows.length === 0 && errors.length === 0) {
    throw new Error('Excel 中没有可导入的数据')
  }

  return { rows, errors }
}

function validateTemplateHeaders(
  headerCells: Array<string | number | null> = [],
) {
  const headerRow = headerCells.map(cell => normalizeText(cell))
  const templateHeaders = Array.from(TEMPLATE_HEADERS)

  // 类型、颜色列选填：旧模板没有这两列也能导入，有内容时表头必须是「类型」「颜色」
  const matches = templateHeaders.every(
    (header, index) =>
      headerRow[index] === header
      || (OPTIONAL_COLUMN_INDEXES.includes(index) && !headerRow[index]),
  )

  if (!matches) {
    throw new Error(
      `模板表头不匹配，请使用「${TEMPLATE_FILE_NAME}」，表头顺序应为：${templateHeaders.join('、')}`,
    )
  }
}

function normalizeText(value: unknown) {
  return String(value ?? '').trim()
}

function formatDateTime(value: string | null | undefined) {
  if (!value) {
    return ''
  }

  const date = dayjs(value)
  return date.isValid() ? date.format('YYYY-MM-DD HH:mm') : value
}
