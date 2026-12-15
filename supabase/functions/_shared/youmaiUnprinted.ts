import type {
  YoumaiPurchaseOrderLine,
  YoumaiPurchaseOrderServerEnv,
  YoumaiSrmOrderHeader,
  YoumaiSrmOrderLine,
} from './youmaiSrm.ts'
import type { OrderResult, SyncBatch } from './youmaiSyncContract.ts'
import {
  loginToYoumaiSrm,
  mapOrderLine,
  MAX_ORDER_LINE_PAGES,
  ORDER_LINES_PAGE_ROWS,
  ORDER_LINES_URL,
  ORDER_LIST_URL,
  postSrmForm,
  YOUMAI_SRM_BASE_URL,
  YoumaiSrmUserError,
} from './youmaiSrm.ts'
import { MAX_BATCH } from './youmaiSyncContract.ts'

const FACTORY = 'HFGC'
const PRINT_URL = `${YOUMAI_SRM_BASE_URL}/restServer/purchaseOrderServices/findOrderInfoPrint`
const DAY = 86400000

type Session = Awaited<ReturnType<typeof loginToYoumaiSrm>> & { signal: AbortSignal }
type Header = YoumaiSrmOrderHeader & { poHeaderId: string | number, poNumber: string }
type Input = Record<string, unknown>

function isObject(value: unknown): value is Input {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

function isOrderNo(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= 64
}

export function unprintedFilters(now: number) {
  const date = (offset: number) => new Date(now + 8 * 3600000 + offset * DAY).toISOString().slice(0, 10)
  return { businessUnit: FACTORY, isPrint: 'N', creationDateFrom: date(-10), creationDateTo: date(1) }
}

function reason(error: unknown, fallback: string) {
  return error instanceof YoumaiSrmUserError ? error.message : fallback
}

async function readPages<T>(session: Session, url: string, params: Input, size: number) {
  const all: T[] = []
  let expected: number | undefined
  for (let pageIndex = 1; pageIndex <= MAX_ORDER_LINE_PAGES; pageIndex++) {
    const page = await postSrmForm<T[]>({ ...session, url, params, pageIndex, pageRows: String(size) })
    // Successful list responses can omit status. A login error or HTML is never an empty list.
    if ((page.status && page.status !== 'S') || !Array.isArray(page.data)) {
      throw new YoumaiSrmUserError('优迈查询响应异常，请检查登录状态')
    }
    if (page.count != null) {
      const total = Number(page.count)
      if (!Number.isSafeInteger(total) || total < 0 || (expected != null && expected !== total)) {
        throw new YoumaiSrmUserError('优迈分页总数异常或已变化，请重试')
      }
      expected = total
    }
    all.push(...page.data)
    if (expected != null ? all.length === expected : page.data.length < size)
      return all
    if (!page.data.length || (expected != null && all.length > expected))
      break
  }
  throw new YoumaiSrmUserError('优迈分页数据不完整，已停止处理')
}

async function getHeaders(session: Session, filters: Input) {
  const headers = await readPages<YoumaiSrmOrderHeader>(session, ORDER_LIST_URL, filters, 250)
  const seen = new Set<string>()
  return headers.map((h): Header => {
    if (!h?.poHeaderId || !isOrderNo(h.poNumber) || h.businessUnit !== FACTORY
      || !['Y', 'N'].includes(h.isPrint ?? '') || (filters.isPrint && h.isPrint !== filters.isPrint)
      || seen.has(h.poNumber.trim())) {
      throw new YoumaiSrmUserError('优迈订单编号、事业部或打印状态异常，请核对')
    }
    const poNumber = h.poNumber.trim()
    seen.add(poNumber)
    return { ...h, poNumber, poHeaderId: h.poHeaderId }
  })
}

async function getHeader(session: Session, orderNo: string, filters: Input = {}) {
  const list = await getHeaders(session, { businessUnit: FACTORY, ...filters, poNumber: orderNo })
  const header = list.find(h => h.poNumber === orderNo)
  if (!header)
    throw new YoumaiSrmUserError('未找到匹配的横畈工厂订单，或打印状态已改变')
  return header
}

function validDate(date: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date))
    && new Date(date).toISOString().slice(0, 10) === date
}

