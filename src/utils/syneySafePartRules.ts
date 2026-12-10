import { normalizeSyneyPartNo } from './syneyOrderDefaults'

export type DecompositionRole
  = | 'side_frame'
    | 'cross_frame'
    | 'front_plate'
    | 'upper_middle'
    | 'lower_middle'
    | 'rear_upper'
    | 'rear_lower'
    | 'extension_upper'
    | 'extension_lower'

export interface SyneySafePartRule {
  part_no: string
  name?: string | null
  part_model?: string | null
  part_code_prefix?: string | null
  english_name?: string | null
  need_print_label?: boolean
  is_safe_part?: boolean
  decomposition_role?: DecompositionRole | string | null
}

// ─── 上下方向关键词判断 ───────────────────────────────────────────────────
const UP_KEYWORDS = ['上头部', '上部'] as const
const DOWN_KEYWORDS = ['下头部', '下部'] as const
const DIRECTION_SEPARATOR_CHARS = '\\s,，;；、/\\\\|()（）[\\]【】'
const UP_STANDALONE_REGEX = new RegExp(
  `(^|[${DIRECTION_SEPARATOR_CHARS}])上(?=$|[${DIRECTION_SEPARATOR_CHARS}])`,
)
const DOWN_STANDALONE_REGEX = new RegExp(
  `(^|[${DIRECTION_SEPARATOR_CHARS}])下(?=$|[${DIRECTION_SEPARATOR_CHARS}])`,
)

function hasStandaloneDirection(
  remark: string | null | undefined,
  direction: '上' | '下',
): boolean {
  if (!remark)
    return false

  return (direction === '上' ? UP_STANDALONE_REGEX : DOWN_STANDALONE_REGEX).test(remark)
}

export function hasUpFlag(remark: string | null | undefined): boolean {
  return (
    UP_KEYWORDS.some(k => remark?.includes(k))
    || hasStandaloneDirection(remark, '上')
  )
}

export function hasDownFlag(remark: string | null | undefined): boolean {
  return (
    DOWN_KEYWORDS.some(k => remark?.includes(k))
    || hasStandaloneDirection(remark, '下')
  )
}

export type SafePartRuleCategory = 'all' | 'is_safe_part' | 'need_print_label' | 'decomposition_role'

interface NormalizedSafePartRule {
  rule: SyneySafePartRule
  normalizedPartNo: string
}

interface CachedSafePartRules {
  sourceLength: number
  allEntries: NormalizedSafePartRule[]
  safePartEntries: NormalizedSafePartRule[]
  labelEntries: NormalizedSafePartRule[]
  decompositionEntries: NormalizedSafePartRule[]
  englishNameByName: Map<string, string>
  caches: Record<SafePartRuleCategory, Map<string, SyneySafePartRule | null>>
}

const normalizedRulesCache = new WeakMap<
  SyneySafePartRule[],
  CachedSafePartRules
>()

function getCachedRules(
  settings: SyneySafePartRule[] = [],
): CachedSafePartRules {
  const cached = normalizedRulesCache.get(settings)
  if (cached && cached.sourceLength === settings.length) {
    return cached
  }

  const allEntries: NormalizedSafePartRule[] = []
  const englishNameByName = new Map<string, string>()

  for (const rule of settings) {
    if (rule.name && rule.english_name && !englishNameByName.has(rule.name)) {
      englishNameByName.set(rule.name, rule.english_name)
    }

    const normalizedPartNo = rule.part_no ? normalizeSyneyPartNo(rule.part_no) : ''
    if (!normalizedPartNo) {
      continue
    }

    allEntries.push({
      rule,
      normalizedPartNo,
    })
  }

  allEntries.sort(
    (left, right) => right.normalizedPartNo.length - left.normalizedPartNo.length,
  )

  const entry: CachedSafePartRules = {
    sourceLength: settings.length,
    allEntries,
    safePartEntries: allEntries.filter(({ rule }) => Boolean(rule.is_safe_part)),
    labelEntries: allEntries.filter(({ rule }) => Boolean(rule.need_print_label)),
    decompositionEntries: allEntries.filter(({ rule }) =>
      Boolean(rule.decomposition_role),
    ),
    englishNameByName,
    caches: {
      all: new Map(),
      is_safe_part: new Map(),
      need_print_label: new Map(),
      decomposition_role: new Map(),
    },
  }

  normalizedRulesCache.set(settings, entry)
  return entry
}

