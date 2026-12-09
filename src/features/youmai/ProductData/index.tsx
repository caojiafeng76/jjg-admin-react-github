import type { FormInstance } from 'antd'
import type {
  YoumaiProductData,
  YoumaiProductDataFormValues,
} from '@/services/apiYoumaiProductData'
import type { YoumaiSearchFilters } from '@/services/youmaiSearchFields'
import { DocumentDuplicateIcon } from '@heroicons/react/16/solid'
import { App, Button, Modal, Tooltip } from 'antd'
import { useCallback, useEffect, useMemo, useState } from 'react'

import { useSearchParams } from 'react-router-dom'
import { usePermission } from '@/hooks/usePermission'
import { useTableHeight } from '@/hooks/useTableHeight'
import { useViewerOperationGuard } from '@/hooks/useViewerOperationGuard'
import {
  readYoumaiSearchFilters,
  writeYoumaiSearchFilters,
  YOUMAI_PRODUCT_DATA_SEARCH_FIELDS,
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
  useCreateYoumaiProductData,
  useDeleteYoumaiProductData,
  useImportYoumaiProductData,
  useUpdateYoumaiProductData,
  useYoumaiProductDataList,
} from './useYoumaiProductData'
import YoumaiProductDataExcelImport from './YoumaiProductDataExcelImport'
import YoumaiProductDataForm from './YoumaiProductDataForm'
import YoumaiProductDataSearch from './YoumaiProductDataSearch'
import YoumaiProductDataTable from './YoumaiProductDataTable'

export default function YoumaiProductDataPage() {
  const { message } = App.useApp()
  const canManageYoumai = usePermission(YOUMAI_MANAGE_PERMISSION_KEY)
  const { viewerDenied, viewerOperationTip } = useViewerOperationGuard({
    bypassPermissionKey: YOUMAI_MANAGE_PERMISSION_KEY,
  })

  const [isModalOpen, setIsModalOpen] = useState(false)
  const [modalTitle, setModalTitle] = useState('新建优迈货品资料')
  const [isEdit, setIsEdit] = useState(false)
  const [isCopyCreate, setIsCopyCreate] = useState(false)
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([])
  const [editingRecord, setEditingRecord] = useState<YoumaiProductData | null>(
    null,
  )
  const [formRef, setFormRef]
    = useState<FormInstance<YoumaiProductDataFormValues> | null>(null)
  const [formError, setFormError] = useState<unknown>(null)

  const [searchParamsURL, setSearchParamsURL] = useSearchParams()
  const page = Number(searchParamsURL.get('page')) || 1
  const pageSize = Number(searchParamsURL.get('pageSize')) || 10
  const filters = useMemo(
    () =>
      readYoumaiSearchFilters(
        searchParamsURL,
        YOUMAI_PRODUCT_DATA_SEARCH_FIELDS,
      ),
    [searchParamsURL],
  )
  const searchParams = useMemo(() => ({ filters }), [filters])

  const { data, isLoading, error, refetch } = useYoumaiProductDataList({
    page,
    pageSize,
    searchParams,
  })

  const createMutation = useCreateYoumaiProductData()
  const updateMutation = useUpdateYoumaiProductData()
  const importMutation = useImportYoumaiProductData()
  const deleteMutation = useDeleteYoumaiProductData()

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
    setModalTitle('新建优迈货品资料')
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
    setModalTitle('复制新增优迈货品资料')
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
    setModalTitle('编辑优迈货品资料')
    setIsModalOpen(true)
  }, [data?.items, message, selectedRowKeys])

  const handleDelete = useCallback(async () => {
    if (selectedRowKeys.length === 0) {
      message.warning('请选择至少一条数据')
      return
    }

    try {
      await deleteMutation.mutateAsync(selectedRowKeys as string[])
      message.success('优迈货品资料删除成功')
      setSelectedRowKeys([])
    }
    catch (error) {
      if (error instanceof Error) {
        message.error(error.message)
      }
      else {
        message.error('删除优迈货品资料失败，请稍后重试')
      }
    }
  }, [deleteMutation, message, selectedRowKeys])

  const handleImport = useCallback(
    async (rows: YoumaiProductDataFormValues[]) => {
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
        message.success(`优迈货品资料导入成功，共 ${rows.length} 条`)
        setSelectedRowKeys([])
      }
      catch (error) {
        if (error instanceof Error) {
          message.error(error.message)
        }
        else {
          message.error('导入优迈货品资料失败，请稍后重试')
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
    async (values: YoumaiProductDataFormValues) => {
      if (!canManageYoumai) {
        message.warning('无优迈模块操作权限')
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
          message.success('优迈货品资料更新成功')
        }
        else {
          await createMutation.mutateAsync(values)
          message.success('优迈货品资料创建成功')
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
      selectedRowKeys,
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
          YOUMAI_PRODUCT_DATA_SEARCH_FIELDS,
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
        YOUMAI_PRODUCT_DATA_SEARCH_FIELDS,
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
          title="编辑优迈货品资料"
          handleEdit={handleEdit}
          permissionKey={YOUMAI_MANAGE_PERMISSION_KEY}
        />
        <Tooltip
          title={viewerDenied ? viewerOperationTip : '复制新增优迈货品资料'}
        >
          <Button
            type="text"
            icon={
              <DocumentDuplicateIcon className="size-4" />
            }
            disabled={viewerDenied || !canManageYoumai}
            onClick={handleCopyCreate}
          >
            复制新增
          </Button>
        </Tooltip>
        <YoumaiProductDataExcelImport
          onImport={handleImport}
          isImporting={importMutation.isPending}
          permissionKey={YOUMAI_MANAGE_PERMISSION_KEY}
        />
        <DeleteButton
          onConfirm={handleDelete}
          isDeleting={deleteMutation.isPending}
          count={selectedRowKeys.length}
          title="删除优迈货品资料"
          itemName="优迈货品资料"
          permissionKey={YOUMAI_MANAGE_PERMISSION_KEY}
        />
      </div>

      <FilterBar>
        <YoumaiProductDataSearch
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
            <YoumaiProductDataTable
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
          <YoumaiProductDataForm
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
    </div>
  )
}
