import type {
  FormInstance,
} from 'antd'
import type { SalesOrderProjectNoOption } from '@/services/apiProcessStandards'
import type {
  StandardTime,
  StandardTimeFormValues,
} from '@/services/apiStandardTimes'
import {
  Divider,
  Form,
  Input,
  InputNumber,
  Select,
  Typography,
} from 'antd'
import { memo, useCallback, useEffect, useMemo, useState } from 'react'
import { calculateDailyStandardCapacity } from '@/utils/costAccounting'
import {
  useJobBaseSettingOptions,
  useMachineEquipmentMaintenanceOptions,
  useSalesOrdersProjectNos,
} from './useStandardTimes'

interface JobSelectOption {
  label: string
  value: string
  searchText: string
}

interface MachineEquipmentSelectOption {
  value: string
  label: string
  operation: string
  machineName: string
  customer: string | null
  equipmentHourlyRate: number
  searchText: string
}

const NO_EQUIPMENT_OPTION_VALUE = '__NO_EQUIPMENT__'

interface Props {
  onFinish: (values: StandardTimeFormValues) => void
  setFormRef: (form: FormInstance<StandardTimeFormValues>) => void
  isCreating: boolean
  isEdit: boolean
  initialValues?: StandardTimeFormValues | StandardTime
  mode?: 'admin' | 'team_leader'
  currentUploader?: string | null
}

const DEFAULT_VALUES: Omit<StandardTimeFormValues, 'operation' | 'model'> = {
  customer: undefined,
  job_name: undefined,
  equipment_no: undefined,
  standard_seconds: 0,
  theoretical_seconds: 0,
  labor_rate: 0,
  labor_cost_coefficient: 1,
  equipment_rate: 0,
  tool_rate: 0,
  cutting_fluid_rate: 0,
  fixture_rate: 0,
  inspection_seconds: 0,
  daily_management_cost: 2400,
  daily_total_hours: 400,
  uploaded_by_name: null,
  remark: null,
  length: 0,
  part_no: null,
  record_type: 'B',
  tooling_fixture: null,
  clamping_count: null,
  clamping_quantity: null,
  operator_count: null,
  process_image_path: null,
  process_image_name: null,
  process_image_mime_type: null,
  process_image_size: null,
  process_image_uploaded_at: null,
  process_note: null,
}

function calculateCostPreview(values?: Partial<StandardTimeFormValues>) {
  const standardSeconds = Number(values?.standard_seconds || 0)
  const theoreticalSeconds = Number(values?.theoretical_seconds || 0)
  const laborRate = Number(values?.labor_rate || 0)
  const laborCostCoefficient = Number(values?.labor_cost_coefficient ?? 1)
  const equipmentRate = Number(values?.equipment_rate || 0)
  const toolRate = Number(values?.tool_rate || 0)
  const cuttingFluidRate = Number(values?.cutting_fluid_rate || 0)
  const fixtureRate = Number(values?.fixture_rate || 0)
  const inspectionSeconds = Number(values?.inspection_seconds || 0)
  const dailyManagementCost = Number(values?.daily_management_cost || 0)
  const dailyTotalHours = Number(values?.daily_total_hours || 0)

  const laborCost
    = ((standardSeconds * laborRate) / 3600) * laborCostCoefficient
  const equipmentCost = (theoreticalSeconds * equipmentRate) / 3600
  const toolingConsumableCost = toolRate + cuttingFluidRate + fixtureRate
  const inspectionCost = (inspectionSeconds * laborRate) / 3600
  const overheadCost
    = dailyTotalHours > 0
      ? (dailyManagementCost * standardSeconds) / 3600 / dailyTotalHours
      : 0
  const totalCost
    = laborCost
      + equipmentCost
      + toolingConsumableCost
      + inspectionCost
      + overheadCost
  const dailyStandardCapacity = calculateDailyStandardCapacity(standardSeconds)

  return {
    dailyStandardCapacity,
    laborCost,
    equipmentCost,
    toolingConsumableCost,
    inspectionCost,
    overheadCost,
    totalCost,
  }
}

