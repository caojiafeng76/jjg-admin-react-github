import type { FormInstance } from 'antd'
import type {
  PackagingStandardTime,
  PackagingStandardTimeFormValues,
} from '@/services/apiPackagingStandardTimes'
import { App, Modal } from 'antd'
import { useCallback, useEffect, useState } from 'react'

import { useSearchParams } from 'react-router-dom'
import { usePermission } from '@/hooks/usePermission'
import { useTableHeight } from '@/hooks/useTableHeight'
import { useViewerOperationGuard } from '@/hooks/useViewerOperationGuard'
import AddButton from '@/ui/AddButton'
import AppPagination from '@/ui/AppPagination'
import DeleteButton from '@/ui/DeleteButton'
import EditButton from '@/ui/EditButton'
import FilterBar from '@/ui/FilterBar'
import FormErrorAlert from '@/ui/FormErrorAlert'
import { TableState } from '@/ui/TableState'
import StandardTimeForm from './StandardTimeForm'
import StandardTimeSearch from './StandardTimeSearch'
import StandardTimeTable from './StandardTimeTable'
import {
  useCreatePackagingStandardTime,
  useDeletePackagingStandardTime,
  usePackagingStandardTimeList,
  useUpdatePackagingStandardTime,
} from './useStandardTimes'

const CREATE_PERMISSION_KEY
  = 'feature:packaging-process-standard-time-list.create'
const EDIT_PERMISSION_KEY = 'feature:packaging-process-standard-time-list.edit'
const DELETE_PERMISSION_KEY
  = 'feature:packaging-process-standard-time-list.delete'

export default function PackagingStandardTimeListPage() {
  const { message } = App.useApp()
  const canCreate = usePermission(CREATE_PERMISSION_KEY)
  const canEdit = usePermission(EDIT_PERMISSION_KEY)
  const { viewerDenied, viewerOperationTip } = useViewerOperationGuard({
    bypassPermissionKey: [
      CREATE_PERMISSION_KEY,
      EDIT_PERMISSION_KEY,
      DELETE_PERMISSION_KEY,
    ],
  })

  const [isModalOpen, setIsModalOpen] = useState(false)
  const [modalTitle, setModalTitle] = useState('新建标准工时')
  const [isEdit, setIsEdit] = useState(false)
  const [formError, setFormError] = useState<unknown>(null)
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([])
  const [editingRecord, setEditingRecord]
    = useState<PackagingStandardTime | null>(null)
  const [formRef, setFormRef]
    = useState<FormInstance<PackagingStandardTimeFormValues> | null>(null)

  const [searchParamsURL, setSearchParamsURL] = useSearchParams()
  const page = Number(searchParamsURL.get('page')) || 1
  const pageSize = Number(searchParamsURL.get('pageSize')) || 10
  const [searchParams, setSearchParams] = useState<{ keyword?: string }>({
    keyword: searchParamsURL.get('keyword') || undefined,
  })

  const { data, isLoading, error, refetch } = usePackagingStandardTimeList({
    page,
    pageSize,
    searchParams,
  })

  const createMutation = useCreatePackagingStandardTime()
  const updateMutation = useUpdatePackagingStandardTime()
  const deleteMutation = useDeletePackagingStandardTime()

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
    formRef?.resetFields()
  }, [formRef])

  const handleCreate = useCallback(() => {
    setIsEdit(false)
    setEditingRecord(null)
    setFormError(null)
    setSelectedRowKeys([])
    setModalTitle('新建标准工时')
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
    setFormError(null)
    setIsEdit(true)
    setModalTitle('编辑标准工时')
    setIsModalOpen(true)
  }, [data?.items, message, selectedRowKeys])

  const handleDelete = useCallback(async () => {
    if (selectedRowKeys.length === 0) {
      message.warning('请选择至少一条数据')
      return
    }

    try {
      await deleteMutation.mutateAsync(selectedRowKeys as string[])
      message.success('标准工时删除成功')
      setSelectedRowKeys([])
    }
    catch (error) {
      if (error instanceof Error) {
        message.error(error.message)
      }
      else {
        message.error('删除标准工时失败，请稍后重试')
      }
    }
  }, [deleteMutation, message, selectedRowKeys])

  const handleFinish = useCallback(
    async (values: PackagingStandardTimeFormValues) => {
      if (viewerDenied) {
        message.warning(viewerOperationTip)
        return
      }

      try {
        setFormError(null)
        if (isEdit && selectedRowKeys[0]) {
          await updateMutation.mutateAsync({
            id: selectedRowKeys[0] as string,
            values,
          })
          message.success('标准工时更新成功')
        }
        else {
          await createMutation.mutateAsync(values)
          message.success('标准工时创建成功')
        }

        resetFormState()
      }
      catch (error) {
        setFormError(error)
      }
    },
    [
      createMutation,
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
    (params: typeof searchParams) => {
      setSearchParams(params)
      setSelectedRowKeys([])

      const nextSearchParamsURL = new URLSearchParams(searchParamsURL)
      nextSearchParamsURL.set('page', '1')

      if (params.keyword) {
        nextSearchParamsURL.set('keyword', params.keyword)
      }
      else {
        nextSearchParamsURL.delete('keyword')
      }

      setSearchParamsURL(nextSearchParamsURL)
    },
    [searchParamsURL, setSearchParamsURL],
  )

  const handleResetSearch = useCallback(() => {
    setSearchParams({})
    setSelectedRowKeys([])

    const nextSearchParamsURL = new URLSearchParams(searchParamsURL)
    nextSearchParamsURL.set('page', '1')
    nextSearchParamsURL.delete('keyword')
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
    <div className="grid h-full grid-rows-[auto_auto_1fr] gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <AddButton
          handleCreate={handleCreate}
          permissionKey={CREATE_PERMISSION_KEY}
        />
        <EditButton
          title="编辑标准工时"
          handleEdit={handleEdit}
          permissionKey={EDIT_PERMISSION_KEY}
        />
        <DeleteButton
          onConfirm={handleDelete}
          isDeleting={deleteMutation.isPending}
          count={selectedRowKeys.length}
          title="删除标准工时"
          itemName="标准工时"
          permissionKey={DELETE_PERMISSION_KEY}
        />
      </div>

      <FilterBar>
        <StandardTimeSearch
          onSearch={handleSearch}
          onReset={handleResetSearch}
          initialValues={searchParams}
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
            <StandardTimeTable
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
        title={modalTitle}
        open={isModalOpen}
        destroyOnHidden
        confirmLoading={createMutation.isPending || updateMutation.isPending}
        okButtonProps={{
          disabled: viewerDenied || (isEdit ? !canEdit : !canCreate),
        }}
        onOk={() => formRef?.submit()}
        onCancel={resetFormState}
      >
        <div className="space-y-4">
          <FormErrorAlert error={formError} />
          <StandardTimeForm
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
