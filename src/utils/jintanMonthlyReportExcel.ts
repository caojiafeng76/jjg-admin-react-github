import type {
  JintanMonthlyReport,
  JintanMonthlyReportRow,
} from '@/services/apiJintanMonthlyReport'
import type { JintanItemType } from '@/services/jintanItemType'
import type { JintanPartCategory } from '@/services/jintanPartCategory'
import dayjs from 'dayjs'

import * as XLSX from 'xlsx-js-style'
import {
  formatJintanReportMonth,
  JINTAN_MONTHLY_REPORT_QUANTITY_KEYS,
  sumJintanMonthlyReportRows,
} from '@/features/jintan/MonthlyReport/reportUtils'
import {
  JINTAN_MONTHLY_REPORT_CATEGORIES,
  JINTAN_MONTHLY_REPORT_CATEGORY_LABELS,
} from '@/services/apiJintanMonthlyReport'
import { JINTAN_ITEM_TYPES } from '@/services/jintanItemType'
import { getJintanPartSheetGroups } from '@/services/jintanPartCategory'
import {
  applyRegisterSheetStyles,
  EXCEL_WRITE_OPTIONS,
} from '@/utils/excelStyleUtils'

export const JINTAN_MONTHLY_REPORT_HEADERS = [
  '#',
  '类别',
  '类型',
  '型号',
  '名称',
  '规格',
  '颜色',
  '材质',
  '上月结余',
  '本月入库',
  '本月出库',
  '本月调整',
  '月末结存',
] as const
const COLUMN_WIDTHS = [6, 8, 6, 18, 24, 20, 10, 14, 12, 12, 12, 12, 12]
/** 合计行合并到「材质」列，后面是数量列 */
const TOTAL_LABEL_COLUMN_COUNT = JINTAN_MONTHLY_REPORT_HEADERS.indexOf('材质') + 1

function createCategorySheet(
  rows: JintanMonthlyReportRow[],
  title: string,
  requisitionNumbers?: number[],
): XLSX.WorkSheet {
  const columnCount = JINTAN_MONTHLY_REPORT_HEADERS.length
  const titleRow: Array<string | number> = Array.from(
    { length: columnCount },
    () => '',
  )
  titleRow[0] = title

  const bodyRows = rows.map((row, index) => [
    requisitionNumbers?.[index] ?? index + 1,
    row.part_category,
    row.item_type,
    row.item_model,
    row.item_name,
    row.specification,
    row.item_color,
    row.material,
    ...JINTAN_MONTHLY_REPORT_QUANTITY_KEYS.map(key => row[key]),
  ])
  const totalRow = [
    '合计',
    ...Array.from({ length: TOTAL_LABEL_COLUMN_COUNT - 1 }, () => ''),
    ...sumJintanMonthlyReportRows(rows),
  ]

  const worksheetData = [
    titleRow,
    Array.from(JINTAN_MONTHLY_REPORT_HEADERS),
    ...bodyRows,
    totalRow,
  ]
  if (requisitionNumbers) {
    worksheetData.forEach((values, index) => values.push(index === 1 ? '申购数量' : ''))
  }
  const worksheet = XLSX.utils.aoa_to_sheet(worksheetData)
  const totalRowIndex = worksheetData.length - 1

  worksheet['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: columnCount - 1 } },
    { s: { r: totalRowIndex, c: 0 }, e: { r: totalRowIndex, c: TOTAL_LABEL_COLUMN_COUNT - 1 } },
  ]

  applyRegisterSheetStyles(worksheet, worksheetData, {
    columnWidths: requisitionNumbers ? [...COLUMN_WIDTHS, 14] : COLUMN_WIDTHS,
    freezeYSplit: 2,
  })

  if (requisitionNumbers) {
    for (let r = 2; r < totalRowIndex; r++) {
      const cell = worksheet[XLSX.utils.encode_cell({ r, c: columnCount })]
      cell.s = {
        ...cell.s,
        font: { ...cell.s.font, color: { rgb: '0000FF' }, bold: true },
        alignment: { ...cell.s.alignment, horizontal: 'right' },
        numFmt: '0',
      }
    }
  }

  for (let col = 0; col < columnCount; col += 1) {
    const cell = worksheet[XLSX.utils.encode_cell({ r: totalRowIndex, c: col })]
    if (cell) {
      cell.s = { ...cell.s, font: { ...cell.s?.font, bold: true } }
    }
  }

  return worksheet
}

