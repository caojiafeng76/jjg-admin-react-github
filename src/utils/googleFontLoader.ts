/**
 * 中文字体加载器
 * 从 Google Fonts 加载中文字体用于 jsPDF
 * 注意: jsPDF 只支持 TTF 格式，不支持 woff2
 */

// 字体缓存（直接缓存 Base64 结果，避免每次导出重编码十几 MB 字体字符串）
let fontBase64Cache: string | null = null
let fontBase64Promise: Promise<string> | null = null

// 本地字体优先，避免内网或浏览器环境无法访问 Google Fonts 时打印失败。
const LOCAL_FONT_TTF_URL = '/fonts/NotoSansSC.ttf'

// Google Fonts 思源黑体 TTF 链接
const GOOGLE_FONT_TTF_URL
  = 'https://fonts.gstatic.com/s/notosanssc/v37/k3kCo84MPvpLmixcA63oeAL7Iqp5IZJF9bmaG9_FnYxNbPzS5HE.ttf'

const FONT_SOURCE_URLS = [LOCAL_FONT_TTF_URL, GOOGLE_FONT_TTF_URL]

/**
 * 从 URL 加载字体文件
 */
async function fetchFont(url: string): Promise<ArrayBuffer> {
  const response = await fetch(url)
  if (!response.ok) {
    throw new Error(`字体源不可用：${url}`)
  }
  return response.arrayBuffer()
}

async function fetchFontFromSources(): Promise<ArrayBuffer> {
  for (const url of FONT_SOURCE_URLS) {
    try {
      return await fetchFont(url)
    }
    catch (error) {
      console.warn('Font source unavailable:', url, error)
    }
  }

  throw new Error('中文字体加载失败，请检查网络或本地字体文件')
}

/**
 * 将 ArrayBuffer 转换为 Base64 字符串
 */
function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer)
  const chunkSize = 0x8000
  let binary = ''

  for (let index = 0; index < bytes.byteLength; index += chunkSize) {
    const chunk = bytes.subarray(index, index + chunkSize)
    binary += String.fromCharCode(...chunk)
  }

  return btoa(binary)
}

/**
 * 加载中文字体（带 Base64 结果缓存与并发去重）
 * @returns Base64 编码的字体数据
 */
export async function loadGoogleFont(): Promise<string> {
  if (fontBase64Cache !== null) {
    return fontBase64Cache
  }

  if (!fontBase64Promise) {
    fontBase64Promise = fetchFontFromSources()
      .then((buffer) => {
        const base64 = arrayBufferToBase64(buffer)
        fontBase64Cache = base64
        return base64
      })
      .catch((error) => {
        fontBase64Promise = null
        throw error
      })
  }

  return fontBase64Promise
}

/**
 * 清除字体缓存
 */
export function clearFontCache(): void {
  fontBase64Cache = null
  fontBase64Promise = null
}

// 字体配置常量
export const GOOGLE_FONT_CONFIG = {
  FONT_NAME: 'NotoSansSC.ttf',
  FONT_FAMILY: 'NotoSansSC',
  FONT_STYLE: 'normal' as const,
}
