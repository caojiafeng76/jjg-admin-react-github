import { App, Button, Drawer, Input, Modal, Table } from 'antd'
import { useState } from 'react'
import FormErrorAlert from '@/ui/FormErrorAlert'
import { feedbackText } from '@/utils/feedbackText'
import { formatDateTime } from '@/utils/format'
import { quantity, sourceLabel, statisticsGroups } from './bomPreview'
import { useBomDetail, useBomHistory, useRevokeBom } from './useBom'

export default function BomHistory({ id, onChange, canManage }: { id: string, onChange: (id: string) => void, canManage: boolean }) {
  const { message } = App.useApp()
  const [offset, setOffset] = useState(0)
  const list = useBomHistory(offset, id === 'list')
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
      <Drawer open={!!id} size={760} destroyOnHidden title={id === 'list' ? '清单导入批次' : '清单出库来源'} onClose={() => onChange('')}>
        {id === 'list'
          ? (
              <>
                <FormErrorAlert error={list.error} />
                <Table
                  rowKey="id"
                  size="small"
                  pagination={false}
                  dataSource={list.data}
                  loading={list.isFetching}
                  columns={[
                    { title: '批次 / 文件', render: (_, r) => <Button type="link" onClick={() => onChange(r.id)}>{r.id.slice(0, 8)} · {r.filename}</Button> },
                    { title: '操作人', dataIndex: 'operator' },
                    { title: '出库数', dataIndex: 'total' },
                    { title: '导入时间', render: (_, r) => formatDateTime(r.created_at) },
                    { title: '状态', render: (_, r) => r.revoked_at ? '已撤销' : '已出库' },
                  ]}
                />
                <div className="mt-3 flex justify-end gap-2"><Button disabled={!offset} onClick={() => setOffset(offset - 30)}>上一页</Button><Button disabled={list.data?.length !== 30} onClick={() => setOffset(offset + 30)}>下一页</Button></div>
              </>
            )
          : (
              <>
                <Button type="link" onClick={() => onChange('list')}>返回批次列表</Button>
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
                    <Table
                      size="small"
                      rowKey={r => `${r.sheetName}:${r.rowNumber}`}
                      dataSource={b.lines}
                      pagination={false}
                      columns={[
                        { title: '订单号', dataIndex: 'orderNo' },
                        { title: '工作表 / 行', render: (_, r) => `${r.sheetName} / ${r.rowNumber}` },
                        { title: '原始配件', render: (_, r) => sourceLabel(r) },
                        { title: '原始备注', dataIndex: 'remarks' },
                        { title: '库存处理', render: (_, r) => r.inventoryId ? `出库 · ${r.target.join(' ')}` : '仅统计，不扣库存' },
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
