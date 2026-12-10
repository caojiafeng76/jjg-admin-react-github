type PinyinFn = typeof import('pinyin-pro').pinyin

let cachedPinyin: PinyinFn | null = null
let pinyinLoadPromise: Promise<void> | null = null

const CHINESE_CHAR_REGEX = /[\u3400-\u9FFF]/
const MAX_PINYIN_CACHE_SIZE = 2000
const pinyinInitialsCache = new Map<string, string>()

function normalizeKeyword(value: string): string {
  return value.trim().toLowerCase()
}

export function isToolingOptionPinyinLoaded(): boolean {
  return cachedPinyin !== null
}

export function loadToolingOptionPinyin(): Promise<void> {
  if (cachedPinyin) {
    return Promise.resolve()
  }

  if (!pinyinLoadPromise) {
    pinyinLoadPromise = import('pinyin-pro')
      .then((module) => {
        cachedPinyin = module.pinyin
      })
      .catch((error) => {
        pinyinLoadPromise = null
        throw error
      })
  }

  return pinyinLoadPromise
}

function buildPinyinInitials(value: string): string {
  if (!cachedPinyin || !CHINESE_CHAR_REGEX.test(value)) {
    return ''
  }

  const cached = pinyinInitialsCache.get(value)
  if (cached !== undefined) {
    return cached
  }

  const initials = cachedPinyin(value, {
    pattern: 'first',
    toneType: 'none',
    type: 'array',
  })
    .join('')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')

  if (pinyinInitialsCache.size >= MAX_PINYIN_CACHE_SIZE) {
    const oldestKey = pinyinInitialsCache.keys().next().value
    if (oldestKey !== undefined) {
      pinyinInitialsCache.delete(oldestKey)
    }
  }
  pinyinInitialsCache.set(value, initials)

  return initials
}

export function buildToolingOptionKeywords(
  values: Array<string | null | undefined>,
): string {
  const parts = new Set<string>()

  for (const rawValue of values) {
    if (!rawValue) {
      continue
    }

    const trimmed = rawValue.trim()
    if (!trimmed) {
      continue
    }

    parts.add(trimmed.toLowerCase())

    const initials = buildPinyinInitials(trimmed)
    if (initials) {
      parts.add(initials)
    }
  }

  return [...parts].join(' ')
}

export function tokenizeOptionSearchKeywords(input: string): string[] {
  const normalized = normalizeKeyword(input)
  return normalized ? normalized.split(/\s+/).filter(Boolean) : []
}

export function matchesToolingOptionKeyword(
  input: string,
  keywords: string,
): boolean {
  const tokens = tokenizeOptionSearchKeywords(input)
  if (tokens.length === 0) {
    return true
  }

  const normalizedKeywords = normalizeKeyword(keywords)
  return tokens.every(token => normalizedKeywords.includes(token))
}

export function scoreOptionSearchMatch(
  label: string,
  keywords: string | undefined,
  tokens: readonly string[],
  fullQuery?: string,
): number {
  const normalizedLabel = normalizeKeyword(label)
  const normalizedKeywords = normalizeKeyword(keywords || '')
  const haystack = normalizedKeywords
    ? `${normalizedLabel} ${normalizedKeywords}`
    : normalizedLabel

  for (const token of tokens) {
    if (!haystack.includes(token)) {
      return -1
    }
  }

  const labelSegments = normalizedLabel
    .split(/[\s|/,，]+/)
    .filter(Boolean)
  const keywordSegments = normalizedKeywords
    ? normalizedKeywords.split(/\s+/).filter(Boolean)
    : []

  let score = 0
  const joinedQuery = fullQuery ?? tokens.join(' ')

  if (joinedQuery) {
    if (
      normalizedLabel === joinedQuery
      || labelSegments.includes(joinedQuery)
      || keywordSegments.includes(joinedQuery)
    ) {
      score += 100
    }
    else if (
      normalizedLabel.startsWith(joinedQuery)
      || labelSegments.some(segment => segment.startsWith(joinedQuery))
      || keywordSegments.some(segment => segment.startsWith(joinedQuery))
    ) {
      score += 60
    }
  }

  for (const token of tokens) {
    if (normalizedLabel === token || labelSegments.includes(token)) {
      score += 40
    }
    else if (keywordSegments.includes(token)) {
      score += 30
    }
    else if (
      normalizedLabel.startsWith(token)
      || labelSegments.some(segment => segment.startsWith(token))
    ) {
      score += 20
    }
    else if (keywordSegments.some(segment => segment.startsWith(token))) {
      score += 15
    }
    else if (normalizedLabel.includes(token)) {
      score += 10
    }
    else {
      score += 5
    }
  }

  return score
}

export function filterAndRankOptionMatches<
  T extends { label: string, keywords?: string },
>(options: readonly T[], input: string): T[] {
  const tokens = tokenizeOptionSearchKeywords(input)
  if (tokens.length === 0) {
    return [...options]
  }

  const fullQuery = tokens.join(' ')
  const scored: Array<{ option: T, score: number, index: number }> = []

  for (let index = 0; index < options.length; index++) {
    const option = options[index]
    const score = scoreOptionSearchMatch(
      option.label,
      option.keywords,
      tokens,
      fullQuery,
    )
    if (score >= 0) {
      scored.push({ option, score, index })
    }
  }

  scored.sort((a, b) => b.score - a.score || a.index - b.index)
  return scored.map(item => item.option)
}
