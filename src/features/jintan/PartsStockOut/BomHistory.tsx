import { App, Button, Drawer, Input, Modal } from 'antd'
import { useState } from 'react'
import { localRows } from '@/services/jintanTable'
import FormErrorAlert from '@/ui/FormErrorAlert'
import { feedbackText } from '@/utils/feedbackText'
import { formatDateTime } from '@/utils/format'
import JintanTable from '../JintanTable'
import { useLocalView } from '../useTableView'
import { quantity, sourceLabel, statisticsGroups } from './bomPreview'
import { useBomDetail, useBomHistory, useRevokeBom } from './useBom'

export default function BomHistory({ id, onChange, canManage }: { id: string, onChange: (id: string) => void, canManage: boolean }) {
  const { message } = App.useApp()
  const [offset, setOffset] = useState(0)
  const history = useLocalView(() => setOffset(0))
  const lines = useLocalView()
  const all = !!(history.view.filters || history.view.sort)
  const list = useBomHistory(offset, id === 'list', all)
  const batches = localRows((list.data ?? []).map(r => ({ ...r, batchName: `${r.id.slice(0, 8)} · ${r.filename}`, batchStatus: r.revoked_at ? '已撤销' : '已出库' })), history.view)
  const detail = useBomDetail(id === 'list' ? '' : id)
  const b = detail.data
  const revoke = useRevokeBom()
  const [reason, setReason] = useState<string | null>(null)
  async function confirm() {
    if (!reason?.trim() || !b || !canManage || revoke.isPending)
      return
    try {
      await revoke.mutateAsync({ id: b.id, reason: reason.trim() })
      message.success(feedbackText.batch('撤销', '清单出库批次', 1))
      setReason(null)
    }
    catch { /* mutation error is shown in the dialog */ }
  }
  return (
    <>
      <Button
        type="text"
        onClick={() => {
          setOffset(0)
          onChange('list')
        }}
      >导入批次
      </Button>
      <Drawer
        open={!!id}
        size={760}
        destroyOnHidden
        title={id === 'list' ? '清单导入批次' : '清单出库来源'}
        onClose={() => {
          history.change({})
          lines.change({})
          onChange('')
        }}
      >
        {id === 'list'
          ? (
              <>
                <FormErrorAlert error={list.error} />{list.isError && <Button onClick={() => void list.refetch()}>重试</Button>}
                <JintanTable
                  rowKey="id"
                  size="small"
                  pagination={false}
                  control={history}
                  dataSource={all ? batches.slice(offset, offset + 30) : batches}
                  loading={list.isFetching}
                  columns={[
                    { title: '批次 / 文件', dataIndex: 'batchName', render: (_, r) => <Button type="link" onClick={() => onChange(r.id)}>{r.id.slice(0, 8)} · {r.filename}</Button> },
                    { title: '操作人', dataIndex: 'operator' },
                    { title: '出库数', dataIndex: 'total' },
                    { title: '导入时间', dataIndex: 'created_at', render: (_, r) => formatDateTime(r.created_at) },
                    { title: '状态', dataIndex: 'batchStatus', render: (_, r) => r.revoked_at ? '已撤销' : '已出库' },
                  ]}
                />
                <div className="mt-3 flex justify-end gap-2"><Button disabled={!offset} onClick={() => setOffset(offset - 30)}>上一页</Button><Button disabled={all ? offset + 30 >= batches.length : list.data?.length !== 30} onClick={() => setOffset(offset + 30)}>下一页</Button></div>
              </>
            )
          : (
              <>
                <Button
                  type="link"
                  onClick={() => {
                    lines.change({})
                    onChange('list')
                  }}
                >返回批次列表
                </Button>
                <FormErrorAlert error={detail.error} />
                {detail.isLoading && '正在读取批次…'}
                {b && (
                  <div className="space-y-3">
                    <strong>{b.filename} · 清单总量 {quantity(b.lines)} · 出库 {b.total} 件</strong>
                    {statisticsGroups(b.lines).map(g => <div key={g.name}>仅统计 · {g.name} {g.quantity}{g.meters === null ? ' 份' : ` 条 · ${g.meters.toFixed(3)} 米`}</div>)}
                    <div>批次 {b.id} · {b.operator} · {formatDateTime(b.created_at)}</div>
                    {b.revoked_at
                      ? <div>已撤销 · {b.revoker} · {formatDateTime(b.revoked_at)} · {b.reason}</div>
                      : (
                          <Button
                            danger
                            disabled={!canManage}
                            onClick={() => {
                              revoke.reset()
                              setReason('')
                            }}
                          >撤销本批出库
                          </Button>
                        )}
                    <JintanTable
                      size="small"
                      rowKey={r => `${r.sheetName}:${r.rowNumber}`}
                      control={lines}
                      dataSource={localRows(b.lines.map(r => ({ ...r, sheet: `${r.sheetName} / ${r.rowNumber}`, source: sourceLabel(r), processing: r.inventoryId ? `出库 · ${r.target.join(' ')}` : '仅统计，不扣库存' })), lines.view)}
                      pagination={false}
                      columns={[
                        { title: '订单号', dataIndex: 'orderNo' },
                        { title: '工作表 / 行', dataIndex: 'sheet', render: (_, r) => `${r.sheetName} / ${r.rowNumber}` },
                        { title: '原始配件', dataIndex: 'source', render: (_, r) => sourceLabel(r) },
                        { title: '原始备注', dataIndex: 'remarks' },
                        { title: '库存处理', dataIndex: 'processing', render: (_, r) => r.inventoryId ? `出库 · ${r.target.join(' ')}` : '仅统计，不扣库存' },
                        { title: '数量', dataIndex: 'quantity' },
                      ]}
                    />
                  </div>
                )}
              </>
            )}
      </Drawer>
      <Modal
        title={`撤销整批并回补 ${b?.total} 件库存？`}
        open={reason !== null}
        okText="确认撤销"
        okButtonProps={{ danger: true, disabled: !reason?.trim() }}
        confirmLoading={revoke.isPending}
        onOk={confirm}
        onCancel={() => {
          if (!revoke.isPending)
            setReason(null)
        }}
      >
        <FormErrorAlert error={revoke.error} />
        <p>{b?.filename} · 请在撤销后重新上传修正的完整清单。</p>
        <Input.TextArea maxLength={500} value={reason ?? ''} placeholder="请填写撤销原因" onChange={e => setReason(e.target.value)} />
      </Modal>
    </>
  )
}
