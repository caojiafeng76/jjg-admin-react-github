import type { OrderItem } from './productionOrderFormTypes'
import type { useProductionOrder } from './useProductionOrders'
import type { ProductionOrder } from '@/services/apiProductionOrders'
import { App } from 'antd'
import { useRef } from 'react'
import { useMutationWithInvalidation } from '@/hooks/useMutationWithInvalidation'
import { saveProductionOrder } from '@/services/apiProductionOrderSave'
import { getUserErrorMessage } from '@/utils/errorHandler'
import { feedbackText } from '@/utils/feedbackText'
import { isAuditedRecord } from './productionOrderPageUtils'

const ITEM_KEYS = [
  'project_no',
  'product_model',
  'length_mm',
  'customer_model',
  'data_category',
  'operation',
  'standard_seconds',
  'theoretical_seconds',
  'machine_equipment_id',
  'incoming_qualified_quantity',
  'qualified_quantity',
  'defect_reason_1',
  'defect_quantity_1',
  'defect_reason_2',
  'defect_quantity_2',
  'outsource_defect_quantity',
  'outsource_defect_reason',
  'outsource_unit',
  'setup_defect_quantity',
  'setup_responsible',
  'remark',
] as const satisfies readonly (keyof OrderItem)[]

export function useProductionOrderSubmit({
  detailData,
  editingRecord,
  fixedEmployeeId,
  isEdit,
  isEmployeeView,
  resetFormState,
}: {
  detailData: ReturnType<typeof useProductionOrder>['data']
  editingRecord: ProductionOrder | null
  fixedEmployeeId?: string
  isEdit: boolean
  isEmployeeView: boolean
  resetFormState: () => void
}) {
  const { message } = App.useApp()
  const submittingRef = useRef(false)
  const save = useMutationWithInvalidation({
    mutationFn: saveProductionOrder,
    invalidateQueries: [
      ['production-orders'],
      ['production-order-items'],
      ['production-orders-today-check'],
      ['machine-runtime-detail'],
      ['machine-runtime-summary'],
      ['production-daily-report'],
      ['order-status-dashboard'],
      ['production-scheduling'],
    ],
  })
  return async ({ order, items }: { order: Partial<ProductionOrder>, items: OrderItem[] }) => {
    if (submittingRef.current)
      return
    submittingRef.current = true
    try {
      if (isEmployeeView && isAuditedRecord(detailData || editingRecord || undefined))
        throw new Error('已审核工单员工无法编辑')
      if (isEdit && (!detailData?.updated_at || detailData.id !== editingRecord?.id))
        throw new Error('工单尚未加载完成，请刷新后重试')
      const original = new Map((isEdit ? detailData?.items ?? [] : []).map(item => [item.id, item]))
      const changes = items.filter((item) => {
        if (!item.id)
          return true
        const previous = original.get(item.id)
        if (!previous)
          throw new Error('明细已变化，请刷新后重试')
        original.delete(item.id)
        return ITEM_KEYS.some(key => (previous[key] ?? null) !== (item[key] ?? null))
      })
      await save.mutateAsync({
        id: isEdit ? editingRecord!.id : null,
        version: isEdit ? detailData!.updated_at : null,
        order: { ...order, employee_id: order.employee_id ?? fixedEmployeeId },
        items: changes,
        removed: [...original.keys()],
      })
      message.success(isEdit ? feedbackText.updated('工单') : feedbackText.created('工单'))
      resetFormState()
    }
    catch (error) {
      message.error(getUserErrorMessage(error, feedbackText.failed('保存', '工单')))
    }
    finally {
      submittingRef.current = false
    }
  }
}
