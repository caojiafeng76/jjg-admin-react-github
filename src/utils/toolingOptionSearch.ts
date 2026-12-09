type PinyinFn = typeof import('pinyin-pro').pinyin

let cachedPinyin: PinyinFn | null = null
let pinyinLoadPromise: Promise<PinyinFn> | null = null

export function isToolingOptionPinyinLoaded(): boolean {
  return cachedPinyin !== null
}

/**
 * 延迟按需加载 pinyin-pro（约 280 KB），避免刀具公开扫码页首屏拉取全量拼音词库。
 */
export async function loadToolingOptionPinyin(): Promise<PinyinFn> {
  if (cachedPinyin) {
    return cachedPinyin
  }

  if (!pinyinLoadPromise) {
    pinyinLoadPromise = import('pinyin-pro')
      .then((module) => {
        cachedPinyin = module.pinyin
        return module.pinyin
      })
      .catch((error) => {
        pinyinLoadPromise = null
        throw error
      })
  }

  return pinyinLoadPromise
}

function normalizeKeyword(value: string): string {
  return value.trim().toLowerCase()
}

function buildPinyinInitials(value: string): string {
  if (!cachedPinyin) {
    return ''
  }

  return cachedPinyin(value, {
    toneType: 'none',
    type: 'array',
  })
    .map(item => item[0] || '')
    .join('')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
}

export function buildToolingOptionKeywords(
  values: Array<string | null | undefined>,
): string {
  const keywords = values.flatMap((value) => {
    const rawValue = String(value || '').trim()

    if (!rawValue) {
      return []
    }

    const initials = buildPinyinInitials(rawValue)
    return initials ? [rawValue, initials] : [rawValue]
  })

  return Array.from(new Set(keywords)).join(' ')
}

export function matchesToolingOptionKeyword(
  input: string,
  keywords: string,
): boolean {
  const keyword = normalizeKeyword(input)

  if (!keyword) {
    return true
  }

  return normalizeKeyword(keywords).includes(keyword)
}
