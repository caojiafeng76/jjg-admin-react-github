import type { TableColumnsType } from 'antd'
import type { ViewControl } from '../useTableView'
import type { JintanProfilesStockOut } from '@/services/apiJintanProfilesStockOut'

import { useMemo } from 'react'
import { TableEmpty } from '@/ui/TableState'
import { formatDateTime } from '@/utils/format'
import { createKeyboardTableRowProps } from '@/utils/keyboardTableRow'
import JintanTable from '../JintanTable'

interface Props {
  control?: ViewControl
  data: JintanProfilesStockOut[]
  loading: boolean
  selectedRowKeys: React.Key[]
  onSelect: (keys: React.Key[]) => void
  page: number
  pageSize: number
  scrollY: number
  rowHeight: number
  emptyAction?: React.ReactNode
}

export default function JintanProfilesStockOutTable({ control, data, loading, selectedRowKeys, onSelect, page, pageSize, scrollY, rowHeight, emptyAction }: Props) {
  const columns: TableColumnsType<JintanProfilesStockOut> = useMemo(
    () => [
      {
        title: '#',
        key: '#',
        width: 60,
        fixed: 'left',
        render: (_value, _record, index) => (page - 1) * pageSize + index + 1,
      },
      {
        title: '类型',
        dataIndex: 'item_type',
        width: 70,
        fixed: 'left',
      },
      {
        title: '型号',
        dataIndex: 'profile_model',
        width: 160,
        fixed: 'left',
        render: (value: string) => value || '-',
      },
      {
        title: '名称',
        dataIndex: 'profile_name',
        width: 200,
        fixed: 'left',
      },
      {
        title: '规格',
        dataIndex: 'specification',
        width: 150,
        render: (value: string) => value || '-',
      },
      {
        title: '颜色',
        dataIndex: 'color',
        width: 100,
        render: (value: string) => value || '-',
      },
      {
        title: '材质',
        dataIndex: 'material',
        width: 120,
        render: (value: string) => value || '-',
      },
      {
        title: '出库数量',
        dataIndex: 'quantity',
        width: 110,
        align: 'right',
        render: (value: number) => (
          <span className="font-medium text-red-600 tabular-nums">
            -{value}
          </span>
        ),
      },
      {
        title: '备注',
        dataIndex: 'remarks',
        width: 220,
        ellipsis: true,
        render: (value: string) => value || '-',
      },
      {
        title: '出库时间',
        dataIndex: 'created_at',
        width: 180,
        render: (value: string) => formatDateTime(value),
      },
    ],
    [page, pageSize],
  )

  return (
    <JintanTable<JintanProfilesStockOut>
      control={control}
      rowKey="id"
      loading={loading}
      columns={columns}
      dataSource={data}
      rowSelection={{ type: 'radio', selectedRowKeys, onChange: onSelect }}
      pagination={false}
      scroll={{ x: 1370, y: scrollY }}
      size="small"
      locale={{
        emptyText: (
          <TableEmpty
            title="暂无型材出库记录"
            description="点击下方按钮创建第一条型材出库"
            action={emptyAction}
          />
        ),
      }}
      rowClassName={(_, index) =>
        index % 2 === 0
          ? 'bg-white dark:bg-slate-800'
          : 'bg-slate-50/60 dark:bg-slate-800/60'}
      onRow={record => ({
        ...createKeyboardTableRowProps(
          () => onSelect([record.id]),
          `选择出库记录 ${record.profile_name}`,
        ),
        onClick: () => onSelect([record.id]),
        style: { cursor: 'pointer', height: rowHeight },
      })}
    />
  )
}
