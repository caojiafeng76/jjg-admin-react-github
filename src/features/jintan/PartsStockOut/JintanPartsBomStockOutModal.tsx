import type { BomPreview } from './bomPreview'
import type { ParsedBomWorkbookResult } from './bomStockOutMatching'
import type { JintanPartsInventoryOption as Stock } from '@/services/apiJintanPartsInventory'
import { Alert, App, Button, Modal, Select, Upload } from 'antd'
import { useMemo, useRef, useState } from 'react'
import { checkBom } from '@/services/apiJintanBom'
import ExcelParseErrorList from '@/ui/ExcelParseErrorList'
import FormErrorAlert from '@/ui/FormErrorAlert'
import ImportButton from '@/ui/ImportButton'
import { feedbackText } from '@/utils/feedbackText'
import { PreviewTable } from '../JintanTable'
import { applyBomChoices, prepareBomPreview, quantity, sourceKey, sourceLabel } from './bomPreview'
import { formatInventoryOptionLabel, isStatisticsOnly } from './bomStockOutMatching'
import { useConfirmBom } from './useBom'
import { useAllJintanPartsInventoryOptions } from './useJintanPartsStockOut'

interface Draft { file: File, parsed: ParsedBomWorkbookResult, preview: BomPreview, stocks: Stock[] }
const loadBomExcel = () => import('@/utils/jintanPartsBomStockOutExcel')
export default function JintanPartsBomStockOutModal({ permissionKey, disabled = false }: { permissionKey?: string, disabled?: boolean }) {
  const { message, modal } = App.useApp()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const [warnings, setWarnings] = useState<string[]>([])
  const [draft, setDraft] = useState<Draft>()
  const [choices, setChoices] = useState<Record<string, string>>({})
  const [confirmed, setConfirmed] = useState(false)
  const [edit, setEdit] = useState(false)
  const controllerRef = useRef<AbortController | null>(null)
  const { refetch } = useAllJintanPartsInventoryOptions(false)
  const mutation = useConfirmBom()
  const prepared = useMemo(() => draft && prepareBomPreview(draft.parsed, draft.preview, draft.stocks), [draft])
  const plan = useMemo(() => prepared && applyBomChoices(prepared, choices), [prepared, choices])
  const stockOptions = useMemo(() => draft?.stocks.map(s => ({ value: s.id, label: `${s.material} ${formatInventoryOptionLabel(s)}` })), [draft])
  const pending = plan?.groups.filter(g => g.remember) ?? []
  const review = plan?.groups.filter(g => g.remember || (edit && g.rule)) ?? []
  const invalid = plan?.totals.some(t => t.quantity > 2147483647 || t.stock.quantity - t.quantity < -2147483648)
  const missing = pending.some(g => !g.stock)
  const negative = plan?.totals.filter(t => t.stock.quantity < t.quantity).length ?? 0
  function reset() {
    controllerRef.current?.abort()
    setDraft(undefined)
    setChoices({})
    setConfirmed(false)
    setEdit(false)
    setError(null)
    setWarnings([])
    setBusy(false)
  }
  async function read(file: File) {
    reset()
    const task = new AbortController()
    controllerRef.current = task
    setBusy(true)
    try {
      if (!/\.xlsx?$/i.test(file.name))
        throw new Error('请选择 .xlsx 或 .xls 文件')
      const { parseJintanPartsBomWorkbook } = await loadBomExcel()
      const parsed = await parseJintanPartsBomWorkbook(file)
      if (task.signal.aborted)
        return
      if (parsed.warnings.length || parsed.skippedSheets.length) {
        setWarnings([...parsed.warnings, ...parsed.skippedSheets.map(name => `无法完整读取工作表「${name}」`)])
        return
      }
      const [preview, inventory] = await Promise.all([checkBom([...new Set(parsed.rawItems.map(i => i.orderNo))], [...new Set(parsed.rawItems.filter(i => !isStatisticsOnly(i)).map(sourceKey))], task.signal), refetch()])
      if (inventory.error)
        throw inventory.error
      if (!task.signal.aborted)
        setDraft({ file, parsed, preview, stocks: inventory.data ?? [] })
    }
    catch (e) {
      if (!task.signal.aborted)
        setError(e)
    }
    finally {
      if (!task.signal.aborted)
        setBusy(false)
    }
  }
  function accept() {
    if (pending.some(g => g.rule)) {
      modal.confirm({ title: '确认更新仓库共享对应关系？', content: '后续所有操作员导入同款配件时都会使用本次选择。', onOk: () => setConfirmed(true) })
    }
    else {
      setConfirmed(true)
    }
  }
  const blocked = disabled || busy || !plan?.stockTotal || missing || invalid || (!confirmed && pending.length > 0)
  async function submit() {
    if (blocked || !plan || !draft || mutation.isPending)
      return
    try {
      await mutation.mutateAsync({ filename: draft.file.name, lines: plan.lines })
      message.success(feedbackText.batch('生成', '配件出库记录', plan.totals.length))
      setOpen(false)
      reset()
    }
    catch (e) {
      setError(e)
    }
  }
  return (
    <>
      <ImportButton permissionKey={permissionKey} disabled={disabled} onClick={() => setOpen(true)} onPreload={() => void loadBomExcel()}>清单导入出库</ImportButton>
      <Modal
        styles={{ body: { maxHeight: '70vh', overflowY: 'auto' } }}
        title="凉亭清单导入出库"
        open={open}
        destroyOnHidden
        width={960}
        onCancel={() => {
          if (!mutation.isPending) {
            reset()
            setOpen(false)
          }
        }}
        confirmLoading={mutation.isPending}
        okButtonProps={{ disabled: blocked }}
        okText={plan ? `确认出库（${plan.stockTotal.toLocaleString('zh-CN')} 件）` : '确认出库'}
        onOk={submit}
      >
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <Upload
              accept=".xlsx,.xls"
              maxCount={1}
              showUploadList={false}
              disabled={busy || mutation.isPending}
              beforeUpload={(file) => {
                void read(file)
                return Upload.LIST_IGNORE
              }}
            >
              <Button loading={busy} disabled={mutation.isPending}>{draft ? '重新上传' : '选择凉亭清单'}</Button>
            </Upload>
            <span>{draft?.file.name ?? '自动汇总各工作表的螺钉、螺母、铆钉和备注为“外购”的其他配件'}</span>
            {draft && <Button type="link" disabled={mutation.isPending} onClick={() => void read(draft.file)}>重新预检</Button>}
          </div>
          <FormErrorAlert error={error} />
          {warnings.length > 0 && <Alert type="error" title="请修正清单后重新上传" description={<ExcelParseErrorList errors={warnings} />} />}
          {plan && draft && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 p-3 tabular-nums dark:bg-slate-800">
                <div className="flex w-full flex-wrap items-center justify-between gap-2">
                  <strong>本次 {plan.orders} 单 · 清单总量 {plan.total.toLocaleString('zh-CN')}</strong>
                  <strong className="text-primary">预计出库 {plan.stockTotal.toLocaleString('zh-CN')} 件</strong>
                  <span>仅统计 {plan.countedTotal}</span>
                </div>
                <span>螺钉 {quantity(plan.items.filter(i => i.fastenerCategory === 'screw'))} · 螺母 {quantity(plan.items.filter(i => i.fastenerCategory === 'nut'))} · 铆钉 {quantity(plan.items.filter(i => i.fastenerCategory === 'rivet'))} · 其他外购配件 {quantity(plan.items.filter(i => i.fastenerCategory === 'purchased')).toLocaleString('zh-CN')}</span>
                <span>零用量 {draft.parsed.skippedZeroCount} 行</span>
              </div>
              {!!plan.notices.length && <Alert type="warning" title="重复订单核对" description={<div className="max-h-28 overflow-auto">{plan.notices.map(n => <div key={n}>{n}</div>)}</div>} />}
              {plan.groups.some(g => g.rule) && <Button size="small" disabled={mutation.isPending} onClick={() => setEdit(!edit)}>{edit ? '收起共享对应关系' : '检查或修改共享对应关系'}</Button>}
              {!!review.length && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <strong className="text-warning">{confirmed ? '已确认，出库成功后全仓共享' : `${pending.length} 项待核对，请检查规格、材质与颜色`}</strong>
                    <Button size="small" disabled={missing || mutation.isPending || !pending.length} onClick={() => confirmed ? setConfirmed(false) : accept()}>{confirmed ? '重新核对' : '全部确认并记住'}</Button>
                  </div>
                  {!confirmed && (
                    <div className="max-h-56 divide-y divide-slate-200 overflow-auto dark:divide-slate-700">
                      {review.map(g => (
                        <div key={g.key} className="grid grid-cols-2 items-center gap-2 py-2 text-xs">
                          <div>{sourceLabel(g.item)} · {quantity(g.rows)} 件<div className="text-slate-500 dark:text-slate-400">{g.rule ? `上次 ${g.rule.target.join(' ')} · ${g.reason}` : g.reason}</div></div>
                          <Select
                            className="w-full"
                            aria-label={sourceLabel(g.item)}
                            placeholder="请选择库存配件"
                            showSearch={{ optionFilterProp: 'label' }}
                            value={g.stock?.id}
                            disabled={mutation.isPending}
                            options={stockOptions}
                            onChange={(id) => {
                              setChoices({ ...choices, [g.key]: id })
                              setConfirmed(false)
                            }}
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
              {negative > 0 && <Alert type="warning" showIcon title={`${negative} 项出库后库存为负，仍可出库`} />}
              {invalid && <Alert type="error" title="汇总数量或结余超出支持范围" />}
              <strong className="block">出库配件明细 · 已匹配 {plan.totals.length} 种库存</strong>
              <PreviewTable
                key={draft.file.name + draft.file.lastModified}
                size="small"
                rowKey="id"
                pagination={false}
                dataSource={plan.totals.map(r => ({ ...r, stockName: `${r.stock.part_category} / ${r.stock.item_type} · ${r.stock.part_name}`, specification: r.stock.specification, material: r.stock.material, color: r.stock.color, current: r.stock.quantity, balance: r.stock.quantity - r.quantity }))}
                scroll={{ y: 300 }}
                locale={{ emptyText: plan.stockTotal ? '请先指定库存配件' : plan.countedTotal ? '仅含统计项，无需出库' : '没有可出库的新订单' }}
                expandable={{ expandedRowRender: r => <div className="max-h-44 overflow-auto text-xs">{r.items.map(i => <div key={`${i.sheetName}:${i.rowNumber}`}>{i.orderNo} · {i.sheetName} 第 {i.rowNumber} 行 · {sourceLabel(i)} · {i.quantity} 件</div>)}</div> }}
                columns={[
                  { title: '库存配件', dataIndex: 'stockName', render: (_, r) => `${r.stock.part_category} / ${r.stock.item_type} · ${r.stock.part_name}` },
                  { title: '规格', dataIndex: 'specification', render: (_, r) => r.stock.specification || '—' },
                  { title: '材质', dataIndex: 'material', render: (_, r) => r.stock.material || '—' },
                  { title: '颜色', dataIndex: 'color', render: (_, r) => r.stock.color || '—' },
                  { title: '当前库存', dataIndex: 'current', align: 'right', render: (_, r) => r.stock.quantity },
                  { title: '出库数量', align: 'right', dataIndex: 'quantity' },
                  { title: '预计结余', dataIndex: 'balance', align: 'right', render: (_, r) => <strong className={r.stock.quantity < r.quantity ? 'text-warning' : ''}>{r.stock.quantity - r.quantity}</strong> },
                ]}
              />
              {!!plan.statistics.length && (
                <section className="space-y-2 border-t border-slate-200 pt-3 dark:border-slate-700">
                  <strong>仅统计，不扣库存</strong>
                  {plan.statistics.map(stat => (
                    <details key={stat.name}>
                      <summary className="cursor-pointer tabular-nums">{stat.name} · {stat.quantity}{stat.meters === null ? ' 份' : ` 条 · ${stat.meters.toFixed(3)} 米`}</summary>
                      <div className="max-h-40 overflow-auto pl-4 text-xs leading-6">
                        {stat.rows.map(i => <div key={`${i.sheetName}:${i.rowNumber}`}>{i.orderNo} · {i.sheetName} 第 {i.rowNumber} 行 · {i.specification || '无规格'} · {i.quantity} {stat.meters === null ? '份' : '条'}</div>)}
                      </div>
                    </details>
                  ))}
                </section>
              )}
            </>
          )}
        </div>
      </Modal>
    </>
  )
}
