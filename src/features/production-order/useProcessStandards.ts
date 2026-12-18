import type { ProcessStandardMatchLevel } from '@/services/apiProcessStandards'

import { useQuery } from '@tanstack/react-query'
import { queryConfig } from '@/config/queryClient'
import {
  getModels,
  getOperationsByModel,
  getSalesOrderByProjectNo,
  getStandardSeconds,
} from '@/services/apiProcessStandards'

export {
  SALES_ORDER_PROJECT_NOS_KEY,
  useSalesOrdersProjectNos,
} from './useSalesOrdersProjectNos'

const PROCESS_STANDARDS_KEY = 'process-standards' as const

export type { ProcessStandardMatchLevel }

interface ProcessStandardMatchInput {
  model?: string
  length?: number | null
  partNo?: string | null
}

export function useOperationsByModel({
  model,
  length,
  partNo,
}: ProcessStandardMatchInput) {
  return useQuery({
    queryKey: [PROCESS_STANDARDS_KEY, 'operations', model, length ?? null, partNo ?? null],
    queryFn: ({ signal }) =>
      getOperationsByModel({ model: model!, length, partNo, signal }),
    enabled: !!model,
    ...queryConfig.detail,
    throwOnError: false,
  })
}

export function useStandardSeconds(
  model: string | undefined,
  operation: string | undefined,
  options?: Omit<ProcessStandardMatchInput, 'model'>,
) {
  return useQuery({
    queryKey: [
      PROCESS_STANDARDS_KEY,
      'standard-seconds',
      model,
      operation,
      options?.length ?? null,
      options?.partNo ?? null,
    ],
    queryFn: ({ signal }) =>
      getStandardSeconds({
        model: model!,
        operation: operation!,
        length: options?.length,
        partNo: options?.partNo,
        signal,
      }),
    enabled: !!model && !!operation,
    ...queryConfig.detail,
  })
}

export function useModels() {
  return useQuery({
    queryKey: [PROCESS_STANDARDS_KEY, 'models'],
    queryFn: ({ signal }) => getModels(signal),
    ...queryConfig.static,
  })
}

export function useSalesOrderByProjectNo(projectNo: string | undefined) {
  return useQuery({
    queryKey: [PROCESS_STANDARDS_KEY, 'sales-order', projectNo],
    queryFn: ({ signal }) => getSalesOrderByProjectNo(projectNo!, signal),
    enabled: !!projectNo,
    ...queryConfig.detail,
    throwOnError: false,
  })
}
