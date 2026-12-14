import type { BomRawFastenerItem as Item, ParsedBomWorkbookResult } from './bomStockOutMatching'
import type { JintanPartsInventoryOption as Stock } from '@/services/apiJintanPartsInventory'
import { matchBomItemToInventory, normalizeSpecification } from './bomStockOutMatching'

export interface BomRule { inventoryId: string, target: string[], version: string }
export interface BomPreview { orders: { id: string, orderNo: string, lines: Item[] }[], rules: Record<string, BomRule> }
export interface BomLine { item: Item, key: string, inventoryId: string, target: string[], version: string | null, remember: boolean }
export interface BomBatch { id: string, filename: string, operator: string, created_at: string, total: number, revoked_at: string | null, revoker: string | null, reason: string | null }
export interface BomDetail extends BomBatch { lines: (Item & { target: string[], inventoryId: string })[] }

export function sourceKey(i: Item) {
  return JSON.stringify([i.sheetCategory, i.fastenerCategory, i.partName.trim().replace(/螺丝$/, '螺钉'), normalizeSpecification(i.specification), i.material.trim().toUpperCase(), i.colorText.trim()])
}
function snapshot(s: Stock) {
  return [s.part_category, s.item_type, s.part_name, s.specification, s.color, s.material]
}
function group<T>(items: T[], key: (row: T) => string) {
  const map = new Map<string, T[]>()
  for (const i of items) {
    const k = key(i)
    const list = map.get(k) ?? []
    list.push(i)
    map.set(k, list)
  }
  return map
}
export function quantity(items: { quantity: number }[]) {
  return items.reduce((sum, i) => sum + i.quantity, 0)
}
export function sourceLabel(i: Item) {
  return [i.sheetCategory, i.partName, i.specification, i.material, i.colorText].filter(Boolean).join(' ')
}
function differences(old: Item[], next: Item[]) {
  const a = group(old, sourceKey)
  const b = group(next, sourceKey)
  return [...new Set([...a.keys(), ...b.keys()])].flatMap((k) => {
    const before = quantity(a.get(k) ?? [])
    const after = quantity(b.get(k) ?? [])
    return before === after ? [] : [`${sourceLabel((a.get(k) ?? b.get(k)!)[0])} ${before} → ${after}`]
  })
}

export function previewBom(parsed: ParsedBomWorkbookResult, preview: BomPreview, stocks: Stock[], choices: Record<string, string> = {}) {
  const notices: string[] = []
  const items: Item[] = []
  const byOrder = group(parsed.rawItems, i => i.orderNo)
  for (const [orderNo, rows] of byOrder) {
    const sheets = [...group(rows, i => i.sheetName).values()]
    const previous = preview.orders.find(o => o.orderNo === orderNo)
    const base = previous?.lines ?? sheets[0]
    const diff = sheets.flatMap(lines => differences(base, lines))
    if (previous || diff.length || sheets.length > 1) {
      const reason = diff.length ? `用量变化，暂不出库（${diff.join('、')}）` : previous ? '已出库，已排除' : '重复工作表仅计一次'
      notices.push(`${orderNo + (previous ? ` · 批次 ${previous.id.slice(0, 8)}` : '')} · ${reason}`)
    }
    if (!previous && !diff.length)
      items.push(...base)
  }
  const inventory = new Map(stocks.map(s => [s.id, s]))
  const groups = [...group(items, sourceKey)].map(([key, rows]) => {
    const item = rows[0]
    const rule = preview.rules[key]
    const old = rule && inventory.get(rule.inventoryId)
    const valid = old && JSON.stringify(snapshot(old)) === JSON.stringify(rule.target)
    const category = item.sheetCategory!
    const candidate = matchBomItemToInventory(item, category, stocks)
    const exact = stocks.filter(s => s.part_category === category && s.part_name === item.partName && normalizeSpecification(s.specification) === normalizeSpecification(item.specification) && s.color === item.colorText && (!item.material || item.material.toUpperCase() === s.material.toUpperCase()))
    const automatic = valid ? old : (!rule && exact.length === 1 ? exact[0] : undefined)
    const suggested = exact.length > 1 ? undefined : inventory.get(candidate.inventoryId ?? '')
    const chosen = choices[key] ?? automatic?.id ?? suggested?.id
    const stock = inventory.get(chosen ?? '')
    const remember = !automatic || automatic.id !== stock?.id
    const conflict = suggested && item.material && item.material.toUpperCase().replace(/[黑白]$/, '') !== suggested.material.toUpperCase()
    const reason = conflict ? `材质不同，请核实 ${item.material} → ${suggested.material}` : rule && !valid ? '库存资料已变化' : exact.length > 1 ? '多个候选，请指定' : candidate.reason
    return { key, item, rows, rule, stock, remember, reason }
  })
  const lines: BomLine[] = groups.flatMap(g => g.stock ? g.rows.map(item => ({ item, key: g.key, inventoryId: g.stock!.id, target: snapshot(g.stock!), version: g.rule?.version ?? null, remember: g.remember })) : [])
  const totals = [...group(lines, i => i.inventoryId)].map(([id, entries]) => ({ id, stock: inventory.get(id)!, quantity: quantity(entries.map(e => e.item)), items: entries.map(e => e.item) }))
  return { notices, items, groups, lines, totals, orders: new Set(items.map(i => i.orderNo)).size, total: quantity(items) }
}
