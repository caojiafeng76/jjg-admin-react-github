import type { DecompositionRole, SyneySafePartRule } from './syneySafePartRules'
import type { ISyneyItem } from '@/services/types'
import { normalizeSyneyPartNo } from './syneyOrderDefaults'
import {
  findSafePartRuleByCategory,
  hasDownFlag,
  hasUpFlag,
} from './syneySafePartRules'

export interface DecompositionCell {
  spec: string
  qty: number
}

export interface DecompositionCells {
  frontPlate?: DecompositionCell
  upperMiddle?: DecompositionCell
  lowerMiddle?: DecompositionCell
  rearUpper?: DecompositionCell
  rearLower?: DecompositionCell
  extensionUpper?: DecompositionCell
  extensionLower?: DecompositionCell
  crossFrame?: DecompositionCell
  sideFrameUpper?: DecompositionCell
  sideFrameLower?: DecompositionCell
}

type CellKey = keyof DecompositionCells

const ROLE_TO_CELL_KEY: Partial<Record<DecompositionRole, CellKey>> = {
  front_plate: 'frontPlate',
  upper_middle: 'upperMiddle',
  lower_middle: 'lowerMiddle',
  rear_upper: 'rearUpper',
  rear_lower: 'rearLower',
  extension_upper: 'extensionUpper',
  extension_lower: 'extensionLower',
  cross_frame: 'crossFrame',
}

function startsWithAny(value: string, prefixes: string[]) {
  return prefixes.some(prefix => value.startsWith(prefix))
}

function getConfiguredDecompositionRule(
  normalizedPartNo: string,
  settings: SyneySafePartRule[] | undefined,
) {
  return findSafePartRuleByCategory(
    normalizedPartNo,
    settings,
    'decomposition_role',
  )
}

function getConfiguredCellKey(rule: SyneySafePartRule | null) {
  const role = rule?.decomposition_role as DecompositionRole | undefined

  return role ? ROLE_TO_CELL_KEY[role] : undefined
}

function getLegacyCellKey(
  partNo: string,
  remark: string,
  isUp: boolean,
  isDown: boolean,
): CellKey | undefined {
  if (startsWithAny(partNo, ['XN2808EB', 'XN3024BR'])) {
    return 'frontPlate'
  }

  if (
    startsWithAny(partNo, [
      'XN2808BP',
      'XN3024BS',
      'XN2808JY',
      'XN3024DF',
      'XN3024AP',
    ])
  ) {
    return 'upperMiddle'
  }

  if (
    startsWithAny(partNo, [
      'XN2808BQ',
      'XN3024BT',
      'XN2808JZ',
      'XN3024DG',
      'XN3024AQ',
    ])
  ) {
    return 'lowerMiddle'
  }

  if (
    (partNo.startsWith('XN2808AL') && remark.includes('上头部'))
    || (partNo.startsWith('XN3024X997') && (isUp || !isDown))
  ) {
    return 'extensionUpper'
  }

  if (
    (partNo.startsWith('XN2808AL') && remark.includes('下头部'))
    || (partNo.startsWith('XN3024X997') && isDown)
  ) {
    return 'extensionLower'
  }

  if (startsWithAny(partNo, ['XN2808EC', 'XN2838CP'])) {
    return 'crossFrame'
  }

  return undefined
}

function isLegacyRearPlateCandidate(partNo: string) {
  return (
    partNo.startsWith('XN2808AF')
    || partNo.startsWith('XN2808FN')
    || partNo.startsWith('XN3024BX')
    || partNo.startsWith('XN3024BY')
    || partNo.startsWith('XN3024Y997')
  )
}

function isLegacyMiddlePlateCandidate(partNo: string) {
  return partNo.startsWith('XN3024DA') || partNo.startsWith('XN2808DA')
}

function resolveDirectionCellKey<U extends CellKey, L extends CellKey>(
  isUp: boolean,
  isDown: boolean,
  upperKey: U,
  lowerKey: L,
): U | L | undefined {
  if (isUp && !isDown)
    return upperKey
  if (isDown && !isUp)
    return lowerKey
  return undefined
}

function isRearCellKey(key: CellKey): key is 'rearUpper' | 'rearLower' {
  return key === 'rearUpper' || key === 'rearLower'
}

function addCell(
  cells: DecompositionCells,
  key: CellKey,
  item: ISyneyItem,
  qtyOverride?: number,
) {
  const spec = item.ParamSpec || ''
  const qty = qtyOverride ?? item.Qty ?? 0

  if (qty <= 0 || !spec) {
    return
  }

  const existing = cells[key]
  if (existing && existing.spec === spec) {
    existing.qty += qty
    return
  }

  cells[key] = { spec, qty }
}

function isSideFrameCandidate(
  normalizedPartNo: string,
  configuredRule: SyneySafePartRule | null,
): boolean {
  if (configuredRule) {
    return configuredRule.decomposition_role === 'side_frame'
  }

  return (
    normalizedPartNo.includes('XN2808ED')
    || normalizedPartNo.includes('XN2838CQ')
  )
}

interface NormalizedSideFrameItem {
  item: ISyneyItem
  isUp: boolean
  isDown: boolean
}