function getSliceEntries(
  cached: CachedSafePartRules,
  category: SafePartRuleCategory,
): NormalizedSafePartRule[] {
  if (category === 'is_safe_part')
    return cached.safePartEntries
  if (category === 'need_print_label')
    return cached.labelEntries
  if (category === 'decomposition_role')
    return cached.decompositionEntries
  return cached.allEntries
}

export function findSafePartRuleByCategory(
  partNo: string | null | undefined,
  settings: SyneySafePartRule[] | undefined,
  category: SafePartRuleCategory,
): SyneySafePartRule | null {
  if (!partNo || !settings?.length) {
    return null
  }

  const normalizedPartNo = normalizeSyneyPartNo(partNo)
  if (!normalizedPartNo) {
    return null
  }

  const cached = getCachedRules(settings)
  const categoryCache = cached.caches[category]
  if (categoryCache.has(normalizedPartNo)) {
    return categoryCache.get(normalizedPartNo) ?? null
  }

  const matched
    = getSliceEntries(cached, category).find(({ normalizedPartNo: rulePartNo }) =>
      normalizedPartNo.includes(rulePartNo),
    )?.rule ?? null

  categoryCache.set(normalizedPartNo, matched)
  return matched
}

export function findSafePartRule(
  partNo: string | null | undefined,
  settings: SyneySafePartRule[] | undefined,
  predicate?: (rule: SyneySafePartRule) => boolean,
) {
  if (!partNo || !settings?.length) {
    return null
  }

  if (!predicate) {
    return findSafePartRuleByCategory(partNo, settings, 'all')
  }

  const normalizedPartNo = normalizeSyneyPartNo(partNo)
  if (!normalizedPartNo) {
    return null
  }

  return (
    getCachedRules(settings).allEntries.find(
      ({ rule, normalizedPartNo: rulePartNo }) =>
        normalizedPartNo.includes(rulePartNo) && predicate(rule),
    )?.rule ?? null
  )
}

export function isSafePartBySettings(
  partNo: string | null | undefined,
  settings: SyneySafePartRule[] | undefined,
) {
  return Boolean(findSafePartRuleByCategory(partNo, settings, 'is_safe_part'))
}

export function getLabelInfoBySettings(
  partNo: string | null | undefined,
  serialNo: string | number,
  settings: SyneySafePartRule[] | undefined,
) {
  const matchedRule = findSafePartRuleByCategory(
    partNo,
    settings,
    'need_print_label',
  )

  if (!matchedRule?.name || !matchedRule?.part_model || !matchedRule?.part_code_prefix) {
    return null
  }

  return {
    rule: matchedRule,
    partName2: matchedRule.name,
    partModel: matchedRule.part_model,
    partCode: `${matchedRule.part_code_prefix}${serialNo}`,
    englishPartName: matchedRule.english_name ?? '',
  }
}

export function getLabelInfoFromStoredItem(
  item: {
    PartName2?: string | null
    PartModel?: string | null
    PartCode?: string | null
  },
  settings?: SyneySafePartRule[],
) {
  if (!item.PartName2 || !item.PartModel || !item.PartCode) {
    return null
  }

  const englishPartName = settings?.length
    ? (getCachedRules(settings).englishNameByName.get(item.PartName2) ?? '')
    : ''

  return {
    partName2: item.PartName2,
    partModel: item.PartModel,
    partCode: item.PartCode,
    englishPartName,
  }
}
