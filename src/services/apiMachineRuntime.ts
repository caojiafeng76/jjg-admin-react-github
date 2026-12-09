import { handleApiError } from '@/utils/errorHandler'
import supabase from './supabase'

export interface MachineRuntimeFilters {
  dateFrom?: string
  dateTo?: string
  unifiedDeviceNo?: string
  deviceOperation?: string
  machineName?: string
  machineEquipmentId?: string
  page?: number
  pageSize?: number
}

export interface MachineRuntimeItem {
  id: string
  order_id: string
  project_no: string
  product_model: string | null
  customer_model: string | null
  length_mm: number | null
  operation: string
  incoming_qualified_quantity: number
  theoretical_seconds: number
  machine_equipment_id: string | null
  runtime_seconds: number
  order_date: string | null
  employee_id: string | null
  operator_name: string | null
  unified_device_no: string | null
  device_operation: string | null
  machine_name: string | null
}

export interface MachineRuntimeSummaryItem {
  machine_equipment_id: string
  unified_device_no: string
  device_operation: string
  machine_name: string
  total_runtime_seconds: number
}

export async function getMachineRuntimeItems({
  dateFrom,
  dateTo,
  unifiedDeviceNo,
  deviceOperation,
  machineName,
  machineEquipmentId,
  page = 1,
  pageSize = 50,
  signal,
}: MachineRuntimeFilters & {
  signal?: AbortSignal
}): Promise<{
  items: MachineRuntimeItem[]
  total: number
}> {
  let query = supabase.rpc('get_machine_runtime_items_page', {
    p_date_from: dateFrom || undefined,
    p_date_to: dateTo || undefined,
    p_unified_device_no: unifiedDeviceNo || undefined,
    p_device_operation: deviceOperation || undefined,
    p_machine_name: machineName || undefined,
    p_machine_equipment_id: machineEquipmentId || undefined,
    p_page: page,
    p_page_size: pageSize,
  })

  if (signal) {
    query = query.abortSignal(signal)
  }

  const { data, error } = await query

  if (error) {
    throw handleApiError(error, '获取设备运行明细失败')
  }

  const rows = (data || []) as Array<
    MachineRuntimeItem & { total_count?: number | string | null }
  >
  const total = Number(rows[0]?.total_count || 0)

  return {
    items: rows.map(
      ({ total_count: _totalCount, ...item }) =>
        ({
          ...item,
          length_mm:
            item.length_mm === null ? null : Number(item.length_mm),
          incoming_qualified_quantity: Number(
            item.incoming_qualified_quantity || 0,
          ),
          theoretical_seconds: Number(item.theoretical_seconds || 0),
          runtime_seconds: Number(item.runtime_seconds || 0),
        }) satisfies MachineRuntimeItem,
    ),
    total,
  }
}

export async function getMachineRuntimeSummary(
  filters: Omit<
    MachineRuntimeFilters,
    'page' | 'pageSize' | 'machineEquipmentId'
  >,
  signal?: AbortSignal,
): Promise<MachineRuntimeSummaryItem[]> {
  let query = supabase.rpc('get_machine_runtime_summary', {
    p_date_from: filters.dateFrom || undefined,
    p_date_to: filters.dateTo || undefined,
    p_unified_device_no: filters.unifiedDeviceNo || undefined,
    p_device_operation: filters.deviceOperation || undefined,
    p_machine_name: filters.machineName || undefined,
  })

  if (signal) {
    query = query.abortSignal(signal)
  }

  const { data, error } = await query

  if (error) {
    throw handleApiError(error, '获取设备运行汇总失败')
  }

  return (data || []).map(row => ({
    machine_equipment_id: row.machine_equipment_id,
    unified_device_no: row.unified_device_no || '',
    device_operation: row.device_operation || '',
    machine_name: row.machine_name || '',
    total_runtime_seconds: Number(row.total_runtime_seconds || 0),
  }))
}
