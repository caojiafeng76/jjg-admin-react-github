import type { TableColumnsType } from 'antd'
import type { OrderResult, SyncReport } from '@/services/apiYoumaiUnprintedOrders'
import { CloudArrowDownIcon } from '@heroicons/react/16/solid'
import { App, Modal, Table } from 'antd'
import { useRef, useState } from 'react'
import PermissionButton from '@/ui/PermissionButton'
import StatusPill from '@/ui/StatusPill'
import { getUserErrorMessage } from '@/utils/errorHandler'
import { feedbackText } from '@/utils/feedbackText'
import { YOUMAI_MANAGE_PERMISSION_KEY } from '../permissions'
import { useSyncYoumaiUnprintedOrders } from './useYoumaiFinishedGoodsStockOut'

type ImportedLine = OrderResult['lines'][number] & { printed: boolean }

const COLUMNS: TableColumnsType<ImportedLine> = [
  { title: '采购订单号', dataIndex: 'purchase_order_no', width: 182 },
  { title: '行号', dataIndex: 'purchase_order_line_no', width: 52 },
  { title: '合同号', dataIndex: 'contract_no', width: 134, render: (v: string) => v || '—' },
  { title: '物料编码', dataIndex: 'material_code', width: 124 },
  { title: '物料名称', dataIndex: 'material_name', width: 112 },
  { title: '数量', dataIndex: 'stock_out_quantity', width: 72, align: 'right' },
  { title: '交货日期', dataIndex: 'delivery_date', width: 108 },
  {
    title: '优迈打印',
    dataIndex: 'printed',
    width: 98,
    fixed: 'end',
    render: (printed: boolean) => <StatusPill tone={printed ? 'success' : 'warning'}>{printed ? '已确认' : '待核对'}</StatusPill>,
  },
]

const GROUPS = [
  ['conflict', '数据冲突，整单暂停', 'danger'],
  ['failed', '导入失败', 'danger'],
  ['pending', '已导入，优迈打印待核对，下次获取时自动重试', 'warning'],
  ['busy', '处理中', 'info'],
  ['retried', '已确认补标', 'success'],
  ['existing', '已存在，跳过', 'neutral'],
] as const

function SyncDetails({ report }: { report: SyncReport }) {
  const { results, interruption } = report
  const added = results.filter(row => row.lines.length)
  const lines = added.flatMap(row => row.lines.map(line => ({ ...line, printed: row.status === 'imported' })))
  const printed = results.filter(row => row.status === 'imported' || row.status === 'retried').length
  const skipped = results.filter(row => row.status === 'existing').length
  const failed = results.filter(row => row.status === 'failed' || row.status === 'conflict').length
  const pending = results.filter(row => row.status === 'pending').length
  return (
    <div className="flex max-h-[65vh] flex-col gap-3 overflow-auto">
      <div className="text-text-secondary" role="status">
        共处理 {results.length} 张，新增 {added.length} 张共 {lines.length} 行，跳过 {skipped} 张，失败或冲突 {failed} 张。优迈已确认打印 {printed} 张，待补标 {pending} 张。
      </div>
      {interruption && <div role="alert" className="text-error">{interruption}</div>}
      {GROUPS.map(([status, label, tone]) => {
        const orders = results.filter(row => row.status === status)
        if (!orders.length)
          return null
        return (
          <section key={status}>
            <StatusPill tone={tone}>{label}（{orders.length} 张）</StatusPill>
            {orders.map(row => (
              <div key={row.orderNo} className="mt-1 break-words">
                <strong>{row.orderNo}</strong>
                {row.reason && ` · ${row.reason}`}
              </div>
            ))}
          </section>
        )
      })}
      {lines.length > 0 && (
        <section>
          <h4 className="mb-2">{feedbackText.imported('待审核出库明细', lines.length)}</h4>
          <Table<ImportedLine>
            size="small"
            dataSource={lines}
            columns={COLUMNS}
            rowKey={line => JSON.stringify([line.purchase_order_no, line.purchase_order_line_no])}
            pagination={false}
            scroll={{ x: 882, y: 320 }}
          />
        </section>
      )}
    </div>
  )
}

export default function YoumaiUnprintedOrders({ disabled }: { disabled: boolean }) {
  const { message } = App.useApp()
  const sync = useSyncYoumaiUnprintedOrders()
  const [report, setReport] = useState<SyncReport | null>(null)
  const runningRef = useRef(false)

  async function handleSync() {
    if (disabled || runningRef.current)
      return
    runningRef.current = true
    try {
      const result = await sync.mutateAsync(undefined)
      if (!result.interruption && result.results.every(row => row.status === 'existing'))
        message.info('没有新订单')
      else
        setReport(result)
    }
    catch (error) {
      message.error(getUserErrorMessage(error, feedbackText.failed('获取', '优迈未打印订单')))
    }
    finally {
      runningRef.current = false
    }
  }
  return (
    <>
      <PermissionButton
        type="text"
        icon={<CloudArrowDownIcon className="size-4" />}
        permissionKey={YOUMAI_MANAGE_PERMISSION_KEY}
        noPermissionTip="无优迈模块操作权限"
        disabled={disabled || sync.isPending}
        loading={sync.isPending}
        onClick={handleSync}
      >
        {sync.isPending ? '正在获取并导入订单' : '获取未打印订单'}
      </PermissionButton>
      <Modal
        open={!!report}
        title="未打印订单处理结果"
        width={960}
        footer={null}
        destroyOnHidden
        onCancel={() => setReport(null)}
      >
        {report && <SyncDetails report={report} />}
      </Modal>
    </>
  )
}
