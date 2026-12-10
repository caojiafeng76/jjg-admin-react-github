import type {
  FormInstance,
  FormListFieldData,
} from 'antd'
import type { ReactNode } from 'react'
import type { VillaLiftOrderSelectOption } from '@/services/apiVillaLiftCutting'

import type {
  VillaLiftFinishingBatchFormValues,
  VillaLiftFinishingRecordFormValues,
} from '@/services/apiVillaLiftFinishing'
import type { VillaLiftOrderItem } from '@/services/apiVillaLiftOrders'
import { useVillaLiftOrderItems } from '@features/villa-lift/OrderList/useVillaLiftOrders'
import { PlusCircleIcon, XMarkIcon } from '@heroicons/react/16/solid'
import {
  Button,
  Form,
  Input,
  InputNumber,
  Select,
  Spin,
} from 'antd'
import { useEffect, useMemo, useState } from 'react'
import { useProcessOperationsByModels } from './useFinishingProcess'

// ----------------------------------------------------------------
// Sub-components
// ----------------------------------------------------------------

interface CombinedItemOption {
  value: string
  label: ReactNode
  search: string
  item: Pick<VillaLiftOrderItem, 'model' | 'name' | 'spec'>
}

function encodeCombinedItemKey(model: string, name: string, spec: string) {
  return JSON.stringify([model, name, spec])
}

/**
 * 合并选择器：型号 / 名称 / 规格 一次选完
 * 同时，选中后将 name/spec 写入 form，并根据 operationsByModel 自动填写工序
 */
function CombinedItemSelect({
  value,
  onChange,
  fieldName,
  options,
  optionMap,
  disabled,
  operationsByModel,
}: {
  value?: string
  onChange?: (model: string) => void
  fieldName: number
  options: CombinedItemOption[]
  optionMap: Map<string, CombinedItemOption['item']>
  disabled: boolean
  operationsByModel: Map<string, string[]>
}) {
  const form = Form.useFormInstance()
  const name = Form.useWatch(['rows', fieldName, 'name'])
  const spec = Form.useWatch(['rows', fieldName, 'spec'])

  const compositeValue = value
    ? encodeCombinedItemKey(value, name ?? '', spec ?? '')
    : undefined

  function handleChange(val: string | undefined) {
    if (!val) {
      onChange?.('')
      form.setFieldValue(['rows', fieldName, 'name'], '')
      form.setFieldValue(['rows', fieldName, 'spec'], '')
      form.setFieldValue(['rows', fieldName, 'operation'], '')
      return
    }
    const matched = optionMap.get(val)
    const model = matched?.model ?? ''
    onChange?.(model)
    form.setFieldValue(['rows', fieldName, 'name'], matched?.name ?? '')
    form.setFieldValue(['rows', fieldName, 'spec'], matched?.spec ?? '')
    // 自动填写工序：只要型号唯一匹配一个工序就自动填入
    const ops = operationsByModel.get(model) ?? []
    if (ops.length === 1) {
      form.setFieldValue(['rows', fieldName, 'operation'], ops[0])
    }
    else {
      form.setFieldValue(['rows', fieldName, 'operation'], '')
    }
  }

  return (
    <Select
      showSearch={{
        filterOption: (input, opt) =>
          (opt?.search ?? '').toLowerCase().includes(input.toLowerCase()),
      }}
      allowClear
      value={compositeValue}
      options={options}
      onChange={handleChange}
      placeholder="选择型号 / 名称 / 规格"
      disabled={disabled}
      style={{ width: '100%' }}
    />
  )
}

/**
 * 工序选择器：按当前行型号动态过滤 process_standards 中的工序
 */
function OperationSelectCell({
  fieldName,
  operationsByModel,
}: {
  fieldName: number
  operationsByModel: Map<string, string[]>
}) {
  const model = Form.useWatch(['rows', fieldName, 'model'])
  const ops = model ? (operationsByModel.get(model) ?? []) : []

  const options = ops.map(op => ({ value: op, label: op }))

  return (
    <Form.Item
      name={[fieldName, 'operation']}
      className="mb-0"
      rules={[{ required: true, message: '请选择工序' }]}
    >
      <Select
        showSearch
        allowClear
        placeholder="工序"
        options={options}
        disabled={!model}
        style={{ width: '100%' }}
        notFoundContent={
          model
            ? (
                <span className="text-xs text-slate-400 dark:text-slate-500">该型号无对应工序</span>
              )
            : (
                <span className="text-xs text-slate-400 dark:text-slate-500">请先选择型号</span>
              )
        }
      />
    </Form.Item>
  )
}

// ----------------------------------------------------------------
// Types
// ----------------------------------------------------------------

interface FinishingProcessFormProps {
  orders: VillaLiftOrderSelectOption[]
  onFinish: (values: VillaLiftFinishingBatchFormValues) => Promise<void>
  setFormRef: (form: FormInstance<VillaLiftFinishingBatchFormValues>) => void
}

