import { useMutationWithInvalidation } from '@/hooks/useMutationWithInvalidation'
import { updatePos as updatePosApi } from '@/services/apiSyneyPos'
import { SYNEY_PO_MUTATION_INVALIDATE_KEYS } from '../queryKeys'

export function useUpdatePos() {
  const { mutateAsync: updatePos, isPending: isUpdating } = useMutationWithInvalidation({
    mutationFn: updatePosApi,
    invalidateQueries: [...SYNEY_PO_MUTATION_INVALIDATE_KEYS],
  })

  return { updatePos, isUpdating }
}
