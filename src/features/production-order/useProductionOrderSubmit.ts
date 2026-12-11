import type {
  useProductionOrder,
} from './useProductionOrders'
import type {
  ProductionOrderDataCategory,
  ProductionOrderItem,
  ProductionOrderItemInsert,
} from '@/services/apiProductionOrderItems'
import type { ProductionOrder } from '@/services/apiProductionOrders'
import { useQueryClient } from '@tanstack/react-query'
import { App } from 'antd'
import { useCallback } from 'react'
import {
  checkEmployeeOrderExistsOnDate,
} from '@/services/apiProductionOrders'
import { isAuditedRecord } from './productionOrderPageUtils'
import {
  useAddProductionOrderItems,
  useDeleteProductionOrderItems,
  useUpdateProductionOrderItem,
} from './useProductionOrderItems'
import {
  useCreateProductionOrder,
  useUpdateProductionOrder,
} from './useProductionOrders'

interface EditableProductionOrderItemValues {
  project_no: string
  product_model: string | null
  length_mm: number | null
  customer_model: string | null
  data_category: ProductionOrderDataCategory
  operation: string
  standard_seconds: number
  incoming_qualified_quantity: number
  qualified_quantity: number
  defect_reason_1: string | null
  defect_quantity_1: number
  defect_reason_2: string | null
  defect_quantity_2: number
  outsource_defect_quantity: number
  outsource_defect_reason: string | null
  outsource_unit: string | null
  setup_defect_quantity: number
  setup_responsible: string | null
}

function hasProductionOrderItemChanged(
  existing: ProductionOrderItem,
  next: EditableProductionOrderItemValues,
): boolean {
  return (
    existing.project_no !== next.project_no
    || (existing.product_model ?? null) !== (next.product_model ?? null)
    || (existing.length_mm ?? null) !== (next.length_mm ?? null)
    || (existing.customer_model ?? null) !== (next.customer_model ?? null)
    || (existing.data_category || 'A') !== (next.data_category || 'A')
    || existing.operation !== next.operation
    || Number(existing.standard_seconds ?? 0) !== Number(next.standard_seconds ?? 0)
    || Number(existing.incoming_qualified_quantity ?? 0)
    !== Number(next.incoming_qualified_quantity ?? 0)
    || Number(existing.qualified_quantity ?? 0) !== Number(next.qualified_quantity ?? 0)
    || (existing.defect_reason_1 ?? null) !== (next.defect_reason_1 ?? null)
    || Number(existing.defect_quantity_1 ?? 0) !== Number(next.defect_quantity_1 ?? 0)
    || (existing.defect_reason_2 ?? null) !== (next.defect_reason_2 ?? null)
    || Number(existing.defect_quantity_2 ?? 0) !== Number(next.defect_quantity_2 ?? 0)
    || Number(existing.outsource_defect_quantity ?? 0)
    !== Number(next.outsource_defect_quantity ?? 0)
    || (existing.outsource_defect_reason ?? null) !== (next.outsource_defect_reason ?? null)
    || (existing.outsource_unit ?? null) !== (next.outsource_unit ?? null)
    || Number(existing.setup_defect_quantity ?? 0)
    !== Number(next.setup_defect_quantity ?? 0)
    || (existing.setup_responsible ?? null) !== (next.setup_responsible ?? null)
  )
}

