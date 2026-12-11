import type { TableColumnsType, TableProps } from 'antd'
import type {
  MaterialTransferOrderProgress,
  MaterialTransferWithEmployee,
} from '@/services/apiMaterialTransfers'
import { Table } from 'antd'
import { memo, useCallback, useMemo } from 'react'

import StatusPill from '@/ui/StatusPill'
import { TableEmpty } from '@/ui/TableState'
import { zebraRowClassName } from '@/ui/tableStyles'
import { formatDateTime } from '@/utils/format'
import { createKeyboardTableRowProps } from '@/utils/keyboardTableRow'
import { OrderProgressCell, OrderStatusCell } from './OrderProgressCell'

interface Props {
  loading: boolean
  data: MaterialTransferWithEmployee[]
  page: number
  pageSize: number
  selectedRowKeys: React.Key[]
  onSelect: (keys: React.Key[]) => void
  scrollY?: number
  rowHeight?: number
  activeRowId?: string | null
  onRowClick?: (record: MaterialTransferWithEmployee) => void
  orderProgressMap: Map<string, MaterialTransferOrderProgress>
}

function MaterialTransferTable({
  loading,
  data,
  page,
  pageSize,
  selectedRowKeys,
  onSelect,
  scrollY = 400,
  rowHeight = 40,
  activeRowId,
  onRowClick,
  orderProgressMap,
}: Props) {
  const {
    currentPageTransferQuantity,
    projectNoFilters,
    productModelFilters,
    operatorFilters,
    targetWorkshopFilters,
  } = useMemo(() => {
    let quantityTotal = 0
    const projectNos = new Set<string>()
    const productModels = new Set<string>()
    const operators = new Set<string>()
    const targetWorkshops = new Set<string>()

    for (let index = 0; index < data.length; index += 1) {
      const record = data[index]
      quantityTotal += Number(record.transfer_quantity || 0)

      if (record.project_no) {
        projectNos.add(record.project_no)
      }
      if (record.product_model) {
        productModels.add(record.product_model)
      }
      for (let opIndex = 0; opIndex < record.operator_names.length; opIndex += 1) {
        const name = record.operator_names[opIndex]
        if (name) {
          operators.add(name)
        }
      }
      if (record.target_workshop) {
        targetWorkshops.add(record.target_workshop)
      }
    }

    return {
      currentPageTransferQuantity: quantityTotal,
      projectNoFilters: Array.from(projectNos, v => ({ text: v, value: v })),
      productModelFilters: Array.from(productModels, v => ({ text: v, value: v })),
      operatorFilters: Array.from(operators, v => ({ text: v, value: v })),
      targetWorkshopFilters: Array.from(targetWorkshops, v => ({ text: v, value: v })),
    }
  }, [data])

  const columns: TableColumnsType<MaterialTransferWithEmployee> = useMemo(
    () => [
      {
        title: '#',
        key: 'index',
        width: 50,
        fixed: 'left',
        render: (_text, _record, index) => (page - 1) * pageSize + index + 1,
      },
      {
        title: '创建时间',
        dataIndex: 'created_at',
        key: 'created_at',
        width: 165,
        sorter: (a, b) => {
          const at = a.created_at ? new Date(a.created_at).getTime() : 0
          const bt = b.created_at ? new Date(b.created_at).getTime() : 0
          return at - bt
        },
        sortDirections: ['descend', 'ascend'],
        render: (text: string) => formatDateTime(text),
      },
      {
        title: '审核状态',
        dataIndex: 'is_audited',
        key: 'is_audited',
        width: 90,
        filters: [
          { text: '已审核', value: true },
          { text: '待审核', value: false },
        ],
        onFilter: (value, record) => record.is_audited === value,
        render: (value: boolean) => (
          <StatusPill tone={value ? 'success' : 'neutral'}>
            {value ? '已审核' : '待审核'}
          </StatusPill>
        ),
      },
      {
        title: '项目号',
        dataIndex: 'project_no',
        key: 'project_no',
        width: 130,
        filters: projectNoFilters,
        onFilter: (value, record) => record.project_no === (value as string),
        filterSearch: true,
        sorter: (a, b) =>
          String(a.project_no || '').localeCompare(
            String(b.project_no || ''),
            'zh-CN',
            {
              numeric: true,
              sensitivity: 'base',
            },
          ),
        defaultSortOrder: 'ascend',
      },
      {
        title: '订单进度',
        key: 'order_progress',
        width: 130,
        render: (_text, record) => {
          const projectNo = record.project_no?.trim()
          const progress = projectNo
            ? orderProgressMap.get(projectNo)
            : undefined
          return <OrderProgressCell progress={progress} />
        },
      },
      {
        title: '订单状态',
        key: 'order_status',
        width: 100,
        render: (_text, record) => {
          const projectNo = record.project_no?.trim()
          const progress = projectNo
            ? orderProgressMap.get(projectNo)
            : undefined
          return <OrderStatusCell progress={progress} />
        },
      },
      {
        title: '型号',
        dataIndex: 'product_model',
        key: 'product_model',
        width: 130,
        filters: productModelFilters,
        onFilter: (value, record) => record.product_model === (value as string),
        filterSearch: true,
        render: (value: string | null) => value || '-',
      },
      {
        title: '客户型号',
        dataIndex: 'customer_model',
        key: 'customer_model',
        width: 130,
        render: (value: string | null) => value || '-',
      },
      {
        title: '表面处理',
        dataIndex: 'product_category',
        key: 'product_category',
        width: 110,
        render: (value: string | null | undefined) => value || '-',
      },
      {
        title: '颜色',
        dataIndex: 'color_name',
        key: 'color_name',
        width: 110,
        render: (value: string | null | undefined) => value || '-',
      },
      {
        title: '长度',
        dataIndex: 'length_mm',
        key: 'length_mm',
        width: 80,
        render: (value: number | null) => value ?? '-',
      },
      {
        title: '转移数量',
        dataIndex: 'transfer_quantity',
        key: 'transfer_quantity',
        width: 90,
        render: (value: number) => (
          <span className="font-semibold text-slate-700 tabular-nums">
            {value}
          </span>
        ),
      },
      {
        title: '操作人',
        key: 'operator_names',
        width: 160,
        filters: operatorFilters,
        onFilter: (value, record) =>
          record.operator_names.includes(value as string),
        filterSearch: true,
        render: (_text, record) => record.operator_names.join('、') || '-',
      },
      {
        title: '接收车间',
        dataIndex: 'target_workshop',
        key: 'target_workshop',
        width: 110,
        fixed: 'right',
        filters: targetWorkshopFilters,
        onFilter: (value, record) =>
          record.target_workshop === (value as string),
        render: (value: string | null) =>
          value
            ? (
                <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                  {value}
                </span>
              )
            : (
                '-'
              ),
      },
    ],
    [
      page,
      pageSize,
      projectNoFilters,
      productModelFilters,
      operatorFilters,
      targetWorkshopFilters,
      orderProgressMap,
    ],
  )

  const rowSelection: TableProps<MaterialTransferWithEmployee>['rowSelection']
    = {
      selectedRowKeys,
      onChange: onSelect,
      preserveSelectedRowKeys: true,
    }

  const handleRow = useCallback(
    (record: MaterialTransferWithEmployee) => ({
      ...(onRowClick
        ? createKeyboardTableRowProps(
            () => onRowClick(record),
            `打开转序记录 ${record.id}`,
          )
        : {}),
      onClick: () => onRowClick?.(record),
      style: {
        cursor: onRowClick ? 'pointer' : undefined,
        backgroundColor:
          record.id && record.id === activeRowId
            ? 'var(--table-active-row-bg)'
            : undefined,
        height: rowHeight,
      },
    }),
    [activeRowId, onRowClick, rowHeight],
  )

  return (
    <Table<MaterialTransferWithEmployee>
      rowKey={record => record.id}
      rowClassName={zebraRowClassName}
      locale={{ emptyText: <TableEmpty title="暂无物料转移单" description="请新建转移单或调整筛选条件" /> }}
      loading={loading}
      columns={columns}
      dataSource={data}
      rowSelection={rowSelection}
      onRow={handleRow}
      scroll={{ x: 1720, y: scrollY }}
      size="small"
      pagination={false}
      style={{ fontSize: '13px' }}
      summary={() => (
        <Table.Summary fixed>
          <Table.Summary.Row className="bg-slate-50 dark:bg-slate-800/80">
            <Table.Summary.Cell index={0} />
            <Table.Summary.Cell index={1} colSpan={11}>
              <span className="font-medium text-slate-600 dark:text-slate-300">
                当前页合计
              </span>
            </Table.Summary.Cell>
            <Table.Summary.Cell index={12}>
              <span className="font-bold text-slate-900 tabular-nums dark:text-slate-100">
                {currentPageTransferQuantity}
              </span>
            </Table.Summary.Cell>
            <Table.Summary.Cell index={13} colSpan={2} />
          </Table.Summary.Row>
        </Table.Summary>
      )}
    />
  )
}

export default memo(MaterialTransferTable)
