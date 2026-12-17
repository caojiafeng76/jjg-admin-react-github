import type { SearchValues } from './dashboardUtils'
import { DatePicker, Input, Select } from 'antd'
import dayjs from 'dayjs'
import { memo, useCallback, useEffect, useState } from 'react'
import FilterBar, { FilterBarActions } from '@/ui/FilterBar'
import { EMPTY_SEARCH_VALUES, PRODUCTION_STATUS_OPTIONS } from './dashboardUtils'

export interface OrderStatusDashboardSearchBarProps {
  isSearching: boolean
  onReset: () => void
  onSearch: (values: SearchValues) => void
  searchValues: SearchValues
}

const TEXT_FILTERS = [
  { key: 'projectNo', label: '项目号', width: 160 },
  { key: 'customer', label: '客户', width: 128 },
  { key: 'model', label: '型号', width: 128 },
  { key: 'customerModel', label: '客户型号', width: 160 },
  { key: 'materialCode', label: '料号', width: 144 },
] as const

export const OrderStatusDashboardSearchBar = memo(({
  isSearching,
  onReset,
  onSearch,
  searchValues,
}: OrderStatusDashboardSearchBarProps) => {
  const [draftValues, setDraftValues] = useState<SearchValues>(searchValues)

  useEffect(() => {
    setDraftValues(searchValues)
  }, [searchValues])

  const updateDraftValue = useCallback(<TKey extends keyof SearchValues>(
    key: TKey,
    value: SearchValues[TKey],
  ) => {
    setDraftValues(current => ({ ...current, [key]: value }))
  }, [])

  const handleSubmit = useCallback(() => {
    onSearch(draftValues)
  }, [draftValues, onSearch])

  const handleReset = useCallback(() => {
    setDraftValues(EMPTY_SEARCH_VALUES)
    onReset()
  }, [onReset])

  return (
    <FilterBar className="shrink-0">
      <div className="flex flex-wrap items-center gap-2">
        <DatePicker
          aria-label="交货日期"
          allowClear
          format="YYYY-MM-DD"
          placeholder="交货日期"
          value={draftValues.orderDate ? dayjs(draftValues.orderDate) : null}
          onChange={date => updateDraftValue('orderDate', date ? date.format('YYYY-MM-DD') : '')}
          style={{ width: 144 }}
        />

        {TEXT_FILTERS.map(({ key, label, width }) => (
          <Input
            key={key}
            aria-label={label}
            allowClear
            placeholder={label}
            value={draftValues[key]}
            onChange={event => updateDraftValue(key, event.target.value)}
            onPressEnter={handleSubmit}
            style={{ width }}
          />
        ))}

        <Select
          aria-label="生产状态"
          allowClear
          placeholder="生产状态"
          value={draftValues.productionStatus || undefined}
          options={PRODUCTION_STATUS_OPTIONS}
          onChange={value => updateDraftValue('productionStatus', value ?? '')}
          style={{ width: 128 }}
        />

        <FilterBarActions
          className="ml-auto flex items-center gap-2"
          isLoading={isSearching}
          onSearch={handleSubmit}
          onReset={handleReset}
        />
      </div>
    </FilterBar>
  )
})