async function syncOrderItemsBatch({
  items,
  existingItemsMap,
  orderId,
  addItems,
  updateItem,
}: {
  items: {
    id?: string
    project_no: string
    product_model: string | null
    length_mm: number | null
    customer_model: string | null
    data_category?: ProductionOrderDataCategory
    operation: string
    standard_seconds: number
    incoming_qualified_quantity: number
    qualified_quantity: number
    defect_reason_1: string | null
    defect_quantity_1: number
    defect_reason_2: string | null
    defect_quantity_2: number
    outsource_defect_quantity: number
    outsource_defect_reason: string | null
    outsource_unit: string | null
    setup_defect_quantity: number
    setup_responsible: string | null
  }[]
  existingItemsMap?: Map<string, ProductionOrderItem>
  orderId: string
  addItems: (items: ProductionOrderItemInsert[]) => Promise<unknown>
  updateItem: (params: {
    id: string
    values: Partial<ProductionOrderItem>
  }) => Promise<unknown>
}) {
  const updateTasks: Promise<unknown>[] = []
  const newItemPayloads: ProductionOrderItemInsert[] = []

  for (const item of items) {
    if (item.id) {
      const nextValues: EditableProductionOrderItemValues = {
        project_no: item.project_no,
        product_model: item.product_model,
        length_mm: item.length_mm,
        customer_model: item.customer_model,
        data_category: item.data_category || 'A',
        operation: item.operation,
        standard_seconds: item.standard_seconds,
        incoming_qualified_quantity: item.incoming_qualified_quantity,
        qualified_quantity: item.qualified_quantity,
        defect_reason_1: item.defect_reason_1,
        defect_quantity_1: item.defect_quantity_1,
        defect_reason_2: item.defect_reason_2,
        defect_quantity_2: item.defect_quantity_2,
        outsource_defect_quantity: item.outsource_defect_quantity,
        outsource_defect_reason: item.outsource_defect_reason,
        outsource_unit: item.outsource_unit,
        setup_defect_quantity: item.setup_defect_quantity,
        setup_responsible: item.setup_responsible,
      }
      const existing = existingItemsMap?.get(item.id)

      if (!existing || hasProductionOrderItemChanged(existing, nextValues)) {
        updateTasks.push(
          updateItem({
            id: item.id,
            values: nextValues,
          }),
        )
      }
      continue
    }

    newItemPayloads.push({
      ...item,
      data_category: item.data_category || 'A',
      order_id: orderId,
    })
  }

  if (updateTasks.length > 0) {
    await Promise.all(updateTasks)
  }

  if (newItemPayloads.length > 0) {
    await addItems(newItemPayloads)
  }
}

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
  const queryClient = useQueryClient()
  const createMutation = useCreateProductionOrder({ skipInvalidation: true })
  const updateMutation = useUpdateProductionOrder({ skipInvalidation: true })
  const addItemsMutation = useAddProductionOrderItems({ skipInvalidation: true })
  const updateItemMutation = useUpdateProductionOrderItem({
    skipInvalidation: true,
  })
  const deleteItemMutation = useDeleteProductionOrderItems({
    skipInvalidation: true,
  })

  const handleFinish = useCallback(
    async (values: {
      order: Partial<ProductionOrder>
      items: {
        id?: string
        project_no: string
        product_model: string | null
        length_mm: number | null
        customer_model: string | null
        data_category?: ProductionOrderDataCategory
        operation: string
        standard_seconds: number
        incoming_qualified_quantity: number
        qualified_quantity: number
        defect_reason_1: string | null
        defect_quantity_1: number
        defect_reason_2: string | null
        defect_quantity_2: number
        outsource_defect_quantity: number
        outsource_defect_reason: string | null
        outsource_unit: string | null
        setup_defect_quantity: number
        setup_responsible: string | null
      }[]
    }) => {
      let hasPersistedMutation = false
      let createdOrder = false

      try {
        let orderId: string

        if (
          isEmployeeView
          && isAuditedRecord(detailData || editingRecord || undefined)
        ) {
          message.warning('已审核工单员工无法编辑')
          return
        }

        if (isEdit && editingRecord) {
          await updateMutation.mutateAsync({
            id: editingRecord.id,
            values: values.order,
          })
          hasPersistedMutation = true
          orderId = editingRecord.id

          const existingItems = detailData?.items || []
          const existingItemsMap = new Map(
            existingItems.map(item => [item.id, item]),
          )
          const currentItems = values.items
          const currentItemIds = new Set(
            currentItems
              .map(item => item.id)
              .filter((id): id is string => Boolean(id)),
          )
          const deletedIds = existingItems
            .filter(item => !currentItemIds.has(item.id))
            .map(item => item.id)

          if (deletedIds.length > 0) {
            await deleteItemMutation.mutateAsync(deletedIds)
          }

          await syncOrderItemsBatch({
            items: currentItems,
            existingItemsMap,
            orderId,
            addItems: addItemsMutation.mutateAsync,
            updateItem: updateItemMutation.mutateAsync,
          })
          message.success('工单更新成功')
        }
        else {
          if (isEmployeeView) {
            const orderDate = values.order.order_date as string
            const employeeId
              = (values.order.employee_id as string) || fixedEmployeeId
            if (employeeId && orderDate) {
              const exists = await checkEmployeeOrderExistsOnDate(
                employeeId,
                orderDate,
              )
              if (exists) {
                message.error('该员工当天已有工单，同一天只能创建一张工单')
                return
              }
            }
          }

          const newOrder = await createMutation.mutateAsync(
            values.order as Parameters<typeof createMutation.mutateAsync>[0],
          )
          hasPersistedMutation = true
          createdOrder = true
          orderId = newOrder.id

          if (values.items.length > 0) {
            await syncOrderItemsBatch({
              items: values.items,
              orderId,
              addItems: addItemsMutation.mutateAsync,
              updateItem: updateItemMutation.mutateAsync,
            })
          }

          message.success('工单创建成功')
        }

        resetFormState()
      }
      catch (error) {
        if (error instanceof Error) {
          message.error(error.message)
        }
        else {
          message.error('操作失败，请稍后重试')
        }
      }
      finally {
        if (hasPersistedMutation) {
          const invalidations = [
            queryClient.invalidateQueries({ queryKey: ['production-orders'] }),
            queryClient.invalidateQueries({
              queryKey: ['production-order-items'],
            }),
          ]
          if (createdOrder) {
            invalidations.push(
              queryClient.invalidateQueries({
                queryKey: ['production-orders-today-check'],
              }),
            )
          }
          await Promise.all(invalidations)
        }
      }
    },
    [
      createMutation,
      fixedEmployeeId,
      isEdit,
      editingRecord,
      isEmployeeView,
      message,
      queryClient,
      resetFormState,
      updateMutation,
      addItemsMutation,
      updateItemMutation,
      deleteItemMutation,
      detailData,
    ],
  )
  return handleFinish
}
