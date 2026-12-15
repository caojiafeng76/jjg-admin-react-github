import type { FormInstance } from 'antd'
import type { ISyneyItem } from '@/types'
import { Form, Input } from 'antd'
import { useEffect } from 'react'

export interface SpecValues { ParamSpec: string }
export interface DetailFormProps {
  onFinish: (values: SpecValues) => void
  setFormRef: (form: FormInstance<SpecValues>) => void
  isSubmitting?: boolean
  initialValues?: Partial<ISyneyItem>
}

export default function DetailForm({
  onFinish,
  setFormRef,
  isSubmitting = false,
  initialValues,
}: DetailFormProps) {
  const [form] = Form.useForm<SpecValues>()

  useEffect(() => {
    setFormRef(form)
  }, [form, setFormRef])

  useEffect(() => {
    if (initialValues) {
      form.setFieldsValue({ ParamSpec: initialValues.ParamSpec ?? '' })
      return
    }
    form.resetFields()
  }, [form, initialValues])

  return (
    <Form
      layout="vertical"
      form={form}
      name="detail-form"
      disabled={isSubmitting}
      onFinish={onFinish}
    >
      <Form.Item label="件号"><Input disabled value={initialValues?.PartNo ?? ''} /></Form.Item>
      <Form.Item label="名称"><Input disabled value={initialValues?.PartName ?? ''} /></Form.Item>
      <Form.Item label="规格"><Input disabled value={initialValues?.Spec ?? ''} /></Form.Item>
      <Form.Item
        name="ParamSpec"
        label="参数规格"
        rules={[{ required: true, whitespace: true, message: '请输入参数规格' }]}
      >
        <Input className="rounded-lg" placeholder="请输入参数规格" />
      </Form.Item>
      <Form.Item label="备注">
        <Input.TextArea
          rows={4}
          value={initialValues?.Remark ?? ''}
          disabled
          className="rounded-lg"
          placeholder="备注不可编辑"
        />
      </Form.Item>
    </Form>
  )
}
