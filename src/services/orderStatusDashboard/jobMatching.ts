import type {
  ProcessStandardJobRow,
  ProductionOrderItemRow,
} from '../apiOrderStatusDashboardTypes'
import type { WorkshopOrder } from '@/features/workshop/OrderList'
import { PACKAGING_JOB_NAME, UNMATCHED_JOB_NAME } from './constants'
import { normalizeText } from './textUtils'

export function buildProcessJobKey(
  model: string | null | undefined,
  operation: string | null | undefined,
  partNo?: string | null | undefined,
  length?: number | null | undefined,
) {
  const normalizedLength = Number(length || 0)

  return [
    normalizeText(model) ?? '',
    normalizeText(operation) ?? '',
    normalizeText(partNo) ?? '',
    Number.isFinite(normalizedLength) && normalizedLength > 0
      ? String(normalizedLength)
      : '',
  ].join('::')
}

export function buildOperationMatchKey(value: string | null | undefined) {
  const normalized = normalizeText(value)

  if (!normalized) {
    return null
  }

  const compact = normalized.replace(/\s+/g, '')
  const withoutParenthetical = compact.replace(/[（(][^（）()]*[）)]/g, '')
  const withoutDirectionalSuffix = withoutParenthetical.replace(
    /[上下左右]+$/g,
    '',
  )

  return withoutDirectionalSuffix || withoutParenthetical || compact
}

export function setUniqueJobMapValue(
  map: Map<string, string>,
  ambiguousKeys: Set<string>,
  key: string,
  jobName: string,
) {
  if (ambiguousKeys.has(key)) {
    return
  }

  const current = map.get(key)

  if (!current) {
    map.set(key, jobName)
    return
  }

  if (current !== jobName) {
    map.delete(key)
    ambiguousKeys.add(key)
  }
}

type LastProcessStatus = boolean | null

export function setLastProcessMapValue(
  map: Map<string, LastProcessStatus>,
  key: string,
  isLastProcess: boolean,
) {
  const current = map.get(key)

  if (current === undefined) {
    map.set(key, isLastProcess)
    return
  }

  if (current !== isLastProcess) {
    map.set(key, null)
  }
}

export function resolveLastProcessStatus(
  statuses: Array<LastProcessStatus | undefined>,
) {
  for (const status of statuses) {
    if (status !== undefined) {
      return status === true
    }
  }

  return undefined
}

function addSetMapValue(
  map: Map<string, Set<string>>,
  key: string,
  value: string,
) {
  let set = map.get(key)
  if (!set) {
    set = new Set<string>()
    map.set(key, set)
  }
  set.add(value)
}

function finalizeSetMap(map: Map<string, Set<string>>) {
  const finalized = new Map<string, string[]>()
  for (const [key, set] of map.entries()) {
    finalized.set(key, Array.from(set))
  }
  return finalized
}

