import type { FormInstance } from 'antd'
import type {
  YoumaiFinishedGoodsInventory,
  YoumaiFinishedGoodsInventoryFormValues,
  YoumaiFinishedGoodsInventoryImportRow,
} from '@/services/apiYoumaiFinishedGoodsInventory'
import type { YoumaiSearchFilters } from '@/services/youmaiSearchFields'
import { App, Modal } from 'antd'
import { useCallback, useEffect, useMemo, useState } from 'react'

import { useSearchParams } from 'react-router-dom'
import { usePermission } from '@/hooks/usePermission'
import { useTableHeight } from '@/hooks/useTableHeight'
import { useViewerOperationGuard } from '@/hooks/useViewerOperationGuard'
import {
  readYoumaiSearchFilters,
  writeYoumaiSearchFilters,
  YOUMAI_FINISHED_GOODS_INVENTORY_SEARCH_FIELDS,
} from '@/services/youmaiSearchFields'
import AddButton from '@/ui/AddButton'
import AppPagination from '@/ui/AppPagination'
import DeleteButton from '@/ui/DeleteButton'
import EditButton from '@/ui/EditButton'
import FilterBar from '@/ui/FilterBar'
import FormErrorAlert from '@/ui/FormErrorAlert'
import { TableState } from '@/ui/TableState'
import { YOUMAI_MANAGE_PERMISSION_KEY } from '../permissions'
import {
  useCreateYoumaiFinishedGoodsInventory,
  useDeleteYoumaiFinishedGoodsInventory,
  useImportYoumaiFinishedGoodsInventory,
  useUpdateYoumaiFinishedGoodsInventory,
  useYoumaiFinishedGoodsInventoryList,
} from './useYoumaiFinishedGoodsInventory'
import YoumaiFinishedGoodsInventoryExcelImport from './YoumaiFinishedGoodsInventoryExcelImport'
import YoumaiFinishedGoodsInventoryForm from './YoumaiFinishedGoodsInventoryForm'
import YoumaiFinishedGoodsInventorySearch from './YoumaiFinishedGoodsInventorySearch'
import YoumaiFinishedGoodsInventoryTable from './YoumaiFinishedGoodsInventoryTable'

