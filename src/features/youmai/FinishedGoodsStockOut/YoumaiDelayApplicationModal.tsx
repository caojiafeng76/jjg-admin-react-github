import type { Dayjs } from 'dayjs'
import type { YoumaiDelayApplicationFormInput } from '@/utils/youmaiDelayApplicationConstants'
import { DatePicker, Form, Input, Modal } from 'antd'
import { useCallback, useEffect } from 'react'

import FormErrorAlert from '@/ui/FormErrorAlert'
import { YOUMAI_DELAY_APPLICATION_FIXED_FIELDS } from '@/utils/youmaiDelayApplicationConstants'

interface DelayApplicationFormFields {
  expectedDeliveryDate: Dayjs | null
  abnormalReason: string
}

interface Props {
  open: boolean
  selectedCount: number
  isExporting: boolean
  error: unknown
  onCancel: () => void
  onSubmit: (values: YoumaiDelayApplicationFormInput) => Promise<void>
}

export default function YoumaiDelayApplicationModal({
  open,
  selectedCount,
  isExporting,
  error,
  onCancel,
  onSubmit,
}: Props) {
  const [form] = Form.useForm<DelayApplicationFormFields>()

  useEffect(() => {
    if (open) {
      form.resetFields()
    }
  }, [form, open])

  const handleFinish = useCallback(
    async (values: DelayApplicationFormFields) => {
      await onSubmit({
        expectedDeliveryDate:
          values.expectedDeliveryDate?.format('YYYY-MM-DD') || '',
        abnormalReason: values.abnormalReason.trim(),
      })
    },
    [onSubmit],
  )

  return (
    <Modal
      title="生成延期申请表"
      open={open}
      width={520}
      destroyOnHidden
      confirmLoading={isExporting}
      closable={!isExporting}
      keyboard={!isExporting}
      okText="提交并导出"
      cancelText="取消"
      okButtonProps={{ disabled: selectedCount === 0 }}
      cancelButtonProps={{ disabled: isExporting }}
      onOk={() => form.submit()}
      onCancel={onCancel}
    >
      <div className="space-y-4">
        <FormErrorAlert error={error} />

        <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-3 text-sm dark:border-slate-700 dark:bg-slate-900/50">
          <div className="mb-2 text-xs text-slate-500 dark:text-slate-400">
            本次将导出{' '}
            <span className="font-semibold text-primary tabular-nums">
              {selectedCount}
            </span>{' '}
            条选中记录，固定字段与所填内容将自动填充至全部导出行：
          </div>
          <div className="grid grid-cols-3 gap-2 text-xs">
            <div>
              <div className="text-slate-400 dark:text-slate-500">仓库名称</div>
              <div className="font-medium text-slate-800 dark:text-slate-200">
                {YOUMAI_DELAY_APPLICATION_FIXED_FIELDS.warehouseName}
              </div>
            </div>
            <div>
              <div className="text-slate-400 dark:text-slate-500">
                供应商名称
              </div>
              <div className="font-medium text-slate-800 dark:text-slate-200">
                {YOUMAI_DELAY_APPLICATION_FIXED_FIELDS.supplierName}
              </div>
            </div>
            <div>
              <div className="text-slate-400 dark:text-slate-500">事业部</div>
              <div className="font-medium text-slate-800 dark:text-slate-200">
                {YOUMAI_DELAY_APPLICATION_FIXED_FIELDS.businessUnit}
              </div>
            </div>
          </div>
        </div>

        <Form
          form={form}
          layout="vertical"
          onFinish={handleFinish}
          disabled={isExporting}
        >
          <Form.Item
            name="expectedDeliveryDate"
            label="供应商反馈预计交期"
            rules={[{ required: true, message: '请选择供应商反馈预计交期' }]}
          >
            <DatePicker
              className="w-full"
              format="YYYY-MM-DD"
              placeholder="请选择供应商反馈预计交期"
            />
          </Form.Item>

          <Form.Item
            name="abnormalReason"
            label="异常原因"
            rules={[
              { required: true, whitespace: true, message: '请输入异常原因' },
              { max: 500, message: '异常原因不能超过 500 个字符' },
            ]}
          >
            <Input.TextArea
              maxLength={500}
              showCount
              autoSize={{ minRows: 3, maxRows: 5 }}
              placeholder="请输入异常原因，如：库存不足，需加工"
            />
          </Form.Item>
        </Form>
      </div>
    </Modal>
  )
}
