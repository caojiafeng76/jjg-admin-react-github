import type { TableColumnsType } from 'antd'
import type { ViewControl } from '../useTableView'
import type { JintanPartsData } from '@/services/apiJintanPartsData'
import { Button } from 'antd'

import { useMemo } from 'react'
import { TableEmpty } from '@/ui/TableState'
import { formatDateTime } from '@/utils/format'
import { createKeyboardTableRowProps } from '@/utils/keyboardTableRow'
import JintanTable from '../JintanTable'

interface Props {
  control?: ViewControl
  loading: boolean
  data: JintanPartsData[]
  selectedRowKeys: React.Key[]
  onSelect: (keys: React.Key[]) => void
  page: number
  pageSize: number
  scrollY?: number
  rowHeight?: number
  emptyAction?: React.ReactNode
  /** 打开行详情抽屉（库存/出入库）；不传时不渲染操作列 */
  onOpenDetail?: (record: JintanPartsData) => void
}

export default function JintanPartsDataTable({ control, loading, data, selectedRowKeys, onSelect, page, pageSize, scrollY = 400, rowHeight = 40, emptyAction, onOpenDetail }: Props) {
  const columns: TableColumnsType<JintanPartsData> = useMemo(() => {
    const base: TableColumnsType<JintanPartsData> = [
      {
        title: '#',
        key: '#',
        width: 60,
        fixed: 'left',
        render: (_value, _record, index) => (page - 1) * pageSize + index + 1,
      },
      {
        title: '类别',
        dataIndex: 'part_category',
        key: 'part_category',
        width: 80,
        fixed: 'left',
      },
      {
        title: '类型',
        dataIndex: 'item_type',
        key: 'item_type',
        width: 70,
        fixed: 'left',
      },
      {
        title: '名称',
        dataIndex: 'part_name',
        key: 'part_name',
        width: 200,
        fixed: 'left',
      },
      {
        title: '规格',
        dataIndex: 'specification',
        key: 'specification',
        width: 150,
        render: (value: string | null | undefined) => value || '-',
      },
      {
        title: '颜色',
        dataIndex: 'color',
        key: 'color',
        width: 100,
        render: (value: string | null | undefined) => value || '-',
      },
      {
        title: '材质',
        dataIndex: 'material',
        key: 'material',
        width: 120,
        render: (value: string | null | undefined) => value || '-',
      },
      {
        title: '采购厂家',
        dataIndex: 'supplier',
        key: 'supplier',
        width: 150,
        render: (value: string | null | undefined) => value || '-',
      },
      {
        title: '备注',
        dataIndex: 'remarks',
        key: 'remarks',
        width: 220,
        render: (value: string | null | undefined) => value || '-',
      },
      {
        title: '更新时间',
        dataIndex: 'updated_at',
        key: 'updated_at',
        width: 180,
        render: (value: string) => formatDateTime(value),
      },
    ]

    if (onOpenDetail) {
      base.push({
        title: '库存/出入库',
        key: 'inventory-detail',
        width: 120,
        fixed: 'right',
        render: (_value, record) => (
          <Button
            type="link"
            size="small"
            onClick={(event) => {
              event.stopPropagation()
              onOpenDetail(record)
            }}
          >
            查看
          </Button>
        ),
      })
    }

    return base
  }, [onOpenDetail, page, pageSize])

  const rowSelection = useMemo(
    () => ({
      selectedRowKeys,
      onChange: (keys: React.Key[]) => onSelect(keys),
    }),
    [onSelect, selectedRowKeys],
  )

  return (
    <JintanTable<JintanPartsData>
      control={control}
      rowKey="id"
      loading={loading}
      columns={columns}
      dataSource={data}
      rowSelection={rowSelection}
      pagination={false}
      scroll={{ x: onOpenDetail ? 1490 : 1370, y: scrollY }}
      size="small"
      locale={{
        emptyText: (
          <TableEmpty
            title="暂无配件资料"
            description="点击下方按钮创建第一条配件资料"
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
          `选择配件 ${record.id}`,
        ),
        onClick: () => onSelect([record.id]),
        style: { cursor: 'pointer', height: rowHeight },
      })}
    />
  )
}
