import type { FormInstance } from 'antd'
import type {
  ToolingInventory,
  ToolingInventoryFormValues,
  ToolingInventoryImportRow,
} from '@/services/apiToolingInventory'
import type { ToolingSearchFilters } from '@/services/toolingSearchFields'
import { App, Modal } from 'antd'
import { useCallback, useEffect, useMemo, useState } from 'react'

import { useSearchParams } from 'react-router-dom'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { usePermission } from '@/hooks/usePermission'
import { useTableHeight } from '@/hooks/useTableHeight'
import { useViewerOperationGuard } from '@/hooks/useViewerOperationGuard'
import {
  readToolingSearchFilters,
  TOOLING_INVENTORY_SEARCH_FIELDS,
  writeToolingSearchFilters,
} from '@/services/toolingSearchFields'
import AddButton from '@/ui/AddButton'
import AppPagination from '@/ui/AppPagination'
import DeleteButton from '@/ui/DeleteButton'
import EditButton from '@/ui/EditButton'
import FilterBar from '@/ui/FilterBar'
import FormErrorAlert from '@/ui/FormErrorAlert'
import { TableState } from '@/ui/TableState'
import { TOOLING_MANAGE_PERMISSION_KEY } from '../permissions'
import ToolingInventoryExcelImport from './ToolingInventoryExcelImport'
import ToolingInventoryForm from './ToolingInventoryForm'
import ToolingInventorySearch from './ToolingInventorySearch'
import ToolingInventoryTable from './ToolingInventoryTable'
import {
  useCreateToolingInventory,
  useDeleteToolingInventory,
  useImportToolingInventory,
  useToolingDataOptions,
  useToolingInventoryList,
  useUpdateToolingInventory,
} from './useToolingInventory'

interface ToolingInventoryFormModalProps {
  title: string
  confirmLoading: boolean
  okDisabled: boolean
  isSubmitting: boolean
  initialValues?: ToolingInventory
  formError: unknown
  onFinish: (values: ToolingInventoryFormValues) => void
  onCancel: () => void
}

function ToolingInventoryFormModal({
  title,
  confirmLoading,
  okDisabled,
  isSubmitting,
  initialValues,
  formError,
  onFinish,
  onCancel,
}: ToolingInventoryFormModalProps) {
  const [formRef, setFormRef]
    = useState<FormInstance<ToolingInventoryFormValues> | null>(null)
  const [toolingOptionsKeyword, setToolingOptionsKeyword] = useState('')
  const debouncedToolingKeyword = useDebouncedValue(toolingOptionsKeyword, 300)
  const { data: toolingOptions = [], isFetching: isToolingOptionsLoading }
    = useToolingDataOptions(debouncedToolingKeyword)

  return (
    <Modal
      title={title}
      open
      destroyOnHidden
      confirmLoading={confirmLoading}
      okButtonProps={{ disabled: okDisabled }}
      onOk={() => formRef?.submit()}
      onCancel={onCancel}
    >
      <div className="space-y-4">
        <FormErrorAlert error={formError} />
        <ToolingInventoryForm
          onFinish={onFinish}
          setFormRef={setFormRef}
          isSubmitting={isSubmitting}
          toolingOptions={toolingOptions}
          isToolingOptionsLoading={isToolingOptionsLoading}
          onToolingSearch={setToolingOptionsKeyword}
          initialValues={initialValues}
        />
      </div>
    </Modal>
  )
}

