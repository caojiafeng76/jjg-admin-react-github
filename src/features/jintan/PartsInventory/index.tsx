import type { FormInstance } from 'antd'
import type { JintanPartsInventorySearchValues } from './JintanPartsInventorySearch'
import type { JintanPartsInventory, JintanPartsInventoryFormValues, JintanPartsInventoryImportRow, JintanPartsStockStatus } from '@/services/apiJintanPartsInventory'
import { useQueryClient } from '@tanstack/react-query'
import { App, Modal, Tag, Tooltip } from 'antd'
import dayjs from 'dayjs'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { usePermission } from '@/hooks/usePermission'

import { useTableHeight } from '@/hooks/useTableHeight'
import { useViewerOperationGuard } from '@/hooks/useViewerOperationGuard'
import { getJintanPartsInventoryForExport, JINTAN_PARTS_STOCK_STATUSES } from '@/services/apiJintanPartsInventory'
import { parseJintanItemType } from '@/services/jintanItemType'
import { parseJintanPartCategory } from '@/services/jintanPartCategory'
import {
  JINTAN_PARTS_SEARCH_FIELDS,
  readJintanSearchFilters,
  writeJintanSearchFilters,
} from '@/services/jintanSearchFields'
import { PARTS_INVENTORY_FIELDS } from '@/services/jintanTable'
import AppPagination from '@/ui/AppPagination'
import EditButton from '@/ui/EditButton'
import ExportButton from '@/ui/ExportButton'
import FilterBar from '@/ui/FilterBar'
import FormErrorAlert from '@/ui/FormErrorAlert'
import { TableState } from '@/ui/TableState'
import { getUserErrorMessage } from '@/utils/errorHandler'
import { feedbackText } from '@/utils/feedbackText'
import { jintanMonthlyReportQueryOptions } from '../MonthlyReport/useJintanMonthlyReport'
import { JINTAN_MONTHLY_REPORT_PERMISSION_KEY, JINTAN_PARTS_INVENTORY_PERMISSION_KEY } from '../permissions'
import { useTableView } from '../useTableView'
import JintanPartsInventoryExcelImport from './JintanPartsInventoryExcelImport'
import JintanPartsInventoryForm from './JintanPartsInventoryForm'
import JintanPartsInventorySearch from './JintanPartsInventorySearch'
import JintanPartsInventoryTable from './JintanPartsInventoryTable'
import {
  isJintanPartsStockStatus,
  JINTAN_PARTS_STOCK_STATUS_CONFIG,
} from './stockStatus'
import {
  useImportJintanPartsInventory,
  useJintanPartsInventoryList,
  useJintanPartsInventorySummary,
  useUpdateJintanPartsInventory,
} from './useJintanPartsInventory'

function loadJintanPartsInventoryExcel() {
  return import('@/utils/jintanPartsInventoryExcel')
}

function preloadJintanPartsInventoryExcel() {
  void loadJintanPartsInventoryExcel()
}

const STATUS_DOT_CLASS: Record<JintanPartsStockStatus, string> = {
  danger: 'bg-red-500',
  warning: 'bg-amber-400',
  safe: 'bg-green-500',
  unset: 'bg-slate-300 dark:bg-slate-500',
}

