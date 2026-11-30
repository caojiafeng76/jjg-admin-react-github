import type { ReactNode } from 'react'
import type {
  YoumaiAuditStatus,
  YoumaiSearchField,
  YoumaiSearchFilters,
} from '@/services/youmaiSearchFields'
import { Form, Input } from 'antd'
import { useEffect } from 'react'
import { FilterBarActions } from '@/ui/FilterBar'

export interface YoumaiFieldSearchValues extends YoumaiSearchFilters {
  status?: YoumaiAuditStatus
}

export interface YoumaiFieldSearchProps<T extends YoumaiFieldSearchValues> {
  fields: readonly YoumaiSearchField[]
  onSearch: (values: T) => void
  onReset: () => void
  /** 当前生效的筛选（通常来自 URL），变化时同步回填到表单 */
  values?: T
  /** 追加在输入框之后的额外筛选项（如状态下拉） */
  children?: ReactNode
}

/** 优迈模块列表页通用筛选栏：每个字段一个输入框，框之间为 AND */
export default function YoumaiFieldSearch<T extends YoumaiFieldSearchValues>({
  fields,
  onSearch,
  onReset,
  values,
  children,
}: YoumaiFieldSearchProps<T>) {
  const [form] = Form.useForm<T>()

  useEffect(() => {
    const next: Record<string, unknown> = { ...values }
    for (const field of fields) {
      next[field.key] = values?.[field.key]
    }
    next.status = values?.status
    form.setFieldsValue(next as Parameters<typeof form.setFieldsValue>[0])
  }, [fields, form, values])

  const handleFinish = (formValues: T) => {
    const next: Record<string, unknown> = Object.fromEntries(
      Object.entries(formValues),
    )
    for (const field of fields) {
      next[field.key] = formValues[field.key]?.trim() || undefined
    }
    onSearch(next as T)
  }

  const handleReset = () => {
    form.resetFields()
    onReset()
  }

  return (
    <Form
      form={form}
      onFinish={handleFinish}
      className="flex flex-1 flex-wrap items-center gap-2"
    >
      {fields.map(field => (
        <Form.Item
          key={field.key}
          name={field.key}
          className="mb-0! w-36"
        >
          <Input
            placeholder={field.label}
            aria-label={field.label}
            allowClear
            onPressEnter={() => form.submit()}
          />
        </Form.Item>
      ))}
      {children}
      <Form.Item className="mb-0!">
        <FilterBarActions onReset={handleReset} />
      </Form.Item>
    </Form>
  )
}
