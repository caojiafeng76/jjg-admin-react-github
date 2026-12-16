import type { WorkshopMiscMaterialsInventory } from '@/services/apiWorkshopMiscMaterialsInventory'
import { useQueryClient } from '@tanstack/react-query'
import { Alert, App, Button, Form, InputNumber, Modal, Select } from 'antd'
import { useRef } from 'react'
import FormErrorAlert from '@/ui/FormErrorAlert'
import { getUserErrorMessage } from '@/utils/errorHandler'
import { feedbackText } from '@/utils/feedbackText'
import { formatQuantity, formatWorkshopMiscMaterialLabel } from '../display'
import { workshopMiscMaterialsKeys } from '../queryKeys'
import { useAssignWorkshopStockToOrder, useWorkshopStockTargets } from './useWorkshopMiscMaterialsInventory'

interface AssignmentValues {
  orderId: string
  quantity: number
}

interface StockAssignmentModalProps {
  inventory: WorkshopMiscMaterialsInventory
  onCancel: () => void
  onSuccess: () => void
}

export default function StockAssignmentModal({ inventory, onCancel, onSuccess }: StockAssignmentModalProps) {
  const { modal, message } = App.useApp()
  const [form] = Form.useForm<AssignmentValues>()
  const quantity = Form.useWatch('quantity', form)
  const queryClient = useQueryClient()
  const { data: targets = [], error, isFetching } = useWorkshopStockTargets(inventory)
  const assignment = useAssignWorkshopStockToOrder()
  const confirmingRef = useRef(false)
  const available = inventory.finished_quantity
  const material = formatWorkshopMiscMaterialLabel(inventory)
  const options = targets.map(target => ({
    value: target.id,
    label: [target.projectNo, target.customer, target.deliveryDate].filter(Boolean).join(' · '),
  }))
  const disabled = isFetching || !!error || !targets.length || assignment.isPending

  function refreshInventory() {
    onCancel()
    void queryClient.invalidateQueries({ queryKey: workshopMiscMaterialsKeys.inventory.all })
  }

  function handleFinish(values: AssignmentValues) {
    if (disabled || confirmingRef.current)
      return
    const target = targets.find(item => item.id === values.orderId)
    if (!target) {
      form.setFields([{ name: 'orderId', errors: ['请重新选择目标项目号'] }])
      return
    }
    confirmingRef.current = true
    const amount = formatQuantity(values.quantity)
    const confirmation = modal.confirm({
      title: '确认调整到项目号',
      content: (
        <div className="space-y-2 wrap-anywhere">
          <p>{material}</p>
          <p>
            成品出库 <strong>{amount} 支</strong>，调入项目 <strong>{target.projectNo}</strong>。
            调整后杂项成品剩余 {formatQuantity(available - values.quantity)} 支。
          </p>
        </div>
      ),
      okText: '确认调整',
      cancelText: '取消',
      okButtonProps: { danger: true },
      afterClose: () => { confirmingRef.current = false },
      onOk: async () => {
        confirmation.update({ keyboard: false, cancelButtonProps: { disabled: true } })
        try {
          await assignment.mutateAsync({ inventory, target, quantity: values.quantity })
        }
        catch {
          // 在原表单中显示错误，保留用户填写的数量和项目。
          return
        }
        message.success(feedbackText.created(`项目 ${target.projectNo} 的成品出库记录（${amount} 支）`))
        onSuccess()
      },
    })
  }

  return (
    <Modal
      open
      destroyOnHidden
      title="调整到项目号"
      okText="核对调整"
      cancelText="取消"
      okButtonProps={{ disabled }}
      confirmLoading={assignment.isPending}
      onOk={() => form.submit()}
      onCancel={onCancel}
      mask={{ closable: false }}
      keyboard={!assignment.isPending}
      closable={!assignment.isPending}
      cancelButtonProps={{ disabled: assignment.isPending }}
    >
      <FormErrorAlert
        error={assignment.error}
        className="mb-3"
        impact="已保留填写的内容。如未收到出库凭证，请先核对材料出库记录。"
        suggestion="库存或项目有变化时，请关闭窗口并重新选择。"
      />
      <div className="mb-4 space-y-1 rounded-lg border border-divider bg-slate-50/80 p-3 text-sm dark:bg-slate-900/50">
        <div className="font-medium wrap-anywhere">{material}</div>
        <div className="text-text-secondary tabular-nums">
          可调成品 <strong className="text-primary">{formatQuantity(available)} 支</strong>
          {Number.isSafeInteger(quantity) && quantity > 0 && quantity <= available
            ? `，调整后剩余 ${formatQuantity(available - quantity)} 支`
            : null}
        </div>
      </div>
      {error
        ? (
            <Alert
              type="error"
              showIcon
              title={getUserErrorMessage(error, '获取可调整项目失败')}
              action={<Button size="small" loading={isFetching} onClick={refreshInventory}>刷新库存</Button>}
            />
          )
        : !isFetching && !targets.length
            ? (
                <Alert
                  type="warning"
                  showIcon
                  title="没有匹配的生产中项目"
                  description="请核对材料与订单的客户型号、型号和规格（长度）。"
                />
              )
            : null}
      <Form
        form={form}
        layout="vertical"
        disabled={disabled}
        onFinish={handleFinish}
        className="mt-3!"
      >
        <Form.Item
          name="orderId"
          label="目标项目号"
          rules={[{ required: true, message: '请选择目标项目号' }]}
          extra="仅列出型号、客户型号和长度一致的生产中项目。"
        >
          <Select
            allowClear
            loading={isFetching}
            options={options}
            showSearch={{ optionFilterProp: 'label' }}
            placeholder={isFetching ? '正在匹配项目…' : '输入项目号搜索或选择'}
            notFoundContent="没有符合条件的项目"
          />
        </Form.Item>
        <Form.Item
          name="quantity"
          label="调整数量（支）"
          rules={[
            { required: true, message: '请输入调整数量' },
            { type: 'integer', min: 1, max: available, message: `请输入 1 至 ${formatQuantity(available)} 之间的整数` },
          ]}
          extra={(
            <Button type="link" size="small" onClick={() => form.setFieldValue('quantity', available)}>
              全部调入
            </Button>
          )}
        >
          <InputNumber
            className="w-full"
            changeOnBlur={false}
            placeholder="请输入成品数量"
          />
        </Form.Item>
      </Form>
      <p className="text-sm text-text-secondary">
        确认后生成材料出库单，计入项目结余材料和库存，不改变完工率和物料转移量。
      </p>
    </Modal>
  )
}
