import type * as XLSX from 'xlsx-js-style'
import type {
  BomRawFastenerItem,
  ParsedBomSheetMeta,
  ParsedBomWorkbookResult,
} from '@/features/jintan/PartsStockOut/bomStockOutMatching'
import type { JintanPartCategory } from '@/services/jintanPartCategory'
import {
  classifyFastenerCategory,
  rubberLengthMm,
  stripTrailingAsterisk,
} from '@/features/jintan/PartsStockOut/bomStockOutMatching'
import { getWorksheetDataRange, readExcelWorkbook } from '@/utils/excelUtils'

export { classifyFastenerCategory } from '@/features/jintan/PartsStockOut/bomStockOutMatching'
interface SheetHeaderColumns {
  headerRowIndex: number
  nameCol: number
  specCol: number | null
  materialCol: number | null
  colorCol: number | null
  quantityCol: number
  remarksCol: number | null
}

const MAX_HEADER_SCAN_ROWS = 30
const MAX_POSTGRES_INTEGER = 2147483647

const HEADER_ALIASES = {
  name: ['名称', '配件名称', '物料名称', '品名'],
  specification: ['规格', '规格型号'],
  material: ['材质'],
  color: ['颜色'],
  quantity: ['数量', '用量'],
  remarks: ['备注', '说明'],
} as const

function normalizeCellText(value: unknown): string {
  return String(value ?? '').trim()
}

function getCellText(worksheet: XLSX.WorkSheet, row: number, col: number): string {
  const cell = worksheet[encodeCellRef(row, col)] as XLSX.CellObject | undefined
  if (!cell)
    return ''
  if (cell.v !== undefined && cell.v !== null)
    return normalizeCellText(cell.v)
  return normalizeCellText(cell.w)
}

function encodeCellRef(r: number, c: number): string {
  let colName = ''
  let colIndex = c + 1
  while (colIndex > 0) {
    const mod = (colIndex - 1) % 26
    colName = String.fromCharCode(65 + mod) + colName
    colIndex = Math.floor((colIndex - 1) / 26)
  }
  return `${colName}${r + 1}`
}

function decodeRangeBounds(rangeStr: string): {
  s: { r: number, c: number }
  e: { r: number, c: number }
} {
  const [startRef, endRef = startRef] = rangeStr.split(':')
  return {
    s: decodeCellRef(startRef),
    e: decodeCellRef(endRef),
  }
}

function decodeCellRef(ref: string): { r: number, c: number } {
  const match = ref.match(/^([A-Z]+)(\d+)$/i)
  if (!match)
    return { r: 0, c: 0 }

  let c = 0
  const letters = match[1].toUpperCase()
  for (let i = 0; i < letters.length; i += 1) {
    c = c * 26 + (letters.charCodeAt(i) - 64)
  }
  return {
    r: Math.max(0, Number(match[2]) - 1),
    c: Math.max(0, c - 1),
  }
}

function matchesHeaderAlias(text: string, aliases: readonly string[]): boolean {
  const normalized = text.replace(/\s+/g, '')
  return aliases.includes(normalized)
}

function detectHeaderColumns(
  worksheet: XLSX.WorkSheet,
  startRow: number,
  endRow: number,
  startCol: number,
  endCol: number,
): SheetHeaderColumns | null {
  const scanLimit = Math.min(endRow, startRow + MAX_HEADER_SCAN_ROWS)
  for (let r = startRow; r <= scanLimit; r += 1) {
    let nameCol: number | null = null
    let quantityCol: number | null = null
    let specCol: number | null = null
    let materialCol: number | null = null
    let colorCol: number | null = null
    let remarksCol: number | null = null

    for (let c = startCol; c <= endCol; c += 1) {
      const text = getCellText(worksheet, r, c)
      if (!text)
        continue

      if (nameCol === null && matchesHeaderAlias(text, HEADER_ALIASES.name)) {
        nameCol = c
      }
      else if (quantityCol === null && matchesHeaderAlias(text, HEADER_ALIASES.quantity)) {
        quantityCol = c
      }
      else if (specCol === null && matchesHeaderAlias(text, HEADER_ALIASES.specification)) {
        specCol = c
      }
      else if (materialCol === null && matchesHeaderAlias(text, HEADER_ALIASES.material)) {
        materialCol = c
      }
      else if (colorCol === null && matchesHeaderAlias(text, HEADER_ALIASES.color)) {
        colorCol = c
      }
      else if (remarksCol === null && matchesHeaderAlias(text, HEADER_ALIASES.remarks)) {
        remarksCol = c
      }
    }

    if (nameCol !== null && quantityCol !== null) {
      return {
        headerRowIndex: r,
        nameCol,
        specCol,
        materialCol,
        colorCol,
        quantityCol,
        remarksCol,
      }
    }
  }

  return null
}

