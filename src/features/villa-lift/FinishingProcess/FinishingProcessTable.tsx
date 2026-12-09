import type { TableColumnsType, TableProps } from 'antd'
import type { VillaLiftFinishingRecordWithOrder } from '@/services/apiVillaLiftFinishing'
import { PencilSquareIcon } from '@heroicons/react/16/solid'
import { Button, Table, Tooltip } from 'antd'
import dayjs from 'dayjs'

import { memo, useCallback, useMemo } from 'react'
import StatusPill from '@/ui/StatusPill'
import { TableEmpty } from '@/ui/TableState'
import { zebraRowClassName } from '@/ui/tableStyles'

// ----------------------------------------------------------------
// Types
// ----------------------------------------------------------------

interface FinishingProcessTableProps {
  data: VillaLiftFinishingRecordWithOrder[]
  loading: boolean
  canEdit: boolean
  selectedRowKeys: string[]
  onSelectionChange: (keys: string[]) => void
  onEdit: (record: VillaLiftFinishingRecordWithOrder) => void
  scrollY?: number
  rowHeight?: number
}

// ----------------------------------------------------------------
// Component
// ----------------------------------------------------------------

function FinishingProcessTable({
  data,
  loading,
  canEdit,
  selectedRowKeys,
  onSelectionChange,
  onEdit,
  scrollY,
  rowHeight = 40,
}: FinishingProcessTableProps) {
  const columns: TableColumnsType<VillaLiftFinishingRecordWithOrder> = useMemo(
    () => [
      {
        title: '项目名称',
        dataIndex: ['order', 'project_name'],
        key: 'project_name',
        width: 160,
        ellipsis: true,
        fixed: 'left' as const,
        render: (v: string) => <span className="font-medium">{v}</span>,
      },
      {
        title: '客户',
        dataIndex: ['order', 'customer'],
        key: 'customer',
        width: 100,
        ellipsis: true,
        fixed: 'left' as const,
      },
      {
        title: '产品',
        dataIndex: ['order', 'product_name'],
        key: 'product_name',
        width: 120,
        ellipsis: true,
        fixed: 'left' as const,
      },
      {
        title: '型号',
        dataIndex: 'model',
        key: 'model',
        width: 120,
        ellipsis: true,
        render: (v: string) => <StatusPill tone="neutral">{v}</StatusPill>,
      },
      {
        title: '名称',
        dataIndex: 'name',
        key: 'name',
        width: 120,
        ellipsis: true,
        render: (v: string) => v || '-',
      },
      {
        title: '规格',
        dataIndex: 'spec',
        key: 'spec',
        width: 120,
        ellipsis: true,
        render: (v: string) => v || '-',
      },
      {
        title: '工序',
        dataIndex: 'operation',
        key: 'operation',
        width: 120,
        ellipsis: true,
        render: (v: string) =>
          v ? <StatusPill tone="info">{v}</StatusPill> : '-',
      },
      {
        title: '加工数量',
        dataIndex: 'process_quantity',
        key: 'process_quantity',
        width: 90,
        align: 'right' as const,
      },
      {
        title: '原料报废',
        dataIndex: 'raw_scrap_quantity',
        key: 'raw_scrap_quantity',
        width: 90,
        align: 'right' as const,
        render: (v: number) =>
          v > 0 ? <span className="text-orange-500">{v}</span> : v,
      },
      {
        title: '加工报废',
        dataIndex: 'process_scrap_quantity',
        key: 'process_scrap_quantity',
        width: 90,
        align: 'right' as const,
        render: (v: number) =>
          v > 0 ? <span className="text-orange-500">{v}</span> : v,
      },
      {
        title: '备注',
        dataIndex: 'remarks',
        key: 'remarks',
        ellipsis: true,
        render: (v: string) => v || '-',
      },
      {
        title: '操作人',
        dataIndex: 'operator',
        key: 'operator',
        width: 100,
        ellipsis: true,
        render: (v: string) => v || '-',
      },
      {
        title: '录入时间',
        dataIndex: 'created_at',
        key: 'created_at',
        width: 150,
        render: (v: string) => (v ? dayjs(v).format('YYYY-MM-DD HH:mm') : '-'),
      },
      ...(canEdit
        ? [
            {
              title: '操作',
              key: 'action',
              width: 70,
              fixed: 'right' as const,
              render: (
                _: unknown,
                record: VillaLiftFinishingRecordWithOrder,
              ) => (
                <div className="flex items-center gap-1">
                  <Tooltip title="编辑">
                    <Button
                      type="text"
                      size="small"
                      icon={<PencilSquareIcon className="size-4" />}
                      aria-label={`编辑加工记录 ${record.model || record.id}`}
                      onClick={() => onEdit(record)}
                    />
                  </Tooltip>
                </div>
              ),
            },
          ]
        : []),
    ],
    [canEdit, onEdit],
  )

  const handleRow = useCallback(
    () => ({ style: { height: rowHeight } }),
    [rowHeight],
  )

  const rowSelection = useMemo<
    TableProps<VillaLiftFinishingRecordWithOrder>['rowSelection']
  >(() => ({
    selectedRowKeys,
    onChange: keys => onSelectionChange(keys as string[]),
  }), [onSelectionChange, selectedRowKeys])

  return (
    <Table
      rowKey="id"
      columns={columns}
      dataSource={data}
      loading={loading}
      pagination={false}
      scroll={{ x: 1450, y: scrollY }}
      size="small"
      rowClassName={zebraRowClassName}
      locale={{
        emptyText: (
          <TableEmpty
            title="暂无加工记录"
            description="点击上方「添加」录入加工工序记录"
          />
        ),
      }}
      rowSelection={rowSelection}
      onRow={handleRow}
    />
  )
}

export default memo(FinishingProcessTable)
