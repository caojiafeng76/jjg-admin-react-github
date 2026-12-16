import { useQuery } from '@tanstack/react-query'
import { queryConfig } from '@/config/queryClient'
import { useMutationWithInvalidation } from '@/hooks/useMutationWithInvalidation'
import { confirmBom, getAllBomHistory, getBomDetail, getBomHistory, revokeBom } from '@/services/apiJintanBom'
import { jintanKeys } from '../queryKeys'

const invalidateQueries = [jintanKeys.partsStockOut.all, jintanKeys.partsInventory.all, jintanKeys.monthlyReport.all]
export function useConfirmBom() {
  return useMutationWithInvalidation({ mutationFn: confirmBom, invalidateQueries })
}
export function useRevokeBom() {
  return useMutationWithInvalidation({ mutationFn: revokeBom, invalidateQueries })
}
export function useBomHistory(offset: number, enabled: boolean, all = false) {
  return useQuery({ ...queryConfig.list, queryKey: [...jintanKeys.partsStockOut.all, 'batches', all ? 'all' : offset], enabled, queryFn: ({ signal }) => all ? getAllBomHistory(signal) : getBomHistory(offset, signal), throwOnError: false })
}
export function useBomDetail(id: string) {
  return useQuery({ ...queryConfig.list, queryKey: [...jintanKeys.partsStockOut.all, 'batch', id], enabled: !!id, queryFn: ({ signal }) => getBomDetail(id, signal), throwOnError: false })
}