function formatMoney(value: number) {
  return value.toFixed(4)
}

const StandardTimeCostPreview = memo(({
  form,
}: {
  form: FormInstance<StandardTimeFormValues>
}) => {
  const standardSeconds = Number(Form.useWatch('standard_seconds', form) || 0)
  const theoreticalSeconds = Number(Form.useWatch('theoretical_seconds', form) || 0)
  const laborRate = Number(Form.useWatch('labor_rate', form) || 0)
  const rawLaborCostCoefficient = Form.useWatch('labor_cost_coefficient', form)
  const laborCostCoefficient = Number(rawLaborCostCoefficient ?? 1)
  const equipmentRate = Number(Form.useWatch('equipment_rate', form) || 0)
  const toolRate = Number(Form.useWatch('tool_rate', form) || 0)
  const cuttingFluidRate = Number(Form.useWatch('cutting_fluid_rate', form) || 0)
  const fixtureRate = Number(Form.useWatch('fixture_rate', form) || 0)
  const inspectionSeconds = Number(Form.useWatch('inspection_seconds', form) || 0)
  const dailyManagementCost = Number(Form.useWatch('daily_management_cost', form) || 0)
  const dailyTotalHours = Number(Form.useWatch('daily_total_hours', form) || 0)

  const costPreview = useMemo(
    () =>
      calculateCostPreview({
        standard_seconds: standardSeconds,
        theoretical_seconds: theoreticalSeconds,
        labor_rate: laborRate,
        labor_cost_coefficient: laborCostCoefficient,
        equipment_rate: equipmentRate,
        tool_rate: toolRate,
        cutting_fluid_rate: cuttingFluidRate,
        fixture_rate: fixtureRate,
        inspection_seconds: inspectionSeconds,
        daily_management_cost: dailyManagementCost,
        daily_total_hours: dailyTotalHours,
      }),
    [
      cuttingFluidRate,
      dailyManagementCost,
      dailyTotalHours,
      equipmentRate,
      fixtureRate,
      inspectionSeconds,
      laborCostCoefficient,
      laborRate,
      standardSeconds,
      theoreticalSeconds,
      toolRate,
    ],
  )

  return (
    <div className="grid grid-cols-3 gap-3 rounded-2xl bg-slate-50 p-4 dark:bg-slate-800/60">
      <div>
        <Typography.Text type="secondary">日标准产能</Typography.Text>
        <div className="mt-1 text-base font-semibold text-slate-900 dark:text-slate-100">
          {formatMoney(costPreview.dailyStandardCapacity)}
        </div>
      </div>
      <div>
        <Typography.Text type="secondary">
          人工成本（元/支）
        </Typography.Text>
        <div className="mt-1 text-base font-semibold text-slate-900 dark:text-slate-100">
          {formatMoney(costPreview.laborCost)}
        </div>
      </div>
      <div>
        <Typography.Text type="secondary">
          设备成本（元/支）
        </Typography.Text>
        <div className="mt-1 text-base font-semibold text-slate-900 dark:text-slate-100">
          {formatMoney(costPreview.equipmentCost)}
        </div>
      </div>
      <div>
        <Typography.Text type="secondary">
          刀具辅料成本（元/支）
        </Typography.Text>
        <div className="mt-1 text-base font-semibold text-slate-900 dark:text-slate-100">
          {formatMoney(costPreview.toolingConsumableCost)}
        </div>
      </div>
      <div>
        <Typography.Text type="secondary">
          检验成本（元/支）
        </Typography.Text>
        <div className="mt-1 text-base font-semibold text-slate-900 dark:text-slate-100">
          {formatMoney(costPreview.inspectionCost)}
        </div>
      </div>
      <div>
        <Typography.Text type="secondary">
          单品分摊额（元/支）
        </Typography.Text>
        <div className="mt-1 text-base font-semibold text-slate-900 dark:text-slate-100">
          {formatMoney(costPreview.overheadCost)}
        </div>
      </div>
      <div>
        <Typography.Text type="secondary">合计（元/支）</Typography.Text>
        <div className="mt-1 text-base font-semibold text-slate-900 dark:text-slate-100">
          {formatMoney(costPreview.totalCost)}
        </div>
      </div>
    </div>
  )
})

