import type { FormInstance } from 'antd'
import type { ToolingFieldSearchValues } from '../ToolingFieldSearch'
import type {
  ToolingStockIn,
  ToolingStockInFormValues,
} from '@/services/apiToolingStockIn'
import { ArrowPathIcon, ShieldCheckIcon } from '@heroicons/react/16/solid'
import { App, Button, Modal } from 'antd'
import { useCallback, useEffect, useMemo, useState } from 'react'

import { useSearchParams } from 'react-router-dom'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { usePermission } from '@/hooks/usePermission'
import { useTableHeight } from '@/hooks/useTableHeight'
import { useViewerOperationGuard } from '@/hooks/useViewerOperationGuard'
import {
  parseToolingAuditStatus,
  readToolingSearchFilters,
  TOOLING_STOCK_IN_SEARCH_FIELDS,
  writeToolingAuditStatus,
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
import ToolingStockInForm from './ToolingStockInForm'
import ToolingStockInSearch from './ToolingStockInSearch'
import ToolingStockInTable from './ToolingStockInTable'
import {
  useBatchUpdateToolingStockInStatus,
  useCreateToolingStockIn,
  useDeleteToolingStockIn,
  useToolingDataOptions,
  useToolingStockInList,
  useUpdateToolingStockIn,
} from './useToolingStockIn'

interface ToolingStockInFormModalProps {
  title: string
  confirmLoading: boolean
  okDisabled: boolean
  isSubmitting: boolean
  initialValues?: ToolingStockIn
  isAuditLocked: boolean
  formError: unknown
  onFinish: (values: ToolingStockInFormValues) => void
  onCancel: () => void
}

function ToolingStockInFormModal({
  title,
  confirmLoading,
  okDisabled,
  isSubmitting,
  initialValues,
  isAuditLocked,
  formError,
  onFinish,
  onCancel,
}: ToolingStockInFormModalProps) {
  const [formRef, setFormRef]
    = useState<FormInstance<ToolingStockInFormValues> | null>(null)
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
        <ToolingStockInForm
          onFinish={onFinish}
          setFormRef={setFormRef}
          isSubmitting={isSubmitting}
          toolingOptions={toolingOptions}
          isToolingOptionsLoading={isToolingOptionsLoading}
          onToolingSearch={setToolingOptionsKeyword}
          initialValues={initialValues}
          isAuditLocked={isAuditLocked}
        />
      </div>
    </Modal>
  )
}

