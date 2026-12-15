import type { BomRawFastenerItem as Item, ParsedBomWorkbookResult } from './bomStockOutMatching'
import type { JintanPartsInventoryOption as Stock } from '@/services/apiJintanPartsInventory'
import { indexBomInventory, isStatisticsOnly, matchBomItemToInventory, normalizeSpecification, rubberLengthMm } from './bomStockOutMatching'

export interface BomRule { inventoryId: string, target: string[], version: string }
export interface BomPreview { orders: { id: string, orderNo: string, lines: Item[] }[], rules: Record<string, BomRule> }
export interface BomLine { item: Item, key: string, inventoryId: string | null, target: string[], version: string | null, remember: boolean }
export interface BomBatch { id: string, filename: string, operator: string, created_at: string, total: number, revoked_at: string | null, revoker: string | null, reason: string | null }
export interface BomDetail extends BomBatch { lines: (Item & { target: string[], inventoryId: string | null })[] }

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
export function statisticsGroups(items: Item[]) {
  return [...group(items.filter(isStatisticsOnly), i => i.partName)].map(([name, rows]) => ({
    name,
    rows,
    quantity: quantity(rows),
    meters: name === 'D字型橡胶条' ? rows.reduce((sum, i) => sum + rubberLengthMm(i.specification) * i.quantity, 0) / 1000 : null,
  }))
}

function purchaseSuggestion(item: Item, { lookup }: ReturnType<typeof indexBomInventory>) {
  if (item.fastenerCategory !== 'purchased' || item.sheetCategory !== '220U')
    return
  let matches: Stock[] = []
  if (item.partName === '衬套' && normalizeSpecification(item.specification) === 'φ8*16*10')
    matches = lookup('exact', '220U', '衬套', 'φ8*10*16', item.colorText).filter(s => s.item_type === 'A')
  if (item.partName === '转轴轴套' && ['白色', '白'].includes(item.colorText))
    matches = lookup('whiteSleeve')
  return matches.length === 1 ? matches[0] : undefined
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

export function prepareBomPreview(parsed: ParsedBomWorkbookResult, preview: BomPreview, stocks: Stock[]) {
  const notices: string[] = []
  const items: Item[] = []
  const previousOrders = new Map<string, BomPreview['orders'][number]>()
  for (const order of preview.orders) {
    if (!previousOrders.has(order.orderNo))
      previousOrders.set(order.orderNo, order)
  }
  const byOrder = group(parsed.rawItems, i => i.orderNo)
  for (const [orderNo, rows] of byOrder) {
    const sheets = [...group(rows, i => i.sheetName).values()]
    const previous = previousOrders.get(orderNo)
    const base = previous?.lines ?? sheets[0]
    const diff = (previous ? sheets : sheets.slice(1)).flatMap(lines => differences(base, lines))
    if (previous || diff.length || sheets.length > 1) {
      const reason = diff.length ? `用量变化，暂不出库（${diff.join('、')}）` : previous ? '已出库，已排除' : '重复工作表仅计一次'
      notices.push(`${orderNo + (previous ? ` · 批次 ${previous.id.slice(0, 8)}` : '')} · ${reason}`)
    }
    if (!previous && !diff.length)
      items.push(...base)
  }
  const index = indexBomInventory(stocks)
  const { inventory } = index
  const counted = items.filter(isStatisticsOnly)
  const outgoing = items.filter(i => !isStatisticsOnly(i))
  const groups = [...group(outgoing, sourceKey)].map(([key, rows]) => {
    const item = rows[0]
    const rule = preview.rules[key]
    const old = rule && inventory.get(rule.inventoryId)
    const valid = old && JSON.stringify(snapshot(old)) === JSON.stringify(rule.target)
    const category = item.sheetCategory!
    const candidate = matchBomItemToInventory(item, category, index)
    const exact = index.lookup('exact', category, item.partName, normalizeSpecification(item.specification), item.colorText).filter(s => !item.material || item.material.toUpperCase() === s.material.toUpperCase())
    const manual = item.fastenerCategory === 'purchased' && item.partName === '转轴轴套' && ['黑色', '黑'].includes(item.colorText)
    const automatic = valid ? old : (!manual && !rule && exact.length === 1 ? exact[0] : undefined)
    const alias = purchaseSuggestion(item, index)
    const suggested = manual || exact.length > 1 ? undefined : inventory.get(candidate.inventoryId ?? '') ?? alias
    let reason = candidate.reason
    if (exact.length > 1)
      reason = '多个候选，请指定'
    if (rule && !valid)
      reason = '库存资料已变化'
    if (alias)
      reason = '历史对应规格或名称，请核实'
    if (manual)
      reason = '黑色轴套请手动指定库存，核实颜色及材质'
    return { key, item, rows, rule, automatic, suggested, reason }
  })
  return { inventory, groups, notices, items, counted, statistics: statisticsGroups(counted), countedTotal: quantity(counted), stockTotal: quantity(outgoing), orders: new Set(items.map(i => i.orderNo)).size, total: quantity(items) }
}

export function applyBomChoices(prepared: ReturnType<typeof prepareBomPreview>, choices: Record<string, string>) {
  const { inventory, counted, groups: sources, ...summary } = prepared
  const groups = sources.map(({ key, item, rows, rule, automatic, suggested, reason }) => {
    const stock = inventory.get(choices[key] ?? automatic?.id ?? suggested?.id ?? '')
    const remember = !automatic || automatic.id !== stock?.id
    const conflict = stock && item.material && item.material.toUpperCase().replace(/[黑白]$/, '') !== stock.material.toUpperCase()
    if (conflict)
      reason = `材质不同，请核实 ${item.material} → ${stock.material}`
    return { key, item, rows, rule, stock, remember, reason }
  })
  const matched = groups.flatMap(g => g.stock ? g.rows.map(item => ({ item, key: g.key, inventoryId: g.stock!.id, target: snapshot(g.stock!), version: g.rule?.version ?? null, remember: g.remember })) : [])
  const totals = [...group(matched, i => i.inventoryId)].map(([id, entries]) => ({ id, stock: inventory.get(id)!, quantity: quantity(entries.map(e => e.item)), items: entries.map(e => e.item) }))
  const lines: BomLine[] = [...matched, ...counted.map(item => ({ item, key: sourceKey(item), inventoryId: null, target: [], remember: false, version: null }))]
  return { ...summary, groups, lines, totals }
}

export function previewBom(parsed: ParsedBomWorkbookResult, preview: BomPreview, stocks: Stock[], choices: Record<string, string> = {}) {
  return applyBomChoices(prepareBomPreview(parsed, preview, stocks), choices)
}
