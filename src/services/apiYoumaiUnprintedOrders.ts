import type { OrderResult, SyncBatch } from '../../supabase/functions/_shared/youmaiSyncContract'
import { getUserErrorMessage, handleApiError } from '@/utils/errorHandler'
import { MAX_BATCH } from '../../supabase/functions/_shared/youmaiSyncContract'
import { extractFunctionInvokeErrorMessage, getFunctionRegion, withTimeout } from './functionInvokeHelpers'
import { getAuthenticatedProxyHeaders } from './proxyAuth'
import supabase from './supabase'

export type { OrderResult }
export interface SyncReport {
  results: OrderResult[]
  interruption?: string
}

function isOrderResult(value: unknown): value is OrderResult {
  if (!value || typeof value !== 'object')
    return false
  const row = value as Partial<OrderResult>
  return typeof row.orderNo === 'string' && !!row.orderNo
    && ['imported', 'retried', 'existing', 'failed', 'pending', 'busy', 'conflict'].includes(row.status ?? '')
    && (row.reason === undefined || typeof row.reason === 'string')
    && Array.isArray(row.lines) && row.lines.every(l => l?.purchase_order_no === row.orderNo
      && typeof l.purchase_order_line_no === 'string' && typeof l.material_code === 'string'
      && typeof l.material_name === 'string' && typeof l.delivery_date === 'string'
      && typeof l.contract_no === 'string' && Number.isFinite(l.stock_out_quantity))
}

function parseBatch(value: unknown, requested?: string[]): SyncBatch {
  const batch = value as Partial<SyncBatch> | null
  if (!Array.isArray(batch?.results) || !batch.results.every(isOrderResult)
    || !Array.isArray(batch.remaining) || !batch.remaining.every(no => typeof no === 'string' && no.length && no.length <= 64)
    || (batch.results.length === 0 && (batch.remaining.length || requested))) {
    throw new Error('未打印订单响应异常，请核对导入结果')
  }
  const orders = [...batch.results.map(row => row.orderNo), ...batch.remaining]
  if (new Set(orders).size !== orders.length
    || (requested && (orders.length !== requested.length || orders.some((order, i) => requested[i] !== order)))) {
    throw new Error('未打印订单返回的批次不一致，请重新获取')
  }
  return { results: batch.results, remaining: batch.remaining }
}

async function requestBatch(orderNos?: string[]) {
  const url = import.meta.env.VITE_YOUMAI_PURCHASE_ORDER_API_URL?.trim()
    || (import.meta.env.DEV ? '/api/youmai-purchase-order' : '')
  const body = { action: 'syncUnprinted', orderNos }
  if (url) {
    const response = await fetch(url, {
      method: 'POST',
      headers: await getAuthenticatedProxyHeaders(),
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(55000),
    })
    if (!response.headers.get('content-type')?.includes('application/json'))
      throw new Error('优迈代理响应异常，请检查代理部署')
    const data = await response.json()
    if (!response.ok || data?.error)
      throw new Error(typeof data?.error === 'string' ? data.error : '获取未打印订单失败')
    return parseBatch(data, orderNos)
  }
  const region = getFunctionRegion(import.meta.env.VITE_SUPABASE_FUNCTION_REGION)
  const { data, error } = await supabase.functions.invoke('fetch-youmai-purchase-order', {
    body,
    ...(region ? { region } : {}),
  })
  if (error)
    throw new Error(await extractFunctionInvokeErrorMessage(error) || '获取未打印订单失败')
  return parseBatch(data, orderNos)
}

export async function syncYoumaiUnprintedOrders(): Promise<SyncReport> {
  const results: OrderResult[] = []
  let queue: string[] = []
  try {
    do {
      const requested = queue.length ? queue.slice(0, MAX_BATCH) : undefined
      const batch = await withTimeout(requestBatch(requested), 56000, '订单处理超时，请重新获取以核对结果')
      results.push(...batch.results)
      queue = [...batch.remaining, ...queue.slice(MAX_BATCH)]
    } while (queue.length)
    return { results }
  }
  catch (error) {
    const failure = handleApiError(error, '获取未打印订单失败')
    if (!results.length)
      throw failure
    return {
      results,
      interruption: `${getUserErrorMessage(failure)}，还有 ${queue.length} 张订单未确认，请重新获取。`,
    }
  }
}