export default function ToolingStockInPage() {
  const { message, modal } = App.useApp()
  const canManageTooling = usePermission(TOOLING_MANAGE_PERMISSION_KEY)
  const { viewerDenied, viewerOperationTip } = useViewerOperationGuard({
    bypassPermissionKey: TOOLING_MANAGE_PERMISSION_KEY,
  })

  const [isModalOpen, setIsModalOpen] = useState(false)
  const [modalTitle, setModalTitle] = useState('新建刀具入库')
  const [isEdit, setIsEdit] = useState(false)
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([])
  const [editingRecord, setEditingRecord] = useState<ToolingStockIn | null>(
    null,
  )
  const [formError, setFormError] = useState<unknown>(null)

  const [searchParamsURL, setSearchParamsURL] = useSearchParams()
  const page = Number(searchParamsURL.get('page')) || 1
  const pageSize = Number(searchParamsURL.get('pageSize')) || 10
  const filters = useMemo(
    () =>
      readToolingSearchFilters(searchParamsURL, TOOLING_STOCK_IN_SEARCH_FIELDS),
    [searchParamsURL],
  )
  const status = parseToolingAuditStatus(searchParamsURL.get('status'))
  const searchParams = useMemo(() => ({ filters, status }), [filters, status])
  const searchValues = useMemo<ToolingFieldSearchValues>(
    () => ({ ...filters, status }),
    [filters, status],
  )

  const { data, isLoading, error, refetch } = useToolingStockInList({
    page,
    pageSize,
    searchParams,
  })

  const createMutation = useCreateToolingStockIn()
  const updateMutation = useUpdateToolingStockIn()
  const batchStatusMutation = useBatchUpdateToolingStockInStatus()
  const deleteMutation = useDeleteToolingStockIn()

  const { tableContainerRef, paginationRef, scrollY, rowHeight }
    = useTableHeight({
      targetRowCount: 10,
    })

  const selectedRecords = useMemo(() => {
    if (selectedRowKeys.length === 0 || !data?.items?.length)
      return []
    const keySet = new Set(selectedRowKeys)
    return data.items.filter(item => keySet.has(item.id))
  }, [data?.items, selectedRowKeys])
  const hasAuditedSelection = useMemo(
    () => selectedRecords.some(item => item.status === '已审核'),
    [selectedRecords],
  )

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
    setModalTitle('新建刀具入库')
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
    setModalTitle(
      record.status === '已审核' ? '编辑刀具入库备注' : '编辑刀具入库',
    )
    setIsModalOpen(true)
  }, [data?.items, message, selectedRowKeys])

  const handleDelete = useCallback(async () => {
    if (selectedRowKeys.length === 0) {
      message.warning('请选择至少一条数据')
      return
    }

    if (hasAuditedSelection) {
      message.warning('已审核的刀具入库不允许删除')
      return
    }

    try {
      await deleteMutation.mutateAsync(selectedRowKeys as string[])
      message.success('刀具入库删除成功')
      setSelectedRowKeys([])
    }
    catch (error) {
      if (error instanceof Error) {
        message.error(error.message)
      }
      else {
        message.error('删除刀具入库失败，请稍后重试')
      }
    }
  }, [deleteMutation, hasAuditedSelection, message, selectedRowKeys])

  const handleBatchAudit = useCallback(
    (status: '待审核' | '已审核') => {
      if (!canManageTooling) {
        message.warning('无刀具模块操作权限')
        return
      }

      if (viewerDenied) {
        message.warning(viewerOperationTip)
        return
      }

      if (selectedRowKeys.length === 0) {
        message.warning(
          `请选择要${status === '已审核' ? '审核' : '反审'}的刀具入库`,
        )
        return
      }

      modal.confirm({
        title: `批量${status === '已审核' ? '审核' : '反审'}刀具入库`,
        content: `确定要将选中的 ${selectedRowKeys.length} 条刀具入库标记为${status}吗？`,
        okText: '确定',
        cancelText: '取消',
        onOk: async () => {
          try {
            await batchStatusMutation.mutateAsync({
              ids: selectedRowKeys as string[],
              status,
            })
            message.success(`批量${status === '已审核' ? '审核' : '反审'}成功`)
            setSelectedRowKeys([])
          }
          catch (error) {
            message.error(
              error instanceof Error
                ? error.message
                : `批量${status === '已审核' ? '审核' : '反审'}失败`,
            )
          }
        },
      })
    },
    [
      batchStatusMutation,
      canManageTooling,
      message,
      modal,
      selectedRowKeys,
      viewerDenied,
      viewerOperationTip,
    ],
  )

  const handleFinish = useCallback(
    async (values: ToolingStockInFormValues) => {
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
        if (isEdit && selectedRowKeys[0]) {
          await updateMutation.mutateAsync({
            id: selectedRowKeys[0] as string,
            values,
          })
          message.success('刀具入库更新成功')
        }
        else {
          await createMutation.mutateAsync(values)
          message.success('刀具入库创建成功')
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
      selectedRowKeys,
      updateMutation,
      viewerDenied,
      viewerOperationTip,
    ],
  )

  const handleSearch = useCallback(
    (params: ToolingFieldSearchValues) => {
      setSelectedRowKeys([])
      setSearchParamsURL((prev) => {
        const nextSearchParamsURL = new URLSearchParams(prev)
        nextSearchParamsURL.set('page', '1')
        writeToolingSearchFilters(
          nextSearchParamsURL,
          params,
          TOOLING_STOCK_IN_SEARCH_FIELDS,
        )
        writeToolingAuditStatus(nextSearchParamsURL, params.status)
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
        TOOLING_STOCK_IN_SEARCH_FIELDS,
      )
      writeToolingAuditStatus(nextSearchParamsURL, undefined)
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
        <Button
          type="text"
          icon={<ShieldCheckIcon className="size-4" />}
          onClick={() => handleBatchAudit('已审核')}
          loading={batchStatusMutation.isPending}
          disabled={viewerDenied || !canManageTooling}
        >
          批量审核
        </Button>
        <Button
          type="text"
          icon={<ArrowPathIcon className="size-4" />}
          onClick={() => handleBatchAudit('待审核')}
          loading={batchStatusMutation.isPending}
          disabled={viewerDenied || !canManageTooling}
        >
          批量反审核
        </Button>
        <EditButton
          title="编辑刀具入库"
          handleEdit={handleEdit}
          permissionKey={TOOLING_MANAGE_PERMISSION_KEY}
        />
        <DeleteButton
          onConfirm={handleDelete}
          isDeleting={deleteMutation.isPending}
          count={selectedRowKeys.length}
          title="删除刀具入库"
          itemName="刀具入库"
          permissionKey={TOOLING_MANAGE_PERMISSION_KEY}
        />
      </div>

      <FilterBar>
        <ToolingStockInSearch
          onSearch={handleSearch}
          onReset={handleResetSearch}
          values={searchValues}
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
            <ToolingStockInTable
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
            <ToolingStockInFormModal
              title={modalTitle}
              confirmLoading={
                createMutation.isPending
                || updateMutation.isPending
                || batchStatusMutation.isPending
              }
              okDisabled={viewerDenied || !canManageTooling}
              isSubmitting={createMutation.isPending || updateMutation.isPending}
              initialValues={isEdit && editingRecord ? editingRecord : undefined}
              isAuditLocked={editingRecord?.status === '已审核'}
              formError={formError}
              onFinish={handleFinish}
              onCancel={resetFormState}
            />
          )
        : null}
    </div>
  )
}
