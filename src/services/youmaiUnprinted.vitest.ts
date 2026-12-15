import type { SyncBatch } from '../../supabase/functions/_shared/youmaiSyncContract'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { syncUnprinted, unprintedFilters } from '../../supabase/functions/_shared/youmaiUnprinted'

const ENV = {
  YOUMAI_SRM_USERNAME: 'supplier',
  YOUMAI_SRM_PASSWORD: 'test-password',
  SUPABASE_URL: 'https://db.example.com',
  SUPABASE_PUBLISHABLE_KEY: 'test-key',
}
const AUTH = 'Bearer example'
const run = (orderNos?: unknown) => syncUnprinted(ENV, AUTH, orderNos)
function line(poNumber: string, lineNumber = 1) {
  return {
    poNumber,
    lineNumber,
    contractNumber: 'HT-12',
    itemCode: 'M1',
    itemName: '物料',
    demandQty: 5,
    demandDate: '2026-12-20',
    packingItem: '纸箱',
  }
}
type Params = Record<string, unknown>

function setup({
  pending = [] as string[],
  printed = new Set<string>(),
  orders = ['A'],
  rows = (no: string) => [line(no)],
  claim = (_no: string): Params => ({ status: 'claimed', added: { 1: '货品资料名称' } }),
  verify = { status: 'verified' } as Params,
  print = 'normal',
  missingPage = false,
} = {}) {
  const calls: Params[] = []
  const submissions: unknown[] = []
  const queries: Params[] = []
  const fetchMock = vi.fn(async (input: string, init: RequestInit) => {
    if (input.startsWith(ENV.SUPABASE_URL)) {
      expect(new Headers(init.headers).get('authorization')).toBe(AUTH)
      const data = JSON.parse(String(init.body))
      calls.push(data)
      switch (data.p_action) {
        case 'pending': return Response.json(pending)
        case 'claim': return Response.json(claim(data.p_order_no))
        case 'retry': return Response.json({ status: 'claimed', added: {} })
        case 'verify': return Response.json(verify)
        case 'release':
        case 'finish': return Response.json({ updated: true })
        default: throw new Error('unexpected database action')
      }
    }
    if (input.endsWith('/login'))
      return Response.json({ status: 'S', data: JSON.stringify({ sessionId: 'session', tokeCode: 'token' }) })
    const body = init.body as URLSearchParams
    const params = JSON.parse(body.get('params')!)
    const page = Number(body.get('pageIndex'))
    const pageSize = Number(body.get('pageRows'))
    const paged = (data: unknown[]) => Response.json({
      count: data.length,
      data: data.slice((page - 1) * pageSize, page * pageSize),
    })
    if (input.endsWith('/findOrderInfoList')) {
      queries.push(params)
      const nos = params.poNumber ? [params.poNumber] : orders
      return paged(nos.map((no: string) => ({
        poNumber: no,
        businessUnit: 'HFGC',
        isPrint: printed.has(no) ? 'Y' : 'N',
        poHeaderId: `ID-${no}`,
      })))
    }
    if (input.endsWith('/findOrderInfoPrint')) {
      submissions.push(params)
      if (print !== 'unchanged')
        printed.add(params.poHeaderIds[0].slice(3))
      if (print === 'lost')
        throw new DOMException('timeout', 'AbortError')
      return Response.json({ status: 'S' })
    }
    if (input.endsWith('/findOrderInfo')) {
      if (missingPage)
        return Response.json({ count: 2, data: page === 1 ? [line('A')] : [] })
      return paged(rows(params.poHeaderId.slice(3)))
    }
    throw new Error('unexpected request')
  })
  vi.stubGlobal('fetch', fetchMock)
  return { calls, submissions, queries, fetchMock }
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('优迈未打印订单同步', () => {
  it('按北京时间计算默认前十天和明天，覆盖跨月、跨年', () => {
    expect(unprintedFilters(Date.parse('2026-12-31T16:00:00Z'))).toEqual({
      creationDateFrom: '2026-12-22',
      creationDateTo: '2027-01-02',
      businessUnit: 'HFGC',
      isPrint: 'N',
    })
    expect(unprintedFilters(Date.parse('2026-12-15T02:00:00Z')).creationDateTo).toBe('2026-12-16')
  })
  it('分页快照先于任何打印，返回尚未处理的订单', async () => {
    const orders = Array.from({ length: 251 }, (_, i) => String(i))
    const { queries, submissions } = setup({ orders })
    const { body } = await run()
    expect(queries[0]).toMatchObject({ isPrint: 'N', businessUnit: 'HFGC' })
    expect(queries[1]).toEqual(queries[0])
    expect((body as SyncBatch).remaining).toEqual(orders.slice(6))
    expect(submissions).toHaveLength(6)
  })
  it('已存在、冲突、缺料、并发占用均不打印，只为已提交的缺行返回新增内容', async () => {
    const { calls, submissions } = setup({
      orders: ['A', 'B', 'C', 'D', 'E'],
      rows: no => [line(no), line(no, 2)],
      claim: no => ({
        A: { status: 'existing' },
        B: { status: 'conflict', reason: '行 1 数量 3 → 5' },
        C: { status: 'failed', reason: '行 2 物料 M1 未维护货品资料' },
        D: { status: 'busy' },
        E: { status: 'claimed', added: { 2: '货品名称' } },
      })[no]!,
    })
    const { body } = await run()
    const { results } = body as SyncBatch
    expect(results.map(o => o.status)).toEqual(['existing', 'conflict', 'failed', 'busy', 'imported'])
    expect(results[1]?.reason).toContain('3 → 5')
    expect(results[2]?.reason).toContain('M1')
    expect(results[4]?.lines).toEqual([expect.objectContaining({
      purchase_order_line_no: '2',
      material_name: '货品名称',
      contract_no: 'HT-12',
      remarks: '打包件：纸箱',
    })])
    expect(submissions).toEqual([{ poHeaderIds: ['ID-E'] }])
    expect(calls.slice(-3).map(c => c.p_action)).toEqual(['claim', 'verify', 'finish'])
    expect(new Set(calls.slice(-3).map(c => c.p_claim_id)).size).toBe(1)
  })
  it('明细分页取全，后续批次重新校验筛选条件', async () => {
    const { calls, queries } = setup({ rows: no => Array.from({ length: 201 }, (_, i) => line(no, i + 1)) })
    await run(['A'])
    expect(calls[1]?.p_lines).toHaveLength(201)
    expect(queries[0]).toMatchObject({ businessUnit: 'HFGC', isPrint: 'N', poNumber: 'A', creationDateTo: expect.any(String) })
  })
  it.each([
    { rows: () => [line('A'), line('A')], error: '重复' },
    { rows: () => [line('A'), { ...line('A', 2), demandQty: 0 }], error: '数量' },
    { rows: () => [{ ...line('A'), demandDate: '2026-02-30' }], error: '交货日期' },
    { rows: () => [line('B')], error: '不匹配' },
    { rows: () => [], error: '没有明细' },
    { missingPage: true, error: '不完整' },
  ])('明细异常时不导入整单，提示 $error', async (scenario) => {
    const { calls, submissions } = setup(scenario)
    const { body } = await run()
    expect(body).toMatchObject({ results: [{ status: 'failed', reason: expect.stringContaining(scenario.error) }] })
    expect(calls).toEqual([{ p_action: 'pending' }])
    expect(submissions).toHaveLength(0)
  })
  it('打印请求超时后先回查，若已变是则保存成功回执', async () => {
    const { submissions, calls } = setup({ print: 'lost' })
    expect((await run()).body).toMatchObject({ results: [{ status: 'imported' }] })
    expect(submissions).toHaveLength(1)
    expect(calls.at(-1)?.p_action).toBe('finish')
  })
  it('状态未变时保留已新增明细和待补标回执', async () => {
    const { calls } = setup({ print: 'unchanged' })
    expect((await run()).body).toMatchObject({ results: [{ status: 'pending', lines: [{ material_code: 'M1' }] }] })
    expect(calls.at(-1)?.p_action).toBe('release')
  })
  it('过期订单仅处理本功能待补标记录，已打印的不重复提交', async () => {
    const { queries, submissions, calls } = setup({ orders: [], pending: ['A', 'B'], printed: new Set(['B']) })
    expect((await run()).body).toMatchObject({ results: [{ status: 'retried' }, { status: 'retried' }] })
    expect(submissions).toEqual([{ poHeaderIds: ['ID-A'] }])
    expect(queries[1]).toEqual({ businessUnit: 'HFGC', poNumber: 'A' })
    expect(calls.some(c => c.p_action === 'claim')).toBe(false)
  })
  it('打印前明细又发生变化时不提交', async () => {
    const { submissions, calls } = setup({ verify: { status: 'conflict', reason: '数量冲突' } })
    expect((await run()).body).toMatchObject({ results: [{ status: 'pending', reason: '数量冲突' }] })
    expect(calls.at(-1)?.p_action).toBe('release')
    expect(submissions).toHaveLength(0)
  })
  it('权限拒绝先于登录 SRM，批次不能指定任意内部编号', async () => {
    const mock = vi.fn(async () => new Response('private', { status: 403 }))
    vi.stubGlobal('fetch', mock)
    expect((await run([{ poHeaderId: 1 }])).status).toBe(400)
    expect((await run()).status).toBe(403)
    expect(mock).toHaveBeenCalledTimes(1)
  })
  it('上游错误不当作空列表，不泄露上游原文', async () => {
    const { fetchMock } = setup()
    fetchMock.mockResolvedValueOnce(Response.json([])).mockResolvedValueOnce(Response.json({ status: 'E', msg: 'private account details' }))
    const { body, status } = await run()
    expect(status).toBe(422)
    expect(body).toEqual({ error: '优迈 SRM 登录失败' })
  })
  it('登录提示密码异常时仅展示核对建议', async () => {
    const { fetchMock } = setup()
    fetchMock.mockResolvedValueOnce(Response.json([])).mockResolvedValueOnce(Response.json({ status: 'E', msg: '密码过期 private' }))
    expect((await run()).body).toEqual({ error: '优迈 SRM 登录失败：请核对账号、密码及密码有效期' })
  })
})
