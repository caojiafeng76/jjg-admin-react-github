import type { ProjectNoData } from './mobileProductionOrderScanTypes'
import type { OrderItem } from './productionOrderFormTypes'
import { useOperationsByModel, useSalesOrderByProjectNo } from './useProcessStandards'

type Project = Omit<ProjectNoData, 'project_no'>
type SavedItem = Pick<OrderItem, 'project_no' | 'operation' | 'standard_seconds' | 'theoretical_seconds'>

interface StandardInput {
  projectNo?: string
  project?: Project
  operation?: string
  original?: SavedItem
  isAudited?: boolean
}

export function useProductionOrderStandard({
  projectNo,
  project,
  operation,
  original,
  isAudited,
}: StandardInput) {
  // 明细快照没有料号。只有销售订单信息已确认后才能按型号回退到 B 类。
  const needsDetail = Boolean(projectNo) && (!project?.material_code?.trim() || !project.product_model || !project.length_mm)
  const detail = useSalesOrderByProjectNo(needsDetail ? projectNo : undefined)
  const resolvedProject = needsDetail ? detail.data : project
  const operations = useOperationsByModel({
    model: resolvedProject?.product_model || undefined,
    length: resolvedProject?.length_mm,
    partNo: resolvedProject?.material_code,
  })
  const failed = (needsDetail && detail.isError) || operations.isError
  const loading = Boolean((needsDetail && (detail.isPending || detail.isFetching))
    || (resolvedProject?.product_model && (operations.isPending || operations.isFetching)))
  const operationMatch = !failed && resolvedProject?.product_model ? operations.data : undefined
  const matches = operationMatch?.records.filter(row => row.operation === operation) ?? []
  const candidate = matches.length === 1 && !loading ? matches[0] : undefined
  const matched = candidate && Number.isFinite(candidate.standard_seconds) && candidate.standard_seconds >= 0
    ? candidate
    : undefined
  const saved = original && original.project_no === projectNo && original.operation === operation
    ? original
    : undefined
  const canFill = saved?.standard_seconds === 0 && isAudited === false
  const autoFill = canFill && matched && matched.standard_seconds > 0
  let times
  if (matched && (!saved || autoFill)) {
    times = {
      standard_seconds: matched.standard_seconds,
      theoretical_seconds: saved?.theoretical_seconds || matched.theoretical_seconds || 0,
    }
  }
  else if (saved) {
    times = { standard_seconds: saved.standard_seconds, theoretical_seconds: saved.theoretical_seconds ?? 0 }
  }

  let notice: string | undefined
  if (projectNo && failed)
    notice = '工序标准查询失败，请重新打开后重试'
  else if (projectNo && loading)
    notice = '正在匹配工序标准'
  else if (operation && !matched)
    notice = saved ? '未匹配到唯一标准，保留原工时' : '未匹配到唯一标准，请重新选择工序'
  else if (projectNo && !operationMatch?.records.length)
    notice = '当前项目暂无可匹配的工序'
  else if (autoFill)
    notice = '已带入当前工序标准，保存后生效'

  return { resolvedProject, operationMatch, times, notice, loading }
}