// ----------------------------------------------------------------
// Component
// ----------------------------------------------------------------

const DEFAULT_ROW: VillaLiftFinishingRecordFormValues = {
  model: '',
  name: '',
  spec: '',
  operation: '',
  operator: '',
  process_quantity: 0,
  raw_scrap_quantity: 0,
  process_scrap_quantity: 0,
  remarks: '',
}

const DEFAULT_FORM_INITIAL_VALUES = { rows: [{ ...DEFAULT_ROW }] }

function FinishingRowsField({
  fields,
  add,
  remove,
  errors,
  loadingItems,
  selectedOrderId,
  orderItems,
  operationsByModel,
}: {
  fields: FormListFieldData[]
  add: (defaultValue?: VillaLiftFinishingRecordFormValues) => void
  remove: (index: number | number[]) => void
  errors: React.ReactNode[]
  loadingItems: boolean
  selectedOrderId?: string
  orderItems: VillaLiftOrderItem[]
  operationsByModel: Map<string, string[]>
}) {
  const { itemOptions, itemOptionMap } = useMemo(() => {
    const map = new Map<string, CombinedItemOption['item']>()
    const opts: CombinedItemOption[] = []
    for (const item of orderItems) {
      const model = item.model ?? ''
      const name = item.name ?? ''
      const spec = item.spec ?? ''
      const key = encodeCombinedItemKey(model, name, spec)
      if (map.has(key))
        continue
      const entry = { model, name, spec }
      map.set(key, entry)
      opts.push({
        value: key,
        item: entry,
        label: (
          <span className="flex gap-2 text-sm">
            <span className="font-medium">{model}</span>
            <span className="text-slate-600 dark:text-slate-300">{name}</span>
            <span className="text-slate-400 dark:text-slate-500">{spec}</span>
          </span>
        ),
        search: `${model} ${name} ${spec}`,
      })
    }
    return { itemOptions: opts, itemOptionMap: map }
  }, [orderItems])

  const columns = useMemo(
    () => [
      {
        title: (
          <span>
            型号 / 名称 / 规格 <span className="text-red-500">*</span>
          </span>
        ),
        key: 'item',
        render: (_: unknown, field: FormListFieldData) => (
          <>
            <Form.Item
              name={[field.name, 'model']}
              rules={[{ required: true, message: '请选择物料' }]}
              className="mb-0"
            >
              <CombinedItemSelect
                fieldName={field.name}
                options={itemOptions}
                optionMap={itemOptionMap}
                disabled={!selectedOrderId}
                operationsByModel={operationsByModel}
              />
            </Form.Item>
            {/* 隐藏锚点：让 name/spec 参与表单提交 */}
            <Form.Item name={[field.name, 'name']} hidden noStyle>
              <Input />
            </Form.Item>
            <Form.Item name={[field.name, 'spec']} hidden noStyle>
              <Input />
            </Form.Item>
          </>
        ),
      },
      {
        title: (
          <span>
            工序 <span className="text-red-500">*</span>
          </span>
        ),
        key: 'operation',
        render: (_: unknown, field: FormListFieldData) => (
          <OperationSelectCell
            fieldName={field.name}
            operationsByModel={operationsByModel}
          />
        ),
      },
      {
        title: (
          <span>
            加工数量 <span className="text-red-500">*</span>
          </span>
        ),
        key: 'process_quantity',
        render: (_: unknown, field: FormListFieldData) => (
          <Form.Item
            name={[field.name, 'process_quantity']}
            rules={[{ required: true, message: '请输入' }]}
            className="mb-0"
          >
            <InputNumber
              min={0}
              style={{ width: '100%' }}
              placeholder="0"
            />
          </Form.Item>
        ),
      },
      {
        title: '原料报废',
        key: 'raw_scrap_quantity',
        render: (_: unknown, field: FormListFieldData) => (
          <Form.Item
            name={[field.name, 'raw_scrap_quantity']}
            className="mb-0"
          >
            <InputNumber
              min={0}
              style={{ width: '100%' }}
              placeholder="0"
            />
          </Form.Item>
        ),
      },
      {
        title: '加工报废',
        key: 'process_scrap_quantity',
        render: (_: unknown, field: FormListFieldData) => (
          <Form.Item
            name={[field.name, 'process_scrap_quantity']}
            className="mb-0"
          >
            <InputNumber
              min={0}
              style={{ width: '100%' }}
              placeholder="0"
            />
          </Form.Item>
        ),
      },
      {
        title: '备注',
        key: 'remarks',
        render: (_: unknown, field: FormListFieldData) => (
          <Form.Item name={[field.name, 'remarks']} className="mb-0">
            <Input placeholder="备注" />
          </Form.Item>
        ),
      },
      {
        title: '',
        key: 'action',
        width: 36,
        render: (_: unknown, field: FormListFieldData) => (
          <Button
            type="text"
            size="small"
            danger
            icon={<XMarkIcon className="size-4" />}
            aria-label={`删除加工明细 ${field.name + 1}`}
            onClick={() => remove(field.name)}
            disabled={fields.length <= 1}
          />
        ),
      },
    ],
    [fields.length, itemOptionMap, itemOptions, operationsByModel, remove, selectedOrderId],
  )

  return (
    <div>
      {loadingItems && selectedOrderId && (
        <div className="mb-2 flex items-center gap-2 text-sm text-slate-400 dark:text-slate-500">
          <Spin size="small" /> 加载型号中…
        </div>
      )}

      {/* 表头 */}
      <div className="mb-1 grid grid-cols-[3fr_1.5fr_1fr_1fr_1fr_1.5fr_36px] gap-x-2 px-0 text-sm text-slate-500 dark:text-slate-400">
        {columns.map(col => (
          <div key={String(col.key)}>{col.title}</div>
        ))}
      </div>

      {/* 行 */}
      {fields.map(field => (
        <div
          key={field.key}
          className="mb-2 grid grid-cols-[3fr_1.5fr_1fr_1fr_1fr_1.5fr_36px] items-start gap-x-2"
        >
          {columns.map(col => (
            <div key={String(col.key)}>
              {col.render(undefined, field)}
            </div>
          ))}
        </div>
      ))}

      <Form.ErrorList errors={errors} />

      <Button
        type="dashed"
        block
        icon={<PlusCircleIcon className="size-4" />}
        onClick={() => add({ ...DEFAULT_ROW })}
        disabled={!selectedOrderId}
      >
        添加型号
      </Button>
    </div>
  )
}