function buildProcessJobIndexUncached(processRows: ProcessStandardJobRow[]) {
  const jobNameSet = new Set<string>()
  const jobOperationsSet = new Map<string, Set<string>>()
  const lastProcessJobNameSet = new Set<string>()
  const lastProcessJobOperationsSet = new Map<string, Set<string>>()
  const exactMap = new Map<string, string>()
  const exactOperationMatchMap = new Map<string, string>()
  const modelOperationMap = new Map<string, string>()
  const modelOperationMatchMap = new Map<string, string>()
  const modelOperationTypeBMap = new Map<string, string>()
  const modelOperationTypeBMatchMap = new Map<string, string>()
  const operationMap = new Map<string, string>()
  const operationMatchMap = new Map<string, string>()
  const exactLastProcessMap = new Map<string, LastProcessStatus>()
  const exactOperationMatchLastProcessMap = new Map<string, LastProcessStatus>()
  const modelOperationLastProcessMap = new Map<string, LastProcessStatus>()
  const modelOperationMatchLastProcessMap = new Map<string, LastProcessStatus>()
  const modelOperationTypeBLastProcessMap = new Map<string, LastProcessStatus>()
  const modelOperationTypeBMatchLastProcessMap = new Map<
    string,
    LastProcessStatus
  >()
  const operationLastProcessMap = new Map<string, LastProcessStatus>()
  const operationMatchLastProcessMap = new Map<string, LastProcessStatus>()
  const ambiguousExactKeys = new Set<string>()
  const ambiguousExactOperationMatchKeys = new Set<string>()
  const ambiguousModelOperationKeys = new Set<string>()
  const ambiguousModelOperationMatchKeys = new Set<string>()
  const ambiguousModelOperationTypeBKeys = new Set<string>()
  const ambiguousModelOperationTypeBMatchKeys = new Set<string>()
  const ambiguousOperationKeys = new Set<string>()
  const ambiguousOperationMatchKeys = new Set<string>()

  for (const row of processRows) {
    const jobName = normalizeText(row.job_name)
    const operation = normalizeText(row.operation)

    if (!jobName || !operation) {
      continue
    }

    jobNameSet.add(jobName)
    addSetMapValue(jobOperationsSet, jobName, operation)

    if (row.is_last_process) {
      lastProcessJobNameSet.add(jobName)
      addSetMapValue(lastProcessJobOperationsSet, jobName, operation)
    }

    const modelOperationKey = buildProcessJobKey(row.model, operation)
    const operationMatchKey = buildOperationMatchKey(operation)
    const modelOperationMatchKey = operationMatchKey
      ? buildProcessJobKey(row.model, operationMatchKey)
      : null

    setUniqueJobMapValue(
      modelOperationMap,
      ambiguousModelOperationKeys,
      modelOperationKey,
      jobName,
    )
    setLastProcessMapValue(
      modelOperationLastProcessMap,
      modelOperationKey,
      Boolean(row.is_last_process),
    )

    if (modelOperationMatchKey) {
      setUniqueJobMapValue(
        modelOperationMatchMap,
        ambiguousModelOperationMatchKeys,
        modelOperationMatchKey,
        jobName,
      )
      setLastProcessMapValue(
        modelOperationMatchLastProcessMap,
        modelOperationMatchKey,
        Boolean(row.is_last_process),
      )
    }

    if (row.record_type === 'B') {
      setUniqueJobMapValue(
        modelOperationTypeBMap,
        ambiguousModelOperationTypeBKeys,
        modelOperationKey,
        jobName,
      )
      setLastProcessMapValue(
        modelOperationTypeBLastProcessMap,
        modelOperationKey,
        Boolean(row.is_last_process),
      )
    }

    if (row.record_type === 'B' && modelOperationMatchKey) {
      setUniqueJobMapValue(
        modelOperationTypeBMatchMap,
        ambiguousModelOperationTypeBMatchKeys,
        modelOperationMatchKey,
        jobName,
      )
      setLastProcessMapValue(
        modelOperationTypeBMatchLastProcessMap,
        modelOperationMatchKey,
        Boolean(row.is_last_process),
      )
    }

    const exactKey = buildProcessJobKey(
      row.model,
      operation,
      row.part_no,
      row.length,
    )

    if (row.record_type === 'A') {
      setUniqueJobMapValue(exactMap, ambiguousExactKeys, exactKey, jobName)
      setLastProcessMapValue(
        exactLastProcessMap,
        exactKey,
        Boolean(row.is_last_process),
      )
    }

    if (row.record_type === 'A' && operationMatchKey) {
      const exactOperationMatchKey = buildProcessJobKey(
        row.model,
        operationMatchKey,
        row.part_no,
        row.length,
      )

      setUniqueJobMapValue(
        exactOperationMatchMap,
        ambiguousExactOperationMatchKeys,
        exactOperationMatchKey,
        jobName,
      )
      setLastProcessMapValue(
        exactOperationMatchLastProcessMap,
        exactOperationMatchKey,
        Boolean(row.is_last_process),
      )
    }

    setUniqueJobMapValue(
      operationMap,
      ambiguousOperationKeys,
      operation,
      jobName,
    )
    setLastProcessMapValue(
      operationLastProcessMap,
      operation,
      Boolean(row.is_last_process),
    )

    if (operationMatchKey) {
      setUniqueJobMapValue(
        operationMatchMap,
        ambiguousOperationMatchKeys,
        operationMatchKey,
        jobName,
      )
      setLastProcessMapValue(
        operationMatchLastProcessMap,
        operationMatchKey,
        Boolean(row.is_last_process),
      )
    }
  }

  return {
    exactMap,
    exactLastProcessMap,
    exactOperationMatchMap,
    exactOperationMatchLastProcessMap,
    jobNames: Array.from(jobNameSet),
    jobOperations: finalizeSetMap(jobOperationsSet),
    lastProcessJobNames: Array.from(lastProcessJobNameSet),
    lastProcessJobOperations: finalizeSetMap(lastProcessJobOperationsSet),
    modelOperationLastProcessMap,
    modelOperationMap,
    modelOperationMatchLastProcessMap,
    modelOperationMatchMap,
    modelOperationTypeBLastProcessMap,
    modelOperationTypeBMap,
    modelOperationTypeBMatchLastProcessMap,
    modelOperationTypeBMatchMap,
    operationLastProcessMap,
    operationMap,
    operationMatchLastProcessMap,
    operationMatchMap,
  }
}

