import type { FormInstance } from 'antd'
import type { JintanPartsFieldSearchValues } from '../JintanPartCategoryFilterItem'
import type { JintanPartsData, JintanPartsDataFormValues } from '@/services/apiJintanPartsData'
import { DocumentDuplicateIcon } from '@heroicons/react/16/solid'
import { App, Button, Modal, Tooltip } from 'antd'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { usePermission } from '@/hooks/usePermission'
import { useTableHeight } from '@/hooks/useTableHeight'
import { useViewerOperationGuard } from '@/hooks/useViewerOperationGuard'

import { getJintanPartsDataForExport } from '@/services/apiJintanPartsData'
import { parseJintanItemType } from '@/services/jintanItemType'
import { parseJintanPartCategory } from '@/services/jintanPartCategory'
import { JINTAN_PARTS_SEARCH_FIELDS, readJintanSearchFilters, writeJintanSearchFilters } from '@/services/jintanSearchFields'
import { PARTS_DATA_FIELDS } from '@/services/jintanTable'
import AddButton from '@/ui/AddButton'
import AppPagination from '@/ui/AppPagination'
import DeleteButton from '@/ui/DeleteButton'
import EditButton from '@/ui/EditButton'
import ExportButton from '@/ui/ExportButton'
import FilterBar from '@/ui/FilterBar'
import FormErrorAlert from '@/ui/FormErrorAlert'
import { TableState } from '@/ui/TableState'
import {
  JINTAN_PARTS_DATA_PERMISSION_KEY,
  JINTAN_PARTS_INVENTORY_PERMISSION_KEY,
  JINTAN_PARTS_STOCK_IN_PERMISSION_KEY,
  JINTAN_PARTS_STOCK_OUT_PERMISSION_KEY,
} from '../permissions'
import { useTableView } from '../useTableView'
import JintanPartsDataDetailDrawer from './JintanPartsDataDetailDrawer'
import JintanPartsDataExcelImport from './JintanPartsDataExcelImport'
import JintanPartsDataForm from './JintanPartsDataForm'
import JintanPartsDataSearch from './JintanPartsDataSearch'
import JintanPartsDataTable from './JintanPartsDataTable'
import {
  useCreateJintanPartsData,
  useDeleteJintanPartsData,
  useImportJintanPartsData,
  useJintanPartsDataList,
  useUpdateJintanPartsData,
} from './useJintanPartsData'

const loadJintanPartsDataExcel = () => import('@/utils/jintanPartsDataExcel')

function preloadJintanPartsDataExcel() {
  void loadJintanPartsDataExcel()
}

