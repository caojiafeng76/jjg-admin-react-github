import type { YoumaiFieldSearchValues } from '../YoumaiFieldSearch'
import { Form, Select } from 'antd'
import {
  YOUMAI_AUDIT_STATUS_OPTIONS,
  YOUMAI_FINISHED_GOODS_STOCK_OUT_SEARCH_FIELDS,
} from '@/services/youmaiSearchFields'
import YoumaiFieldSearch from '../YoumaiFieldSearch'

interface Props {
  onSearch: (params: YoumaiFieldSearchValues) => void
  onReset: () => void
  values?: YoumaiFieldSearchValues
}

export default function YoumaiFinishedGoodsStockOutSearch(props: Props) {
  return (
    <YoumaiFieldSearch<YoumaiFieldSearchValues>
      fields={YOUMAI_FINISHED_GOODS_STOCK_OUT_SEARCH_FIELDS}
      {...props}
    >
      <Form.Item name="status" className="mb-0! w-36">
        <Select
          allowClear
          placeholder="全部状态"
          aria-label="状态"
          options={YOUMAI_AUDIT_STATUS_OPTIONS}
        />
      </Form.Item>
    </YoumaiFieldSearch>
  )
}
