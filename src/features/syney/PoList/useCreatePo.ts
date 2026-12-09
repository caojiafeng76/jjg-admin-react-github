import { useMutationWithInvalidation } from '@/hooks/useMutationWithInvalidation'
import { importSyneyPurchaseOrder } from '@/services/apiSyneyPurchaseOrder'
import { SYNEY_PO_MUTATION_INVALIDATE_KEYS } from '../queryKeys'

export function useCreatePo() {
  const { mutateAsync: createPo, isPending: isCreating }
    = useMutationWithInvalidation({
      mutationFn: importSyneyPurchaseOrder,
      invalidateQueries: [...SYNEY_PO_MUTATION_INVALIDATE_KEYS],
    })

  return { createPo, isCreating }
}