function detectPartCategoryFromText(text: string): JintanPartCategory | null {
  const match = text.match(/(?:^|[^0-9A-Z])(220U|140U)/i)
  if (!match)
    return null
  const upper = match[1].toUpperCase()
  return upper === '220U' || upper === '140U' ? upper : null
}

function extractSheetMetadata(
  worksheet: XLSX.WorkSheet,
  startRow: number,
  headerRowIndex: number,
  startCol: number,
  endCol: number,
): { orderNo: string, detectedCategory: JintanPartCategory | null } {
  let orderNo = ''
  let detectedCategory: JintanPartCategory | null = null

  for (let r = startRow; r < headerRowIndex; r += 1) {
    for (let c = startCol; c <= endCol; c += 1) {
      const text = getCellText(worksheet, r, c)
      if (!text)
        continue

      if (!detectedCategory) {
        detectedCategory = detectPartCategoryFromText(text)
      }

      if (!orderNo && /订单号/.test(text)) {
        const inlineMatch = text.match(/订单号[：:\s]*([^：:\s]+)/)
        if (inlineMatch?.[1]) {
          orderNo = inlineMatch[1].trim()
          continue
        }
        for (let nextCol = c + 1; nextCol <= endCol; nextCol += 1) {
          const candidate = getCellText(worksheet, r, nextCol)
          if (candidate) {
            orderNo = candidate
            break
          }
        }
      }
    }
  }

  return {
    orderNo: orderNo.trim().toUpperCase(),
    detectedCategory,
  }
}

function parseFastenerQuantity(cell: XLSX.CellObject | undefined):
  | { status: 'zero' }
  | { status: 'valid', value: number }
  | { status: 'missingFormulaCache' }
  | { status: 'invalid', rawText: string } {
  if (!cell) {
    return { status: 'invalid', rawText: '空白' }
  }

  if (cell.f && (cell.v === undefined || cell.v === null || cell.v === '')) {
    return { status: 'missingFormulaCache' }
  }

  if (cell.t === 'e')
    return { status: 'invalid', rawText: cell.w ?? '公式错误' }
  const rawValue = cell.v
  if (rawValue === undefined || rawValue === null || rawValue === '') {
    return { status: 'invalid', rawText: '空白' }
  }

  if (typeof rawValue === 'number') {
    if (!Number.isFinite(rawValue)) {
      return { status: 'invalid', rawText: String(rawValue) }
    }
    if (rawValue === 0) {
      return { status: 'zero' }
    }
    if (Number.isInteger(rawValue) && rawValue > 0 && rawValue <= MAX_POSTGRES_INTEGER) {
      return { status: 'valid', value: rawValue }
    }
    return { status: 'invalid', rawText: String(rawValue) }
  }

  const text = normalizeCellText(rawValue)
  if (!text) {
    return { status: 'invalid', rawText: '空白' }
  }

  const cleaned = stripTrailingAsterisk(text)
  if (!cleaned) {
    return { status: 'invalid', rawText: '空白' }
  }

  if (!/^-?\d+(?:\.\d+)?$/.test(cleaned)) {
    return { status: 'invalid', rawText: text }
  }

  const parsed = Number(cleaned)
  if (parsed === 0) {
    return { status: 'zero' }
  }
  if (Number.isInteger(parsed) && parsed > 0 && parsed <= MAX_POSTGRES_INTEGER) {
    return { status: 'valid', value: parsed }
  }
  return { status: 'invalid', rawText: text }
}

/**
 * 解析多工作表凉亭 BOM 清单 Excel，提取紧固件和其他外购配件明细。
 */
export async function parseJintanPartsBomWorkbook(
  file: File,
): Promise<ParsedBomWorkbookResult> {
  const workbook = await readExcelWorkbook(file, { sheetStubs: true })
  return parseBomWorkbookObject(workbook)
}

/**
 * 同步解析已读取的 XLSX WorkBook（便于直接通过内存工作簿做单元测试）。
 */
