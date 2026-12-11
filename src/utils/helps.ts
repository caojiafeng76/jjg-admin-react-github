/**
 * PDF/Excel 辅助工具
 *
 * jsdom 环境不支持 Intl.NumberFormat，单元测试中请 mock。
 */
const NUMBER_FORMAT_OPTIONS: Intl.NumberFormatOptions = {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
}

let cachedNumberFormatCtor: typeof Intl.NumberFormat | null = null
let cachedNumberFormatter: Intl.NumberFormat | null = null

function getNumberFormatter(): Intl.NumberFormat {
  const CurrentCtor = Intl.NumberFormat

  if (!cachedNumberFormatter || cachedNumberFormatCtor !== CurrentCtor) {
    cachedNumberFormatCtor = CurrentCtor
    cachedNumberFormatter = new CurrentCtor('zh-CN', NUMBER_FORMAT_OPTIONS)
  }

  return cachedNumberFormatter
}

export function formatNumberPadded(num: number) {
  return getNumberFormatter().format(num).padStart(10)
}
