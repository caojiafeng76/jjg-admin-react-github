import type { Json } from './database.types'
import type { BomBatch, BomDetail, BomLine, BomPreview } from '@/features/jintan/PartsStockOut/bomPreview'
import { isStatisticsOnly } from '@/features/jintan/PartsStockOut/bomStockOutMatching'
import { handleApiError } from '@/utils/errorHandler'
import supabase from './supabase'

async function call(op: 'preview' | 'history' | 'detail' | 'confirm' | 'revoke', args: Json, signal?: AbortSignal) {
  const request = supabase.rpc('jintan_bom_stock_out', { op, args })
  const { data, error } = await (signal ? request.abortSignal(signal) : request)
  if (error)
    throw handleApiError(error, '清单出库操作失败')
  if (!data || typeof data !== 'object')
    throw new Error('清单出库响应异常')
  return data as unknown
}
function batch(value: unknown): BomBatch {
  const b = value as BomBatch
  if (!b?.id || !b.filename || !Number.isSafeInteger(b.total))
    throw new Error('批次数据异常')
  return b
}
export async function checkBom(orders: string[], keys: string[], signal?: AbortSignal) {
  const data = await call('preview', { orders, keys }, signal) as BomPreview
  if (!Array.isArray(data.orders) || !data.rules || data.orders.some(o => !Array.isArray(o.lines)))
    throw new Error('预检数据异常')
  return data
}
export async function getBomHistory(offset: number, signal: AbortSignal) {
  const list = await call('history', { offset }, signal)
  if (!Array.isArray(list))
    throw new Error('批次列表异常')
  return list.map(batch)
}
export async function getBomDetail(id: string, signal: AbortSignal) {
  const data = await call('detail', { id }, signal) as BomDetail
  batch(data)
  if (!Array.isArray(data.lines))
    throw new Error('批次明细异常')
  return data
}
export async function confirmBom(input: { filename: string, lines: BomLine[] }) {
  if (!input.lines.some(l => l.inventoryId) || input.lines.some(l => (isStatisticsOnly(l.item) ? l.inventoryId !== null : !l.inventoryId) || !l.item.orderNo || !l.item.sheetCategory || !Number.isSafeInteger(l.item.quantity) || l.item.quantity <= 0))
    throw new Error('无有效出库明细或来源资料不完整')
  const lines = input.lines.map(line => ({ ...line, item: { ...line.item } }))
  return batch(await call('confirm', { filename: input.filename, lines }))
}
export async function revokeBom(input: { id: string, reason: string }) {
  return batch(await call('revoke', input))
}

export async function getAllBomHistory(signal: AbortSignal) {
  const batches: BomBatch[] = []
  const ids = new Set<string>()
  while (true) {
    const rows = await getBomHistory(batches.length, signal)
    for (const row of rows) {
      if (ids.has(row.id))
        throw new Error('批次数据已变更，请重试')
      ids.add(row.id)
      batches.push(row)
    }
    if (rows.length < 30)
      return batches
  }
}
