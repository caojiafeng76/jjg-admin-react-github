import type { JintanPartsInventoryOption } from '@/services/apiJintanPartsInventory'
import type { JintanPartCategory } from '@/services/jintanPartCategory'
import { jintanColorSegment } from '@/services/jintanColor'

export type BomFastenerCategory = 'screw' | 'nut' | 'rivet' | 'purchased'
export type BomMatchStatus = 'exact' | 'mapped' | 'manual' | 'ambiguous' | 'unmatched'

export const BOM_FASTENER_CATEGORY_LABELS: Record<BomFastenerCategory, string> = {
  screw: '螺钉',
  nut: '螺母',
  rivet: '铆钉',
  purchased: '其他外购配件',
}

export interface BomRawFastenerItem {
  sheetName: string
  orderNo: string
  sheetCategory: JintanPartCategory | null
  rowNumber: number
  fastenerCategory: BomFastenerCategory
  partName: string
  specification: string
  material: string
  colorText: string
  quantity: number
  remarks: string
}

export interface ParsedBomSheetMeta {
  sheetName: string
  orderNo: string
  detectedCategory: JintanPartCategory | null
  itemCount: number
}

export interface ParsedBomWorkbookResult {
  sheets: ParsedBomSheetMeta[]
  rawItems: BomRawFastenerItem[]
  detectedCategory: JintanPartCategory | null
  skippedSheets: string[]
  skippedZeroCount: number
  warnings: string[]
}

interface ColorIntent {
  kind: 'black' | 'white' | 'empty' | 'literal'
  literal: string
  displayLabel: string
}

interface MatchResult {
  status: Exclude<BomMatchStatus, 'manual'>
  inventoryId: string | null
  candidateInventoryIds: string[]
  reason: string
  inferredColorLabel: string
}

export function stripTrailingAsterisk(text: string): string {
  return text.replace(/\*+$/g, '').trim()
}

export function isStatisticsOnly(item: BomRawFastenerItem) {
  return item.fastenerCategory === 'purchased' && (item.partName === 'D字型橡胶条' || item.partName === '润滑油')
}

export function rubberLengthMm(spec: string) {
  const match = spec.trim().match(/^(\d+)\s*(?:mm|毫米)?$/i)
  return match ? Number(match[1]) : 0
}

export function classifyFastenerCategory(partName: string): BomFastenerCategory | null {
  const trimmed = partName.trim()
  if (!trimmed)
    return null

  if (/螺母/.test(trimmed)) {
    return 'nut'
  }
  if (/铆钉/.test(trimmed)) {
    return 'rivet'
  }
  if (/螺钉|螺丝/.test(trimmed) && !/螺丝刀|螺丝批/.test(trimmed)) {
    return 'screw'
  }
  return null
}

function normalizePartName(name: string): string {
  return name.trim().replace(/螺丝$/, '螺钉')
}

export function normalizeSpecification(spec: string): string {
  return stripTrailingAsterisk(spec)
    .replace(/(\d)\s*[×x*]\s*(\d)/gi, '$1*$2')
    .replace(/\s+/g, '')
    .toLowerCase()
}

function getSpecificationVariants(normalizedSpec: string): string[] {
  if (!normalizedSpec)
    return ['']

  const stMatch = normalizedSpec.match(/^st(\d+(?:\.\d+)?\*.*)$/i)
  if (stMatch) {
    return [normalizedSpec, `m${stMatch[1]}`]
  }

  const mMatch = normalizedSpec.match(/^m(\d+(?:\.\d+)?\*.*)$/i)
  if (mMatch) {
    return [normalizedSpec, `st${mMatch[1]}`]
  }

  return [normalizedSpec]
}

function extractColorIntent(colorText: string, materialText: string): ColorIntent {
  const cleanColor = stripTrailingAsterisk(colorText)
  if (cleanColor) {
    if (cleanColor === '黑' || cleanColor === '黑色') {
      return { kind: 'black', literal: '黑色', displayLabel: '黑色' }
    }
    if (cleanColor === '白' || cleanColor === '白色' || cleanColor === '本色' || cleanColor === '素材') {
      return { kind: 'white', literal: cleanColor, displayLabel: cleanColor }
    }
    return { kind: 'literal', literal: cleanColor, displayLabel: cleanColor }
  }

  const cleanMaterial = stripTrailingAsterisk(materialText)
  if (cleanMaterial) {
    if (/黑/.test(cleanMaterial)) {
      return { kind: 'black', literal: '黑色', displayLabel: '黑色（材质推断）' }
    }
    if (/白/.test(cleanMaterial)) {
      return { kind: 'white', literal: '白色', displayLabel: '白色/本色（材质推断）' }
    }
  }

  return { kind: 'empty', literal: '', displayLabel: '' }
}