export default function JintanPartsDataPage() {
  const { message } = App.useApp()
  const canManageParts = usePermission(JINTAN_PARTS_DATA_PERMISSION_KEY)
  const canViewInventory = usePermission(JINTAN_PARTS_INVENTORY_PERMISSION_KEY)
  const canViewStockIn = usePermission(JINTAN_PARTS_STOCK_IN_PERMISSION_KEY)
  const canViewStockOut = usePermission(JINTAN_PARTS_STOCK_OUT_PERMISSION_KEY)
  const canOpenDetail = canViewInventory || canViewStockIn || canViewStockOut
  const { viewerDenied, viewerOperationTip } = useViewerOperationGuard()

  const [detailRecord, setDetailRecord] = useState<JintanPartsData | null>(null)

  const [isModalOpen, setIsModalOpen] = useState(false)
  const [modalTitle, setModalTitle] = useState('新建金檀木业配件资料')
  const [isEdit, setIsEdit] = useState(false)
  const [isCopyCreate, setIsCopyCreate] = useState(false)
  const [isExporting, setIsExporting] = useState(false)
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([])
  const control = useTableView(PARTS_DATA_FIELDS, () => setSelectedRowKeys([]))
  const view = control.view
  const [editingRecord, setEditingRecord] = useState<JintanPartsData | null>(
    null,
  )
  const [formRef, setFormRef]
    = useState<FormInstance<JintanPartsDataFormValues> | null>(null)
  const [formError, setFormError] = useState<unknown>(null)

  const [searchParamsURL, setSearchParamsURL] = useSearchParams()
  const page = Number(searchParamsURL.get('page')) || 1
  const pageSize = Number(searchParamsURL.get('pageSize')) || 10
  const filters = useMemo(
    () => readJintanSearchFilters(searchParamsURL, JINTAN_PARTS_SEARCH_FIELDS),
    [searchParamsURL],
  )
  const itemType
    = parseJintanItemType(searchParamsURL.get('itemType')) ?? undefined
  const partCategory
    = parseJintanPartCategory(searchParamsURL.get('partCategory')) ?? undefined
  const searchParams = useMemo(
    () => ({ filters, partCategory, itemType }),
    [filters, partCategory, itemType],
  )
  const searchValues = useMemo(
    () => ({ ...filters, partCategory, itemType }),
    [filters, partCategory, itemType],
  )

  const { data, isLoading, error, refetch } = useJintanPartsDataList({ view, page, pageSize, searchParams })

  const createMutation = useCreateJintanPartsData()
  const updateMutation = useUpdateJintanPartsData()
  const importMutation = useImportJintanPartsData()
  const deleteMutation = useDeleteJintanPartsData()

  const { tableContainerRef, paginationRef, scrollY, rowHeight }
    = useTableHeight({
      targetRowCount: 10,
    })

  const resetFormState = useCallback(() => {
    setIsModalOpen(false)
    setIsEdit(false)
    setIsCopyCreate(false)
    setEditingRecord(null)
    setSelectedRowKeys([])
    setFormError(null)
    formRef?.resetFields()
  }, [formRef])

  const handleCreate = useCallback(() => {
    setIsEdit(false)
    setIsCopyCreate(false)
    setEditingRecord(null)
    setSelectedRowKeys([])
    setModalTitle('新建金檀木业配件资料')
    setIsModalOpen(true)
    formRef?.resetFields()
  }, [formRef])

  const handleCopyCreate = useCallback(() => {
    if (selectedRowKeys.length !== 1) {
      message.warning('请选择一条数据进行复制新增')
      return
    }

    const record = data?.items.find(item => item.id === selectedRowKeys[0])
    if (!record) {
      message.warning('请选择一条数据进行复制新增')
      return
    }

    setEditingRecord(record)
    setIsEdit(false)
    setIsCopyCreate(true)
    setModalTitle('复制新增金檀木业配件资料')
    setIsModalOpen(true)
  }, [data?.items, message, selectedRowKeys])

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
    setIsEdit(true)
    setModalTitle('编辑金檀木业配件资料')
    setIsModalOpen(true)
  }, [data?.items, message, selectedRowKeys])

  const handleOpenDetail = useCallback((record: JintanPartsData) => {
    setDetailRecord(record)
  }, [])

  const handleCloseDetail = useCallback(() => {
    setDetailRecord(null)
  }, [])

  const handleDelete = useCallback(async () => {
    if (selectedRowKeys.length === 0) {
      message.warning('请选择至少一条数据')
      return
    }

    try {
      await deleteMutation.mutateAsync(selectedRowKeys as string[])
      message.success('配件资料删除成功')
      setSelectedRowKeys([])
    }
    catch (error) {
      if (error instanceof Error) {
        message.error(error.message)
      }
      else {
        message.error('删除配件资料失败，请稍后重试')
      }
    }
  }, [deleteMutation, message, selectedRowKeys])

  const handleImport = useCallback(
    async (rows: JintanPartsDataFormValues[]) => {
      if (!canManageParts) {
        message.warning('无金檀木业模块操作权限')
        return
      }

      if (viewerDenied) {
        message.warning(viewerOperationTip)
        return
      }

      try {
        await importMutation.mutateAsync(rows)
        message.success(`配件资料导入成功，共 ${rows.length} 条`)
        setSelectedRowKeys([])
      }
      catch (error) {
        if (error instanceof Error) {
          message.error(error.message)
        }
        else {
          message.error('导入配件资料失败，请稍后重试')
        }
      }
    },
    [canManageParts, importMutation, message, viewerDenied, viewerOperationTip],
  )

  const handleExport = useCallback(async () => {
    if (!canManageParts) {
      message.warning('无金檀木业模块操作权限')
      return
    }

    if (viewerDenied) {
      message.warning(viewerOperationTip)
      return
    }

    setIsExporting(true)
    try {
      const [exportRows, { exportJintanPartsDataToExcel }] = await Promise.all([
        getJintanPartsDataForExport(filters, itemType, partCategory, view),
        loadJintanPartsDataExcel(),
      ])

      if (exportRows.length === 0) {
        message.warning('当前没有可导出的配件资料')
        return
      }

      exportJintanPartsDataToExcel(exportRows, { partCategory, itemType })
      message.success(`已导出 ${exportRows.length} 条配件资料`)
    }
    catch (error) {
      message.error(
        error instanceof Error ? error.message : '导出配件资料失败，请稍后重试',
      )
    }
    finally {
      setIsExporting(false)
    }
  }, [view, canManageParts, message, partCategory, itemType, filters, viewerDenied, viewerOperationTip])

  const handleFinish = useCallback(
    async (values: JintanPartsDataFormValues) => {
      if (!canManageParts) {
        message.warning('无金檀木业模块操作权限')
        return
      }

      if (viewerDenied) {
        message.warning(viewerOperationTip)
        return
      }

      try {
        if (isEdit && selectedRowKeys[0]) {
          await updateMutation.mutateAsync({
            id: selectedRowKeys[0] as string,
            values,
          })
          message.success('配件资料更新成功')
        }
        else {
          await createMutation.mutateAsync(values)
          message.success('配件资料创建成功')
        }

        resetFormState()
      }
      catch (error) {
        setFormError(error)
      }
    },
    [
      createMutation,
      canManageParts,
      isEdit,
      message,
      resetFormState,
      selectedRowKeys,
      updateMutation,
      viewerDenied,
      viewerOperationTip,
    ],
  )

  const handleSearch = useCallback(
    (params: JintanPartsFieldSearchValues) => {
      setSelectedRowKeys([])

      const nextSearchParamsURL = new URLSearchParams(searchParamsURL)
      nextSearchParamsURL.set('page', '1')

      writeJintanSearchFilters(nextSearchParamsURL, params, JINTAN_PARTS_SEARCH_FIELDS)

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
    writeJintanSearchFilters(nextSearchParamsURL, undefined, JINTAN_PARTS_SEARCH_FIELDS)
    nextSearchParamsURL.delete('partCategory')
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
        <AddButton
          handleCreate={handleCreate}
          permissionKey={JINTAN_PARTS_DATA_PERMISSION_KEY}
        />
        <EditButton
          title="编辑金檀木业配件资料"
          handleEdit={handleEdit}
          permissionKey={JINTAN_PARTS_DATA_PERMISSION_KEY}
        />
        <Tooltip
          title={viewerDenied ? viewerOperationTip : '复制新增金檀木业配件资料'}
        >
          <Button
            type="text"
            icon={
              <DocumentDuplicateIcon className="size-4" />
            }
            disabled={viewerDenied || !canManageParts}
            onClick={handleCopyCreate}
          >
            复制新增
          </Button>
        </Tooltip>
        <ExportButton
          handleExport={handleExport}
          loading={isExporting}
          permissionKey={JINTAN_PARTS_DATA_PERMISSION_KEY}
          onPreload={preloadJintanPartsDataExcel}
        >
          导出 Excel
        </ExportButton>
        <JintanPartsDataExcelImport
          onImport={handleImport}
          isImporting={importMutation.isPending}
          permissionKey={JINTAN_PARTS_DATA_PERMISSION_KEY}
        />
        <DeleteButton
          onConfirm={handleDelete}
          isDeleting={deleteMutation.isPending}
          count={selectedRowKeys.length}
          title="删除金檀木业配件资料"
          itemName="配件资料"
          permissionKey={JINTAN_PARTS_DATA_PERMISSION_KEY}
        />
      </div>

      <FilterBar>
        <JintanPartsDataSearch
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
            <JintanPartsDataTable
              control={control}
              loading={isLoading}
              data={data?.items || []}
              selectedRowKeys={selectedRowKeys}
              onSelect={setSelectedRowKeys}
              page={page}
              pageSize={pageSize}
              scrollY={scrollY}
              rowHeight={rowHeight}
              onOpenDetail={canOpenDetail ? handleOpenDetail : undefined}
              emptyAction={(
                <AddButton
                  handleCreate={handleCreate}
                  permissionKey={JINTAN_PARTS_DATA_PERMISSION_KEY}
                />
              )}
            />
          </TableState>
        </div>
        <div ref={paginationRef} className="flex shrink-0 justify-end">
          <AppPagination total={data?.total || 0} />
        </div>
      </div>

      <Modal
        title={modalTitle}
        open={isModalOpen}
        destroyOnHidden
        confirmLoading={createMutation.isPending || updateMutation.isPending}
        okButtonProps={{ disabled: viewerDenied || !canManageParts }}
        onOk={() => formRef?.submit()}
        onCancel={resetFormState}
      >
        <div className="space-y-4">
          <FormErrorAlert error={formError} />
          <JintanPartsDataForm
            onFinish={handleFinish}
            setFormRef={setFormRef}
            isSubmitting={createMutation.isPending || updateMutation.isPending}
            initialValues={
              (isEdit || isCopyCreate) && editingRecord
                ? editingRecord
                : undefined
            }
          />
        </div>
      </Modal>

      {detailRecord
        ? (
            <JintanPartsDataDetailDrawer
              open
              record={detailRecord}
              onClose={handleCloseDetail}
            />
          )
        : null}
    </div>
  )
}
