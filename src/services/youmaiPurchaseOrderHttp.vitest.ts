import type { IncomingMessage, ServerResponse } from 'node:http'
import { Buffer } from 'node:buffer'
import { Readable } from 'node:stream'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { YoumaiSrmUserError } from '../../server/youmaiPurchaseOrderErrors'
import { createYoumaiPurchaseOrderHandler } from '../../server/youmaiPurchaseOrderHttp'
import { fetchYoumaiPurchaseOrderFromServer } from '../../server/youmaiPurchaseOrderServer'

vi.mock('../../server/youmaiPurchaseOrderServer', () => ({
  fetchYoumaiPurchaseOrderFromServer: vi.fn(),
}))

const env = {
  ALLOWED_ORIGIN: 'https://app.example.com',
  SUPABASE_PUBLISHABLE_KEY: 'publishable-key',
  SUPABASE_URL: 'https://project.supabase.co',
}

const fetchOrder = vi.mocked(fetchYoumaiPurchaseOrderFromServer)

function createResponse() {
  const response = {
    statusCode: 200,
    body: '',
    setHeader: vi.fn(),
    end: (chunk?: string) => {
      response.body = chunk ?? ''
    },
  }
  return response
}

function createRequest(headers: Record<string, string>, method = 'POST', body = '') {
  return Object.assign(Readable.from(body ? [body] : []), {
    method,
    headers: {
      ...headers,
      'content-length': String(Buffer.byteLength(body)),
    },
    socket: {},
  }) as unknown as IncomingMessage
}

/** 走完登录、权限和限流校验的请求 */
async function postOrder(purchaseOrderNo: unknown = 'PO-001') {
  const response = createResponse()
  await createYoumaiPurchaseOrderHandler(env)(
    createRequest(
      { origin: env.ALLOWED_ORIGIN, authorization: 'Bearer token' },
      'POST',
      JSON.stringify({ purchaseOrderNo }),
    ),
    response as unknown as ServerResponse,
  )
  return response
}

