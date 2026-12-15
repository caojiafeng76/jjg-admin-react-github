import type { ProcessStandardCapacityRow, ProductionSchedulingOrder, ProductionSchedulingProcessRow, SchedulingProcessDefinition } from './apiProductionSchedulingTypes'
import type {
  WorkshopOrder,
  WorkshopOrderProcessSchedule,
  WorkshopOrderProcessScheduleStatus,
} from '@/features/workshop/OrderList'
import { calculateDailyStandardCapacity } from '@/utils/costAccounting'
import { roundDecimal } from '@/utils/numberPrecision'
import {

  PRODUCTION_SCHEDULING_PROCESS_OPTIONS,

} from './apiProductionSchedulingTypes'

const PROCESS_CODE_PATTERN = /[①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮⑯]/g

const PROCESS_BY_CODE = new Map(
  PRODUCTION_SCHEDULING_PROCESS_OPTIONS.map(item => [item.code, item]),
)

const PROCESS_BY_NAME = new Map(
  PRODUCTION_SCHEDULING_PROCESS_OPTIONS.map(item => [item.name, item]),
)

export function normalizeNullableText(value: unknown) {
  if (typeof value !== 'string') {
    return value == null ? null : String(value)
  }

  const trimmed = value.trim()
  return trimmed || null
}

export function normalizeNullableNumber(value: unknown) {
  if (value === null || value === undefined || value === '') {
    return null
  }

  const numberValue = Number(value)
  return Number.isFinite(numberValue) ? numberValue : null
}

export function normalizeDateText(value: unknown) {
  return normalizeNullableText(value)
}

export function toQuantity(value: unknown) {
  const numberValue = Number(value || 0)
  return Number.isFinite(numberValue) ? numberValue : 0
}

export function roundQuantity(value: number) {
  return roundDecimal(value, 3)
}

export function percent(part: number, total: number) {
  if (!total) {
    return 0
  }

  return roundDecimal((part / total) * 100, 1)
}

