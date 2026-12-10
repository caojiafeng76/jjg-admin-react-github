import type { ISyneyItem, ISyneySpec } from '@/types'
import { roundDecimal } from './numberPrecision'
import { SYNEY_MODEL_REGEX } from './syneyOrderDefaults'

// 正则表达式常量,避免重复创建（带边界与小数支持）
const L_PATTERN = /(?<![A-Z0-9])L=(\d+(?:\.\d+)?)/i
const L1_PATTERN = /(?<![A-Z0-9])L1=(\d+(?:\.\d+)?)/i
const MM_NUMBER_PATTERN = /(\d+(?:\.\d+)?)\s*mm/i

// 基于型号的默认规格宽度映射
const MODEL_BASE_WIDTH_MAP: Record<string, number> = {
  '1000型': 1525,
  '800型': 1325,
  '600型': 1125,
}

// 备注中提取宽度的正则
const WIDTH_PATTERN = /宽[=：:\s]*(\d+(?:\.\d+)?)/
const ORDER_CODE_PREFIX_PATTERN = /[A-Z]{2}[A-Z0-9-]*/gi
const NUMBER_FALLBACK_PATTERN = /(\d+(?:\.\d+)?)/ // 兜底提取数字

/**
 * 从备注中提取 L 和 L1 的值
 * @param remark 备注文本
 * @returns 返回包含 L 和 L1 值的对象，如果不存在则返回 null
 */
function extractLAndL1(remark: string): { L: string, L1: string } | null {
  const lMatch = remark.match(L_PATTERN)
  const l1Match = remark.match(L1_PATTERN)

  if (lMatch && l1Match) {
    // 同时存在 L 和 L1，返回两者
    return {
      L: lMatch[1],
      L1: l1Match[1],
    }
  }
  else if (lMatch) {
    // 只有 L
    return {
      L: lMatch[1],
      L1: '',
    }
  }
  else if (l1Match) {
    // 只有 L1
    return {
      L: '',
      L1: l1Match[1],
    }
  }

  return null
}

/**
 * 当无法从规格表匹配到参数规格时,尝试根据型号和备注中的宽度推测参数规格
 * 推测规则:
 * - 型号 1000/800/600 分别对应 1525/1325/1125
 * - 使用备注中出现的宽度数字作为乘数,格式: `${基准宽度}*${备注宽度}`
 */
function isEligibleForInference(item: ISyneyItem) {
  const partName = item.PartName || ''
  // 仅限中板/后板相关的物料
  return partName.includes('中板') || partName.includes('后板')
}

export function inferParamSpecFromRemark(item: ISyneyItem): {
  paramSpec: string | null
  inferred: boolean
} {
  if (!isEligibleForInference(item)) {
    return { paramSpec: null, inferred: false }
  }

  const combined = `${item.Spec || ''} ${item.Remark || ''}`
  const modelMatch = combined.match(SYNEY_MODEL_REGEX)
  if (!modelMatch) {
    return { paramSpec: null, inferred: false }
  }

  const model = `${modelMatch[1]}型`
  const baseWidth = MODEL_BASE_WIDTH_MAP[model]
  if (!baseWidth) {
    return { paramSpec: null, inferred: false }
  }

  const remark = item.Remark || ''

  // 优先尝试提取 L 和 L1
  const lengths = extractLAndL1(remark)
  if (lengths && lengths.L && lengths.L1) {
    // 同时存在 L 和 L1，格式化为 L*L1
    return {
      paramSpec: `${lengths.L}*${lengths.L1}`,
      inferred: true,
    }
  }

  // 优先匹配"宽=数字"
  const widthMatch = remark.match(WIDTH_PATTERN)

  // 其次匹配显式的 "xxxmm"
  const mmMatch = !widthMatch ? remark.match(MM_NUMBER_PATTERN) : null

  // 再尝试 L1 / L（单个值）
  const lengthMatchValue
    = !widthMatch && !mmMatch && lengths
      ? (lengths.L || lengths.L1)
      : undefined

  // 最后兜底数字匹配：先剥离单号/字母前缀编号，避免从 XNJD-FZ26-... 提取出 26
  const strippedRemark = !widthMatch && !mmMatch && !lengthMatchValue
    ? remark.replace(ORDER_CODE_PREFIX_PATTERN, ' ')
    : ''
  const fallbackMatch = strippedRemark
    ? strippedRemark.match(NUMBER_FALLBACK_PATTERN)
    : null

  const remarkWidth
    = widthMatch?.[1] || mmMatch?.[1] || lengthMatchValue || fallbackMatch?.[1]

  if (!remarkWidth) {
    return { paramSpec: null, inferred: false }
  }

  return {
    paramSpec: `${baseWidth}*${remarkWidth}`,
    inferred: true,
  }
}

