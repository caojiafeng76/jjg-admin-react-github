import { serve } from 'https://deno.land/std@0.224.0/http/server.ts'

import {
  authorizeEdgeProxyRequest,
  consumeEdgeProxyRateLimit,
  diagnosticErrorCategory,
  getProxyCorsHeaders,
  hasBearerAuthorization,
  isProxyOriginAllowed,
  parseProxyIdentifier,
  readLimitedJsonBody,
  safeErrorMetadata,
} from '../_shared/proxy-security.ts'

import { fetchYoumaiPurchaseOrderFromServer, LOGIN_URL, REQUEST_TIMEOUT_MS, YOUMAI_SRM_BASE_URL } from '../_shared/youmaiSrm.ts'
import { syncUnprinted } from '../_shared/youmaiUnprinted.ts'

interface YoumaiPurchaseOrderPayload {
  purchaseOrderNo?: string
  diagnose?: boolean
  action?: unknown
  orderNos?: unknown
}

function jsonResponse(
  body: Record<string, unknown>,
  status = 200,
  headers: Record<string, string> = {},
) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...headers,
      'Content-Type': 'application/json',
    },
  })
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
      signal: controller.signal,
    })
  }
  catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new Error(timeoutMessage, { cause: error })
    }

    throw error
  }
  finally {
    clearTimeout(timeoutId)
  }
}

async function runDiagnosticStep(
  name: string,
  input: string,
  init: RequestInit = {},
) {
  const startedAt = Date.now()

  try {
    const response = await fetchWithTimeout(input, init, `${name} 超时`)

    return {
      name,
      ok: response.ok,
      status: response.status,
      elapsedMs: Date.now() - startedAt,
    }
  }
  catch (error) {
    return {
      name,
      ok: false,
      elapsedMs: Date.now() - startedAt,
      errorCategory: diagnosticErrorCategory(error),
    }
  }
}

async function diagnoseYoumaiSrmAccess() {
  const username = Deno.env.get('YOUMAI_SRM_USERNAME')?.trim()
  const password = Deno.env.get('YOUMAI_SRM_PASSWORD')?.trim()
  const steps = [
    await runDiagnosticStep('public_https', 'https://example.com'),
    await runDiagnosticStep('youmai_srm_index', `${YOUMAI_SRM_BASE_URL}/`),
  ]

  if (username && password) {
    steps.push(
      await runDiagnosticStep('youmai_srm_login', LOGIN_URL, {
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
      }),
    )
  }

  return {
    region: Deno.env.get('SB_REGION') || Deno.env.get('DENO_REGION') || '',
    youmaiSrmBaseUrl: YOUMAI_SRM_BASE_URL,
    timeoutMs: REQUEST_TIMEOUT_MS,
    env: {
      hasUsername: Boolean(username),
      hasPassword: Boolean(password),
    },
    steps,
  }
}

serve(async (request: Request) => {
  const corsHeaders = getProxyCorsHeaders(request)
  const respond = (body: Record<string, unknown>, status = 200) =>
    jsonResponse(body, status, corsHeaders)

  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: isProxyOriginAllowed(request) ? 204 : 403,
      headers: corsHeaders,
    })
  }

  if (!isProxyOriginAllowed(request)) {
    return respond({ error: 'Origin not allowed' }, 403)
  }

  if (request.method !== 'POST') {
    return respond({ error: 'Method not allowed' }, 405)
  }

  if (!hasBearerAuthorization(request)) {
    return respond({ error: '未登录，无法获取优迈采购订单' }, 401)
  }

  const bodyResult
    = await readLimitedJsonBody<YoumaiPurchaseOrderPayload>(request)
  if (!bodyResult.ok) {
    return respond(
      { error: bodyResult.status === 413 ? '请求体过大' : '请求体格式不正确' },
      bodyResult.status,
    )
  }
  const payload = bodyResult.payload

  let access
  try {
    access = await authorizeEdgeProxyRequest(
      request,
      'page:youmai-finished-goods-stock-out',
      payload.diagnose === true,
    )
  }
  catch (error) {
    console.error('youmai_edge_auth_failure', safeErrorMetadata(error))
    return respond({ error: '优迈采购订单代理服务暂不可用' }, 502)
  }
  if (!access.ok) {
    return respond(
      {
        error:
          access.status === 401 ? '未登录，无法获取优迈采购订单' : '无权访问',
      },
      access.status,
    )
  }
  try {
    if (!(await consumeEdgeProxyRateLimit(request, 'youmai-purchase-order'))) {
      return respond({ error: '请求过于频繁，请稍后重试' }, 429)
    }
  }
  catch (error) {
    console.error('youmai_edge_rate_limit_failure', safeErrorMetadata(error))
    return respond({ error: '优迈采购订单代理服务暂不可用' }, 502)
  }

  try {
    if (payload.diagnose) {
      return respond(await diagnoseYoumaiSrmAccess())
    }

    const env = {
      YOUMAI_SRM_USERNAME: Deno.env.get('YOUMAI_SRM_USERNAME'),
      YOUMAI_SRM_PASSWORD: Deno.env.get('YOUMAI_SRM_PASSWORD'),
      SUPABASE_URL: Deno.env.get('SUPABASE_URL'),
      SUPABASE_PUBLISHABLE_KEY: Deno.env.get('SUPABASE_PUBLISHABLE_KEY') || Deno.env.get('SUPABASE_ANON_KEY'),
    }
    if (payload.action === 'syncUnprinted') {
      const result = await syncUnprinted(env, request.headers.get('Authorization') ?? '', payload.orderNos)
      return respond({ ...result.body }, result.status)
    }

    const purchaseOrderNo = parseProxyIdentifier(payload.purchaseOrderNo)
    if (!purchaseOrderNo) {
      return respond({ error: '采购订单号长度必须为 1 到 64 个字符' }, 400)
    }

    const items = await fetchYoumaiPurchaseOrderFromServer(env, purchaseOrderNo)

    return respond({
      purchaseOrderNo,
      total: items.length,
      items,
    })
  }
  catch (error) {
    console.error('youmai_edge_upstream_failure', safeErrorMetadata(error))
    return respond({ error: '优迈采购订单代理服务暂不可用' }, 502)
  }
})