export default function JintanPartsInventoryPage() {
  const { message } = App.useApp()
  const queryClient = useQueryClient()
  const canViewReport = usePermission(JINTAN_MONTHLY_REPORT_PERMISSION_KEY)
  const [exportingRequisition, setExportingRequisition] = useState(false)
  const canManageInventory = usePermission(
    JINTAN_PARTS_INVENTORY_PERMISSION_KEY,
  )
  const { viewerDenied, viewerOperationTip } = useViewerOperationGuard()

  const [isModalOpen, setIsModalOpen] = useState(false)
  const [isExporting, setIsExporting] = useState(false)
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([])
  const control = useTableView(PARTS_INVENTORY_FIELDS, () => setSelectedRowKeys([]))
  const view = control.view
  const [editingRecord, setEditingRecord]
    = useState<JintanPartsInventory | null>(null)
  const [formRef, setFormRef]
    = useState<FormInstance<JintanPartsInventoryFormValues> | null>(null)
  const [formError, setFormError] = useState<unknown>(null)

  const [searchParamsURL, setSearchParamsURL] = useSearchParams()
  const page = Number(searchParamsURL.get('page')) || 1
  const pageSize = Number(searchParamsURL.get('pageSize')) || 10
  const statusParam = searchParamsURL.get('status')
  const filters = useMemo(
    () => readJintanSearchFilters(searchParamsURL, JINTAN_PARTS_SEARCH_FIELDS),
    [searchParamsURL],
  )
  const status = isJintanPartsStockStatus(statusParam) ? statusParam : undefined
  const partCategory
    = parseJintanPartCategory(searchParamsURL.get('partCategory')) ?? undefined
  const itemType
    = parseJintanItemType(searchParamsURL.get('itemType')) ?? undefined
  const searchParams = useMemo(
    () => ({ filters, status, partCategory, itemType }),
    [filters, status, partCategory, itemType],
  )
  const searchValues = useMemo<JintanPartsInventorySearchValues>(
    () => ({ ...filters, status, partCategory, itemType }),
    [filters, status, partCategory, itemType],
  )

  const { data, isLoading, error, refetch } = useJintanPartsInventoryList({ view, page, pageSize, searchParams })
  const { data: statusSummary } = useJintanPartsInventorySummary(
    filters,
    itemType,
    partCategory,
    view.filters,
  )

  const updateMutation = useUpdateJintanPartsInventory()
  const importMutation = useImportJintanPartsInventory()

  const { tableContainerRef, paginationRef, scrollY, rowHeight }
    = useTableHeight({
      targetRowCount: 10,
    })

  const resetFormState = useCallback(() => {
    setIsModalOpen(false)
    setEditingRecord(null)
    setSelectedRowKeys([])
    setFormError(null)
    formRef?.resetFields()
  }, [formRef])

  const handleEdit = useCallback(() => {
    if (selectedRowKeys.length !== 1) {
      message.warning('请选择一条数据进行编辑')
      return
    }

    const record = data?.items.find(item => item.id === selectedRowKeys[0])
    if (!record) {
      message.warning('请选择一条数据进行编辑')
      return
    }

    setEditingRecord(record)
    setIsModalOpen(true)
  }, [data?.items, message, selectedRowKeys])

  const handleExport = useCallback(async () => {
    if (!canManageInventory) {
      message.warning('无金檀木业模块操作权限')
      return
    }

    if (viewerDenied) {
      message.warning(viewerOperationTip)
      return
    }

    setIsExporting(true)
    try {
      const [exportRows, { exportJintanPartsInventoryToExcel }]
        = await Promise.all([
          getJintanPartsInventoryForExport({ view, filters, status, partCategory, itemType }),
          loadJintanPartsInventoryExcel(),
        ])

      if (exportRows.length === 0) {
        message.warning('当前没有可导出的配件库存')
        return
      }

      exportJintanPartsInventoryToExcel(exportRows, { partCategory, itemType })
      message.success(`已导出 ${exportRows.length} 条配件库存`)
    }
    catch (error) {
      message.error(
        error instanceof Error ? error.message : '导出配件库存失败，请稍后重试',
      )
    }
    finally {
      setIsExporting(false)
    }
  }, [view, canManageInventory, filters, partCategory, itemType, message, status, viewerDenied, viewerOperationTip])

  async function handleExportRequisition() {
    if (viewerDenied || !canManageInventory || !canViewReport || !selectedRowKeys.length || exportingRequisition)
      return
    const ids = selectedRowKeys.map(String)
    const month = dayjs().format('YYYY-MM')
    setExportingRequisition(true)
    const timer = window.setTimeout(() => {
      message.loading({ key: 'parts-requisition', content: '正在导出申购单', duration: 0 })
    }, 1000)
    try {
      const [report, { exportJintanPartsRequisitionToExcel }] = await Promise.all([
        queryClient.query({ ...jintanMonthlyReportQueryOptions(month), staleTime: 0 }),
        import('@/utils/jintanMonthlyReportExcel'),
      ])
      exportJintanPartsRequisitionToExcel(report.parts, month, ids)
      message.success(feedbackText.exported('申购单明细', ids.length))
    }
    catch (error) {
      message.error(getUserErrorMessage(error, feedbackText.failed('导出', '申购单')))
    }
    finally {
      window.clearTimeout(timer)
      message.destroy('parts-requisition')
      setExportingRequisition(false)
    }
  }

  const handleImport = useCallback(
    async (rows: JintanPartsInventoryImportRow[]) => {
      if (!canManageInventory) {
        message.warning('无金檀木业模块操作权限')
        return
      }

      if (viewerDenied) {
        message.warning(viewerOperationTip)
        return
      }

      try {
        await importMutation.mutateAsync(rows)
        message.success(`配件库存导入成功，共 ${rows.length} 条`)
        setSelectedRowKeys([])
      }
      catch (error) {
        if (error instanceof Error) {
          message.error(error.message)
        }
        else {
          message.error('导入配件库存失败，请稍后重试')
        }
      }
    },
    [
      canManageInventory,
      importMutation,
      message,
      viewerDenied,
      viewerOperationTip,
    ],
  )

  const handleFinish = useCallback(
    async (values: JintanPartsInventoryFormValues) => {
      if (!canManageInventory) {
        message.warning('无金檀木业模块操作权限')
        return
      }

      if (viewerDenied) {
        message.warning(viewerOperationTip)
        return
      }

      if (!editingRecord) {
        return
      }

      try {
        await updateMutation.mutateAsync({ id: editingRecord.id, values })
        message.success('配件库存更新成功')
        resetFormState()
      }
      catch (error) {
        setFormError(error)
      }
    },
    [
      canManageInventory,
      editingRecord,
      message,
      resetFormState,
      updateMutation,
      viewerDenied,
      viewerOperationTip,
    ],
  )

  const handleSearch = useCallback(
    (params: JintanPartsInventorySearchValues) => {
      setSelectedRowKeys([])

      const nextSearchParamsURL = new URLSearchParams(searchParamsURL)
      nextSearchParamsURL.set('page', '1')

      writeJintanSearchFilters(
        nextSearchParamsURL,
        params,
        JINTAN_PARTS_SEARCH_FIELDS,
      )

      if (params.status) {
        nextSearchParamsURL.set('status', params.status)
      }
      else {
        nextSearchParamsURL.delete('status')
      }

      if (params.partCategory) {
        nextSearchParamsURL.set('partCategory', params.partCategory)
      }
      else {
        nextSearchParamsURL.delete('partCategory')
      }

      if (params.itemType) {
        nextSearchParamsURL.set('itemType', params.itemType)
      }
      else {
        nextSearchParamsURL.delete('itemType')
      }

      setSearchParamsURL(nextSearchParamsURL)
    },
    [searchParamsURL, setSearchParamsURL],
  )

  const handleResetSearch = useCallback(() => {
    setSelectedRowKeys([])

    const nextSearchParamsURL = new URLSearchParams(searchParamsURL)
    nextSearchParamsURL.delete('table')
    nextSearchParamsURL.set('page', '1')
    writeJintanSearchFilters(
      nextSearchParamsURL,
      undefined,
      JINTAN_PARTS_SEARCH_FIELDS,
    )
    nextSearchParamsURL.delete('status')
    nextSearchParamsURL.delete('partCategory')
    nextSearchParamsURL.delete('itemType')
    setSearchParamsURL(nextSearchParamsURL)
  }, [searchParamsURL, setSearchParamsURL])

  const handleStatusClick = useCallback(
    (nextStatus: JintanPartsStockStatus) => {
      handleSearch({
        ...filters,
        partCategory,
        itemType,
        status: status === nextStatus ? undefined : nextStatus,
      })
    },
    [filters, handleSearch, itemType, partCategory, status],
  )

  useEffect(() => {
    if (page > 1 && data && data.items.length === 0) {
      const nextSearchParamsURL = new URLSearchParams(searchParamsURL)
      nextSearchParamsURL.set('page', Math.max(page - 1, 1).toString())
      setSearchParamsURL(nextSearchParamsURL)
    }
  }, [data, page, searchParamsURL, setSearchParamsURL])

  return (
    <div className="flex h-full flex-col gap-3 overflow-hidden">
      <div className="flex flex-wrap items-center gap-2">
        <EditButton
          title="编辑金檀木业配件库存"
          handleEdit={handleEdit}
          permissionKey={JINTAN_PARTS_INVENTORY_PERMISSION_KEY}
        />
        <ExportButton
          handleExport={handleExport}
          loading={isExporting}
          permissionKey={JINTAN_PARTS_INVENTORY_PERMISSION_KEY}
          onPreload={preloadJintanPartsInventoryExcel}
        >
          导出 Excel
        </ExportButton>
        <Tooltip title={viewerDenied ? viewerOperationTip : undefined}>
          <span>
            <ExportButton
              handleExport={handleExportRequisition}
              permissionKey={JINTAN_MONTHLY_REPORT_PERMISSION_KEY}
              noPermissionTip="需要金檀月度报表权限"
              disabled={viewerDenied || !canManageInventory}
              count={selectedRowKeys.length}
              loading={exportingRequisition}
            >
              导出申购单
              {selectedRowKeys.length > 0 && `（${selectedRowKeys.length}）`}
            </ExportButton>
          </span>
        </Tooltip>
        <JintanPartsInventoryExcelImport
          onImport={handleImport}
          isImporting={importMutation.isPending}
          permissionKey={JINTAN_PARTS_INVENTORY_PERMISSION_KEY}
        />
        <div
          className="ml-auto flex flex-wrap items-center gap-2"
          aria-label="库存状态统计"
        >
          {JINTAN_PARTS_STOCK_STATUSES.map((status) => {
            const config = JINTAN_PARTS_STOCK_STATUS_CONFIG[status]
            const active = searchParams.status === status
            return (
              <Tooltip
                key={status}
                title={`${config.description}，点击${active ? '取消' : ''}筛选`}
              >
                <Tag.CheckableTag
                  checked={active}
                  onChange={() => handleStatusClick(status)}
                  className="me-0 rounded-md border border-slate-200 px-2 py-0.5 dark:border-slate-600"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className={`h-2 w-2 rounded-full ${STATUS_DOT_CLASS[status]}`}
                    />
                    {config.label}
                    <span className="font-semibold tabular-nums">
                      {statusSummary?.[status] ?? '-'}
                    </span>
                  </span>
                </Tag.CheckableTag>
              </Tooltip>
            )
          })}
        </div>
      </div>

      <FilterBar>
        <JintanPartsInventorySearch
          onSearch={handleSearch}
          onReset={handleResetSearch}
          values={searchValues}
        />
      </FilterBar>

      <div
        ref={tableContainerRef}
        className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden"
      >
        <div className="min-h-0 flex-1 overflow-hidden">
          <TableState
            loading={isLoading && !data}
            error={error}
            hasData={Boolean(data)}
            onRetry={refetch}
          >
            <JintanPartsInventoryTable
              control={control}
              loading={isLoading}
              data={data?.items || []}
              selectedRowKeys={selectedRowKeys}
              onSelect={setSelectedRowKeys}
              page={page}
              pageSize={pageSize}
              scrollY={scrollY}
              rowHeight={rowHeight}
            />
          </TableState>
        </div>
        <div ref={paginationRef} className="flex shrink-0 justify-end">
          <AppPagination total={data?.total || 0} />
        </div>
      </div>

      <Modal
        title="编辑金檀木业配件库存"
        open={isModalOpen}
        destroyOnHidden
        confirmLoading={updateMutation.isPending}
        okButtonProps={{ disabled: viewerDenied || !canManageInventory }}
        onOk={() => formRef?.submit()}
        onCancel={resetFormState}
      >
        <div className="space-y-4">
          <FormErrorAlert error={formError} />
          <JintanPartsInventoryForm
            onFinish={handleFinish}
            setFormRef={setFormRef}
            isSubmitting={updateMutation.isPending}
            initialValues={editingRecord ?? undefined}
          />
        </div>
      </Modal>
    </div>
  )
}
