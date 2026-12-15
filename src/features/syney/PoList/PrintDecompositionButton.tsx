import type { SyneySafePartSetting } from '@/services/apiSyneySafePartSettings'
import type { Direction } from '@/utils/syneyDecomposition'
import { DocumentArrowDownIcon } from '@heroicons/react/16/solid'
import { App, Button, Modal, Radio } from 'antd'
import { useState } from 'react'

import { feedbackText } from '@/utils/feedbackText'
import { useTableSelection } from '../useTableSelection'
import { usePrintDecomposition } from './usePrintDecomposition'

interface PrintDecompositionButtonProps {
  safePartSettings?: SyneySafePartSetting[]
  isSafePartSettingsLoading: boolean
}

export default function PrintDecompositionButton({
  safePartSettings,
  isSafePartSettingsLoading,
}: PrintDecompositionButtonProps) {
  const { message } = App.useApp()
  const { printDecomposition, preloadPDF, isPrinting, review }
    = usePrintDecomposition(safePartSettings, isSafePartSettingsLoading)
  const { tableSelectedKeys, setTableSelectedKeys } = useTableSelection()

  async function onClick() {
    if (tableSelectedKeys.length === 0) {
      message.warning(feedbackText.selectRequired('打印'))
      return
    }
    if (tableSelectedKeys.length > 4) {
      message.warning('分解单一次最多打印 4 条订单')
      return
    }
    const success = await printDecomposition()
    if (success) {
      setTableSelectedKeys([])
    }
  }

  return (
    <>
      <Button
        type="text"
        icon={<DocumentArrowDownIcon className="size-4" />}
        loading={isPrinting}
        onClick={() => void onClick()}
        onMouseEnter={preloadPDF}
        onFocus={preloadPDF}
      >
        打印分解单
      </Button>
      {review && <DirectionReview {...review} />}
    </>
  )
}

function DirectionReview({ items, resolve }: NonNullable<ReturnType<typeof usePrintDecomposition>['review']>) {
  const [answers, setAnswers] = useState(() => new Map<string, Direction>())
  return (
    <Modal
      open
      title="核对加长板方向"
      width={720}
      okText="继续打印"
      cancelText="取消"
      okButtonProps={{ disabled: answers.size !== items.length }}
      onOk={() => resolve(answers)}
      onCancel={() => resolve(null)}
    >
      <p>请逐条选择方向，仅对本次打印生效。</p>
      <div className="max-h-[60vh] overflow-y-auto">
        {items.map(({ key, no, soNo, item }) => (
          <div key={key} className="border-b border-slate-200 py-3 dark:border-slate-700">
            <div>采购单号 {no} · 生产编号 {soNo || '-'} · 件号 {item.PartNo}</div>
            <div>规格 {item.ParamSpec} · 数量 {item.Qty} · 备注 {item.Remark || '-'}</div>
            <Radio.Group aria-label={`加长板方向 ${key}`} value={answers.get(key)} options={[{ label: '上', value: 'up' }, { label: '下', value: 'down' }]} onChange={e => setAnswers(new Map(answers).set(key, e.target.value))} />
          </div>
        ))}
      </div>
    </Modal>
  )
}
