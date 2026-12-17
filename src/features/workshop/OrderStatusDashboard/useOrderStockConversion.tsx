import type { OrderStatusDashboardItem } from '@/services/apiOrderStatusDashboard'
import type { StockStage } from '@/services/apiWorkshopOrderStock'
import { useQueryClient } from '@tanstack/react-query'
import { App, Input, Radio } from 'antd'
import { useCallback, useRef } from 'react'
import { formatWorkshopMiscMaterialLabel } from '@/features/workshop-misc-materials/display'
import { workshopMiscMaterialsKeys } from '@/features/workshop-misc-materials/queryKeys'
import { useMutationWithInvalidation } from '@/hooks/useMutationWithInvalidation'
import { convertWorkshopOrderStock, stockStages } from '@/services/apiWorkshopOrderStock'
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
    })
    const selection: { stage: StockStage, stockColor: string } = {
      stage: '半成品',
      stockColor: record.color_name?.trim() ?? '',
    }
    const confirmation = modal.confirm({
      title: '确认转为库存料',
      width: 480,
      content: (
        <div className="space-y-2 wrap-anywhere">
          <p>
            项目 <strong>{record.project_no}</strong> 的全部库存
            <strong className="mx-1 tabular-nums">{quantity} 支</strong>
            将转入车间杂项库存。
          </p>
          <p>{material}</p>
          <Radio.Group
            aria-label="库存类型"
            options={[...stockStages]}
            defaultValue={selection.stage}
            onChange={(event) => { selection.stage = event.target.value }}
          />
          <label className="block">
            <span className="mb-1 block">颜色</span>
            <Input
              aria-label="颜色"
              allowClear
              placeholder="留空按无颜色入库"
              defaultValue={selection.stockColor}
              onChange={(event) => { selection.stockColor = event.target.value }}
            />
          </label>
          <p className="text-text-secondary">不同颜色分开计库存，修改颜色不影响原订单。</p>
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
          const conversion = { ...record, ...selection }
          await mutateAsync(conversion)
          message.success(feedbackText.created(`项目 ${record.project_no} 的${conversion.stage}入库记录（${quantity} 支）`))
        }
        catch (error) {
          message.error(getUserErrorMessage(error, feedbackText.failed('转为库存料', '项目库存')))
          void queryClient.invalidateQueries({ queryKey: [ORDER_STATUS_DASHBOARD_KEY] })
        }
      },
    })
  }, [message, modal, mutateAsync, queryClient])
}