async function getLines(session: Session, header: Header) {
  const raw = await readPages<YoumaiSrmOrderLine>(session, ORDER_LINES_URL, { poHeaderId: header.poHeaderId }, ORDER_LINES_PAGE_ROWS)
  if (!raw.length)
    throw new YoumaiSrmUserError('优迈采购订单没有明细')
  const seen = new Set<string>()
  return raw.map((item, index) => {
    if (!isObject(item))
      throw new YoumaiSrmUserError(`第 ${index + 1} 条明细无效`)
    const line = mapOrderLine(item)
    const no = line.purchase_order_line_no
    const qty = line.stock_out_quantity
    if (line.purchase_order_no !== header.poNumber)
      throw new YoumaiSrmUserError(`第 ${index + 1} 条明细采购订单号不匹配`)
    if (!no)
      throw new YoumaiSrmUserError(`第 ${index + 1} 条明细缺少行号`)
    if (seen.has(no))
      throw new YoumaiSrmUserError(`行 ${no} 行号重复`)
    if (!line.material_code)
      throw new YoumaiSrmUserError(`行 ${no} 缺少物料编码`)
    if (qty <= 0 || qty >= 1e9 || Number(qty.toFixed(3)) !== qty)
      throw new YoumaiSrmUserError(`行 ${no} 出库数量无效`)
    if (!validDate(line.delivery_date))
      throw new YoumaiSrmUserError(`行 ${no} 交货日期无效`)
    seen.add(no)
    return line
  })
}

// Only the caller's JWT and publishable key are passed to the permission-checked RPC.
function createRpc(env: YoumaiPurchaseOrderServerEnv, authorization: string, signal: AbortSignal) {
  const base = env.SUPABASE_URL?.trim().replace(/\/$/, '')
  const apikey = env.SUPABASE_PUBLISHABLE_KEY?.trim()
  if (!base || !apikey || !authorization)
    throw new YoumaiSrmUserError('优迈导入服务未配置')
  return async (p_action: string, params: Input = {}): Promise<unknown> => {
    const response = await fetch(`${base}/rest/v1/rpc/sync_youmai_unprinted_order`, {
      method: 'POST',
      headers: { apikey, 'Authorization': authorization, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_action, ...params }),
      signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]),
      redirect: 'error',
    })
    if (response.status === 401 || response.status === 403)
      throw new PermissionError(p_action === 'pending' ? '无优迈成品出库操作权限' : '操作权限不足，请核对优迈货品资料和出库权限')
    if (response.status === 404)
      throw new YoumaiSrmUserError('优迈订单导入服务尚未完成数据库迁移')
    if (response.status === 409)
      throw new YoumaiSrmUserError('出库明细已被其他操作修改，请重新获取')
    if (!response.ok)
      throw new YoumaiSrmUserError('优迈订单数据库操作失败，请核对货品资料或稍后重试')
    return response.json()
  }
}

class PermissionError extends YoumaiSrmUserError {}
type Rpc = ReturnType<typeof createRpc>