export default function FinishingProcessForm({
  orders,
  onFinish,
  setFormRef,
}: FinishingProcessFormProps) {
  const [form] = Form.useForm<VillaLiftFinishingBatchFormValues>()
  const [selectedOrderId, setSelectedOrderId] = useState<string | undefined>()

  useEffect(() => {
    setFormRef(form)
  }, [form, setFormRef])

  // 获取选中订单的型号列表
  const { data: orderItems = [], isFetching: loadingItems }
    = useVillaLiftOrderItems(selectedOrderId ?? null)

  // 提取当前订单所有型号，查询对应工序
  const models = useMemo(
    () => [...new Set(orderItems.map(item => item.model).filter(Boolean))],
    [orderItems],
  )
  const { data: opsData = [] } = useProcessOperationsByModels(models)

  // 构建 model -> operation[] 映射
  const operationsByModel = useMemo(() => {
    const map = new Map<string, string[]>()
    for (const { model, operation } of opsData) {
      if (!map.has(model))
        map.set(model, [])
      map.get(model)!.push(operation)
    }
    return map
  }, [opsData])

  const orderSelectOptions = useMemo(
    () =>
      orders.map(o => ({
        value: o.id,
        label: (
          <span className="flex flex-wrap items-center gap-x-3 gap-y-0">
            <span className="font-medium">{o.project_name}</span>
            <span className="text-xs text-slate-400 dark:text-slate-500">
              {o.customer} · {o.product_name}
              {o.color ? ` · ${o.color}` : ''} · 数量 {o.quantity}
            </span>
          </span>
        ),
        search: `${o.project_name} ${o.customer} ${o.product_name}`,
      })),
    [orders],
  )

  function handleOrderChange(value: string) {
    setSelectedOrderId(value)
    const rows: VillaLiftFinishingRecordFormValues[]
      = form.getFieldValue('rows') ?? []
    form.setFieldValue(
      'rows',
      rows.map(r => ({
        ...r,
        model: '',
        name: '',
        spec: '',
        operation: '',
      })),
    )
  }

  return (
    <Form
      form={form}
      layout="vertical"
      onFinish={onFinish}
      initialValues={DEFAULT_FORM_INITIAL_VALUES}
    >
      {/* 订单选择 */}
      <Form.Item
        name="order_id"
        label="选择项目"
        rules={[{ required: true, message: '请选择项目' }]}
      >
        <Select
          showSearch={{ optionFilterProp: 'search' }}
          placeholder="搜索项目名称 / 客户 / 产品"
          onChange={handleOrderChange}
          options={orderSelectOptions}
        />
      </Form.Item>

      {/* 操作人（整批共用） */}
      <Form.Item
        name="operator"
        label="操作人"
        rules={[{ required: true, message: '请输入操作人' }]}
      >
        <Input placeholder="操作人姓名" />
      </Form.Item>

      {/* 加工明细行 */}
      <Form.List
        name="rows"
        rules={[
          {
            validator: async (_, rows) => {
              if (!rows || rows.length === 0)
                return Promise.reject(new Error('请至少添加一条加工记录'))
            },
          },
        ]}
      >
        {(fields, { add, remove }, { errors }) => (
          <FinishingRowsField
            fields={fields}
            add={add}
            remove={remove}
            errors={errors}
            loadingItems={loadingItems}
            selectedOrderId={selectedOrderId}
            orderItems={orderItems}
            operationsByModel={operationsByModel}
          />
        )}
      </Form.List>
    </Form>
  )
}
