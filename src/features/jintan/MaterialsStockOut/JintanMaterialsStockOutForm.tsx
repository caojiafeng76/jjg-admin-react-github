import type { FormInstance } from 'antd'
import type {
  JintanMaterialsStockOut,
  JintanMaterialsStockOutFormValues,
} from '@/services/apiJintanMaterialsStockOut'
import {
  Alert,
  Form,

  Input,
  InputNumber,
  Select,
} from 'antd'

import { useEffect, useMemo, useState } from 'react'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { useJintanMaterialsInventoryOptions } from '../MaterialsInventory/useJintanMaterialsInventory'

interface Props {
  onFinish: (values: JintanMaterialsStockOutFormValues) => void
  setFormRef: (form: FormInstance<JintanMaterialsStockOutFormValues>) => void
  isSubmitting: boolean
  editingRecord?: JintanMaterialsStockOut | null
  /**
   * 快捷建单模式：锁定为指定库存行（行详情抽屉内新建出库时使用）。
   * 与 editingRecord 互斥，存在时不再展示库存选择器，出库数量以上限校验。
   */
  quickInventory?: JintanMaterialsQuickInventory | null
}

export interface JintanMaterialsQuickInventory {
  id: string
  label: string
  quantity: number
}

const DEFAULT_VALUES: JintanMaterialsStockOutFormValues = {
  inventory_id: '',
  quantity: 1,
  remarks: '',
}

export default function JintanMaterialsStockOutForm({
  onFinish,
  setFormRef,
  isSubmitting,
  editingRecord,
  quickInventory,
}: Props) {
  const [form] = Form.useForm<JintanMaterialsStockOutFormValues>()
  const [keyword, setKeyword] = useState('')
  const debouncedKeyword = useDebouncedValue(keyword, 250)
  const {
    data: options = [],
    isFetching,
    error,
  } = useJintanMaterialsInventoryOptions(debouncedKeyword)
  const selectedInventoryId = Form.useWatch('inventory_id', form)
  const selected = options.find(option => option.id === selectedInventoryId)

  const selectOptions = useMemo(
    () =>
      options.map(option => ({
        value: option.id,
        label: `${option.item_type} / ${option.material_model ? `${option.material_model} / ` : ''}${option.material_name} / ${option.specification || '无规格'}（库存 ${option.quantity}）`,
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
              <Form.Item label="素材资料">
                <Input
                  disabled
                  value={`${editingRecord.item_type} / ${editingRecord.material_model ? `${editingRecord.material_model} / ` : ''}${editingRecord.material_name} / ${editingRecord.specification || '无规格'}`}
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
                <Form.Item label="素材资料">
                  <Input disabled value={quickInventory.label} />
                </Form.Item>
              </>
            )
          : (
              <Form.Item
                name="inventory_id"
                label="素材资料"
                rules={[{ required: true, message: '请选择素材' }]}
              >
                <Select
                  showSearch={{ filterOption: false, onSearch: setKeyword }}
                  options={selectOptions}
                  loading={isFetching}
                  placeholder="按型号、名称、规格或材质查找素材"
                />
              </Form.Item>
            )}
      {!editingRecord && !quickInventory && error && (
        <Alert type="error" showIcon title="素材列表加载失败，请重试" />
      )}
      {!editingRecord && !quickInventory && selected && (
        <div className="mb-4 rounded-lg bg-slate-50 p-3 text-sm text-slate-600 dark:bg-slate-700 dark:text-slate-200">
          <div>类型：{selected.item_type}</div>
          <div>
            型号：{selected.material_model || '-'} / 名称：
            {selected.material_name}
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
        label="出库数量"
        dependencies={['inventory_id']}
        rules={[
          { required: true, message: '请输入出库数量' },
          { type: 'integer', min: 1, message: '出库数量必须为正整数' },
          {
            validator: async (_rule, value: number) => {
              if (!editingRecord && typeof value === 'number') {
                if (quickInventory && value > quickInventory.quantity) {
                  throw new Error(
                    `库存不足，当前库存为 ${quickInventory.quantity}`,
                  )
                }
                const currentOption = options.find(
                  option => option.id === form.getFieldValue('inventory_id'),
                )
                if (currentOption && value > currentOption.quantity) {
                  throw new Error(
                    `库存不足，当前库存为 ${currentOption.quantity}`,
                  )
                }
              }
            },
          },
        ]}
      >
        <InputNumber
          min={1}
          precision={0}
          className="w-full"
          placeholder="请输入出库数量"
          disabled={Boolean(editingRecord)}
        />
      </Form.Item>
      <Form.Item name="remarks" label="备注">
        <Input.TextArea rows={3} maxLength={500} placeholder="备注（可选）" />
      </Form.Item>
    </Form>
  )
}
