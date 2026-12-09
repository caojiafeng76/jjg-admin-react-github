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
const DIRECTION_SEPARATOR_PATTERN = `[${DIRECTION_SEPARATOR_CHARS}]*`
const UP_STANDALONE_REGEX = new RegExp(
  `(^|[${DIRECTION_SEPARATOR_CHARS}])上`
  + `${DIRECTION_SEPARATOR_PATTERN}($|[${DIRECTION_SEPARATOR_CHARS}])`,
)
const DOWN_STANDALONE_REGEX = new RegExp(
  `(^|[${DIRECTION_SEPARATOR_CHARS}])下`
  + `${DIRECTION_SEPARATOR_PATTERN}($|[${DIRECTION_SEPARATOR_CHARS}])`,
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

interface NormalizedSafePartRule {
  rule: SyneySafePartRule
  normalizedPartNo: string
}

interface CachedSafePartRules {
  sourceLength: number
  entries: NormalizedSafePartRule[]
}

const normalizedRulesCache = new WeakMap<
  SyneySafePartRule[],
  CachedSafePartRules
>()

function getNormalizedSortedRules(
  settings: SyneySafePartRule[] = [],
): NormalizedSafePartRule[] {
  const cached = normalizedRulesCache.get(settings)
  if (cached && cached.sourceLength === settings.length) {
    return cached.entries
  }

  const entries = [...settings]
    .filter(rule => Boolean(rule.part_no))
    .sort((left, right) => right.part_no.length - left.part_no.length)
    .map(rule => ({
      rule,
      normalizedPartNo: normalizeSyneyPartNo(rule.part_no),
    }))

  normalizedRulesCache.set(settings, {
    sourceLength: settings.length,
    entries,
  })
  return entries
}

export function findSafePartRule(
  partNo: string | null | undefined,
  settings: SyneySafePartRule[] | undefined,
  predicate?: (rule: SyneySafePartRule) => boolean,
) {
  if (!partNo || !settings?.length) {
    return null
  }

  const normalizedPartNo = normalizeSyneyPartNo(partNo)

  return (
    getNormalizedSortedRules(settings).find(
      ({ rule, normalizedPartNo: rulePartNo }) =>
        normalizedPartNo.includes(rulePartNo)
        && (!predicate || predicate(rule)),
    )?.rule ?? null
  )
}

export function isSafePartBySettings(
  partNo: string | null | undefined,
  settings: SyneySafePartRule[] | undefined,
) {
  return Boolean(findSafePartRule(partNo, settings, rule => !!rule.is_safe_part))
}

export function getLabelInfoBySettings(
  partNo: string | null | undefined,
  serialNo: string | number,
  settings: SyneySafePartRule[] | undefined,
) {
  const matchedRule = findSafePartRule(
    partNo,
    settings,
    rule => !!rule.need_print_label,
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

  const englishPartName
    = settings?.find(r => r.name === item.PartName2)?.english_name ?? ''

  return {
    partName2: item.PartName2,
    partModel: item.PartModel,
    partCode: item.PartCode,
    englishPartName,
  }
}