export default function YoumaiFinishedGoodsInventoryPage() {
  const { message } = App.useApp()
  const canManageYoumai = usePermission(YOUMAI_MANAGE_PERMISSION_KEY)
  const { viewerDenied, viewerOperationTip } = useViewerOperationGuard({
    bypassPermissionKey: YOUMAI_MANAGE_PERMISSION_KEY,
  })

  const [isModalOpen, setIsModalOpen] = useState(false)
  const [modalTitle, setModalTitle] = useState('新建优迈成品库存')
  const [isEdit, setIsEdit] = useState(false)
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([])
  const [editingRecord, setEditingRecord]
    = useState<YoumaiFinishedGoodsInventory | null>(null)
  const [formRef, setFormRef]
    = useState<FormInstance<YoumaiFinishedGoodsInventoryFormValues> | null>(null)
  const [formError, setFormError] = useState<unknown>(null)

  const [searchParamsURL, setSearchParamsURL] = useSearchParams()
  const page = Number(searchParamsURL.get('page')) || 1
  const pageSize = Number(searchParamsURL.get('pageSize')) || 10
  const filters = useMemo(
    () =>
      readYoumaiSearchFilters(
        searchParamsURL,
        YOUMAI_FINISHED_GOODS_INVENTORY_SEARCH_FIELDS,
      ),
    [searchParamsURL],
  )
  const searchParams = useMemo(() => ({ filters }), [filters])

  const { data, isLoading, error, refetch } = useYoumaiFinishedGoodsInventoryList({
    page,
    pageSize,
    searchParams,
  })
  const createMutation = useCreateYoumaiFinishedGoodsInventory()
  const updateMutation = useUpdateYoumaiFinishedGoodsInventory()
  const importMutation = useImportYoumaiFinishedGoodsInventory()
  const deleteMutation = useDeleteYoumaiFinishedGoodsInventory()

  const { tableContainerRef, paginationRef, scrollY, rowHeight }
    = useTableHeight({
      targetRowCount: 10,
    })

  const resetFormState = useCallback(() => {
    setIsModalOpen(false)
    setIsEdit(false)
    setEditingRecord(null)
    setSelectedRowKeys([])
    setFormError(null)
    formRef?.resetFields()
  }, [formRef])

  const handleCreate = useCallback(() => {
    setIsEdit(false)
    setEditingRecord(null)
    setSelectedRowKeys([])
    setModalTitle('新建优迈成品库存')
    setIsModalOpen(true)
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
    setIsEdit(true)
    setModalTitle('编辑优迈成品库存')
    setIsModalOpen(true)
  }, [data?.items, message, selectedRowKeys])

  const handleDelete = useCallback(async () => {
    if (selectedRowKeys.length === 0) {
      message.warning('请选择至少一条数据')
      return
    }

    try {
      await deleteMutation.mutateAsync(selectedRowKeys as string[])
      message.success('优迈成品库存删除成功')
      setSelectedRowKeys([])
    }
    catch (error) {
      if (error instanceof Error) {
        message.error(error.message)
      }
      else {
        message.error('删除优迈成品库存失败，请稍后重试')
      }
    }
  }, [deleteMutation, message, selectedRowKeys])

  const handleImport = useCallback(
    async (rows: YoumaiFinishedGoodsInventoryImportRow[]) => {
      if (!canManageYoumai) {
        message.warning('无优迈模块操作权限')
        return
      }

      if (viewerDenied) {
        message.warning(viewerOperationTip)
        return
      }

      try {
        await importMutation.mutateAsync(rows)
        message.success(`优迈成品库存导入成功，共 ${rows.length} 条`)
        setSelectedRowKeys([])
      }
      catch (error) {
        if (error instanceof Error) {
          message.error(error.message)
        }
        else {
          message.error('导入优迈成品库存失败，请稍后重试')
        }
      }
    },
    [
      canManageYoumai,
      importMutation,
      message,
      viewerDenied,
      viewerOperationTip,
    ],
  )

  const handleFinish = useCallback(
    async (values: YoumaiFinishedGoodsInventoryFormValues) => {
      if (!canManageYoumai) {
        message.warning('无优迈模块操作权限')
        return
      }

      if (viewerDenied) {
        message.warning(viewerOperationTip)
        return
      }

      try {
        if (isEdit && editingRecord) {
          await updateMutation.mutateAsync({
            id: editingRecord.id,
            expectedUpdatedAt: editingRecord.updated_at,
            values,
          })
          message.success('优迈成品库存更新成功')
        }
        else {
          await createMutation.mutateAsync(values)
          message.success('优迈成品库存创建成功')
        }

        resetFormState()
      }
      catch (error) {
        // 错误留在 Modal 内用 FormErrorAlert 三段式展示（S3），不再弹顶部队列
        setFormError(error)
      }
    },
    [
      createMutation,
      canManageYoumai,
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
    (params: YoumaiSearchFilters) => {
      setSelectedRowKeys([])
      setSearchParamsURL((prev) => {
        const nextSearchParamsURL = new URLSearchParams(prev)
        nextSearchParamsURL.set('page', '1')
        writeYoumaiSearchFilters(
          nextSearchParamsURL,
          params,
          YOUMAI_FINISHED_GOODS_INVENTORY_SEARCH_FIELDS,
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
      writeYoumaiSearchFilters(
        nextSearchParamsURL,
        undefined,
        YOUMAI_FINISHED_GOODS_INVENTORY_SEARCH_FIELDS,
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
    <div className="flex h-full flex-col gap-3 overflow-hidden">
      <div className="flex flex-wrap items-center gap-2">
        <AddButton
          handleCreate={handleCreate}
          permissionKey={YOUMAI_MANAGE_PERMISSION_KEY}
        />
        <EditButton
          title="编辑优迈成品库存"
          handleEdit={handleEdit}
          permissionKey={YOUMAI_MANAGE_PERMISSION_KEY}
        />
        <YoumaiFinishedGoodsInventoryExcelImport
          onImport={handleImport}
          isImporting={importMutation.isPending}
          permissionKey={YOUMAI_MANAGE_PERMISSION_KEY}
        />
        <DeleteButton
          onConfirm={handleDelete}
          isDeleting={deleteMutation.isPending}
          count={selectedRowKeys.length}
          title="删除优迈成品库存"
          itemName="优迈成品库存"
          permissionKey={YOUMAI_MANAGE_PERMISSION_KEY}
        />
      </div>

      <FilterBar>
        <YoumaiFinishedGoodsInventorySearch
          onSearch={handleSearch}
          onReset={handleResetSearch}
          values={filters}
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
            <YoumaiFinishedGoodsInventoryTable
              loading={isLoading}
              data={data?.items || []}
              selectedRowKeys={selectedRowKeys}
              onSelect={setSelectedRowKeys}
              page={page}
              pageSize={pageSize}
              scrollY={scrollY}
              rowHeight={rowHeight}
              emptyAction={(
                <AddButton
                  handleCreate={handleCreate}
                  permissionKey={YOUMAI_MANAGE_PERMISSION_KEY}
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
        okButtonProps={{ disabled: viewerDenied || !canManageYoumai }}
        onOk={() => formRef?.submit()}
        onCancel={resetFormState}
      >
        <div className="space-y-4">
          <FormErrorAlert error={formError} />
          <YoumaiFinishedGoodsInventoryForm
            onFinish={handleFinish}
            setFormRef={setFormRef}
            isSubmitting={createMutation.isPending || updateMutation.isPending}
            initialValues={isEdit && editingRecord ? editingRecord : undefined}
          />
        </div>
      </Modal>
    </div>
  )
}