function getColorMatchRank(optionColor: string, intent: ColorIntent): number {
  const normalized = optionColor.trim()
  if (intent.kind === 'black') {
    if (normalized === '黑色')
      return 0
    if (normalized === '黑')
      return 1
    return -1
  }
  if (intent.kind === 'white') {
    if (normalized === '')
      return 0
    if (normalized === '白')
      return 1
    if (normalized === '白色')
      return 2
    return -1
  }
  if (intent.kind === 'empty') {
    return normalized === '' ? 0 : -1
  }
  return normalized === intent.literal ? 0 : -1
}

function filterByPreferredItemTypeAndColor(
  candidates: JintanPartsInventoryOption[],
  intent: ColorIntent,
): JintanPartsInventoryOption[] {
  if (candidates.length === 0)
    return []

  const typeA = candidates.filter(option => option.item_type === 'A')
  const typeScoped = typeA.length > 0 ? typeA : candidates

  let bestRank = Number.POSITIVE_INFINITY
  const ranked: Array<{ option: JintanPartsInventoryOption, rank: number }> = []
  for (const option of typeScoped) {
    const rank = getColorMatchRank(option.color, intent)
    if (rank < 0)
      continue
    if (rank < bestRank) {
      bestRank = rank
    }
    ranked.push({ option, rank })
  }

  return ranked
    .filter(item => item.rank === bestRank)
    .map(item => item.option)
}

function extractRivetDiameter(partName: string, specification: string): string | null {
  const nameMatch = partName.match(/(\d+(?:\.\d+)?)\s*mm/i)
  if (nameMatch?.[1])
    return nameMatch[1]

  const specMatch = specification.trim().match(/^m?(\d+(?:\.\d+)?)(?:mm|\*.*)?$/i)
  return specMatch?.[1] ?? null
}

type Stock = JintanPartsInventoryOption
export function indexBomInventory(stocks: readonly Stock[]) {
  const buckets = new Map<string, Stock[]>()
  const specs = new Map<Stock, string>()
  const inventory = new Map<string, Stock>()
  function add(stock: Stock, ...parts: string[]) {
    const key = JSON.stringify(parts)
    const bucket = buckets.get(key)
    if (bucket)
      bucket.push(stock)
    else
      buckets.set(key, [stock])
  }
  for (const stock of stocks) {
    const { part_category: category, part_name: name, color } = stock
    const spec = normalizeSpecification(stock.specification)
    inventory.set(stock.id, stock)
    specs.set(stock, spec)
    add(stock, 'exact', category, name, spec, color)
    add(stock, 'name', category, name.trim(), spec)
    // 两种规格共用原始库存顺序，不能先拼接 M 再拼接 ST。
    for (const variant of getSpecificationVariants(spec))
      add(stock, 'mapped', category, normalizePartName(name), variant)
    if (['抽芯铆钉', '拉铆钉'].includes(name.trim())) {
      const diameter = extractRivetDiameter('', spec)
      if (diameter)
        add(stock, 'rivet', category, diameter)
    }
    if (category === '220U' && stock.item_type === 'A' && name === '220U转轴固定轴套' && ['白色', '白'].includes(color))
      add(stock, 'whiteSleeve')
  }
  return { inventory, specs, lookup: (...parts: string[]) => buckets.get(JSON.stringify(parts)) ?? [] }
}
type InventoryIndex = ReturnType<typeof indexBomInventory>