function assignSideFrameCells(
  cells: DecompositionCells,
  sideFrameItems: NormalizedSideFrameItem[],
) {
  let genericSideFrameIndex = 0
  const upperItems: ISyneyItem[] = []
  const lowerItems: ISyneyItem[] = []

  for (const { item, isUp, isDown } of sideFrameItems) {
    if (!item.ParamSpec || (item.Qty ?? 0) <= 0) {
      continue
    }

    if (isUp && !isDown) {
      upperItems.push(item)
    }
    else if (isDown && !isUp) {
      lowerItems.push(item)
    }
    else {
      if (genericSideFrameIndex % 2 === 0) {
        upperItems.push(item)
      }
      else {
        lowerItems.push(item)
      }
      genericSideFrameIndex += 1
    }
  }

  const toSideFrameCell = (groupItems: ISyneyItem[]): DecompositionCell | undefined => {
    let qty = 0
    let spec = ''
    for (const item of groupItems) {
      const itemQty = item.Qty ?? 0
      const itemSpec = item.ParamSpec || ''
      if (itemQty > 0 && itemSpec) {
        if (!spec) {
          spec = itemSpec
        }
        qty += itemQty
      }
    }
    return qty > 0 && spec ? { spec, qty } : undefined
  }

  const upperCell = toSideFrameCell(upperItems)
  if (upperCell) {
    cells.sideFrameUpper = upperCell
  }

  const lowerCell = toSideFrameCell(lowerItems)
  if (lowerCell) {
    cells.sideFrameLower = lowerCell
  }
}

function assignPairPlateCells(
  cells: DecompositionCells,
  upperKey: 'rearUpper' | 'upperMiddle',
  lowerKey: 'rearLower' | 'lowerMiddle',
  unassignedItems: ISyneyItem[],
) {
  const validItems = unassignedItems.filter(
    item => Boolean(item.ParamSpec) && (item.Qty ?? 0) > 0,
  )

  if (validItems.length === 0) {
    return
  }

  if (validItems.length === 1) {
    const item = validItems[0]
    const qty = item.Qty ?? 0
    const hasUpper = Boolean(cells[upperKey])
    const hasLower = Boolean(cells[lowerKey])

    if (hasUpper && !hasLower) {
      addCell(cells, lowerKey, item, qty)
      return
    }
    if (!hasUpper && hasLower) {
      addCell(cells, upperKey, item, qty)
      return
    }

    // 保持既有 Qty = 1 或 Qty = 2 → 1+1 门板对称拆单契约，Qty > 2 均分（ceil + floor）
    const upperQty = qty <= 2 ? 1 : Math.ceil(qty / 2)
    const lowerQty = qty <= 2 ? 1 : Math.floor(qty / 2)
    addCell(cells, upperKey, item, upperQty)
    addCell(cells, lowerKey, item, lowerQty)
    return
  }

  // 多条未标注项：优先填补未占用半侧，再按上/下交替分配，避免 >= 2 条记录被静默丢弃
  let fallbackIndex = 0
  for (const item of validItems) {
    let targetKey: CellKey
    if (!cells[upperKey]) {
      targetKey = upperKey
    }
    else if (!cells[lowerKey]) {
      targetKey = lowerKey
    }
    else {
      targetKey = fallbackIndex % 2 === 0 ? upperKey : lowerKey
      fallbackIndex += 1
    }
    addCell(cells, targetKey, item)
  }
}

export function buildDecompositionCells(
  items: ISyneyItem[],
  settings?: SyneySafePartRule[],
): DecompositionCells {
  const cells: DecompositionCells = {}
  const unassignedRearItems: ISyneyItem[] = []
  const unassignedMiddleItems: ISyneyItem[] = []
  const sideFrameItems: NormalizedSideFrameItem[] = []

  for (const item of items) {
    const normalizedPartNo = normalizeSyneyPartNo(item.PartNo)
    const remark = item.Remark || ''
    const isUp = hasUpFlag(remark)
    const isDown = hasDownFlag(remark)
    const configuredRule = getConfiguredDecompositionRule(
      normalizedPartNo,
      settings,
    )

    if (isSideFrameCandidate(normalizedPartNo, configuredRule)) {
      sideFrameItems.push({ item, isUp, isDown })
      continue
    }

    if (isLegacyRearPlateCandidate(normalizedPartNo)) {
      const rearKey = resolveDirectionCellKey(isUp, isDown, 'rearUpper', 'rearLower')
      if (rearKey) {
        addCell(cells, rearKey, item)
        continue
      }
      // 无旗标的后板候选直接进入均分队列，跳过单一 rear_upper 配置，避免 XN2808FN 下头部被固化到上格
      unassignedRearItems.push(item)
      continue
    }

    if (isLegacyMiddlePlateCandidate(normalizedPartNo)) {
      const middleKey = resolveDirectionCellKey(isUp, isDown, 'upperMiddle', 'lowerMiddle')
      if (middleKey) {
        addCell(cells, middleKey, item)
        continue
      }
      // 无旗标的中板候选直接进入均分队列，跳过单一 upper_middle 配置，避免 XN3024DA 单条只进上格
      unassignedMiddleItems.push(item)
      continue
    }

    const configuredKey = getConfiguredCellKey(configuredRule)
    if (configuredKey) {
      const rearKey = isRearCellKey(configuredKey)
        ? resolveDirectionCellKey(isUp, isDown, 'rearUpper', 'rearLower')
        : undefined
      if (rearKey) {
        addCell(cells, rearKey, item)
        continue
      }

      if (isRearCellKey(configuredKey)) {
        unassignedRearItems.push(item)
        continue
      }

      addCell(cells, configuredKey, item)
      continue
    }

    const legacyKey = getLegacyCellKey(normalizedPartNo, remark, isUp, isDown)
    if (legacyKey) {
      addCell(cells, legacyKey, item)
    }
  }

  if (sideFrameItems.length > 0) {
    assignSideFrameCells(cells, sideFrameItems)
  }

  assignPairPlateCells(cells, 'rearUpper', 'rearLower', unassignedRearItems)
  assignPairPlateCells(cells, 'upperMiddle', 'lowerMiddle', unassignedMiddleItems)

  return cells
}