export default function StandardTimeForm({
  onFinish,
  setFormRef,
  isCreating,
  isEdit,
  initialValues,
  mode = 'admin',
  currentUploader = null,
}: Props) {
  const [form] = Form.useForm<StandardTimeFormValues>()
  const isTeamLeaderMode = mode === 'team_leader'
  const { data: jobOptions = [], isLoading: isJobOptionsLoading }
    = useJobBaseSettingOptions()
  const { data: equipmentOptions = [], isLoading: isEquipmentOptionsLoading }
    = useMachineEquipmentMaintenanceOptions()
  const {
    data: salesOrderOptions = [],
    isLoading: isSalesOrderOptionsLoading,
  } = useSalesOrdersProjectNos()
  const initialCustomer = initialValues?.customer || undefined
  const initialJobName = initialValues?.job_name || undefined
  const initialEquipmentNo = initialValues?.equipment_no || undefined
  const isCustomerRequired = !isEdit || Boolean(initialCustomer)
  const isJobNameRequired = !isEdit || Boolean(initialJobName)
  const isEquipmentNoRequired = !isEdit || Boolean(initialEquipmentNo)

  // 项目号本地状态（前端查找用，不存入DB）
  const [projectNoValue, setProjectNoValue] = useState<string | undefined>(
    undefined,
  )
  const jobSelectOptions = useMemo<JobSelectOption[]>(
    () =>
      jobOptions.map(option => ({
        label: option.job_name,
        value: option.job_name,
        searchText: option.job_name.toLowerCase(),
      })),
    [jobOptions],
  )
  const machineEquipmentSelectOptions = useMemo<MachineEquipmentSelectOption[]>(
    () =>
      equipmentOptions.map(option => ({
        value: option.unified_device_no,
        label: option.unified_device_no,
        operation: option.operation,
        machineName: option.machine_name,
        customer: option.customer,
        equipmentHourlyRate: Number(option.equipment_hourly_rate || 0),
        searchText: [
          option.unified_device_no,
          option.operation,
          option.machine_name,
          option.customer || '',
        ]
          .join(' ')
          .toLowerCase(),
      })),
    [equipmentOptions],
  )
  const equipmentSelectOptions = useMemo(
    () => [
      {
        label: '无（不关联设备）',
        value: NO_EQUIPMENT_OPTION_VALUE,
        searchText: '无 不关联设备',
      },
      ...machineEquipmentSelectOptions.map(option => ({
        label: `${option.value} (${option.operation} / ${option.machineName})`,
        value: option.value,
        searchText: option.searchText,
      })),
    ],
    [machineEquipmentSelectOptions],
  )
  const jobRateMap = useMemo(
    () =>
      new Map(
        jobOptions.map(option => [
          option.job_name,
          Number(option.hourly_fee || 0),
        ]),
      ),
    [jobOptions],
  )
  const equipmentRateMap = useMemo(
    () =>
      new Map(
        machineEquipmentSelectOptions.map(option => [
          option.value,
          {
            customer: option.customer,
            equipmentHourlyRate: option.equipmentHourlyRate,
          },
        ]),
      ),
    [machineEquipmentSelectOptions],
  )
  const salesOrderProjectNoSelectOptions = useMemo(
    () =>
      salesOrderOptions.map((option: SalesOrderProjectNoOption) => ({
        label: [option.project_no, option.customer_model, option.product_model]
          .filter(Boolean)
          .join('　'),
        value: option.project_no,
        searchText: [
          option.project_no,
          option.customer_model,
          option.product_model,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase(),
      })),
    [salesOrderOptions],
  )
  const selectedSalesOrder = useMemo(
    () =>
      projectNoValue
        ? salesOrderOptions.find(
            (o: SalesOrderProjectNoOption) => o.project_no === projectNoValue,
          )
        : undefined,
    [projectNoValue, salesOrderOptions],
  )

  useEffect(() => {
    setFormRef(form)
  }, [form, setFormRef])

  useEffect(() => {
    if (initialValues) {
      form.setFieldsValue({
        ...DEFAULT_VALUES,
        ...initialValues,
      })
      setProjectNoValue(undefined)
    }
    else {
      form.resetFields()
      form.setFieldsValue({
        ...DEFAULT_VALUES,
        uploaded_by_name: currentUploader,
      })
      setProjectNoValue(undefined)
    }
  }, [currentUploader, form, initialValues])

  const handleJobChange = (value: string) => {
    const matchedRate = jobRateMap.get(value)
    if (matchedRate !== undefined) {
      form.setFieldValue('labor_rate', matchedRate)
    }
  }

  const handleEquipmentChange = (value: string | undefined) => {
    if (!value || value === NO_EQUIPMENT_OPTION_VALUE) {
      return
    }

    const matchedDefaults = equipmentRateMap.get(value)
    if (matchedDefaults !== undefined) {
      form.setFieldValue('equipment_rate', matchedDefaults.equipmentHourlyRate)
    }
  }

  const handleProjectNoChange = useCallback(
    (projectNo: string | undefined) => {
      setProjectNoValue(projectNo)
      if (!projectNo)
        return
      const salesOrder = salesOrderOptions.find(
        (o: SalesOrderProjectNoOption) => o.project_no === projectNo,
      )
      if (salesOrder) {
        form.setFieldsValue({
          model: salesOrder.product_model ?? undefined,
          customer: salesOrder.customer ?? undefined,
          length: salesOrder.length_mm ?? 0,
          part_no: salesOrder.material_code ?? null,
        })
      }
    },
    [form, salesOrderOptions],
  )

  const handleFinish = useCallback(
    (values: StandardTimeFormValues) => {
      onFinish({
        ...values,
        equipment_no:
          values.equipment_no === NO_EQUIPMENT_OPTION_VALUE
            ? null
            : values.equipment_no,
      })
    },
    [onFinish],
  )

  return (
    <Form
      form={form}
      layout="vertical"
      onFinish={handleFinish}
      disabled={isCreating}
    >
      {!isTeamLeaderMode && (
        <>
          <Divider titlePlacement="left">项目关联</Divider>
          <div className="grid grid-cols-3 gap-x-4">
            <Form.Item
              label="项目号"
              className="col-span-2"
              extra="选择项目号后自动带出型号、客户、长度、料号，仍可手工修改"
            >
              <Select
                allowClear
                showSearch={{
                  filterOption: (input, option) =>
                    String(option?.searchText || '')
                      .toLowerCase()
                      .includes(input.toLowerCase()),
                }}
                disabled={isCreating}
                loading={isSalesOrderOptionsLoading}
                placeholder="请选择或搜索项目号"
                value={projectNoValue}
                onChange={handleProjectNoChange}
                options={salesOrderProjectNoSelectOptions}
              />
              {selectedSalesOrder?.customer_model && (
                <Typography.Text
                  type="secondary"
                  className="mt-1 block text-xs"
                >
                  客户型号：{selectedSalesOrder.customer_model}
                </Typography.Text>
              )}
            </Form.Item>
            <Form.Item
              name="record_type"
              label="类型"
              rules={[{ required: true, message: '请选择类型' }]}
            >
              <Select
                placeholder="请选择类型"
                options={[
                  { label: 'A类（料号+型号+长度精确匹配）', value: 'A' },
                  { label: 'B类（仅型号匹配）', value: 'B' },
                ]}
              />
            </Form.Item>
          </div>
        </>
      )}
      {isTeamLeaderMode && (
        <Form.Item
          label="项目号"
          extra="选择项目号后自动带出相关信息，仍可手工修改"
        >
          <Select
            allowClear
            showSearch={{
              filterOption: (input, option) =>
                String(option?.searchText || '')
                  .toLowerCase()
                  .includes(input.toLowerCase()),
            }}
            disabled={isCreating}
            loading={isSalesOrderOptionsLoading}
            placeholder="请选择或搜索项目号"
            value={projectNoValue}
            onChange={handleProjectNoChange}
            options={salesOrderProjectNoSelectOptions}
          />
        </Form.Item>
      )}
      <Divider titlePlacement="left">基本信息</Divider>
      <div
        className={isTeamLeaderMode ? undefined : 'grid grid-cols-3 gap-x-4'}
      >
        <Form.Item
          name="model"
          label="型号"
          rules={[
            { required: true, message: '请输入型号' },
            { max: 100, message: '型号不能超过100个字符' },
          ]}
        >
          <Input
            placeholder="请输入型号"
            disabled={isCreating || (isTeamLeaderMode && isEdit)}
          />
        </Form.Item>
        <Form.Item
          name="operation"
          label="工序"
          rules={[
            { required: true, message: '请输入工序' },
            { max: 100, message: '工序不能超过100个字符' },
          ]}
        >
          <Input placeholder="请输入工序" disabled={isCreating} />
        </Form.Item>
        <Form.Item
          name="customer"
          label="客户"
          rules={[
            { required: isCustomerRequired, message: '请输入客户' },
            { max: 100, message: '客户不能超过100个字符' },
          ]}
        >
          <Input placeholder="请输入客户" />
        </Form.Item>
        <Form.Item
          name="job_name"
          label="工种"
          rules={[
            { required: isJobNameRequired, message: '请选择工种' },
            { max: 50, message: '工种不能超过50个字符' },
          ]}
          extra={
            isTeamLeaderMode
              ? undefined
              : '选定工种后会自动带出人工费率，仍可手工修改'
          }
        >
          <Select
            allowClear={!isJobNameRequired}
            showSearch={{ optionFilterProp: 'label' }}
            loading={isJobOptionsLoading}
            placeholder="请选择工种"
            options={jobSelectOptions}
            onChange={handleJobChange}
          />
        </Form.Item>
        <Form.Item
          name="equipment_no"
          label="设备编号"
          rules={[
            { required: isEquipmentNoRequired, message: '请选择设备编号' },
            { max: 50, message: '设备编号不能超过50个字符' },
          ]}
          extra={
            isTeamLeaderMode
              ? undefined
              : '选定设备编号后会自动带出设备费率，仍可手工修改'
          }
        >
          <Select
            allowClear={!isEquipmentNoRequired}
            showSearch={{
              filterOption: (input, option) =>
                String(option?.searchText || '')
                  .toLowerCase()
                  .includes(input.toLowerCase()),
            }}
            loading={isEquipmentOptionsLoading}
            placeholder="请选择设备编号"
            options={equipmentSelectOptions}
            onChange={handleEquipmentChange}
          />
        </Form.Item>
        {isTeamLeaderMode && (
          <>
            <Form.Item name="length" label="长度">
              <InputNumber
                min={0}
                step={0.01}
                style={{ width: '100%' }}
                placeholder="请输入长度"
              />
            </Form.Item>
            <Form.Item label="客户型号">
              <Input
                disabled
                value={selectedSalesOrder?.customer_model ?? ''}
                placeholder="选择项目号后自动带出"
              />
            </Form.Item>
            <Form.Item name="part_no" label="料号">
              <Input placeholder="请输入料号" />
            </Form.Item>
          </>
        )}
      </div>
      <Divider titlePlacement="left">工艺信息</Divider>
      <div className="grid grid-cols-2 gap-x-4">
        <Form.Item name="tooling_fixture" label="工装治具">
          <Input placeholder="请输入工装治具" />
        </Form.Item>
        <Form.Item name="clamping_count" label="装夹次数">
          <InputNumber min={0} precision={0} style={{ width: '100%' }} />
        </Form.Item>
        <Form.Item name="clamping_quantity" label="装夹数量（支）">
          <InputNumber min={0} step={1} style={{ width: '100%' }} />
        </Form.Item>
        <Form.Item name="operator_count" label="人数">
          <InputNumber min={0} precision={0} style={{ width: '100%' }} />
        </Form.Item>
      </div>
      <Form.Item name="process_note" label="说明">
        <Input.TextArea rows={2} placeholder="请输入工艺说明" />
      </Form.Item>
      {isTeamLeaderMode
        ? null
        : (
            <>
              <Divider titlePlacement="left">工时信息</Divider>
              <div className="grid grid-cols-2 gap-x-4">
                <Form.Item
                  name="standard_seconds"
                  label="标准工时（秒）"
                  rules={[{ required: true, message: '请输入标准工时' }]}
                >
                  <InputNumber
                    placeholder="请输入标准工时"
                    disabled={isCreating}
                    min={0}
                    style={{ width: '100%' }}
                  />
                </Form.Item>
                <Form.Item
                  name="theoretical_seconds"
                  label="理论工时（秒）"
                  rules={[{ required: true, message: '请输入理论工时' }]}
                >
                  <InputNumber
                    placeholder="请输入理论工时"
                    disabled={isCreating}
                    min={0}
                    style={{ width: '100%' }}
                  />
                </Form.Item>
              </div>

              <Divider titlePlacement="left">费率与管理参数</Divider>
              <div className="grid grid-cols-3 gap-x-4">
                <Form.Item name="labor_rate" label="人工费率（元/小时）">
                  <InputNumber min={0} step={0.0001} style={{ width: '100%' }} />
                </Form.Item>
                <Form.Item name="labor_cost_coefficient" label="人工成本系数">
                  <InputNumber min={0} step={0.0001} style={{ width: '100%' }} />
                </Form.Item>
                <Form.Item name="equipment_rate" label="设备费率（元/小时）">
                  <InputNumber min={0} step={0.0001} style={{ width: '100%' }} />
                </Form.Item>
                <Form.Item name="tool_rate" label="刀具费率（元/支）">
                  <InputNumber min={0} step={0.0001} style={{ width: '100%' }} />
                </Form.Item>
                <Form.Item name="cutting_fluid_rate" label="切削液费率（元/支）">
                  <InputNumber min={0} step={0.0001} style={{ width: '100%' }} />
                </Form.Item>
                <Form.Item name="fixture_rate" label="工装费率（元/支）">
                  <InputNumber min={0} step={0.0001} style={{ width: '100%' }} />
                </Form.Item>
                <Form.Item name="inspection_seconds" label="检验工时（秒）">
                  <InputNumber min={0} style={{ width: '100%' }} />
                </Form.Item>
                <Form.Item name="daily_management_cost" label="日管理总费用（元）">
                  <InputNumber min={0} step={0.01} style={{ width: '100%' }} />
                </Form.Item>
                <Form.Item name="daily_total_hours" label="日总工时（小时）">
                  <InputNumber min={0} step={0.01} style={{ width: '100%' }} />
                </Form.Item>
              </div>

              <Divider titlePlacement="left">其他信息</Divider>
              <div className="grid grid-cols-3 gap-x-4">
                <Form.Item name="uploaded_by_name" label="数据上传">
                  <Input disabled placeholder="自动记录当前登录用户" />
                </Form.Item>
                <Form.Item name="length" label="长度">
                  <InputNumber
                    min={0}
                    step={0.01}
                    style={{ width: '100%' }}
                    placeholder="请输入长度"
                  />
                </Form.Item>
                <Form.Item name="part_no" label="料号">
                  <Input placeholder="请输入料号" />
                </Form.Item>
              </div>
              <Form.Item name="remark" label="备注">
                <Input.TextArea rows={3} placeholder="请输入备注" />
              </Form.Item>

              <Divider titlePlacement="left">成本预览</Divider>
              <StandardTimeCostPreview form={form} />
            </>
          )}
      {isTeamLeaderMode && (
        <Form.Item
          name="theoretical_seconds"
          label="理论工时（秒）"
          rules={[{ required: true, message: '请输入理论工时' }]}
        >
          <InputNumber
            placeholder="请输入理论工时"
            disabled={isCreating}
            min={0}
            style={{ width: '100%' }}
          />
        </Form.Item>
      )}
    </Form>
  )
}