function findMatchingCandidatesInCategory(
  item: BomRawFastenerItem,
  category: JintanPartCategory,
  index: InventoryIndex,
  intent: ColorIntent,
): { candidates: JintanPartsInventoryOption[], status: 'exact' | 'mapped', reason: string } | null {
  const { lookup, specs } = index
  const rawTrimmedName = item.partName.trim()
  const normName = normalizePartName(rawTrimmedName)
  const normSpec = normalizeSpecification(item.specification)

  // 1. 严格精确匹配（名称、归一化规格、颜色完全吻合）
  const exactHits = filterByPreferredItemTypeAndColor(
    lookup('name', category, rawTrimmedName, normSpec),
    intent,
  )
  if (exactHits.length > 0) {
    const reason = intent.displayLabel
      ? `按类别「${category}」精确匹配（颜色：${intent.displayLabel}）`
      : `按类别「${category}」精确匹配`
    return { candidates: exactHits, status: 'exact', reason }
  }

  // 2. 兼容「螺丝 -> 螺钉」、规格前缀（ST <-> M）、材质拆色
  const mappedPrefixHits = filterByPreferredItemTypeAndColor(
    lookup('mapped', category, normName, normSpec),
    intent,
  )
  if (mappedPrefixHits.length > 0) {
    const notes: string[] = []
    if (rawTrimmedName !== normName)
      notes.push('后缀「螺丝→螺钉」')
    if (mappedPrefixHits.some(option => specs.get(option) !== normSpec))
      notes.push(`规格前缀兼容（${item.specification || '-'} → ${mappedPrefixHits[0].specification || '-'}）`)
    if (!item.colorText && intent.displayLabel)
      notes.push(`材质拆色「${intent.displayLabel}」`)
    return {
      candidates: mappedPrefixHits,
      status: 'mapped',
      reason: `规范化映射（${notes.join('、') || `类别 ${category}`}）`,
    }
  }

  // 3. 已知别名：「内六角平头螺钉」 -> 「内六角沉头螺钉」
  if (normName === '内六角平头螺钉') {
    const countersunkHits = filterByPreferredItemTypeAndColor(
      lookup('mapped', category, '内六角沉头螺钉', normSpec),
      intent,
    )
    if (countersunkHits.length > 0) {
      return {
        candidates: countersunkHits,
        status: 'mapped',
        reason: '名称映射：内六角平头螺钉 → 内六角沉头螺钉',
      }
    }
  }

  // 4. 铆钉别名：「4mm/5MM抽芯铆钉」 -> 「拉铆钉」（按直径+颜色匹配）
  if (item.fastenerCategory === 'rivet') {
    const diameter = extractRivetDiameter(rawTrimmedName, item.specification)
    if (diameter) {
      const rivetHits = filterByPreferredItemTypeAndColor(
        lookup('rivet', category, diameter),
        intent,
      )
      if (rivetHits.length > 0) {
        return {
          candidates: rivetHits,
          status: 'mapped',
          reason: `铆钉直径映射（${diameter}mm → ${rivetHits[0].part_name} ${rivetHits[0].specification || ''}）`.trim(),
        }
      }
    }
  }

  return null
}

export function matchBomItemToInventory(
  item: BomRawFastenerItem,
  targetCategory: JintanPartCategory,
  inventoryOptions: readonly JintanPartsInventoryOption[] | InventoryIndex,
): MatchResult {
  const index = 'lookup' in inventoryOptions ? inventoryOptions : indexBomInventory(inventoryOptions)
  const intent = extractColorIntent(item.colorText, item.material)
  const categoriesToTry: JintanPartCategory[] = targetCategory === '通用'
    ? ['通用']
    : [targetCategory, '通用']

  for (let i = 0; i < categoriesToTry.length; i += 1) {
    const category = categoriesToTry[i]
    const matched = findMatchingCandidatesInCategory(item, category, index, intent)
    if (!matched)
      continue

    const fallbackTag = i > 0 ? '（当前类别未匹配，已回退至「通用」）' : ''
    if (matched.candidates.length === 1) {
      return {
        status: matched.status,
        inventoryId: matched.candidates[0].id,
        candidateInventoryIds: [matched.candidates[0].id],
        reason: `${matched.reason}${fallbackTag}`,
        inferredColorLabel: intent.displayLabel,
      }
    }

    return {
      status: 'ambiguous',
      inventoryId: null,
      candidateInventoryIds: matched.candidates.map(option => option.id),
      reason: `匹配到 ${matched.candidates.length} 个候选配件，请手动确认${fallbackTag}`,
      inferredColorLabel: intent.displayLabel,
    }
  }

  return {
    status: 'unmatched',
    inventoryId: null,
    candidateInventoryIds: [],
    reason: `未在「${targetCategory}」及「通用」库存中匹配到该配件，请手动选择`,
    inferredColorLabel: intent.displayLabel,
  }
}

export function formatInventoryOptionLabel(option: JintanPartsInventoryOption): string {
  return `${option.part_category} / ${option.item_type} / ${option.part_name} / ${option.specification || '无规格'}${jintanColorSegment(option.color)}（库存 ${option.quantity}）`
}
