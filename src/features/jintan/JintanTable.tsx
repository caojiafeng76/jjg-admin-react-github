import type { TableColumnsType, TableProps } from 'antd'
import type { ViewControl } from './useTableView'
import { ArrowPathIcon } from '@heroicons/react/16/solid'
import { Button, Checkbox, DatePicker, Input, InputNumber, Table } from 'antd'
import dayjs from 'dayjs'
import { useState } from 'react'
import { fieldKind, fieldOptions, localRows } from '@/services/jintanTable'

import { zebraRowClassName } from '@/ui/tableStyles'
import { useLocalView } from './useTableView'

function Conditions({ field, title, values, apply }: { field: string, title: string, values?: string[], apply: (values?: string[]) => void }) {
  const kind = fieldKind(field)
  const options = fieldOptions(field)
  const [empty, setEmpty] = useState(!options && values?.length === 1 && values[0] === '')
  const [draft, setDraft] = useState(values ?? [])
  const [a, b] = draft
  const range = kind === 'date' || kind === 'number'
  const invalid = !empty && !!a && !!b && range && (kind === 'date' ? a > b : Number(a) > Number(b))
  function submit() {
    if (invalid)
      return
    const result = empty ? [''] : range ? [a || '', b || ''] : options ? draft : [a?.trim() || '']
    apply(empty || (options && result.length) || result.some(Boolean) ? result : undefined)
  }
  return (
    <div className="flex w-64 flex-col gap-2 p-3" onKeyDown={e => e.stopPropagation()}>
      <strong>{title}</strong>
      {options
        ? <Checkbox.Group className="flex flex-col gap-1" value={draft} options={[...options, ...(field === 'part_category' ? [{ label: '空值', value: '' }] : [])]} onChange={setDraft} />
        : kind === 'text'
          ? <Input aria-label={`${title}包含`} placeholder="输入关键词" allowClear value={a ?? ''} disabled={empty} onChange={e => setDraft([e.target.value])} onPressEnter={submit} />
          : (
              <>
                {title === '出库数量' && <span>按出库件数填写正数</span>}
                {[0, 1].map((i) => {
                  const label = kind === 'date' ? (i ? '结束日期' : '开始日期') : (i ? '最大值' : '最小值')
                  const update = (v: string) => setDraft(i ? [a ?? '', v] : [v, b ?? ''])
                  return kind === 'date'
                    ? <DatePicker getPopupContainer={trigger => trigger.parentElement ?? trigger} key={label} aria-label={label} disabled={empty} placeholder={label} value={draft[i] ? dayjs(draft[i]) : null} onChange={d => update(d?.format('YYYY-MM-DD') ?? '')} />
                    : <InputNumber key={label} className="w-full" aria-label={label} disabled={empty} placeholder={label} value={draft[i] ? Number(draft[i]) : null} onChange={v => update(v == null ? '' : String(v))} onPressEnter={submit} />
                })}
                {invalid && <span role="alert">起始值不能大于结束值</span>}
              </>
            )}
      {!options && <Checkbox checked={empty} onChange={e => setEmpty(e.target.checked)}>仅看空值</Checkbox>}
      <div className="flex justify-between"><Button icon={<ArrowPathIcon className="size-4" />} size="small" onClick={() => apply()}>重置</Button><Button size="small" type="primary" disabled={!!invalid} onClick={submit}>确定</Button></div>
    </div>
  )
}

export default function JintanTable<T extends object>({ control, columns = [], scroll, ...props }: TableProps<T> & { control?: ViewControl }) {
  const { view, change } = control ?? { view: {}, change: () => {} }
  const decorated: TableColumnsType<T> = columns.map((column) => {
    if (!('dataIndex' in column) || typeof column.dataIndex !== 'string' || column.dataIndex === '_idx')
      return column
    const key = column.dataIndex
    const title = String(column.title)
    const values = view.filters?.[key]
    return {
      ...column,
      key,
      width: Math.max(Number(column.width) || 160, 72 + title.length * 14),
      sorter: true,
      sortOrder: view.sort?.key === key ? view.sort.order : null,
      filteredValue: values ?? null,
      filterOnClose: false,
      filterDropdownProps: { destroyOnHidden: true },
      filterDropdown: ({ close }) => (
        <Conditions
          field={key}
          title={title}
          values={values}
          apply={(next) => {
            const filters = { ...view.filters }
            if (next)
              filters[key] = next
            else delete filters[key]
            change({ ...view, filters: Object.keys(filters).length ? filters : undefined })
            close()
          }}
        />
      ),
    }
  })
  const width = decorated.reduce((sum, c) => sum + (Number(c.width) || 100), props.rowSelection ? 48 : 0)
  return (
    <Table<T>
      showSorterTooltip={false}
      {...props}
      locale={view.filters ? { ...props.locale, emptyText: '没有符合筛选条件的记录' } : props.locale}
      scroll={{ ...scroll, x: Math.max(width, Number(scroll?.x) || 0) }}
      columns={decorated}
      onChange={(_, __, sorter, extra) => {
        if (extra.action !== 'sort' || Array.isArray(sorter))
          return
        change({ ...view, sort: sorter.order ? { key: String(sorter.columnKey), order: sorter.order } : undefined })
      }}
    />
  )
}

export function PreviewTable<T extends object>({ dataSource = [], ...props }: TableProps<T>) {
  const [page, setPage] = useState(1)
  const control = useLocalView(() => setPage(1))
  const rows = localRows([...dataSource], control.view)
  return (
    <>
      <p className="mb-2">当前显示 {rows.length} / 共 {dataSource.length} 条。筛选仅影响预览，确认时提交全部有效记录。</p>
      <JintanTable {...props} control={control} dataSource={rows} pagination={props.pagination === false ? false : { current: page, pageSize: 10, size: 'small', onChange: setPage, showSizeChanger: false }} />
    </>
  )
}
export function JintanPreview<T extends object>(rows: T[], columns: TableColumnsType<T>) {
  return <PreviewTable rowKey="_idx" rowClassName={zebraRowClassName} size="small" dataSource={rows} columns={columns} scroll={{ y: 320 }} />
}