export function createJintanPartsRequisitionWorkbook(
  parts: JintanMonthlyReportRow[],
  month: string,
  inventoryIds: readonly string[],
) {
  const remaining = new Set(inventoryIds)
  const workbook = XLSX.utils.book_new()
  for (const group of getJintanPartSheetGroups()) {
    const numbers: number[] = []
    // 先按完整月报分表，再保留勾选行在原工作表中的序号。
    const rows = parts.filter(row =>
      row.part_category === group.partCategory && row.item_type === group.itemType,
    ).filter((row, index) => {
      if (!remaining.delete(row.inventory_id))
        return false
      numbers.push(index + 1)
      return true
    })
    if (!rows.length)
      continue
    const sheet = createCategorySheet(
      rows,
      `金檀木业配件${group.label}申购单（${formatJintanReportMonth(month)}）`,
      numbers,
    )
    XLSX.utils.book_append_sheet(workbook, sheet, `配件${group.label}`)
  }
  if (remaining.size || !workbook.SheetNames.length)
    throw new Error('月报未能匹配全部已选配件，请刷新后重新选择')
  return workbook
}

export function exportJintanPartsRequisitionToExcel(
  parts: JintanMonthlyReportRow[],
  month: string,
  inventoryIds: readonly string[],
) {
  const workbook = createJintanPartsRequisitionWorkbook(parts, month, inventoryIds)
  XLSX.writeFile(workbook, `金檀木业配件申购单_${month}_${inventoryIds.length}条.xlsx`, EXCEL_WRITE_OPTIONS)
}

/**
 * 默认按「配件140U-A、配件140U-B、配件220U-A、配件220U-B、配件通用-A、配件通用-B、型材A、型材B、素材A、素材B」顺序生成工作表；
 * 传 itemType / partCategory 时只生成对应范围的工作表。
 */
export function createJintanMonthlyReportWorkbook(
  report: JintanMonthlyReport,
  month: string,
  itemType?: JintanItemType,
  partCategory?: JintanPartCategory,
): XLSX.WorkBook {
  const monthLabel = formatJintanReportMonth(month)
  const workbook = XLSX.utils.book_new()
  const itemTypes = itemType ? [itemType] : JINTAN_ITEM_TYPES
  const partGroups = getJintanPartSheetGroups({ partCategory, itemType })

  for (const category of JINTAN_MONTHLY_REPORT_CATEGORIES) {
    const label = JINTAN_MONTHLY_REPORT_CATEGORY_LABELS[category]
    if (category === 'parts') {
      for (const group of partGroups) {
        const worksheet = createCategorySheet(
          report.parts.filter(
            row => row.part_category === group.partCategory && row.item_type === group.itemType,
          ),
          `金檀木业${label}${group.label}月度库存报表（${monthLabel}）`,
        )
        XLSX.utils.book_append_sheet(workbook, worksheet, `${label}${group.label}`)
      }
      continue
    }

    for (const type of itemTypes) {
      const worksheet = createCategorySheet(
        report[category].filter(row => row.item_type === type),
        `金檀木业${label}${type}月度库存报表（${monthLabel}）`,
      )
      XLSX.utils.book_append_sheet(workbook, worksheet, `${label}${type}`)
    }
  }

  return workbook
}

export function exportJintanMonthlyReportToExcel(
  report: JintanMonthlyReport,
  month: string,
  itemType?: JintanItemType,
  partCategory?: JintanPartCategory,
) {
  const workbook = createJintanMonthlyReportWorkbook(
    report,
    month,
    itemType,
    partCategory,
  )
  const categorySuffix = partCategory ? `_${partCategory}` : ''
  const typeSuffix = itemType ? `_${itemType}类` : ''
  const filename = `金檀木业月度库存报表${categorySuffix}${typeSuffix}_${month}_${dayjs().format('YYYY-MM-DD_HH-mm-ss')}.xlsx`
  XLSX.writeFile(workbook, filename, EXCEL_WRITE_OPTIONS)
}
