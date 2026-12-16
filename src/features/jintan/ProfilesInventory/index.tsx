import type { FormInstance } from 'antd'
import type { JintanFieldSearchValues } from '../JintanFieldSearch'
import type { JintanProfilesInventory, JintanProfilesInventoryFormValues, JintanProfilesInventoryImportRow } from '@/services/apiJintanProfilesInventory'
import { App, Modal } from 'antd'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { usePermission } from '@/hooks/usePermission'
import { useTableHeight } from '@/hooks/useTableHeight'
import { useViewerOperationGuard } from '@/hooks/useViewerOperationGuard'

import { getJintanProfilesInventoryForExport } from '@/services/apiJintanProfilesInventory'
import { parseJintanItemType } from '@/services/jintanItemType'
import { JINTAN_PROFILES_SEARCH_FIELDS, readJintanSearchFilters, writeJintanSearchFilters } from '@/services/jintanSearchFields'
import { PROFILES_INVENTORY_FIELDS } from '@/services/jintanTable'
import AppPagination from '@/ui/AppPagination'
import EditButton from '@/ui/EditButton'
import ExportButton from '@/ui/ExportButton'
import FilterBar from '@/ui/FilterBar'
import FormErrorAlert from '@/ui/FormErrorAlert'
import { TableState } from '@/ui/TableState'
import { JINTAN_PROFILES_INVENTORY_PERMISSION_KEY } from '../permissions'
import { useTableView } from '../useTableView'
import JintanProfilesInventoryExcelImport from './JintanProfilesInventoryExcelImport'
import JintanProfilesInventoryForm from './JintanProfilesInventoryForm'
import JintanProfilesInventorySearch from './JintanProfilesInventorySearch'
import JintanProfilesInventoryTable from './JintanProfilesInventoryTable'
import {
  useImportJintanProfilesInventory,
  useJintanProfilesInventoryList,
  useUpdateJintanProfilesInventory,
} from './useJintanProfilesInventory'

function loadJintanProfilesInventoryExcel() {
  return import('@/utils/jintanProfilesInventoryExcel')
}

function preloadJintanProfilesInventoryExcel() {
  void loadJintanProfilesInventoryExcel()
}

export default function JintanProfilesInventoryPage() {
  const { message } = App.useApp()
  const canManageInventory = usePermission(
    JINTAN_PROFILES_INVENTORY_PERMISSION_KEY,
  )
  const { viewerDenied, viewerOperationTip } = useViewerOperationGuard()

  const [isModalOpen, setIsModalOpen] = useState(false)
  const [isExporting, setIsExporting] = useState(false)
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([])
  const control = useTableView(PROFILES_INVENTORY_FIELDS, () => setSelectedRowKeys([]))
  const view = control.view
  const [editingRecord, setEditingRecord]
    = useState<JintanProfilesInventory | null>(null)
  const [formRef, setFormRef]
    = useState<FormInstance<JintanProfilesInventoryFormValues> | null>(null)
  const [formError, setFormError] = useState<unknown>(null)

  const [searchParamsURL, setSearchParamsURL] = useSearchParams()
  const page = Number(searchParamsURL.get('page')) || 1
  const pageSize = Number(searchParamsURL.get('pageSize')) || 10
  const filters = useMemo(
    () => readJintanSearchFilters(searchParamsURL, JINTAN_PROFILES_SEARCH_FIELDS),
    [searchParamsURL],
  )
  const itemType
    = parseJintanItemType(searchParamsURL.get('itemType')) ?? undefined
  const searchParams = useMemo(
    () => ({ filters, itemType }),
    [filters, itemType],
  )
  const searchValues = useMemo(
    () => ({ ...filters, itemType }),
    [filters, itemType],
  )

  const { data, isLoading, error, refetch } = useJintanProfilesInventoryList({ view, page, pageSize, searchParams })

  const updateMutation = useUpdateJintanProfilesInventory()
  const importMutation = useImportJintanProfilesInventory()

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
      const [exportRows, { exportJintanProfilesInventoryToExcel }]
        = await Promise.all([
          getJintanProfilesInventoryForExport(filters, itemType, view),
          loadJintanProfilesInventoryExcel(),
        ])

      if (exportRows.length === 0) {
        message.warning('当前没有可导出的型材库存')
        return
      }

      exportJintanProfilesInventoryToExcel(exportRows)
      message.success(`已导出 ${exportRows.length} 条型材库存`)
    }
    catch (error) {
      message.error(
        error instanceof Error ? error.message : '导出型材库存失败，请稍后重试',
      )
    }
    finally {
      setIsExporting(false)
    }
  }, [view, canManageInventory, message, itemType, filters, viewerDenied, viewerOperationTip])

  const handleImport = useCallback(
    async (rows: JintanProfilesInventoryImportRow[]) => {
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
        message.success(`型材库存导入成功，共 ${rows.length} 条`)
        setSelectedRowKeys([])
      }
      catch (error) {
        if (error instanceof Error) {
          message.error(error.message)
        }
        else {
          message.error('导入型材库存失败，请稍后重试')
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
    async (values: JintanProfilesInventoryFormValues) => {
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
        message.success('型材库存更新成功')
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
    (params: JintanFieldSearchValues) => {
      setSelectedRowKeys([])

      const nextSearchParamsURL = new URLSearchParams(searchParamsURL)
      nextSearchParamsURL.set('page', '1')

      writeJintanSearchFilters(nextSearchParamsURL, params, JINTAN_PROFILES_SEARCH_FIELDS)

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
    writeJintanSearchFilters(nextSearchParamsURL, undefined, JINTAN_PROFILES_SEARCH_FIELDS)
    nextSearchParamsURL.delete('itemType')
    setSearchParamsURL(nextSearchParamsURL)
  }, [searchParamsURL, setSearchParamsURL])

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
          title="编辑金檀木业型材库存"
          handleEdit={handleEdit}
          permissionKey={JINTAN_PROFILES_INVENTORY_PERMISSION_KEY}
        />
        <ExportButton
          handleExport={handleExport}
          loading={isExporting}
          permissionKey={JINTAN_PROFILES_INVENTORY_PERMISSION_KEY}
          onPreload={preloadJintanProfilesInventoryExcel}
        >
          导出 Excel
        </ExportButton>
        <JintanProfilesInventoryExcelImport
          onImport={handleImport}
          isImporting={importMutation.isPending}
          permissionKey={JINTAN_PROFILES_INVENTORY_PERMISSION_KEY}
        />
      </div>

      <FilterBar>
        <JintanProfilesInventorySearch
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
            <JintanProfilesInventoryTable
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
        title="编辑金檀木业型材库存"
        open={isModalOpen}
        destroyOnHidden
        confirmLoading={updateMutation.isPending}
        okButtonProps={{ disabled: viewerDenied || !canManageInventory }}
        onOk={() => formRef?.submit()}
        onCancel={resetFormState}
      >
        <div className="space-y-4">
          <FormErrorAlert error={formError} />
          <JintanProfilesInventoryForm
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
