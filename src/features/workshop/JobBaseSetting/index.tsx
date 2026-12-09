import type { FormInstance } from 'antd'
import type {
  JobBaseSetting,
  JobBaseSettingFormValues,
} from '@/services/apiJobBaseSettings'
import { App, Modal } from 'antd'
import { useCallback, useEffect, useRef, useState } from 'react'

import { useSearchParams } from 'react-router-dom'
import { useTableHeight } from '@/hooks/useTableHeight'
import AddButton from '@/ui/AddButton'
import AppPagination from '@/ui/AppPagination'
import DeleteButton from '@/ui/DeleteButton'
import EditButton from '@/ui/EditButton'
import FilterBar from '@/ui/FilterBar'
import FormErrorAlert from '@/ui/FormErrorAlert'
import { TableState } from '@/ui/TableState'
import JobBaseSettingForm from './JobBaseSettingForm'
import JobBaseSettingSearch from './JobBaseSettingSearch'
import JobBaseSettingTable from './JobBaseSettingTable'
import {
  useCreateJobBaseSetting,
  useDeleteJobBaseSettings,
  useJobBaseSettingsList,
  useUpdateJobBaseSetting,
} from './useJobBaseSettings'

export default function JobBaseSettingPage() {
  const { message } = App.useApp()

  const [isModalOpen, setIsModalOpen] = useState(false)
  const [modalTitle, setModalTitle] = useState('新建岗位基础数值')
  const [isEdit, setIsEdit] = useState(false)
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([])
  const [editingRecord, setEditingRecord] = useState<JobBaseSetting | null>(
    null,
  )
  const [formError, setFormError] = useState<unknown>(null)
  const formRef = useRef<FormInstance<JobBaseSettingFormValues> | null>(null)
  const setFormRef = useCallback(
    (form: FormInstance<JobBaseSettingFormValues>) => {
      formRef.current = form
    },
    [],
  )

  const [searchParamsURL, setSearchParamsURL] = useSearchParams()
  const page = Number(searchParamsURL.get('page')) || 1
  const pageSize = Number(searchParamsURL.get('pageSize')) || 10
  const [searchParams, setSearchParams] = useState<{
    jobName?: string
  }>({
    jobName: searchParamsURL.get('jobName') || undefined,
  })

  const { data, isLoading, error, refetch } = useJobBaseSettingsList({
    page,
    pageSize,
    searchParams,
  })

  const createMutation = useCreateJobBaseSetting()
  const updateMutation = useUpdateJobBaseSetting()
  const deleteMutation = useDeleteJobBaseSettings()

  const { tableContainerRef, paginationRef, scrollY, rowHeight }
    = useTableHeight({
      targetRowCount: 10,
    })

  const resetFormState = useCallback(() => {
    setFormError(null)
    setIsModalOpen(false)
    setIsEdit(false)
    setEditingRecord(null)
    setSelectedRowKeys([])
    formRef.current?.resetFields()
  }, [])

  const handleCreate = useCallback(() => {
    setFormError(null)
    setIsEdit(false)
    setEditingRecord(null)
    setSelectedRowKeys([])
    setModalTitle('新建岗位基础数值')
    setIsModalOpen(true)
    formRef.current?.resetFields()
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

    setFormError(null)
    setEditingRecord(record)
    setIsEdit(true)
    setModalTitle('编辑岗位基础数值')
    setIsModalOpen(true)
  }, [data?.items, message, selectedRowKeys])

  const handleDelete = useCallback(async () => {
    if (selectedRowKeys.length === 0) {
      message.warning('请选择至少一条数据')
      return
    }

    try {
      await deleteMutation.mutateAsync(selectedRowKeys as string[])
      message.success('岗位基础数值删除成功')
      setSelectedRowKeys([])
    }
    catch (error) {
      if (error instanceof Error) {
        message.error(error.message)
      }
      else {
        message.error('删除岗位基础数值失败，请稍后重试')
      }
    }
  }, [deleteMutation, message, selectedRowKeys])

  const handleFinish = useCallback(
    async (values: JobBaseSettingFormValues) => {
      setFormError(null)
      try {
        if (isEdit && selectedRowKeys[0]) {
          await updateMutation.mutateAsync({
            id: selectedRowKeys[0] as string,
            values,
          })
          message.success('岗位基础数值更新成功')
        }
        else {
          await createMutation.mutateAsync(values)
          message.success('岗位基础数值创建成功')
        }

        resetFormState()
      }
      catch (err) {
        setFormError(err)
        if (err instanceof Error) {
          message.error(err.message)
        }
        else {
          message.error('操作失败，请稍后重试')
        }
      }
    },
    [
      createMutation,
      isEdit,
      message,
      resetFormState,
      selectedRowKeys,
      updateMutation,
    ],
  )

  const handleSearch = useCallback(
    (params: typeof searchParams) => {
      setSearchParams(params)
      setSelectedRowKeys([])

      const nextSearchParamsURL = new URLSearchParams(searchParamsURL)
      nextSearchParamsURL.set('page', '1')

      if (params.jobName) {
        nextSearchParamsURL.set('jobName', params.jobName)
      }
      else {
        nextSearchParamsURL.delete('jobName')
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
    nextSearchParamsURL.delete('jobName')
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
        <AddButton handleCreate={handleCreate} />
        <EditButton title="编辑岗位基础数值" handleEdit={handleEdit} />
        <DeleteButton
          onConfirm={handleDelete}
          isDeleting={deleteMutation.isPending}
          count={selectedRowKeys.length}
          title="删除岗位基础数值"
          itemName="岗位基础数值"
        />
      </div>

      <FilterBar>
        <JobBaseSettingSearch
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
          <TableState loading={isLoading && !data} error={error} hasData={Boolean(data)} onRetry={refetch}>
            <JobBaseSettingTable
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
        onOk={() => formRef.current?.submit()}
        onCancel={resetFormState}
      >
        <FormErrorAlert error={formError} className="mb-3" />
        <JobBaseSettingForm
          onFinish={handleFinish}
          setFormRef={setFormRef}
          isCreating={createMutation.isPending || updateMutation.isPending}
          initialValues={isEdit && editingRecord ? editingRecord : undefined}
        />
      </Modal>
    </div>
  )
}