function createScheduleId() {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID()
  }

  return `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

function normalizeProcessName(name: string) {
  const trimmed = name.trim()
  if (trimmed === '自动切')
    return '切割'
  return trimmed
}

export function normalizeCapacityMatchText(value: unknown) {
  return typeof value === 'string' ? value.trim() : ''
}

function getOrderProcessNames(order: Pick<WorkshopOrder, 'process_flow'>) {
  return new Set(
    parseSchedulingProcesses(order.process_flow).map(process => process.name),
  )
}

function isSameLength(
  left: number | null | undefined,
  right: number | null | undefined,
) {
  if (
    left === null
    || left === undefined
    || right === null
    || right === undefined
  ) {
    return false
  }

  const leftValue = Number(left)
  const rightValue = Number(right)

  if (
    !Number.isFinite(leftValue)
    || !Number.isFinite(rightValue)
    || leftValue <= 0
    || rightValue <= 0
  ) {
    return false
  }

  return Math.abs(leftValue - rightValue) < 0.001
}

function getScheduleStatus(value: unknown): WorkshopOrderProcessScheduleStatus {
  return value === '已排' || value === '余排' ? value : '待排'
}

function normalizeScheduleRecord(
  value: unknown,
  index: number,
): WorkshopOrderProcessSchedule | null {
  if (!value || typeof value !== 'object') {
    return null
  }

  const record = value as Record<string, unknown>
  const processCode = normalizeNullableText(record.process_code)
  const rawProcessName = normalizeNullableText(record.process_name)
  const processName = rawProcessName
    ? normalizeProcessName(rawProcessName)
    : null

  if (!processCode && !processName) {
    return null
  }

  const definition
    = (processCode ? PROCESS_BY_CODE.get(processCode) : undefined)
      || (processName ? PROCESS_BY_NAME.get(processName) : undefined)

  return {
    id: String(record.id || createScheduleId()),
    process_code: String(processCode || definition?.code || index + 1),
    process_name: String(processName || definition?.name || processCode || ''),
    status: getScheduleStatus(record.status),
    operator_id: normalizeNullableText(record.operator_id),
    operator_name: normalizeNullableText(record.operator_name),
    required_production_date: normalizeDateText(
      record.required_production_date,
    ),
    scheduled_date: normalizeDateText(record.scheduled_date),
    last_scheduled_date: normalizeDateText(record.last_scheduled_date),
    scheduled_quantity: normalizeNullableNumber(record.scheduled_quantity),
    remark: normalizeNullableText(record.remark),
  }
}

export function normalizeProcessSchedules(
  value: unknown,
): WorkshopOrderProcessSchedule[] {
  if (!Array.isArray(value)) {
    return []
  }

  return value
    .map((item, index) => normalizeScheduleRecord(item, index))
    .filter((item): item is WorkshopOrderProcessSchedule => Boolean(item))
}

export function parseSchedulingProcesses(
  processFlow: string | null | undefined,
): SchedulingProcessDefinition[] {
  const text = processFlow?.trim()
  if (!text) {
    return []
  }

  const seen = new Set<string>()
  const processes: SchedulingProcessDefinition[] = []
  const codeMatches = text.match(PROCESS_CODE_PATTERN) || []

  for (const code of codeMatches) {
    const definition = PROCESS_BY_CODE.get(code) || { code, name: code }
    if (!seen.has(definition.code)) {
      seen.add(definition.code)
      processes.push(definition)
    }
  }

  if (processes.length > 0) {
    return processes
  }

  const tokens = text
    .split(/[\s,，、/／|｜>＞→\-—]+/)
    .map(item => normalizeProcessName(item))
    .filter(Boolean)

  for (const token of tokens) {
    const definition = PROCESS_BY_NAME.get(token) || {
      code: token,
      name: token,
    }
    if (!seen.has(definition.code)) {
      seen.add(definition.code)
      processes.push(definition)
    }
  }

  return processes
}

export function createEmptyProcessSchedule(
  order?: Pick<WorkshopOrder, 'order_quantity'>,
): WorkshopOrderProcessSchedule {
  return {
    id: createScheduleId(),
    process_code: '',
    process_name: '',
    status: '待排',
    operator_id: null,
    operator_name: null,
    required_production_date: null,
    scheduled_date: null,
    last_scheduled_date: null,
    scheduled_quantity: order?.order_quantity ?? null,
    remark: null,
  }
}

export function buildInitialProcessSchedules(
  order: Pick<WorkshopOrder, 'order_quantity' | 'process_flow'>,
): WorkshopOrderProcessSchedule[] {
  const orderQuantity = toQuantity(order.order_quantity)
  const processes = parseSchedulingProcesses(order.process_flow)

  if (processes.length === 0) {
    return [createEmptyProcessSchedule(order)]
  }

  return processes.map(process => ({
    id: createScheduleId(),
    process_code: process.code,
    process_name: process.name,
    status: '待排',
    operator_id: null,
    operator_name: null,
    required_production_date: null,
    scheduled_date: null,
    last_scheduled_date: null,
    scheduled_quantity: orderQuantity || null,
    remark: null,
  }))
}

function sumScheduledQuantity(schedules: WorkshopOrderProcessSchedule[]) {
  return schedules
    .filter(schedule => schedule.status === '已排')
    .reduce(
      (total, schedule) => total + toQuantity(schedule.scheduled_quantity),
      0,
    )
}

function getLastScheduledDate(schedules: WorkshopOrderProcessSchedule[]) {
  const scheduledDates = schedules
    .filter(schedule => schedule.status === '已排')
    .map(schedule => schedule.scheduled_date)
    .filter((date): date is string => Boolean(date))

  return scheduledDates.at(-1) ?? null
}

function collectMatchedIndices(
  process: SchedulingProcessDefinition,
  byCode: Map<string, number[]>,
  byName: Map<string, number[]>,
  consumed: Uint8Array,
): number[] {
  const codeIndices = byCode.get(process.code)
  const nameIndices = byName.get(process.name)

  if (!codeIndices?.length && !nameIndices?.length) {
    return []
  }

  if (!nameIndices?.length) {
    const matched: number[] = []
    for (const idx of codeIndices!) {
      if (!consumed[idx]) {
        consumed[idx] = 1
        matched.push(idx)
      }
    }
    return matched
  }

  if (!codeIndices?.length) {
    const matched: number[] = []
    for (const idx of nameIndices) {
      if (!consumed[idx]) {
        consumed[idx] = 1
        matched.push(idx)
      }
    }
    return matched
  }

  // 两路有序索引双指针归并，保持 schedules 原有相对顺序且 O(1) 判定去重
  const matched: number[] = []
  let i = 0
  let j = 0
  while (i < codeIndices.length && j < nameIndices.length) {
    const a = codeIndices[i]
    const b = nameIndices[j]
    let nextIdx: number
    if (a < b) {
      nextIdx = a
      i += 1
    }
    else if (b < a) {
      nextIdx = b
      j += 1
    }
    else {
      nextIdx = a
      i += 1
      j += 1
    }
    if (!consumed[nextIdx]) {
      consumed[nextIdx] = 1
      matched.push(nextIdx)
    }
  }
  while (i < codeIndices.length) {
    const idx = codeIndices[i++]
    if (!consumed[idx]) {
      consumed[idx] = 1
      matched.push(idx)
    }
  }
  while (j < nameIndices.length) {
    const idx = nameIndices[j++]
    if (!consumed[idx]) {
      consumed[idx] = 1
      matched.push(idx)
    }
  }
  return matched
}

function reconcileNormalizedProcessSchedules(
  orderQuantityRaw: unknown,
  processFlow: string | null | undefined,
  schedules: WorkshopOrderProcessSchedule[],
): WorkshopOrderProcessSchedule[] {
  const processes = parseSchedulingProcesses(processFlow)

  if (processes.length === 0) {
    return schedules
  }

  if (schedules.length === 0) {
    return buildInitialProcessSchedules({
      order_quantity: typeof orderQuantityRaw === 'number' ? orderQuantityRaw : Number(orderQuantityRaw || 0),
      process_flow: processFlow ?? null,
    })
  }

  const byCode = new Map<string, number[]>()
  const byName = new Map<string, number[]>()
  for (let idx = 0; idx < schedules.length; idx += 1) {
    const schedule = schedules[idx]
    if (schedule.process_code) {
      const list = byCode.get(schedule.process_code) ?? []
      list.push(idx)
      byCode.set(schedule.process_code, list)
    }
    const normalizedName = normalizeProcessName(schedule.process_name)
    if (normalizedName) {
      const list = byName.get(normalizedName) ?? []
      list.push(idx)
      byName.set(normalizedName, list)
    }
  }

  const consumed = new Uint8Array(schedules.length)
  const orderQuantity = toQuantity(orderQuantityRaw)
  const reconciledSchedules: WorkshopOrderProcessSchedule[] = []

  for (const process of processes) {
    const matchedIndices = collectMatchedIndices(process, byCode, byName, consumed)

    if (matchedIndices.length === 0) {
      reconciledSchedules.push({
        id: createScheduleId(),
        process_code: process.code,
        process_name: process.name,
        status: '待排',
        operator_id: null,
        operator_name: null,
        required_production_date: null,
        scheduled_date: null,
        last_scheduled_date: null,
        scheduled_quantity: orderQuantity || null,
        remark: null,
      })
      continue
    }

    const matchedSchedules: WorkshopOrderProcessSchedule[] = []
    for (const idx of matchedIndices) {
      const schedule = schedules[idx]
      matchedSchedules.push(schedule)
      reconciledSchedules.push({
        ...schedule,
        process_code: process.code,
        process_name: process.name,
      })
    }

    const scheduledQuantity = sumScheduledQuantity(matchedSchedules)
    const remainingQuantity = roundQuantity(
      Math.max(orderQuantity - scheduledQuantity, 0),
    )
    const hasPendingOrRemainingSchedule = matchedSchedules.some(
      schedule => schedule.status !== '已排',
    )

    if (remainingQuantity > 0 && !hasPendingOrRemainingSchedule) {
      reconciledSchedules.push({
        id: createScheduleId(),
        process_code: process.code,
        process_name: process.name,
        status: scheduledQuantity > 0 ? '余排' : '待排',
        operator_id: null,
        operator_name: null,
        required_production_date: null,
        scheduled_date: null,
        last_scheduled_date: getLastScheduledDate(matchedSchedules),
        scheduled_quantity: remainingQuantity,
        remark: null,
      })
    }
  }

  return reconciledSchedules
}

export function reconcileProcessSchedulesWithFlow(
  order: Pick<WorkshopOrder, 'order_quantity' | 'process_flow'> & {
    process_schedules?: WorkshopOrderProcessSchedule[] | null
  },
): WorkshopOrderProcessSchedule[] {
  const schedules = normalizeProcessSchedules(order.process_schedules)
  return reconcileNormalizedProcessSchedules(
    order.order_quantity,
    order.process_flow,
    schedules,
  )
}

export function getOrderScheduleRows(order: WorkshopOrder) {
  const schedules = normalizeProcessSchedules(order.process_schedules)
  return schedules.length > 0
    ? reconcileNormalizedProcessSchedules(order.order_quantity, order.process_flow, schedules)
    : []
}

export function getScheduledQuantityFromRows(
  orderQuantityRaw: unknown,
  schedules: WorkshopOrderProcessSchedule[],
) {
  const orderQuantity = toQuantity(orderQuantityRaw)
  const scheduledQuantityByProcess = new Map<string, number>()

  for (const schedule of schedules) {
    if (schedule.status !== '已排') {
      continue
    }

    const processKey
      = schedule.process_code || normalizeProcessName(schedule.process_name)
    scheduledQuantityByProcess.set(
      processKey,
      (scheduledQuantityByProcess.get(processKey) || 0)
      + toQuantity(schedule.scheduled_quantity),
    )
  }

  const scheduledQuantities = Array.from(scheduledQuantityByProcess.values())
  const scheduledQuantity = scheduledQuantities.length
    ? Math.max(...scheduledQuantities)
    : 0

  return roundQuantity(Math.min(orderQuantity, scheduledQuantity))
}

export function getOrderScheduledQuantity(order: WorkshopOrder) {
  return getScheduledQuantityFromRows(order.order_quantity, getOrderScheduleRows(order))
}

interface CapacityStandardIndex {
  typeAByModelPartNo: Map<string, ProcessStandardCapacityRow[]>
  typeBByModel: Map<string, ProcessStandardCapacityRow[]>
}

const capacityStandardIndexCache = new WeakMap<
  ProcessStandardCapacityRow[],
  CapacityStandardIndex
>()

function buildCapacityStandardIndex(
  standardRows: ProcessStandardCapacityRow[],
): CapacityStandardIndex {
  const cached = capacityStandardIndexCache.get(standardRows)
  if (cached) {
    return cached
  }

  const typeAByModelPartNo = new Map<string, ProcessStandardCapacityRow[]>()
  const typeBByModel = new Map<string, ProcessStandardCapacityRow[]>()

  for (const row of standardRows) {
    const model = normalizeCapacityMatchText(row.model)
    if (!model) {
      continue
    }

    if (row.record_type === 'A') {
      const partNo = normalizeCapacityMatchText(row.part_no)
      if (!partNo) {
        continue
      }
      const key = `${model}\u0000${partNo}`
      const list = typeAByModelPartNo.get(key)
      if (list) {
        list.push(row)
      }
      else {
        typeAByModelPartNo.set(key, [row])
      }
    }
    else if (row.record_type === 'B') {
      const list = typeBByModel.get(model)
      if (list) {
        list.push(row)
      }
      else {
        typeBByModel.set(model, [row])
      }
    }
  }

  const index = { typeAByModelPartNo, typeBByModel }
  capacityStandardIndexCache.set(standardRows, index)
  return index
}

function getMatchedCapacityRows({
  order,
  standardRows,
}: {
  order: WorkshopOrder
  standardRows: ProcessStandardCapacityRow[]
}) {
  const model = normalizeCapacityMatchText(order.product_model)
  if (!model) {
    return []
  }

  const index = buildCapacityStandardIndex(standardRows)
  const partNo = normalizeCapacityMatchText(order.material_code)
  const length = Number(order.length_mm)
  const exactRows = partNo && Number.isFinite(length) && length > 0
    ? (index.typeAByModelPartNo.get(`${model}\u0000${partNo}`) ?? []).filter(row =>
        isSameLength(row.length, length),
      )
    : []
  const matchedRows
    = exactRows.length > 0
      ? exactRows
      : (index.typeBByModel.get(model) ?? [])
  const processNames = getOrderProcessNames(order)

  if (processNames.size === 0) {
    return matchedRows
  }

  const processRows = matchedRows.filter(row =>
    processNames.has(normalizeProcessName(row.operation || '')),
  )

  return processRows.length > 0 ? processRows : matchedRows
}

export function getMatchedDailyStandardCapacity({
  order,
  standardRows,
}: {
  order: WorkshopOrder
  standardRows: ProcessStandardCapacityRow[]
}) {
  const capacities = getMatchedCapacityRows({ order, standardRows })
    .map(row => calculateDailyStandardCapacity(row.standard_seconds))
    .filter(capacity => capacity > 0)

  if (capacities.length === 0) {
    return null
  }

  return roundQuantity(Math.min(...capacities))
}

export function getProductionSchedulingProcessRows(
  orders: ProductionSchedulingOrder[],
): ProductionSchedulingProcessRow[] {
  return orders.flatMap(order =>
    getOrderScheduleRows(order).map(schedule => ({
      key: `${order.id || order.project_no}-${schedule.id}`,
      order,
      schedule,
    })),
  )
}

/** 统一推导排产单当前进度状态：延期人工锁定 > 转移已满完工 > 有转移进行中 > 人工状态/未开工 */
export function resolveSchedulingProgressStatus(order: {
  progress_status?: string | null
  order_quantity?: number | null
  transfer_quantity?: number | null
}): string {
  const status = order.progress_status?.trim()
  const orderQuantity = Number(order.order_quantity || 0)
  const transferQuantity = Number(order.transfer_quantity || 0)

  if (status === '延期') {
    return '延期'
  }
  if (orderQuantity > 0 && transferQuantity >= orderQuantity) {
    return '已完工'
  }
  if (transferQuantity > 0) {
    return '进行中'
  }

  return status || '未开工'
}

/** 统一推导排产进度百分比：存在实际转移率时按十进制舍入限制上限 100，否则保留人工填写值 */
export function resolveSchedulingProgressPercent(order: {
  transfer_quantity?: number | null
  transfer_rate?: number | null
  progress_percent?: number | null
}): number | null {
  const transferRate = Number(order.transfer_rate || 0)

  if (transferRate > 0 || Number(order.transfer_quantity) > 0) {
    return Math.min(100, roundDecimal(transferRate, 1))
  }

  return order.progress_percent ?? null
}
