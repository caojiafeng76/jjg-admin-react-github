import type { TableColumnsType, TableProps } from 'antd'
import type { Key } from 'react'
import type { ISyneyItem } from '@/types'
import { Table } from 'antd'
import { useMemo } from 'react'
import { TableEmpty } from '@/ui/TableState'
import { SUMMARY_ROW_CLASS_NAME, zebraRowClassName } from '@/ui/tableStyles'
import { createKeyboardTableRowProps } from '@/utils/keyboardTableRow'
import { toggleTableSelectionKey, useTableSelection } from '../useTableSelection'

interface Props {
  loading: boolean
  data: ISyneyItem[]
  page: number
  pageSize: number
  scrollY?: number
}

export default function DetailTable({
  loading,
  data,
  page,
  pageSize,
  scrollY = 400,
}: Props) {
  const { tableSelectedKeys, setTableSelectedKeys } = useTableSelection()

  const currentPageTotalQty = useMemo(
    () =>
      data.reduce(
        (sum, item) => sum + Number(item.Qty || 0),
        0,
      ),
    [data],
  )

  const columns = useMemo<TableColumnsType<ISyneyItem>>(() => [
    {
      title: '#',
      key: 'index',
      width: 50,
      fixed: 'left',
      align: 'right',
      render: (_text, _record, index) => (
        <span className="tabular-nums">
          {(page - 1) * pageSize + index + 1}
        </span>
      ),
    },
    {
      title: '件号',
      dataIndex: 'PartNo',
      key: 'PartNo',
      width: 180,
      sorter: (a, b) =>
        String(a.PartNo || '').localeCompare(String(b.PartNo || ''), 'zh-CN'),
      render: (value: string | null) => value || '-',
    },
    {
      title: '名称',
      dataIndex: 'PartName',
      key: 'PartName',
      width: 180,
      render: (value: string | null) => value || '-',
    },
    {
      title: '参数规格',
      dataIndex: 'ParamSpec',
      key: 'ParamSpec',
      width: 220,
      ellipsis: true,
      render: (value: string | null) => value || '-',
    },
    {
      title: '名称2',
      dataIndex: 'PartName2',
      key: 'PartName2',
      width: 140,
      render: (value: string | null) => value || '-',
    },
    {
      title: '编号',
      dataIndex: 'PartCode',
      key: 'PartCode',
      width: 120,
      render: (value: string | null) => value || '-',
    },
    {
      title: '型号',
      dataIndex: 'PartModel',
      key: 'PartModel',
      width: 120,
      render: (value: string | null) => value || '-',
    },
    {
      title: '规格',
      dataIndex: 'Spec',
      key: 'Spec',
      width: 240,
      ellipsis: true,
      render: (value: string | null) => value || '-',
    },
    {
      title: '数量',
      dataIndex: 'Qty',
      key: 'Qty',
      width: 90,
      align: 'right',
      render: (value: number | null) =>
        value === null || value === undefined
          ? (
              <span className="text-slate-400 dark:text-slate-500">-</span>
            )
          : (
              <span className="font-semibold text-slate-700 tabular-nums dark:text-slate-200">
                {value}
              </span>
            ),
      sorter: (a, b) => (a.Qty || 0) - (b.Qty || 0),
    },
    {
      title: '合同号',
      dataIndex: 'SONo',
      key: 'SONo',
      width: 200,
      ellipsis: true,
      render: (value: string | null) => value || '-',
    },
  ], [page, pageSize])

  const rowSelection = useMemo<TableProps<ISyneyItem>['rowSelection']>(() => ({
    selectedRowKeys: tableSelectedKeys,
    onChange: (newSelectedRowKeys: Key[]) => {
      setTableSelectedKeys(newSelectedRowKeys)
    },
    preserveSelectedRowKeys: true,
  }), [setTableSelectedKeys, tableSelectedKeys])

  return (
    <Table<ISyneyItem>
      rowSelection={rowSelection}
      rowKey={record => record.id?.toString() ?? ''}
      columns={columns}
      dataSource={data}
      loading={loading}
      pagination={false}
      rowClassName={zebraRowClassName}
      locale={{ emptyText: <TableEmpty title="暂无订单明细" /> }}
      onRow={record =>
        record.id !== undefined && record.id !== null
          ? createKeyboardTableRowProps(
              () => setTableSelectedKeys(toggleTableSelectionKey(tableSelectedKeys, record.id!)),
              `选择订单明细 ${record.PartNo || record.id}`,
            )
          : {}}
      scroll={{ x: 1380, y: scrollY }}
      summary={() => (
        <Table.Summary fixed>
          <Table.Summary.Row className={SUMMARY_ROW_CLASS_NAME}>
            <Table.Summary.Cell index={0} />
            <Table.Summary.Cell index={1} colSpan={8}>
              <span className="font-medium text-slate-600 dark:text-slate-300">当前页合计</span>
            </Table.Summary.Cell>
            <Table.Summary.Cell index={9} align="right">
              <span className="font-bold text-slate-900 tabular-nums dark:text-slate-100">
                {currentPageTotalQty.toLocaleString()}
              </span>
            </Table.Summary.Cell>
            <Table.Summary.Cell index={10} />
          </Table.Summary.Row>
        </Table.Summary>
      )}
    />
  )
}
