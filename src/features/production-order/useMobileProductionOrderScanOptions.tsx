import type { ProjectNoData, ScanPageLocationState } from './mobileProductionOrderScanTypes'

import type { MobileBottomSelectOption } from '@/ui/mobile/MobileBottomSelectSheet'
import { useMemo } from 'react'
import {
  formatDisplayValue,

} from './mobileProductionOrderScanTypes'
import { useMachineEquipmentOptions } from './useMachineEquipmentOptions'
import { useSalesOrdersProjectNos } from './useProcessStandards'
import { useProductionOrderStandard } from './useProductionOrderStandard'

interface UseMobileProductionOrderScanOptionsParams {
  scannedProjectDataMap: Record<string, ProjectNoData>
  projectNo: string
  operation: string
  editingItem: ScanPageLocationState['editingItem']
  isAudited?: boolean
  machineEquipmentId: string | null | undefined
}

export function useMobileProductionOrderScanOptions({
  scannedProjectDataMap,
  projectNo,
  operation,
  editingItem,
  isAudited,
  machineEquipmentId,
}: UseMobileProductionOrderScanOptionsParams) {
  const { data: projectNos } = useSalesOrdersProjectNos()
  const { data: machineOptions } = useMachineEquipmentOptions()

  const projectInfoMap = useMemo(() => {
    const map = new Map<string, ProjectNoData>(Object.entries(scannedProjectDataMap))

    for (const item of projectNos ?? [])
      map.set(item.project_no, item)

    if (editingItem && !map.has(editingItem.project_no))
      map.set(editingItem.project_no, editingItem)

    return map
  }, [projectNos, scannedProjectDataMap, editingItem])

  const selected = projectInfoMap.get(projectNo)
  const { operationMatch, resolvedProject, times, notice, loading } = useProductionOrderStandard({
    projectNo,
    project: selected,
    operation,
    original: editingItem,
    isAudited,
  })
  const currentProject = resolvedProject
    ? { ...resolvedProject, project_no: projectNo }
    : selected
  const currentProductModel = currentProject?.product_model || ''
  const operationRecords = operationMatch?.records

  const projectOptions = useMemo<MobileBottomSelectOption[]>(() => {
    return Array.from(projectInfoMap.values()).map(item => ({
      value: item.project_no,
      label: item.project_no,
      keywords: [
        item.project_no,
        item.product_model || '',
        item.length_mm || '',
        item.customer_model || '',
      ].join(' '),
      description: (
        <div className="grid grid-cols-3 gap-2">
          <span className="truncate">
            型号: {formatDisplayValue(item.product_model)}
          </span>
          <span className="truncate">
            长度: {formatDisplayValue(item.length_mm)}
          </span>
          <span className="truncate">
            客户型号: {formatDisplayValue(item.customer_model)}
          </span>
        </div>
      ),
    }))
  }, [projectInfoMap])

  const operationOptions = useMemo<MobileBottomSelectOption[]>(() => {
    return (operationRecords ?? []).map(item => ({
      value: item.operation,
      label: item.operation,
      keywords: [
        item.operation,
        item.record_type || '',
        item.part_no || '',
      ].join(' '),
    }))
  }, [operationRecords])

  const machineSelectOptions = useMemo<MobileBottomSelectOption[]>(() => {
    return [
      {
        value: '__none__',
        label: '无',
        keywords: '无 none',
        description: '不指定机器编号',
      },
      ...((machineOptions || []).map(item => ({
        value: item.id,
        label: item.unified_device_no,
        keywords: [
          item.unified_device_no,
          item.operation,
          item.machine_name,
        ].join(' '),
        description: `${item.operation} / ${item.machine_name}`,
      })) as MobileBottomSelectOption[]),
    ]
  }, [machineOptions])

  const currentMachineLabel = useMemo(() => {
    if (machineEquipmentId === undefined) {
      return '请选择机器编号'
    }

    if (machineEquipmentId === null) {
      return '无'
    }

    return (
      machineOptions?.find(item => item.id === machineEquipmentId)
        ?.unified_device_no || '请选择机器编号'
    )
  }, [machineEquipmentId, machineOptions])

  return {
    projectNos,
    currentProject,
    currentProductModel,
    operationMatch,
    times,
    notice,
    loading,
    projectOptions,
    operationOptions,
    machineSelectOptions,
    currentMachineLabel,
  }
}