/**
 * 根据给定的物品列表和规格列表,生成带有参数规格的物品列表。
 * 如果物品的备注中包含长度信息(L1= 或 L=),并且规格中包含"实际宽度"或"实际长度",
 * 则将这些占位符替换为实际的长度值。
 *
 * @param items - 物品列表,包含物品的基本信息和备注。
 * @param specs - 规格列表,包含物品的零件号和参数规格。
 * @returns 返回一个包含参数规格的物品列表,每个物品都包含计算后的总价和其他详细信息。
 */
const specMapCache = new WeakMap<
  ISyneySpec[],
  { sourceLength: number, map: Map<string, string | null> }
>()

function getSpecLookupMap(specs: ISyneySpec[]): Map<string, string | null> {
  const cached = specMapCache.get(specs)
  if (cached && cached.sourceLength === specs.length) {
    return cached.map
  }

  const map = new Map<string, string | null>()
  for (const spec of specs) {
    const trimmedPartNo = spec.PartNo?.trim()
    if (trimmedPartNo) {
      map.set(trimmedPartNo, spec.ParamSpec)
    }
  }
  specMapCache.set(specs, { sourceLength: specs.length, map })
  return map
}

export function getItemsWithParamSpec(
  items: ISyneyItem[],
  specs: ISyneySpec[],
) {
  // 缓存并在构建时 trim 件号，避免同一份 specs 跨组重复构建 O(G*S) Map
  const specMap = getSpecLookupMap(specs)

  return items.map((item) => {
    const trimmedPartNo = item.PartNo?.trim() || ''
    const baseParamSpec = trimmedPartNo ? specMap.get(trimmedPartNo) : undefined
    let paramSpec = baseParamSpec || ''
    let paramSpecInferred = false

    // 处理参数规格中的长度占位符
    if (
      baseParamSpec
      && item.Remark
      && (baseParamSpec.includes('实际宽度') || baseParamSpec.includes('实际长度'))
    ) {
      // 提取备注中的长度信息（支持 L 和 L1）
      const lengths = extractLAndL1(item.Remark)

      if (lengths && lengths.L && lengths.L1) {
        // 业务约定：当同时存在 L 和 L1 时，参数规格统一解析为「L*L1」
        // 例如：L=1575,L1=684 => 1575*684
        paramSpec = `${lengths.L}*${lengths.L1}`
      }
      else {
        const singleLength = lengths?.L || lengths?.L1

        if (singleLength) {
          paramSpec = baseParamSpec
            .replace('实际宽度', singleLength)
            .replace('实际长度', `L=${singleLength}`)
        }
      }
    }

    // 若前一步已推导出参数规格则直接沿用，不再重复正则推断；否则尝试从备注推断
    if (!paramSpec) {
      if (item.ParamSpecInferred && item.ParamSpec) {
        paramSpec = item.ParamSpec
        paramSpecInferred = true
      }
      else {
        const { paramSpec: inferredParamSpec, inferred }
          = inferParamSpecFromRemark(item)

        if (inferredParamSpec) {
          paramSpec = inferredParamSpec
          paramSpecInferred = inferred
        }
      }
    }

    // 计算单价和总价
    const taxUnitPrice = item.TaxUnitPrice || 0
    const qty = item.Qty || 0
    const roundedUnitPrice = roundDecimal(taxUnitPrice, 2)

    return {
      No: item.No,
      ParamSpec: paramSpec,
      PartName: item.PartName,
      PartName2: item.PartName2 || '',
      PartNo: item.PartNo,
      Qty: qty,
      Remark: item.Remark,
      SONo: item.SONo,
      Spec: item.Spec,
      TaxUnitPrice: roundedUnitPrice,
      TaxTotalPrice: roundDecimal(qty * taxUnitPrice, 2),
      Unit: item.Unit,
      PartCode: item.PartCode,
      PartModel: item.PartModel,
      ParamSpecInferred: paramSpecInferred,
    }
  })
}

/**
 * 对物品列表进行去重操作,合并相同 PartNo 和 TaxUnitPrice 的物品数量(Qty),并重计算总价。
 * 返回去重后的物品列表。
 *
 * @param items - 物品列表,包含需要去重的物品信息。
 * @returns 返回去重后的物品列表,相同 PartNo 和 TaxUnitPrice 的物品数量会累加。
 */
export function distinctItems(items: ISyneyItem[]): ISyneyItem[] {
  // 使用 \u0000 归一化键，避免连字符碰撞与浮点尾差导致错误拆分或合并
  const itemMap = new Map<string, ISyneyItem>()

  items.forEach((item) => {
    const unitPrice = item.TaxUnitPrice || 0
    const normalizedPriceKey = roundDecimal(unitPrice, 4)
    const key = `${(item.PartNo || '').trim()}\u0000${normalizedPriceKey}`
    const existingItem = itemMap.get(key)

    if (existingItem) {
      const newQty = (existingItem.Qty || 0) + (item.Qty || 0)

      existingItem.Qty = newQty
      existingItem.TaxTotalPrice = roundDecimal(newQty * unitPrice, 2)
    }
    else {
      const qty = item.Qty || 0

      itemMap.set(key, {
        ...item,
        Qty: qty,
        TaxUnitPrice: unitPrice,
        TaxTotalPrice: roundDecimal(qty * unitPrice, 2),
      })
    }
  })

  return Array.from(itemMap.values())
}