export default function ToolingInventoryPage() {
  const { message } = App.useApp()
  const canManageTooling = usePermission(TOOLING_MANAGE_PERMISSION_KEY)
  const { viewerDenied, viewerOperationTip } = useViewerOperationGuard({
    bypassPermissionKey: TOOLING_MANAGE_PERMISSION_KEY,
  })

  const [isModalOpen, setIsModalOpen] = useState(false)
  const [modalTitle, setModalTitle] = useState('新建刀具库存')
  const [isEdit, setIsEdit] = useState(false)
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([])
  const [editingRecord, setEditingRecord] = useState<ToolingInventory | null>(
    null,
  )
  const [formError, setFormError] = useState<unknown>(null)

  const [searchParamsURL, setSearchParamsURL] = useSearchParams()
  const page = Number(searchParamsURL.get('page')) || 1
  const pageSize = Number(searchParamsURL.get('pageSize')) || 10
  const filters = useMemo(
    () =>
      readToolingSearchFilters(
        searchParamsURL,
        TOOLING_INVENTORY_SEARCH_FIELDS,
      ),
    [searchParamsURL],
  )
  const searchParams = useMemo(() => ({ filters }), [filters])

  const { data, isLoading, error, refetch } = useToolingInventoryList({
    page,
    pageSize,
    searchParams,
  })

  const createMutation = useCreateToolingInventory()
  const updateMutation = useUpdateToolingInventory()
  const importMutation = useImportToolingInventory()
  const deleteMutation = useDeleteToolingInventory()

  const { tableContainerRef, paginationRef, scrollY, rowHeight }
    = useTableHeight({
      targetRowCount: 10,
    })

  const resetFormState = useCallback(() => {
    setIsModalOpen(false)
    setIsEdit(false)
    setEditingRecord(null)
    setFormError(null)
    setSelectedRowKeys([])
  }, [])

  const handleCreate = useCallback(() => {
    setIsEdit(false)
    setEditingRecord(null)
    setFormError(null)
    setSelectedRowKeys([])
    setModalTitle('新建刀具库存')
    setIsModalOpen(true)
  }, [])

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
    setFormError(null)
    setIsEdit(true)
    setModalTitle('编辑刀具库存')
    setIsModalOpen(true)
  }, [data?.items, message, selectedRowKeys])

  const handleDelete = useCallback(async () => {
    if (selectedRowKeys.length === 0) {
      message.warning('请选择至少一条数据')
      return
    }

    try {
      await deleteMutation.mutateAsync(selectedRowKeys as string[])
      message.success('刀具库存删除成功')
      setSelectedRowKeys([])
    }
    catch (error) {
      if (error instanceof Error) {
        message.error(error.message)
      }
      else {
        message.error('删除刀具库存失败，请稍后重试')
      }
    }
  }, [deleteMutation, message, selectedRowKeys])

  const handleImport = useCallback(
    async (rows: ToolingInventoryImportRow[]) => {
      if (!canManageTooling) {
        message.warning('无刀具模块操作权限')
        return
      }

      if (viewerDenied) {
        message.warning(viewerOperationTip)
        return
      }

      try {
        await importMutation.mutateAsync(rows)
        message.success(`刀具库存导入成功，共 ${rows.length} 条`)
        setSelectedRowKeys([])
      }
      catch (error) {
        if (error instanceof Error) {
          message.error(error.message)
        }
        else {
          message.error('导入刀具库存失败，请稍后重试')
        }
        throw error
      }
    },
    [
      canManageTooling,
      importMutation,
      message,
      viewerDenied,
      viewerOperationTip,
    ],
  )

  const handleFinish = useCallback(
    async (values: ToolingInventoryFormValues) => {
      if (!canManageTooling) {
        message.warning('无刀具模块操作权限')
        return
      }

      if (viewerDenied) {
        message.warning(viewerOperationTip)
        return
      }

      try {
        setFormError(null)
        if (isEdit && editingRecord) {
          await updateMutation.mutateAsync({
            id: editingRecord.id,
            expectedUpdatedAt: editingRecord.updated_at,
            values,
          })
          message.success('刀具库存更新成功')
        }
        else {
          await createMutation.mutateAsync(values)
          message.success('刀具库存创建成功')
        }

        resetFormState()
      }
      catch (error) {
        setFormError(error)
      }
    },
    [
      createMutation,
      canManageTooling,
      isEdit,
      message,
      resetFormState,
      editingRecord,
      updateMutation,
      viewerDenied,
      viewerOperationTip,
    ],
  )

  const handleSearch = useCallback(
    (nextFilters: ToolingSearchFilters) => {
      setSelectedRowKeys([])
      setSearchParamsURL((prev) => {
        const nextSearchParamsURL = new URLSearchParams(prev)
        nextSearchParamsURL.set('page', '1')
        writeToolingSearchFilters(
          nextSearchParamsURL,
          nextFilters,
          TOOLING_INVENTORY_SEARCH_FIELDS,
        )
        return nextSearchParamsURL
      }, { replace: true })
    },
    [setSearchParamsURL],
  )

  const handleResetSearch = useCallback(() => {
    setSelectedRowKeys([])
    setSearchParamsURL((prev) => {
      const nextSearchParamsURL = new URLSearchParams(prev)
      nextSearchParamsURL.set('page', '1')
      writeToolingSearchFilters(
        nextSearchParamsURL,
        undefined,
        TOOLING_INVENTORY_SEARCH_FIELDS,
      )
      return nextSearchParamsURL
    }, { replace: true })
  }, [setSearchParamsURL])

  useEffect(() => {
    if (page > 1 && data && data.items.length === 0) {
      setSearchParamsURL((prev) => {
        const nextSearchParamsURL = new URLSearchParams(prev)
        nextSearchParamsURL.set('page', Math.max(page - 1, 1).toString())
        return nextSearchParamsURL
      }, { replace: true })
    }
  }, [data, page, setSearchParamsURL])

  return (
    <div className="grid h-full grid-rows-[auto_auto_1fr] gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <AddButton
          handleCreate={handleCreate}
          permissionKey={TOOLING_MANAGE_PERMISSION_KEY}
        />
        <EditButton
          title="编辑刀具库存"
          handleEdit={handleEdit}
          permissionKey={TOOLING_MANAGE_PERMISSION_KEY}
        />
        <ToolingInventoryExcelImport
          onImport={handleImport}
          isImporting={importMutation.isPending}
        />
        <DeleteButton
          onConfirm={handleDelete}
          isDeleting={deleteMutation.isPending}
          count={selectedRowKeys.length}
          title="删除刀具库存"
          itemName="刀具库存"
          permissionKey={TOOLING_MANAGE_PERMISSION_KEY}
        />
      </div>

      <FilterBar>
        <ToolingInventorySearch
          onSearch={handleSearch}
          onReset={handleResetSearch}
          values={filters}
        />
      </FilterBar>

      <div
        ref={tableContainerRef}
        className="flex min-h-0 flex-1 flex-col gap-4 overflow-hidden"
      >
        <div className="min-h-0 flex-1 overflow-x-auto">
          <TableState
            loading={isLoading && !data}
            error={error}
            hasData={Boolean(data)}
            onRetry={refetch}
          >
            <ToolingInventoryTable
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

      {isModalOpen
        ? (
            <ToolingInventoryFormModal
              title={modalTitle}
              confirmLoading={createMutation.isPending || updateMutation.isPending}
              okDisabled={viewerDenied || !canManageTooling}
              isSubmitting={createMutation.isPending || updateMutation.isPending}
              initialValues={isEdit && editingRecord ? editingRecord : undefined}
              formError={formError}
              onFinish={handleFinish}
              onCancel={resetFormState}
            />
          )
        : null}
    </div>
  )
}