export type ProcessJobIndex = ReturnType<typeof buildProcessJobIndexUncached>

const processJobIndexCache = new WeakMap<
  ProcessStandardJobRow[],
  ProcessJobIndex
>()

export function buildProcessJobIndex(processRows: ProcessStandardJobRow[]): ProcessJobIndex {
  const cached = processJobIndexCache.get(processRows)
  if (cached) {
    return cached
  }

  const index = buildProcessJobIndexUncached(processRows)
  processJobIndexCache.set(processRows, index)
  return index
}

function buildProductionMatchContext({
  order,
  row,
}: {
  order: WorkshopOrder | null
  row: ProductionOrderItemRow
}) {
  const operation = normalizeText(row.operation)
  if (!operation) {
    return null
  }

  const model = normalizeText(row.product_model)
  const operationMatchKey = buildOperationMatchKey(operation)

  if (!model) {
    return {
      exactKey: null,
      exactOperationMatchKey: null,
      model: null,
      modelOperationKey: null,
      modelOperationMatchKey: null,
      operation,
      operationMatchKey,
    }
  }

  const length = order?.length_mm ?? row.length_mm

  return {
    exactKey: buildProcessJobKey(model, operation, order?.material_code, length),
    exactOperationMatchKey: buildProcessJobKey(
      model,
      operationMatchKey,
      order?.material_code,
      length,
    ),
    model,
    modelOperationKey: buildProcessJobKey(model, operation),
    modelOperationMatchKey: buildProcessJobKey(model, operationMatchKey),
    operation,
    operationMatchKey,
  }
}

function resolveJobNameFromContext(
  context: NonNullable<ReturnType<typeof buildProductionMatchContext>>,
  processJobIndex: ProcessJobIndex,
): string {
  const operationOnlyJobName
    = processJobIndex.operationMap.get(context.operation)
      || (context.operationMatchKey
        ? processJobIndex.operationMatchMap.get(context.operationMatchKey)
        : undefined)
      || UNMATCHED_JOB_NAME

  if (!context.model || !context.exactKey || !context.modelOperationKey) {
    return operationOnlyJobName
  }

  return (
    processJobIndex.exactMap.get(context.exactKey)
    || (context.exactOperationMatchKey
      ? processJobIndex.exactOperationMatchMap.get(context.exactOperationMatchKey)
      : undefined)
    || processJobIndex.modelOperationTypeBMap.get(context.modelOperationKey)
    || (context.modelOperationMatchKey
      ? processJobIndex.modelOperationTypeBMatchMap.get(context.modelOperationMatchKey)
      : undefined)
    || processJobIndex.modelOperationMap.get(context.modelOperationKey)
    || (context.modelOperationMatchKey
      ? processJobIndex.modelOperationMatchMap.get(context.modelOperationMatchKey)
      : undefined)
    || operationOnlyJobName
  )
}

