import type { TableColumnsType, TableProps } from 'antd'
import type { PrecisionCuttingTransferRow } from '@/services/apiPrecisionCuttingTransfers'
import { Table } from 'antd'
import { useCallback, useMemo } from 'react'

import StatusPill from '@/ui/StatusPill'
import { TableEmpty } from '@/ui/TableState'
import { zebraRowClassName } from '@/ui/tableStyles'
import { formatDateTime } from '@/utils/format'
import { createKeyboardTableRowProps } from '@/utils/keyboardTableRow'

interface Props {
  loading: boolean
  data: PrecisionCuttingTransferRow[]
  page: number
  pageSize: number
  selectedRowKeys: React.Key[]
  onSelect: (keys: React.Key[]) => void
  scrollY?: number
  rowHeight?: number
  activeRowId?: string | null
  onRowClick?: (record: PrecisionCuttingTransferRow) => void
  /** 空态引导动作（通常为新建按钮），透传给 TableEmpty */
  emptyAction?: React.ReactNode
}

export default function MaterialTransferTable({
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
  emptyAction,
}: Props) {
  const {
    currentPageTransferQuantity,
    customerFilters,
    projectNoFilters,
    productModelFilters,
    lengthFilters,
    targetWorkshopFilters,
  } = useMemo(() => {
    let quantityTotal = 0
    const customers = new Set<string>()
    const projectNos = new Set<string>()
    const productModels = new Set<string>()
    const lengths = new Set<number>()
    const targetWorkshops = new Set<string>()

    for (let index = 0; index < data.length; index += 1) {
      const record = data[index]
      quantityTotal += Number(record.transfer_quantity || 0)

      if (record.customer) {
        customers.add(record.customer)
      }
      if (record.project_no) {
        projectNos.add(record.project_no)
      }
      if (record.product_model) {
        productModels.add(record.product_model)
      }
      if (record.length_mm !== null && record.length_mm !== undefined) {
        lengths.add(record.length_mm)
      }
      if (record.target_workshop) {
        targetWorkshops.add(record.target_workshop)
      }
    }

    return {
      currentPageTransferQuantity: quantityTotal,
      customerFilters: Array.from(customers, v => ({ text: v, value: v })),
      projectNoFilters: Array.from(projectNos, v => ({ text: v, value: v })),
      productModelFilters: Array.from(productModels, v => ({ text: v, value: v })),
      lengthFilters: Array.from(lengths)
        .sort((a, b) => a - b)
        .map(v => ({ text: `${v}mm`, value: v })),
      targetWorkshopFilters: Array.from(targetWorkshops, v => ({ text: v, value: v })),
    }
  }, [data])

  const columns: TableColumnsType<PrecisionCuttingTransferRow> = useMemo(
    () => [
      {
        title: '#',
        key: 'index',
        width: 50,
        fixed: 'left',
        align: 'right',
        render: (_text, _record, index) => (
          <span className="tabular-nums">{(page - 1) * pageSize + index + 1}</span>
        ),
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
        title: '客户',
        dataIndex: 'customer',
        key: 'customer',
        width: 120,
        filters: customerFilters,
        onFilter: (value, record) => record.customer === (value as string),
        filterSearch: true,
        sorter: (a, b) =>
          String(a.customer || '').localeCompare(
            String(b.customer || ''),
            'zh-CN',
          ),
        render: (value: string | null) => value || '-',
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
            { numeric: true, sensitivity: 'base' },
          ),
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
        title: '长度',
        dataIndex: 'length_mm',
        key: 'length_mm',
        width: 80,
        align: 'right',
        filters: lengthFilters,
        onFilter: (value, record) => record.length_mm === (value as number),
        render: (value: number | null) =>
          value == null
            ? (
                '-'
              )
            : (
                <span className="tabular-nums">{value}</span>
              ),
      },
      {
        title: '实际长料数量',
        dataIndex: 'long_material_quantity',
        key: 'long_material_quantity',
        width: 110,
        align: 'right',
        render: (value: number) => (
          <span className="tabular-nums">{value}</span>
        ),
      },
      {
        title: '流程卡长料数量',
        dataIndex: 'process_card_long_material_quantity',
        key: 'process_card_long_material_quantity',
        width: 120,
        align: 'right',
        render: (value: number | null) =>
          value == null
            ? (
                '-'
              )
            : (
                <span className="tabular-nums">{value}</span>
              ),
      },
      {
        title: 'ERP长料数量',
        dataIndex: 'erp_long_material_quantity',
        key: 'erp_long_material_quantity',
        width: 110,
        align: 'right',
        render: (value: number | null) =>
          value == null
            ? (
                '-'
              )
            : (
                <span className="tabular-nums">{value}</span>
              ),
      },
      {
        title: '数据错误责任人',
        dataIndex: 'data_error_responsible',
        key: 'data_error_responsible',
        width: 120,
        render: (value: string | null) => value || '-',
      },
      {
        title: '转移数量',
        dataIndex: 'transfer_quantity',
        key: 'transfer_quantity',
        width: 90,
        align: 'right',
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
      customerFilters,
      projectNoFilters,
      productModelFilters,
      lengthFilters,
      targetWorkshopFilters,
    ],
  )

  const rowSelection: TableProps<PrecisionCuttingTransferRow>['rowSelection']
    = {
      selectedRowKeys,
      onChange: onSelect,
      preserveSelectedRowKeys: true,
    }

  const handleRow = useCallback(
    (record: PrecisionCuttingTransferRow) => ({
      ...(onRowClick
        ? createKeyboardTableRowProps(
            () => onRowClick(record),
            `打开切割转序记录 ${record.id}`,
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
    <Table<PrecisionCuttingTransferRow>
      rowKey={record => record.id}
      rowClassName={zebraRowClassName}
      loading={loading}
      columns={columns}
      dataSource={data}
      rowSelection={rowSelection}
      onRow={handleRow}
      scroll={{ x: 1240, y: scrollY }}
      size="small"
      pagination={false}
      style={{ fontSize: '13px' }}
      locale={{
        emptyText: (
          <TableEmpty
            title="暂无精切转移单"
            description="点击下方按钮创建第一条精切转移单"
            action={emptyAction}
          />
        ),
      }}
      summary={() => (
        <Table.Summary fixed>
          <Table.Summary.Row className="bg-slate-50 dark:bg-slate-800/80">
            <Table.Summary.Cell index={0} />
            <Table.Summary.Cell index={1} colSpan={11}>
              <span className="font-medium text-slate-600 dark:text-slate-300">
                当前页合计
              </span>
            </Table.Summary.Cell>
            <Table.Summary.Cell index={12} align="right">
              <span className="font-bold text-slate-900 tabular-nums dark:text-slate-100">
                {currentPageTransferQuantity}
              </span>
            </Table.Summary.Cell>
            <Table.Summary.Cell index={13} />
            <Table.Summary.Cell index={14} />
          </Table.Summary.Row>
        </Table.Summary>
      )}
    />
  )
}
