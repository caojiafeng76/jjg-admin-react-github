import type { OrderStatusDashboardItem } from '@/services/apiOrderStatusDashboard'
import { useQueryClient } from '@tanstack/react-query'
import { App } from 'antd'
import { useCallback, useRef } from 'react'
import { formatWorkshopMiscMaterialLabel } from '@/features/workshop-misc-materials/display'
import { workshopMiscMaterialsKeys } from '@/features/workshop-misc-materials/queryKeys'
import { useMutationWithInvalidation } from '@/hooks/useMutationWithInvalidation'
import { convertWorkshopOrderStock } from '@/services/apiWorkshopOrderStock'
import { getUserErrorMessage } from '@/utils/errorHandler'
import { feedbackText } from '@/utils/feedbackText'
import { ORDER_STATUS_DASHBOARD_KEY } from './queryKeys'

export function useOrderStockConversion() {
  const { modal, message } = App.useApp()
  const queryClient = useQueryClient()
  const confirmingRef = useRef(false)
  const { mutateAsync } = useMutationWithInvalidation({
    mutationFn: convertWorkshopOrderStock,
    mutationOptions: { retry: false },
    invalidateQueries: [
      [ORDER_STATUS_DASHBOARD_KEY],
      workshopMiscMaterialsKeys.data.all,
      workshopMiscMaterialsKeys.categories.all,
      workshopMiscMaterialsKeys.stockIn.all,
      workshopMiscMaterialsKeys.inventory.all,
      workshopMiscMaterialsKeys.monthlyReport.all,
    ],
  })

  return useCallback((record: OrderStatusDashboardItem) => {
    if (confirmingRef.current)
      return
    confirmingRef.current = true
    const quantity = record.inventoryQuantity.toLocaleString('zh-CN')
    const material = formatWorkshopMiscMaterialLabel({
      model: record.product_model?.trim() ?? '',
      customer_model: record.customer_model?.trim(),
      specification: record.length_mm?.toString(),
      category: '成品',
    })
    const confirmation = modal.confirm({
      title: '确认转为库存料',
      content: (
        <div className="space-y-2 wrap-anywhere">
          <p>
            项目 <strong>{record.project_no}</strong> 的全部库存
            <strong className="mx-1 tabular-nums">{quantity} 支</strong>
            将转入车间杂项成品库存。
          </p>
          <p>{material}</p>
          <p className="text-text-secondary">缺少材料资料时会自动建档。转入后项目库存归零，不影响订单进度。</p>
        </div>
      ),
      okText: '确认转入',
      okButtonProps: { danger: true },
      cancelText: '取消',
      afterClose: () => { confirmingRef.current = false },
      onOk: async () => {
        confirmation.update({ keyboard: false, cancelButtonProps: { disabled: true } })
        try {
          await mutateAsync(record)
          message.success(feedbackText.created(`项目 ${record.project_no} 的成品入库记录（${quantity} 支）`))
        }
        catch (error) {
          message.error(getUserErrorMessage(error, feedbackText.failed('转为库存料', '项目库存')))
          void queryClient.invalidateQueries({ queryKey: [ORDER_STATUS_DASHBOARD_KEY] })
        }
      },
    })
  }, [message, modal, mutateAsync, queryClient])
}
