import type { Dayjs } from 'dayjs'
import type { JintanMonthlyReport, JintanMonthlyReportCategory } from '@/services/apiJintanMonthlyReport'
import { ArrowPathIcon } from '@heroicons/react/16/solid'
import { useQueryClient } from '@tanstack/react-query'
import { App, Button, DatePicker, Segmented, Select } from 'antd'
import dayjs from 'dayjs'
import { useCallback, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'

import { useTableHeight } from '@/hooks/useTableHeight'
import {
  JINTAN_MONTHLY_REPORT_CATEGORIES,
  JINTAN_MONTHLY_REPORT_CATEGORY_LABELS,
} from '@/services/apiJintanMonthlyReport'
import {
  JINTAN_ITEM_TYPE_OPTIONS,
  parseJintanItemType,
} from '@/services/jintanItemType'
import {
  JINTAN_PART_CATEGORY_OPTIONS,
  parseJintanPartCategory,
} from '@/services/jintanPartCategory'
import { localRows } from '@/services/jintanTable'
import ExportButton from '@/ui/ExportButton'
import FilterBar from '@/ui/FilterBar'
import { TableState } from '@/ui/TableState'
import { getUserErrorMessage } from '@/utils/errorHandler'
import { feedbackText } from '@/utils/feedbackText'
import { JINTAN_MONTHLY_REPORT_PERMISSION_KEY } from '../permissions'
import { readView, useTableView } from '../useTableView'
import JintanMonthlyReportTable from './JintanMonthlyReportTable'
import {
  filterJintanMonthlyReport,
  formatJintanReportMonth,
  normalizeJintanReportMonth,
} from './reportUtils'
import {
  jintanMonthlyReportQueryOptions,
  useJintanMonthlyReport,
} from './useJintanMonthlyReport'

const REPORT_FIELDS = ['part_category', 'item_type', 'item_model', 'item_name', 'specification', 'item_color', 'material', 'opening_quantity', 'stock_in_quantity', 'stock_out_quantity', 'stock_adjust_quantity', 'closing_quantity'] as const
function loadJintanMonthlyReportExcel() {
  return import('@/utils/jintanMonthlyReportExcel')
}

function preloadJintanMonthlyReportExcel() {
  void loadJintanMonthlyReportExcel()
}

function isReportCategory(
  value: string | null,
): value is JintanMonthlyReportCategory {
  return JINTAN_MONTHLY_REPORT_CATEGORIES.includes(
    value as JintanMonthlyReportCategory,
  )
}

function disableFutureMonth(current: Dayjs) {
  return current.isAfter(dayjs(), 'month')
}

export default function JintanMonthlyReportPage() {
  const { message } = App.useApp()
  const queryClient = useQueryClient()
  const [isExporting, setIsExporting] = useState(false)

  const [searchParams, setSearchParams] = useSearchParams()
  const month = normalizeJintanReportMonth(searchParams.get('month'))
  const tabParam = searchParams.get('tab')
  const category: JintanMonthlyReportCategory = isReportCategory(tabParam)
    ? tabParam
    : 'parts'
  const categoryLabel = JINTAN_MONTHLY_REPORT_CATEGORY_LABELS[category]
  const itemType = parseJintanItemType(searchParams.get('itemType')) ?? undefined
  const partCategory = parseJintanPartCategory(searchParams.get('partCategory')) ?? undefined

  const { data: report, isLoading, isFetching, error, refetch }
    = useJintanMonthlyReport(month)
  const control = useTableView(REPORT_FIELDS, () => {}, `table_${category}`)
  const applyViews = useCallback((source: JintanMonthlyReport) => {
    const result = { ...source }
    for (const key of JINTAN_MONTHLY_REPORT_CATEGORIES) {
      result[key] = localRows(source[key], readView(searchParams, REPORT_FIELDS, `table_${key}`))
    }
    return result
  }, [searchParams])
  const data = useMemo(
    () => report && applyViews(filterJintanMonthlyReport(report, { itemType, partCategory })),
    [report, itemType, partCategory, applyViews],
  )

  const { tableContainerRef, scrollY, rowHeight } = useTableHeight({
    targetRowCount: 10,
    summaryRowHeight: 40,
    reservePaginationHeight: false,
  })

  const updateSearchParam = useCallback(
    (key: 'month' | 'tab' | 'itemType' | 'partCategory', value?: string) => {
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev)
        if (value) {
          next.set(key, value)
        }
        else {
          next.delete(key)
        }
        return next
      }, { replace: true })
    },
    [setSearchParams],
  )

  const handleExport = useCallback(async () => {
    setIsExporting(true)
    try {
      const [rawReport, { exportJintanMonthlyReportToExcel }] = await Promise.all([
        queryClient.query(jintanMonthlyReportQueryOptions(month)),
        loadJintanMonthlyReportExcel(),
      ])

      const fullReport = applyViews(rawReport)
      const selectedReport = filterJintanMonthlyReport(fullReport, {
        itemType,
        partCategory,
      })
      const total = JINTAN_MONTHLY_REPORT_CATEGORIES.reduce(
        (sum, key) => sum + selectedReport[key].length,
        0,
      )
      if (total === 0) {
        message.warning('当前没有可导出的金檀库存数据')
        return
      }

      if (partCategory) {
        exportJintanMonthlyReportToExcel(fullReport, month, itemType, partCategory)
      }
      else {
        exportJintanMonthlyReportToExcel(fullReport, month, itemType)
      }
      message.success(
        feedbackText.exported(`${formatJintanReportMonth(month)}库存记录`, total),
      )
    }
    catch (exportError) {
      message.error(
        getUserErrorMessage(exportError, feedbackText.failed('导出', '金檀月度报表')),
      )
    }
    finally {
      setIsExporting(false)
    }
  }, [itemType, message, month, partCategory, queryClient, applyViews])

  return (
    <div className="flex h-full flex-col gap-3 overflow-hidden">
      <div className="flex flex-wrap items-center gap-2">
        <DatePicker
          picker="month"
          allowClear={false}
          value={dayjs(`${month}-01`)}
          format="YYYY年M月"
          disabledDate={disableFutureMonth}
          onChange={value =>
            value && updateSearchParam('month', value.format('YYYY-MM'))}
          aria-label="报表月份"
        />
        <ExportButton
          handleExport={handleExport}
          loading={isExporting}
          permissionKey={JINTAN_MONTHLY_REPORT_PERMISSION_KEY}
          onPreload={preloadJintanMonthlyReportExcel}
        >
          导出月度报表
        </ExportButton>
        <span className="text-xs text-slate-500 dark:text-slate-400">
          上月结余由当前库存与出入库、调整记录倒推；直接修改或导入库存时的差额计入当月「本月调整」
        </span>
      </div>

      <FilterBar className="flex flex-wrap items-center gap-2">
        <Segmented<JintanMonthlyReportCategory>
          value={category}
          onChange={value => updateSearchParam('tab', value)}
          options={JINTAN_MONTHLY_REPORT_CATEGORIES.map(key => ({
            value: key,
            label: `${JINTAN_MONTHLY_REPORT_CATEGORY_LABELS[key]}${
              data ? `（${data[key].length}）` : ''
            }`,
          }))}
        />
        <Select
          allowClear
          placeholder="全部类型"
          aria-label="类型"
          style={{ width: 120 }}
          value={itemType}
          options={JINTAN_ITEM_TYPE_OPTIONS}
          onChange={value => updateSearchParam('itemType', value)}
        />
        <Select
          allowClear
          placeholder="全部类别"
          aria-label="类别"
          style={{ width: 120 }}
          value={partCategory}
          options={JINTAN_PART_CATEGORY_OPTIONS}
          onChange={value => updateSearchParam('partCategory', value)}
        />
        <Button
          icon={<ArrowPathIcon className="size-4" />}
          onClick={() => setSearchParams((prev) => {
            const next = new URLSearchParams(prev)
            for (const key of JINTAN_MONTHLY_REPORT_CATEGORIES)next.delete(`table_${key}`)
            next.delete('itemType')
            next.delete('partCategory')
            return next
          }, { replace: true })}
        >重置
        </Button>
      </FilterBar>

      <div
        ref={tableContainerRef}
        className="min-h-0 flex-1 overflow-hidden"
      >
        <TableState loading={isLoading && !data} error={error} hasData={Boolean(data)} onRetry={refetch}>
          <JintanMonthlyReportTable
            control={control}
            loading={isFetching}
            data={data?.[category] ?? []}
            categoryLabel={categoryLabel}
            scrollY={scrollY}
            rowHeight={rowHeight}
          />
        </TableState>
      </div>
    </div>
  )
}
