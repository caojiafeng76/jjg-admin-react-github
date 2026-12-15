import type { YoumaiPurchaseOrderLine } from './youmaiSyncContract.ts'

export type { YoumaiPurchaseOrderLine } from './youmaiSyncContract.ts'

/** 文案由本系统编写、可直接展示给用户的优迈 SRM 错误；其他错误只对外返回通用提示 */
export class YoumaiSrmUserError extends Error {
  override name = 'YoumaiSrmUserError'
}

export const YOUMAI_SRM_BASE_URL = 'https://srm.hzoptimax.com/saafbase'
export const LOGIN_URL = `${YOUMAI_SRM_BASE_URL}/restServer/saafLoginServlet/login`
export const ORDER_LIST_URL
  = `${YOUMAI_SRM_BASE_URL}/restServer/purchaseOrderServices/findOrderInfoList`
export const ORDER_LINES_URL
  = `${YOUMAI_SRM_BASE_URL}/restServer/purchaseOrderServices/findOrderInfo`
export const REQUEST_TIMEOUT_MS = 20000
export const ORDER_LINES_PAGE_ROWS = 200
export const MAX_ORDER_LINE_PAGES = 20

export type YoumaiPurchaseOrderServerEnv = Record<string, string | undefined>

interface YoumaiSrmLoginData {
  sessionId?: string
  tokeCode?: string
}

interface YoumaiSrmResponse<T> {
  status?: string
  msg?: string
  data?: T
  count?: number
}

export interface YoumaiSrmOrderHeader {
  poHeaderId?: number | string
  businessUnit?: string
  isPrint?: string
  creationDate?: string
  poNumber?: string
}

export interface YoumaiSrmOrderLine {
  poNumber?: string
  lineNumber?: number | string
  itemCode?: string
  itemName?: string
  demandQty?: number | string
  demandDate?: string
  description?: string
  lineDescription?: string
  contractNumber?: string
  packingItem?: string
}

function normalizeText(value: unknown) {
  return String(value ?? '').trim()
}

function normalizeQuantity(value: unknown) {
  const parsed = Number(value ?? 0)
  return Number.isFinite(parsed) ? parsed : 0
}

function getCredentials(env: YoumaiPurchaseOrderServerEnv) {
  const username = env.YOUMAI_SRM_USERNAME?.trim()
  const password = env.YOUMAI_SRM_PASSWORD?.trim()

  if (!username || !password) {
    throw new YoumaiSrmUserError('优迈 SRM 账号环境变量未配置')
  }

  return { username, password }
}

function getSetCookieValues(headers: Headers) {
  const maybeHeadersWithSetCookie = headers as Headers & {
    getSetCookie?: () => string[]
  }

  const setCookies = maybeHeadersWithSetCookie.getSetCookie?.()
  if (setCookies?.length) {
    return setCookies
  }

  const setCookie = headers.get('set-cookie')
  return setCookie ? [setCookie] : []
}

function appendResponseCookies(cookieMap: Map<string, string>, response: Response) {
  getSetCookieValues(response.headers).forEach((setCookie) => {
    const [cookiePair] = setCookie.split(';')
    const separatorIndex = cookiePair.indexOf('=')

    if (separatorIndex <= 0) {
      return
    }

    cookieMap.set(
      cookiePair.slice(0, separatorIndex).trim(),
      cookiePair.slice(separatorIndex + 1).trim(),
    )
  })
}

function serializeCookies(cookieMap: Map<string, string>) {
  return Array.from(cookieMap.entries())
    .map(([name, value]) => `${name}=${value}`)
    .join('; ')
}

async function fetchWithTimeout(
  input: string,
  init: RequestInit = {},
  timeoutMessage: string,
) {
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)

  try {
    return await fetch(input, {
      ...init,
      signal: init.signal ? AbortSignal.any([init.signal, controller.signal]) : controller.signal,
      redirect: 'error',
    })
  }
  catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new YoumaiSrmUserError(timeoutMessage, { cause: error })
    }

    // 只记录错误码（如 ECONNRESET、ENOTFOUND），用于区分网络问题，不含账号和响应内容
    const { code } = (error as { cause?: { code?: unknown } }).cause ?? {}
    console.error('youmai_srm_network_failure', { code: String(code ?? 'unknown') })
    throw new YoumaiSrmUserError('无法连接优迈 SRM', { cause: error })
  }
  finally {
    clearTimeout(timeoutId)
  }
}

export async function postSrmForm<T>({
  url,
  params,
  tokenCode,
  cookie,
  signal,
  pageIndex = 1,
  pageRows = String(ORDER_LINES_PAGE_ROWS),
}: {
  url: string
  params: Record<string, unknown>
  tokenCode: string
  cookie: string
  signal?: AbortSignal
  pageIndex?: number
  pageRows?: string
}) {
  const response = await fetchWithTimeout(
    url,
    {
      signal,
      method: 'POST',
      headers: {
        'Accept': 'application/json, text/plain, */*',
        'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
        'Cookie': cookie,
        'Origin': YOUMAI_SRM_BASE_URL,
        'Referer': `${YOUMAI_SRM_BASE_URL}/`,
        'TokenCode': tokenCode,
      },
      body: new URLSearchParams({
        params: JSON.stringify(params),
        ...(pageRows ? { pageIndex: String(pageIndex), pageRows } : {}),
      }),
    },
    '优迈 SRM 请求超时',
  )

  const text = await response.text()
  if (!response.ok) {
    throw new Error(text || '优迈 SRM 请求失败')
  }

  return JSON.parse(text) as YoumaiSrmResponse<T>
}