function resolveLastProcessFromContext(
  context: NonNullable<ReturnType<typeof buildProductionMatchContext>>,
  processJobIndex: ProcessJobIndex,
): boolean {
  if (context.model && context.exactKey && context.modelOperationKey) {
    const exact = processJobIndex.exactLastProcessMap.get(context.exactKey)
    if (exact !== undefined)
      return exact === true

    if (context.exactOperationMatchKey) {
      const exactOp = processJobIndex.exactOperationMatchLastProcessMap.get(
        context.exactOperationMatchKey,
      )
      if (exactOp !== undefined)
        return exactOp === true
    }

    const typeB = processJobIndex.modelOperationTypeBLastProcessMap.get(
      context.modelOperationKey,
    )
    if (typeB !== undefined)
      return typeB === true

    const modelOp = processJobIndex.modelOperationLastProcessMap.get(
      context.modelOperationKey,
    )
    if (modelOp !== undefined)
      return modelOp === true

    if (context.modelOperationMatchKey) {
      const typeBMatch = processJobIndex.modelOperationTypeBMatchLastProcessMap.get(
        context.modelOperationMatchKey,
      )
      if (typeBMatch !== undefined)
        return typeBMatch === true

      const modelOpMatch = processJobIndex.modelOperationMatchLastProcessMap.get(
        context.modelOperationMatchKey,
      )
      if (modelOpMatch !== undefined)
        return modelOpMatch === true
    }
  }

  const operationOnly = processJobIndex.operationLastProcessMap.get(context.operation)
  if (operationOnly !== undefined)
    return operationOnly === true

  if (context.operationMatchKey) {
    const operationMatchOnly = processJobIndex.operationMatchLastProcessMap.get(
      context.operationMatchKey,
    )
    if (operationMatchOnly !== undefined)
      return operationMatchOnly === true
  }

  return false
}

/** 合并解析单条生产明细的工序岗位归属与末道工序判定，避免重复归一化与键构建 */
export function resolveProductionRowProcess({
  order,
  processJobIndex,
  row,
}: {
  order: WorkshopOrder | null
  processJobIndex: ProcessJobIndex
  row: ProductionOrderItemRow
}): { jobName: string, isLastProcess: boolean } {
  const context = buildProductionMatchContext({ order, row })
  if (!context) {
    return { jobName: UNMATCHED_JOB_NAME, isLastProcess: false }
  }

  return {
    jobName: resolveJobNameFromContext(context, processJobIndex),
    isLastProcess: resolveLastProcessFromContext(context, processJobIndex),
  }
}

export function resolveProductionJobName({
  order,
  processJobIndex,
  row,
}: {
  order: WorkshopOrder | null
  processJobIndex: ProcessJobIndex
  row: ProductionOrderItemRow
}) {
  const context = buildProductionMatchContext({ order, row })
  return context
    ? resolveJobNameFromContext(context, processJobIndex)
    : UNMATCHED_JOB_NAME
}

export function isLastProcessProductionRow({
  order,
  processJobIndex,
  row,
}: {
  order: WorkshopOrder | null
  processJobIndex: ProcessJobIndex
  row: ProductionOrderItemRow
}) {
  const context = buildProductionMatchContext({ order, row })
  return context
    ? resolveLastProcessFromContext(context, processJobIndex)
    : false
}

export function buildJobColumns({
  lastProcessJobNames,
  lastProcessJobOperations,
}: Pick<
  ReturnType<typeof buildProcessJobIndex>,
  'lastProcessJobNames' | 'lastProcessJobOperations'
>) {
  const jobColumns = lastProcessJobNames.map(jobName => ({
    key: jobName,
    title: jobName,
    operations: lastProcessJobOperations.get(jobName) ?? [],
  }))

  if (!jobColumns.some(column => column.key === PACKAGING_JOB_NAME)) {
    jobColumns.push({
      key: PACKAGING_JOB_NAME,
      title: PACKAGING_JOB_NAME,
      operations: [],
    })
  }

  return jobColumns
}