function extractArrayFromParsedJson(parsed: unknown): unknown[] | null {
  if (Array.isArray(parsed)) {
    return parsed
  }

  if (parsed && typeof parsed === 'object' && 'data' in parsed) {
    const data = (parsed as { data?: unknown }).data
    return Array.isArray(data) ? data : null
  }

  return null
}

function extractDataArray(jsonString: string) {
  let inString = false
  let quoteChar = ''
  let escaped = false

  for (let i = 0; i < jsonString.length; i++) {
    const ch = jsonString[i]

    if (inString) {
      if (escaped) {
        escaped = false
      }
      else if (ch === '\\') {
        escaped = true
      }
      else if (ch === quoteChar) {
        inString = false
      }
      continue
    }

    if (ch === '"' || ch === '\'') {
      inString = true
      quoteChar = ch
      continue
    }

    if (ch !== '{' && ch !== ',') {
      continue
    }

    // 跳过属性分隔符后的空白字符，精确匹配属性键 data（而非 metadata/updateDate 前缀）
    let keyPos = i + 1
    while (keyPos < jsonString.length && /\s/.test(jsonString[keyPos])) {
      keyPos++
    }

    let keyEnd = -1
    const keyChar = jsonString[keyPos]
    if ((keyChar === '"' || keyChar === '\'') && jsonString.startsWith(`data${keyChar}`, keyPos + 1)) {
      keyEnd = keyPos + 6
    }
    else if (jsonString.startsWith('data', keyPos)) {
      const afterKey = jsonString[keyPos + 4]
      if (afterKey && /[\s:]/.test(afterKey)) {
        keyEnd = keyPos + 4
      }
    }

    if (keyEnd === -1) {
      continue
    }

    while (keyEnd < jsonString.length && /\s/.test(jsonString[keyEnd])) {
      keyEnd++
    }
    if (jsonString[keyEnd] !== ':') {
      continue
    }

    let startIndex = keyEnd + 1
    while (startIndex < jsonString.length && /\s/.test(jsonString[startIndex])) {
      startIndex++
    }
    if (jsonString[startIndex] !== '[') {
      continue
    }

    // 跳过字符串字面量内的括号，避免备注中包含 "[" / "]" 时提前截断数组
    let depth = 1
    let innerInString = false
    let innerEscaped = false

    for (let j = startIndex + 1; j < jsonString.length; j++) {
      const innerChar = jsonString[j]

      if (innerInString) {
        if (innerEscaped) {
          innerEscaped = false
        }
        else if (innerChar === '\\') {
          innerEscaped = true
        }
        else if (innerChar === '"') {
          innerInString = false
        }
        continue
      }

      if (innerChar === '"') {
        innerInString = true
      }
      else if (innerChar === '[') {
        depth++
      }
      else if (innerChar === ']') {
        depth--
        if (depth === 0) {
          return jsonString.substring(startIndex, j + 1)
        }
      }
    }

    return ''
  }

  return ''
}

function normalizeParsedItems(rawItems: unknown[]): ISyneyItem[] {
  return rawItems
    .filter((item): item is ISyneyItem => Boolean(item && typeof item === 'object'))
    .map(item => ({
      No: item.No,
      ParamSpec: '',
      PartName: item.PartName,
      PartName2: item.PartName2 || '',
      PartNo: item.PartNo,
      Qty: item.Qty,
      Remark: item.Remark,
      SONo: item.SONo,
      Spec: item.Spec,
      TaxTotalPrice: 0,
      TaxUnitPrice: item.TaxUnitPrice || 0,
      Unit: item.Unit,
      PartCode: item.PartCode || '',
      PartModel: item.PartModel || '',
    }))
}

export function jsonToArray(json: string): ISyneyItem[] {
  const trimmed = json.trim()
  if (!trimmed) {
    return []
  }

  try {
    const directParsed = JSON.parse(trimmed) as unknown
    const directArray = extractArrayFromParsedJson(directParsed)
    if (directArray) {
      return normalizeParsedItems(directArray)
    }
  }
  catch {
    // 兼容前后混有非 JSON 文本的场景，降级到精确提取 data 数组
  }

  const jsonArrayStr = extractDataArray(trimmed)

  if (!jsonArrayStr) {
    console.error('无法从JSON字符串中提取数据数组')
    return []
  }

  try {
    const jsonArray = JSON.parse(jsonArrayStr) as unknown
    if (!Array.isArray(jsonArray)) {
      return []
    }

    return normalizeParsedItems(jsonArray)
  }
  catch (error) {
    console.error('JSON解析失败:', error)
    return []
  }
}