async function processOrder(session: Session, rpc: Rpc, orderNo: string, pending: boolean, filters: Input): Promise<OrderResult> {
  const lines: YoumaiPurchaseOrderLine[] = []
  const result = (status: OrderResult['status'], message?: string): OrderResult => ({ orderNo, lines, status, reason: message })
  let claim: Input | undefined
  let phase = '查询订单失败'
  let submitted = false
  try {
    // Recheck against SRM even for continuation batches. Never accept header IDs or lines from a browser.
    const header = await getHeader(session, orderNo, pending ? {} : filters)
    phase = '查询优迈明细失败'
    const rows = await getLines(session, header)
    const key = { p_order_no: orderNo, p_header_id: String(header.poHeaderId), p_claim_id: crypto.randomUUID() }
    phase = '导入请求未确认，请重新获取核对结果'
    const receipt = await rpc(pending ? 'retry' : 'claim', { ...key, p_lines: rows })
    if (!isObject(receipt))
      throw new YoumaiSrmUserError(phase)
    if (receipt.status === 'existing')
      return result('existing')
    if (receipt.status === 'busy')
      return result('busy', '该订单正在处理中，请稍后再查')
    if (receipt.status === 'conflict' || receipt.status === 'failed')
      return result(receipt.status, String(receipt.reason))
    if (receipt.status !== 'claimed' || !isObject(receipt.added))
      throw new YoumaiSrmUserError(phase)
    claim = key
    for (const row of rows) {
      const name = receipt.added[row.purchase_order_line_no]
      if (typeof name === 'string')
        lines.push({ ...row, material_name: name })
    }
    phase = '打印前复核失败'
    const current = await getHeader(session, orderNo)
    if (String(current.poHeaderId) !== key.p_header_id)
      throw new YoumaiSrmUserError('优迈订单内部编号发生变化')
    const verified = await rpc('verify', { ...key, p_lines: await getLines(session, current) })
    if (!isObject(verified) || verified.status !== 'verified')
      throw new YoumaiSrmUserError(isObject(verified) && typeof verified.reason === 'string' ? verified.reason : '整单复核未通过')
    if (current.isPrint === 'N') {
      phase = '优迈打印状态未确认'
      submitted = true
      // A lost response can still mean SRM committed. Always check the exact order before retrying.
      const reply = await postSrmForm({ ...session, url: PRINT_URL, params: { poHeaderIds: [current.poHeaderId] }, pageRows: '' }).catch(() => undefined)
      const after = await getHeader(session, orderNo)
      if (reply && String(after.poHeaderId) === key.p_header_id && after.isPrint === 'N') {
        submitted = false
        throw new YoumaiSrmUserError('优迈回查仍显示未打印')
      }
      if (String(after.poHeaderId) !== key.p_header_id || after.isPrint !== 'Y')
        throw new YoumaiSrmUserError('优迈尚未确认打印成功')
    }
    phase = '优迈已打印，本系统回执保存失败'
    const done = await rpc('finish', key)
    if (!isObject(done) || !done.updated)
      throw new YoumaiSrmUserError(phase)
    return result(lines.length ? 'imported' : 'retried')
  }
  catch (error) {
    // On uncertain delivery keep the short lease, preventing an immediate second print.
    if (claim && !submitted)
      await rpc('release', claim).catch(() => undefined)
    return result(claim || pending ? 'pending' : 'failed', reason(error, phase))
  }
}

export async function syncUnprinted(env: YoumaiPurchaseOrderServerEnv, authorization: string, orderNos?: unknown):
Promise<{ status: number, body: SyncBatch | { error: string } }> {
  if (orderNos !== undefined && (!Array.isArray(orderNos) || !orderNos.length
    || orderNos.length > MAX_BATCH || !orderNos.every(isOrderNo) || new Set(orderNos).size !== orderNos.length)) {
    return { status: 400, body: { error: '优迈订单批次参数无效' } }
  }

  const started = Date.now()
  const signal = AbortSignal.timeout(42000)
  try {
    const rpc = createRpc(env, authorization, signal)
    // This also checks both permission keys before contacting SRM.
    const outstanding = await rpc('pending')
    if (!Array.isArray(outstanding) || !outstanding.every(isOrderNo))
      throw new YoumaiSrmUserError('查询待补标订单失败')
    const pending = new Set<string>(outstanding)
    const session = { ...await loginToYoumaiSrm(env, signal), signal }
    const filters = unprintedFilters(started)
    // Snapshot all pages before printing changes the unprinted result set.
    const queue: string[] = Array.isArray(orderNos)
      ? orderNos
      : Array.from(new Set([
          ...pending,
          ...(await getHeaders(session, filters)).map(h => h.poNumber),
        ]))
    const results: OrderResult[] = []
    for (const no of queue.slice(0, MAX_BATCH)) {
      if (results.length && Date.now() - started > 24000)
        break
      results.push(await processOrder(session, rpc, no, pending.has(no), filters))
    }
    return { status: 200, body: { results, remaining: queue.slice(results.length) } }
  }
  catch (error) {
    return {
      status: error instanceof PermissionError ? 403 : 422,
      body: { error: reason(error, '查询优迈未打印订单失败，请检查网络或登录状态') },
    }
  }
}
