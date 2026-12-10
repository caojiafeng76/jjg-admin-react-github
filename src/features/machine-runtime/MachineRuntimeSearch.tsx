import type { MachineRuntimeFilters } from '@/services/apiMachineRuntime'
import { DatePicker, Form, Input } from 'antd'
import dayjs from 'dayjs'

import { useCallback, useMemo } from 'react'
import { FilterBarActions } from '@/ui/FilterBar'

const { RangePicker } = DatePicker

interface Props {
  onSearch: (
    filters: Omit<
      MachineRuntimeFilters,
      'page' | 'pageSize' | 'machineEquipmentId'
    >,
  ) => void
  onReset: () => void
}

function createDefaultDateRange(): [dayjs.Dayjs, dayjs.Dayjs] {
  return [dayjs().subtract(30, 'day'), dayjs()]
}

export default function MachineRuntimeSearch({ onSearch, onReset }: Props) {
  const [form] = Form.useForm()

  const initialValues = useMemo(
    () => ({
      dateRange: createDefaultDateRange(),
    }),
    [],
  )

  const handleFinish = useCallback(
    (values: {
      dateRange?: [dayjs.Dayjs, dayjs.Dayjs]
      unifiedDeviceNo?: string
      deviceOperation?: string
      machineName?: string
    }) => {
      onSearch({
        dateFrom: values.dateRange?.[0]?.format('YYYY-MM-DD'),
        dateTo: values.dateRange?.[1]?.format('YYYY-MM-DD'),
        unifiedDeviceNo: values.unifiedDeviceNo?.trim() || undefined,
        deviceOperation: values.deviceOperation?.trim() || undefined,
        machineName: values.machineName?.trim() || undefined,
      })
    },
    [onSearch],
  )

  const handleReset = () => {
    form.resetFields()
    form.setFieldValue('dateRange', createDefaultDateRange())
    onReset()
  }

  return (
    <Form
      form={form}
      layout="inline"
      onFinish={handleFinish}
      className="flex flex-wrap gap-2"
      initialValues={initialValues}
    >
      <Form.Item name="dateRange" label="日期范围">
        <RangePicker format="YYYY-MM-DD" allowClear style={{ width: 240 }} />
      </Form.Item>

      <Form.Item name="unifiedDeviceNo" label="统一设备编号">
        <Input placeholder="请输入" allowClear style={{ width: 140 }} />
      </Form.Item>

      <Form.Item name="deviceOperation" label="工序">
        <Input placeholder="请输入" allowClear style={{ width: 120 }} />
      </Form.Item>

      <Form.Item name="machineName" label="机器名称">
        <Input placeholder="请输入" allowClear style={{ width: 120 }} />
      </Form.Item>

      <Form.Item>
        <FilterBarActions onReset={handleReset} />
      </Form.Item>
    </Form>
  )
}
