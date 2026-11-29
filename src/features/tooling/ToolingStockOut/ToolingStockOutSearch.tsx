import type { ToolingFieldSearchValues } from '../ToolingFieldSearch'
import { Form, Select } from 'antd'
import {
  TOOLING_AUDIT_STATUS_OPTIONS,
  TOOLING_STOCK_OUT_SEARCH_FIELDS,
} from '@/services/toolingSearchFields'
import ToolingFieldSearch from '../ToolingFieldSearch'

interface Props {
  onSearch: (params: ToolingFieldSearchValues) => void
  onReset: () => void
  values?: ToolingFieldSearchValues
}

export default function ToolingStockOutSearch(props: Props) {
  return (
    <ToolingFieldSearch<ToolingFieldSearchValues>
      fields={TOOLING_STOCK_OUT_SEARCH_FIELDS}
      {...props}
    >
      <Form.Item name="status" className="mb-0! w-36">
        <Select
          allowClear
          placeholder="全部状态"
          aria-label="状态"
          options={TOOLING_AUDIT_STATUS_OPTIONS}
        />
      </Form.Item>
    </ToolingFieldSearch>
  )
}