export function parseBomWorkbookObject(
  workbook: XLSX.WorkBook,
): ParsedBomWorkbookResult {
  if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
    throw new Error('Excel 文件中没有工作表')
  }

  const sheets: ParsedBomSheetMeta[] = []
  const rawItems: BomRawFastenerItem[] = []
  const skippedSheets: string[] = []
  const warnings: string[] = []
  const categoryVotes = new Map<JintanPartCategory, number>()
  let skippedZeroCount = 0

  for (const sheetName of workbook.SheetNames) {
    const worksheet = workbook.Sheets[sheetName]
    if (!worksheet) {
      skippedSheets.push(sheetName)
      continue
    }

    const rangeStr = getWorksheetDataRange(worksheet)
    if (!rangeStr) {
      skippedSheets.push(sheetName)
      continue
    }

    const { s, e } = decodeRangeBounds(rangeStr)
    const columns = detectHeaderColumns(worksheet, s.r, e.r, s.c, e.c)
    if (!columns) {
      skippedSheets.push(sheetName)
      warnings.push(`工作表「${sheetName}」未识别到包含“名称”和“数量”的表头，已跳过`)
      continue
    }

    const meta = extractSheetMetadata(
      worksheet,
      s.r,
      columns.headerRowIndex,
      s.c,
      e.c,
    )
    if (!meta.orderNo || !meta.detectedCategory)
      warnings.push(`工作表「${sheetName}」未识别到${!meta.orderNo ? '订单号' : '凉亭类别（220U / 140U）'}，请修正后重新上传`)
    if (meta.detectedCategory) {
      categoryVotes.set(
        meta.detectedCategory,
        (categoryVotes.get(meta.detectedCategory) ?? 0) + 1,
      )
    }

    let sheetItemCount = 0
    // 远端的备注可能拉长有效范围。仅名称和备注列能触发明细或缺名称警告。
    const candidateRows = new Set<number>()
    for (const ref of Object.keys(worksheet)) {
      if (ref.startsWith('!'))
        continue
      const { r, c } = decodeCellRef(ref)
      if (r > columns.headerRowIndex && r <= e.r && (c === columns.nameCol || c === columns.remarksCol))
        candidateRows.add(r)
    }
    for (const r of [...candidateRows].sort((a, b) => a - b)) {
      const partName = getCellText(worksheet, r, columns.nameCol)
      const remarks = columns.remarksCol !== null ? getCellText(worksheet, r, columns.remarksCol) : ''
      const purchased = remarks === '外购'
      if (!partName) {
        if (purchased)
          warnings.push(`工作表「${sheetName}」第 ${r + 1} 行外购配件缺少名称`)
        continue
      }
      const fastenerCategory = classifyFastenerCategory(partName) ?? (purchased ? 'purchased' : null)
      if (!fastenerCategory)
        continue

      const rowNumber = r + 1
      const qtyCell = worksheet[encodeCellRef(r, columns.quantityCol)] as XLSX.CellObject | undefined
      const parsedQty = parseFastenerQuantity(qtyCell)

      if (parsedQty.status === 'zero') {
        skippedZeroCount += 1
        continue
      }

      if (parsedQty.status === 'missingFormulaCache') {
        warnings.push(
          `工作表「${sheetName}」第 ${rowNumber} 行「${partName}」的数量公式未保存计算结果，请在 Excel 中保存后重新上传`,
        )
        continue
      }

      if (parsedQty.status === 'invalid') {
        warnings.push(
          `工作表「${sheetName}」第 ${rowNumber} 行「${partName}」数量“${parsedQty.rawText}”不是正整数，请修正`,
        )
        continue
      }

      const specification = columns.specCol !== null ? stripTrailingAsterisk(getCellText(worksheet, r, columns.specCol)) : ''
      if (partName === 'D字型橡胶条') {
        const length = rubberLengthMm(specification)
        if (!length || !Number.isSafeInteger(length * parsedQty.value)) {
          warnings.push(`工作表「${sheetName}」第 ${rowNumber} 行 D字型橡胶条规格须为正整数毫米`)
          continue
        }
      }
      rawItems.push({
        sheetName,
        orderNo: meta.orderNo,
        sheetCategory: meta.detectedCategory,
        rowNumber,
        fastenerCategory,
        partName,
        specification,
        material: columns.materialCol !== null ? stripTrailingAsterisk(getCellText(worksheet, r, columns.materialCol)) : '',
        colorText: columns.colorCol !== null ? stripTrailingAsterisk(getCellText(worksheet, r, columns.colorCol)) : '',
        quantity: parsedQty.value,
        remarks,
      })
      sheetItemCount += 1
    }

    sheets.push({
      sheetName,
      orderNo: meta.orderNo,
      detectedCategory: meta.detectedCategory,
      itemCount: sheetItemCount,
    })
  }

  let detectedCategory: JintanPartCategory | null = null
  let maxVotes = 0
  for (const [category, votes] of categoryVotes.entries()) {
    if (votes > maxVotes) {
      maxVotes = votes
      detectedCategory = category
    }
  }

  if (sheets.length === 0) {
    throw new Error('未在 Excel 中识别到任何有效的凉亭配件清单工作表（需包含“名称”和“数量”列）')
  }

  if (rawItems.length === 0 && warnings.length === 0) {
    throw new Error('已识别工作表，但清单中没有数量大于 0 的紧固件或外购配件数据')
  }

  return {
    sheets,
    rawItems,
    detectedCategory,
    skippedSheets,
    skippedZeroCount,
    warnings,
  }
}