export async function loginToYoumaiSrm(env: YoumaiPurchaseOrderServerEnv, signal?: AbortSignal) {
  const { username, password } = getCredentials(env)
  const cookieMap = new Map<string, string>()
  const response = await fetchWithTimeout(
    LOGIN_URL,
    {
      signal,
      method: 'POST',
      headers: {
        'Accept': 'application/json, text/plain, */*',
        'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
        'Referer': `${YOUMAI_SRM_BASE_URL}/`,
      },
      body: new URLSearchParams({
        params: JSON.stringify({
          username,
          password,
          check: '',
        }),
      }),
    },
    '优迈 SRM 登录请求超时',
  )

  appendResponseCookies(cookieMap, response)

  const text = await response.text()
  if (!response.ok) {
    throw new Error(text || '优迈 SRM 登录失败')
  }

  const loginResponse = JSON.parse(text) as YoumaiSrmResponse<string>
  if (loginResponse.status !== 'S' || !loginResponse.data) {
    const message = normalizeText(loginResponse.msg)
    const detail = message.match(/^(密码错误|用户名或密码错误|验证码错误|账号已锁定|用户不存在)$/)?.[0]
      ?? (message.includes('密码') ? '请核对账号、密码及密码有效期' : '')
    throw new YoumaiSrmUserError(
      detail ? `优迈 SRM 登录失败：${detail}` : '优迈 SRM 登录失败',
    )
  }

  const loginData = JSON.parse(loginResponse.data) as YoumaiSrmLoginData
  const sessionId = normalizeText(loginData.sessionId)
  if (sessionId) {
    cookieMap.set('JSESSIONID', sessionId)
  }

  return {
    cookie: serializeCookies(cookieMap),
    tokenCode: normalizeText(loginData.tokeCode),
  }
}

function buildLineRemarks(line: YoumaiSrmOrderLine) {
  return [
    normalizeText(line.description),
    normalizeText(line.lineDescription),
    normalizeText(line.packingItem)
      ? `打包件：${normalizeText(line.packingItem)}`
      : '',
  ]
    .filter(Boolean)
    .join(' | ')
    .slice(0, 500)
}

export function mapOrderLine(line: YoumaiSrmOrderLine): YoumaiPurchaseOrderLine {
  return {
    purchase_order_no: normalizeText(line.poNumber),
    purchase_order_line_no: normalizeText(line.lineNumber),
    contract_no: normalizeText(line.contractNumber),
    material_code: normalizeText(line.itemCode),
    material_name: normalizeText(line.itemName),
    delivery_date: normalizeText(line.demandDate),
    stock_out_quantity: normalizeQuantity(line.demandQty),
    remarks: buildLineRemarks(line),
  }
}

export async function fetchYoumaiPurchaseOrderFromServer(
  env: YoumaiPurchaseOrderServerEnv,
  purchaseOrderNo: string,
) {
  const normalizedPurchaseOrderNo = normalizeText(purchaseOrderNo)
  if (!normalizedPurchaseOrderNo) {
    throw new Error('请输入采购订单号')
  }

  const session = await loginToYoumaiSrm(env)
  const headerResponse = await postSrmForm<YoumaiSrmOrderHeader[]>({
    url: ORDER_LIST_URL,
    params: { poNumber: normalizedPurchaseOrderNo },
    cookie: session.cookie,
    tokenCode: session.tokenCode,
    pageRows: '20',
  })

  const orderHeader = (headerResponse.data || []).find(
    item => normalizeText(item.poNumber) === normalizedPurchaseOrderNo,
  )

  if (!orderHeader?.poHeaderId) {
    throw new YoumaiSrmUserError(`未找到优迈采购订单：${normalizedPurchaseOrderNo}`)
  }

  const rawLines: YoumaiSrmOrderLine[] = []
  for (let pageIndex = 1; pageIndex <= MAX_ORDER_LINE_PAGES; pageIndex += 1) {
    const linesResponse = await postSrmForm<YoumaiSrmOrderLine[]>({
      url: ORDER_LINES_URL,
      params: { poHeaderId: orderHeader.poHeaderId },
      cookie: session.cookie,
      tokenCode: session.tokenCode,
      pageIndex,
      pageRows: String(ORDER_LINES_PAGE_ROWS),
    })

    const pageLines = Array.isArray(linesResponse.data) ? linesResponse.data : []
    rawLines.push(...pageLines)

    const totalCount = Number(linesResponse.count)
    const hasMorePages
      = pageLines.length > 0
        && (Number.isFinite(totalCount) && totalCount > 0
          ? pageIndex * ORDER_LINES_PAGE_ROWS < totalCount
          : pageLines.length >= ORDER_LINES_PAGE_ROWS)

    if (!hasMorePages) {
      break
    }
  }

  const seenOrderLines = new Set<string>()
  const items = rawLines
    .map(mapOrderLine)
    .filter((line) => {
      const valid
        = Boolean(line.purchase_order_no)
          && Boolean(line.purchase_order_line_no)
          && Boolean(line.material_code)
          && line.stock_out_quantity > 0
          && Boolean(line.delivery_date)
      if (!valid) {
        return false
      }

      const key = `${line.purchase_order_no}\u0000${line.purchase_order_line_no}`
      if (seenOrderLines.has(key)) {
        return false
      }
      seenOrderLines.add(key)
      return true
    })

  if (items.length === 0) {
    throw new YoumaiSrmUserError(`优迈采购订单 ${normalizedPurchaseOrderNo} 没有可导入明细`)
  }

  return items
}
