import type { FormInstance } from 'antd'
import type {
  JintanProfilesStockIn,
  JintanProfilesStockInFormValues,
} from '@/services/apiJintanProfilesStockIn'
import {
  Alert,
  Form,

  Input,
  InputNumber,
  Select,
} from 'antd'
import { useEffect, useMemo, useState } from 'react'

import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { formatJintanColor, jintanColorSegment } from '@/services/jintanColor'
import { useJintanProfilesInventoryOptions } from '../ProfilesInventory/useJintanProfilesInventory'

interface Props {
  onFinish: (values: JintanProfilesStockInFormValues) => void
  setFormRef: (form: FormInstance<JintanProfilesStockInFormValues>) => void
  isSubmitting: boolean
  editingRecord?: JintanProfilesStockIn | null
  /**
   * 快捷建单模式：锁定为指定库存行（行详情抽屉内新建入库时使用）。
   * 与 editingRecord 互斥，存在时不再展示库存选择器。
   */
  quickInventory?: JintanProfilesQuickInventory | null
}

export interface JintanProfilesQuickInventory {
  id: string
  label: string
  quantity: number
}

const DEFAULT_VALUES: JintanProfilesStockInFormValues = {
  inventory_id: '',
  quantity: 1,
  remarks: '',
}

export default function JintanProfilesStockInForm({
  onFinish,
  setFormRef,
  isSubmitting,
  editingRecord,
  quickInventory,
}: Props) {
  const [form] = Form.useForm<JintanProfilesStockInFormValues>()
  const [keyword, setKeyword] = useState('')
  const debouncedKeyword = useDebouncedValue(keyword, 250)
  const {
    data: options = [],
    isFetching,
    error,
  } = useJintanProfilesInventoryOptions(debouncedKeyword)
  const selectedInventoryId = Form.useWatch('inventory_id', form)
  const selected = options.find(option => option.id === selectedInventoryId)

  const selectOptions = useMemo(
    () =>
      options.map(option => ({
        value: option.id,
        label: `${option.item_type} / ${option.profile_model ? `${option.profile_model} / ` : ''}${option.profile_name} / ${option.specification || '无规格'}${jintanColorSegment(option.color)}（库存 ${option.quantity}）`,
      })),
    [options],
  )

  useEffect(() => setFormRef(form), [form, setFormRef])

  useEffect(() => {
    form.resetFields()
    if (editingRecord) {
      form.setFieldsValue({
        inventory_id: editingRecord.inventory_id,
        quantity: editingRecord.quantity,
        remarks: editingRecord.remarks,
      })
      return
    }
    if (quickInventory) {
      form.setFieldsValue({
        inventory_id: quickInventory.id,
        quantity: 1,
        remarks: '',
      })
      return
    }
    form.setFieldsValue(DEFAULT_VALUES)
  }, [form, editingRecord, quickInventory])

  return (
    <Form
      form={form}
      layout="vertical"
      onFinish={onFinish}
      disabled={isSubmitting}
    >
      {editingRecord
        ? (
            <>
              <Form.Item name="inventory_id" hidden>
                <Input />
              </Form.Item>
              <Form.Item label="型材资料">
                <Input
                  disabled
                  value={`${editingRecord.item_type} / ${editingRecord.profile_model ? `${editingRecord.profile_model} / ` : ''}${editingRecord.profile_name} / ${editingRecord.specification || '无规格'}${jintanColorSegment(editingRecord.color)}`}
                />
              </Form.Item>
            </>
          )
        : quickInventory
          ? (
              <>
                <Form.Item name="inventory_id" hidden>
                  <Input />
                </Form.Item>
                <Form.Item label="型材资料">
                  <Input disabled value={quickInventory.label} />
                </Form.Item>
              </>
            )
          : (
              <Form.Item
                name="inventory_id"
                label="型材资料"
                rules={[{ required: true, message: '请选择型材' }]}
              >
                <Select
                  showSearch={{ filterOption: false, onSearch: setKeyword }}
                  options={selectOptions}
                  loading={isFetching}
                  placeholder="按型号、名称、规格或材质查找型材"
                />
              </Form.Item>
            )}
      {!editingRecord && !quickInventory && error && (
        <Alert type="error" showIcon title="型材列表加载失败，请重试" />
      )}
      {!editingRecord && !quickInventory && selected && (
        <div className="mb-4 rounded-lg bg-slate-50 p-3 text-sm text-slate-600 dark:bg-slate-700 dark:text-slate-200">
          <div>类型：{selected.item_type}</div>
          <div>颜色：{formatJintanColor(selected.color)}</div>
          <div>
            型号：{selected.profile_model || '-'} / 名称：
            {selected.profile_name}
          </div>
          <div>
            规格：{selected.specification || '-'} / 材质：
            {selected.material || '-'}
          </div>
          <div>当前库存：{selected.quantity}</div>
        </div>
      )}
      <Form.Item
        name="quantity"
        label="入库数量"
        rules={[
          { required: true, message: '请输入入库数量' },
          { type: 'integer', min: 1, message: '入库数量必须为正整数' },
        ]}
      >
        <InputNumber
          min={1}
          precision={0}
          className="w-full"
          placeholder="请输入入库数量"
          disabled={Boolean(editingRecord)}
        />
      </Form.Item>
      <Form.Item name="remarks" label="备注">
        <Input.TextArea rows={3} maxLength={500} placeholder="备注（可选）" />
      </Form.Item>
    </Form>
  )
}