describe('createYoumaiPurchaseOrderHandler', () => {
  beforeEach(() => {
    fetchOrder.mockReset()
    vi.stubGlobal('fetch', vi.fn(async (url: string) => (
      url.endsWith('/auth/v1/user')
        ? Response.json({ id: 'user-1' })
        : Response.json(true)
    )))
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('returns the order lines in the shape the frontend expects', async () => {
    const items = [{ purchase_order_no: 'PO-001' }]
    fetchOrder.mockResolvedValue(items as never)

    const response = await postOrder()

    expect(response.statusCode).toBe(200)
    expect(JSON.parse(response.body)).toEqual({
      purchaseOrderNo: 'PO-001',
      total: 1,
      items,
    })
  })

  it.each([true, false])('同步请求校验操作权限后才登录优迈（允许 %s）', async (allowed) => {
    const fetchMock = vi.fn(async (url: string, init: RequestInit) => {
      if (url.endsWith('/auth/v1/user'))
        return Response.json({ id: 'user-1' })
      if (url.endsWith('/rpc/sync_youmai_unprinted_order')) {
        expect(new Headers(init.headers).get('authorization')).toBe('Bearer token')
        expect(JSON.parse(String(init.body))).toEqual({ p_action: 'pending' })
        return Response.json([], { status: allowed ? 200 : 403 })
      }
      if (url.endsWith('/login'))
        return Response.json({ status: 'S', data: JSON.stringify({ sessionId: 'sid', tokeCode: 'tok' }) })
      if (url.endsWith('/findOrderInfoList'))
        return Response.json({ data: [], count: 0 })
      return Response.json(true)
    })
    vi.stubGlobal('fetch', fetchMock)
    const response = createResponse()
    await createYoumaiPurchaseOrderHandler({ ...env, YOUMAI_SRM_USERNAME: 'test', YOUMAI_SRM_PASSWORD: 'test' })(
      createRequest({ origin: env.ALLOWED_ORIGIN, authorization: 'Bearer token' }, 'POST', JSON.stringify({ action: 'syncUnprinted' })),
      response as unknown as ServerResponse,
    )
    expect(response.statusCode).toBe(allowed ? 200 : 403)
    expect(JSON.parse(response.body)).toEqual(allowed ? { results: [], remaining: [] } : { error: '无优迈成品出库操作权限' })
    expect(fetchMock.mock.calls.some(([url]) => url.endsWith('/login'))).toBe(allowed)
    expect(fetchOrder).not.toHaveBeenCalled()
  })

  it('shows user errors such as a login timeout as 422', async () => {
    fetchOrder.mockRejectedValue(new YoumaiSrmUserError('优迈 SRM 登录请求超时'))

    const response = await postOrder()

    expect(response.statusCode).toBe(422)
    expect(JSON.parse(response.body)).toEqual({ error: '优迈 SRM 登录请求超时' })
  })

  it('hides other upstream errors behind a generic 502', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    fetchOrder.mockRejectedValue(new Error('sensitive upstream response'))

    const response = await postOrder()

    expect(response.statusCode).toBe(502)
    expect(JSON.parse(response.body)).toEqual({
      error: '优迈采购订单代理服务暂不可用',
    })
  })

  it('rejects a missing purchase order number without calling SRM', async () => {
    const response = await postOrder('   ')

    expect(response.statusCode).toBe(400)
    expect(fetchOrder).not.toHaveBeenCalled()
  })
})

describe('fetchYoumaiPurchaseOrderFromServer errors', () => {
  const srmEnv = { YOUMAI_SRM_USERNAME: 'user', YOUMAI_SRM_PASSWORD: 'secret' }

  async function fetchOrderWith(fetchImpl: () => Promise<Response>) {
    vi.stubGlobal('fetch', vi.fn(fetchImpl))
    const { fetchYoumaiPurchaseOrderFromServer: fetchReal } = await vi.importActual<
      typeof import('../../server/youmaiPurchaseOrderServer')
    >('../../server/youmaiPurchaseOrderServer')
    return fetchReal(srmEnv, 'PO-001')
  }

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('reports a login timeout as a user error', async () => {
    await expect(
      fetchOrderWith(() => Promise.reject(new DOMException('aborted', 'AbortError'))),
    ).rejects.toMatchObject({
      name: 'YoumaiSrmUserError',
      message: '优迈 SRM 登录请求超时',
    })
  })

  it('reports a network failure and logs only the error code', async () => {
    const logSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const networkError = new TypeError('fetch failed', {
      cause: Object.assign(new Error('connect srm.example.com'), { code: 'ECONNRESET' }),
    })

    await expect(
      fetchOrderWith(() => Promise.reject(networkError)),
    ).rejects.toMatchObject({
      name: 'YoumaiSrmUserError',
      message: '无法连接优迈 SRM',
    })
    expect(logSpy).toHaveBeenCalledWith('youmai_srm_network_failure', { code: 'ECONNRESET' })
  })

  it('includes the SRM login message', async () => {
    await expect(
      fetchOrderWith(async () => Response.json({ status: 'E', msg: '密码错误' })),
    ).rejects.toMatchObject({
      name: 'YoumaiSrmUserError',
      message: '优迈 SRM 登录失败：密码错误',
    })
  })

  it('keeps a non-2xx response body out of user errors', async () => {
    const error = await fetchOrderWith(
      async () => new Response('<html>sensitive</html>', { status: 500 }),
    ).catch((caught: unknown) => caught)

    expect(error).toBeInstanceOf(Error)
    expect(error).not.toBeInstanceOf(YoumaiSrmUserError)
  })

  it('extracts contractNumber into contract_no without duplicating it in remarks', async () => {
    let step = 0
    const items = await fetchOrderWith(async () => {
      step += 1
      if (step === 1) {
        return Response.json({
          status: 'S',
          data: JSON.stringify({ sessionId: 'sid-1', tokeCode: 'tok-1' }),
        })
      }
      if (step === 2) {
        return Response.json({
          status: 'S',
          data: [{ poHeaderId: 1001, poNumber: 'PO-001' }],
        })
      }
      return Response.json({
        status: 'S',
        data: [
          {
            poNumber: 'PO-001',
            lineNumber: 1,
            itemCode: 'MAT-01',
            itemName: '上封头',
            demandQty: 10,
            demandDate: '2026-11-19',
            description: '订单备注',
            lineDescription: '行备注',
            contractNumber: ' HT-2026-001 ',
            packingItem: '木箱',
          },
          {
            poNumber: 'PO-001',
            lineNumber: 2,
            itemCode: 'MAT-02',
            itemName: '下封头',
            demandQty: 5,
            demandDate: '2026-11-20',
          },
        ],
      })
    })

    expect(items).toEqual([
      {
        purchase_order_no: 'PO-001',
        purchase_order_line_no: '1',
        contract_no: 'HT-2026-001',
        material_code: 'MAT-01',
        material_name: '上封头',
        delivery_date: '2026-11-19',
        stock_out_quantity: 10,
        remarks: '订单备注 | 行备注 | 打包件：木箱',
      },
      {
        purchase_order_no: 'PO-001',
        purchase_order_line_no: '2',
        contract_no: '',
        material_code: 'MAT-02',
        material_name: '下封头',
        delivery_date: '2026-11-20',
        stock_out_quantity: 5,
        remarks: '',
      },
    ])
  })

  it('paginates order lines beyond 200 items and deduplicates (poNumber, lineNumber)', async () => {
    let step = 0
    const page1 = Array.from({ length: 200 }, (_, i) => ({
      poNumber: 'PO-001',
      lineNumber: i + 1,
      itemCode: `MAT-${i + 1}`,
      itemName: '踏板',
      demandQty: 1,
      demandDate: '2026-11-19',
    }))
    const page2 = [
      // Duplicate line from page overlap + genuine line 201
      {
        poNumber: 'PO-001',
        lineNumber: 200,
        itemCode: 'MAT-200',
        itemName: '踏板',
        demandQty: 1,
        demandDate: '2026-11-19',
      },
      {
        poNumber: 'PO-001',
        lineNumber: 201,
        itemCode: 'MAT-201',
        itemName: '踏板',
        demandQty: 3,
        demandDate: '2026-11-20',
      },
    ]

    const items = await fetchOrderWith(async () => {
      step += 1
      if (step === 1) {
        return Response.json({
          status: 'S',
          data: JSON.stringify({ sessionId: 'sid-1', tokeCode: 'tok-1' }),
        })
      }
      if (step === 2) {
        return Response.json({
          status: 'S',
          data: [{ poHeaderId: 1001, poNumber: 'PO-001' }],
        })
      }
      if (step === 3) {
        return Response.json({ status: 'S', count: 201, data: page1 })
      }
      return Response.json({ status: 'S', count: 201, data: page2 })
    })

    expect(step).toBe(4)
    expect(items).toHaveLength(201)
    expect(items[200]?.purchase_order_line_no).toBe('201')
  })
})

describe('createYoumaiPurchaseOrderHandler origin check', () => {
  const noOriginEnv = { ALLOWED_ORIGIN: '' }
  const sameOriginHeaders = {
    origin: 'https://localhost:5173',
    host: 'localhost:5173',
  }

  it('rejects same-origin requests by default', async () => {
    const response = createResponse()
    await createYoumaiPurchaseOrderHandler(noOriginEnv)(
      createRequest(sameOriginHeaders, 'GET'),
      response as unknown as ServerResponse,
    )
    expect(response.statusCode).toBe(403)
  })

  it('lets same-origin requests through when allowSameOrigin is on', async () => {
    const response = createResponse()
    await createYoumaiPurchaseOrderHandler(noOriginEnv, { allowSameOrigin: true })(
      createRequest(sameOriginHeaders, 'GET'),
      response as unknown as ServerResponse,
    )
    // 通过了来源校验，止步于方法校验（GET）
    expect(response.statusCode).toBe(405)
  })

  it('still rejects other origins when allowSameOrigin is on', async () => {
    const response = createResponse()
    await createYoumaiPurchaseOrderHandler(noOriginEnv, { allowSameOrigin: true })(
      createRequest({ origin: 'https://evil.example.com', host: 'localhost:5173' }, 'GET'),
      response as unknown as ServerResponse,
    )
    expect(response.statusCode).toBe(403)
  })
})
