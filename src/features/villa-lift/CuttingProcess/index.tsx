import type { FormInstance } from 'antd'
import type {
  VillaLiftCuttingBatchFormValues,
  VillaLiftCuttingRecordFormValues,
  VillaLiftCuttingRecordWithOrder,
} from '@/services/apiVillaLiftCutting'
import { TrashIcon } from '@heroicons/react/16/solid'
import { App, Button, Modal, Popconfirm, Select } from 'antd'
import { useCallback, useRef, useState } from 'react'

import { useSearchParams } from 'react-router-dom'
import { usePermissions } from '@/hooks/usePermission'
import { useTableHeight } from '@/hooks/useTableHeight'
import { useViewerOperationGuard } from '@/hooks/useViewerOperationGuard'
import AddButton from '@/ui/AddButton'
import AppPagination from '@/ui/AppPagination'
import FilterBar from '@/ui/FilterBar'
import FormErrorAlert from '@/ui/FormErrorAlert'
import { TableState } from '@/ui/TableState'
import CuttingProcessForm from './CuttingProcessForm'
import CuttingProcessTable from './CuttingProcessTable'
import CuttingRecordEditModal from './CuttingRecordEditModal'
import {
  useBatchDeleteCuttingRecords,
  useCreateCuttingBatch,
  useCuttingRecords,
  useUpdateCuttingRecord,
  useVillaLiftOrdersForSelect,
} from './useCuttingProcess'

export default function CuttingProcessPage() {
  const { message } = App.useApp()
  const { viewerDenied, viewerOperationTip } = useViewerOperationGuard()
  const perms = usePermissions([
    'feature:villa-lift-cutting.edit',
    'feature:villa-lift-cutting.delete',
  ])
  const canEdit = perms['feature:villa-lift-cutting.edit']
  const canDelete = perms['feature:villa-lift-cutting.delete']
  const [searchParams, setSearchParams] = useSearchParams()

  // 分页
  const page = Number(searchParams.get('page')) || 1
  const pageSize = Number(searchParams.get('pageSize')) || 10
  const filterOrderId = searchParams.get('orderId') ?? undefined

  // 弹窗状态
  const [createModalOpen, setCreateModalOpen] = useState(false)
  const [createFormError, setCreateFormError] = useState<unknown>(null)
  const [editModalOpen, setEditModalOpen] = useState(false)
  const [editFormError, setEditFormError] = useState<unknown>(null)
  const [editingRecord, setEditingRecord]
    = useState<VillaLiftCuttingRecordWithOrder | null>(null)

  const formRef = useRef<FormInstance<VillaLiftCuttingBatchFormValues> | null>(
    null,
  )

  // 数据
  const { data: ordersData = [] } = useVillaLiftOrdersForSelect()
  const { data, isLoading, error, refetch } = useCuttingRecords({
    page,
    pageSize,
    orderId: filterOrderId,
  })
  const createMutation = useCreateCuttingBatch()
  const updateMutation = useUpdateCuttingRecord()
  const batchDeleteMutation = useBatchDeleteCuttingRecords()

  const [selectedRowKeys, setSelectedRowKeys] = useState<string[]>([])

  const { tableContainerRef, paginationRef, scrollY } = useTableHeight({
    targetRowCount: 10,
  })

  // ---- handlers ----

  const handleCreate = useCallback(() => {
    if (viewerDenied) {
      message.warning(viewerOperationTip)
      return
    }

    setCreateFormError(null)
    setCreateModalOpen(true)
  }, [message, viewerDenied, viewerOperationTip])

  const handleCreateOk = useCallback(async () => {
    if (viewerDenied) {
      message.warning(viewerOperationTip)
      return
    }

    if (!formRef.current)
      return
    try {
      setCreateFormError(null)
      const values = await formRef.current.validateFields()
      await createMutation.mutateAsync(values)
      message.success('切割记录创建成功')
      setCreateModalOpen(false)
      formRef.current.resetFields()
    }
    catch (err) {
      if (err && typeof err === 'object' && 'errorFields' in err)
        return
      setCreateFormError(err)
    }
  }, [createMutation, message, viewerDenied, viewerOperationTip])

  const handleEdit = useCallback(
    (record: VillaLiftCuttingRecordWithOrder) => {
      if (viewerDenied) {
        message.warning(viewerOperationTip)
        return
      }

      setEditingRecord(record)
      setEditFormError(null)
      setEditModalOpen(true)
    },
    [message, viewerDenied, viewerOperationTip],
  )

  const handleEditOk = useCallback(
    async (values: VillaLiftCuttingRecordFormValues) => {
      if (viewerDenied) {
        message.warning(viewerOperationTip)
        return
      }

      if (!editingRecord)
        return
      try {
        setEditFormError(null)
        await updateMutation.mutateAsync({ id: editingRecord.id, values })
        message.success('更新成功')
        setEditModalOpen(false)
        setEditingRecord(null)
      }
      catch (err) {
        setEditFormError(err)
      }
    },
    [editingRecord, message, updateMutation, viewerDenied, viewerOperationTip],
  )

  const handleBatchDelete = useCallback(async () => {
    if (viewerDenied) {
      message.warning(viewerOperationTip)
      return
    }

    try {
      await batchDeleteMutation.mutateAsync(selectedRowKeys)
      message.success(`已删除 ${selectedRowKeys.length} 条记录`)
      setSelectedRowKeys([])
    }
    catch (err) {
      if (err instanceof Error)
        message.error(err.message)
    }
  }, [
    batchDeleteMutation,
    message,
    selectedRowKeys,
    viewerDenied,
    viewerOperationTip,
  ])

  function handleOrderFilter(value: string | undefined) {
    const next = new URLSearchParams(searchParams)
    next.set('page', '1')
    if (value) {
      next.set('orderId', value)
    }
    else {
      next.delete('orderId')
    }
    setSearchParams(next)
  }

  return (
    <div className="flex h-full flex-col gap-3 overflow-hidden">
      {/* 工具栏 */}
      <div className="flex flex-wrap items-center gap-2">
        <AddButton
          handleCreate={handleCreate}
          permissionKey="feature:villa-lift-cutting.create"
        />
        {canDelete && selectedRowKeys.length > 0 && (
          <Popconfirm
            title={`确认删除选中的 ${selectedRowKeys.length} 条记录？`}
            okText="删除"
            cancelText="取消"
            okButtonProps={{ danger: true, disabled: viewerDenied }}
            onConfirm={handleBatchDelete}
          >
            <Button
              type="text"
              danger
              icon={<TrashIcon className="size-4" />}
              loading={batchDeleteMutation.isPending}
              disabled={viewerDenied}
            >
              批量删除 ({selectedRowKeys.length})
            </Button>
          </Popconfirm>
        )}
      </div>

      {/* 筛选栏 */}
      <FilterBar>
        <Select
          allowClear
          showSearch={{ optionFilterProp: 'search' }}
          placeholder="按项目筛选"
          style={{ width: 260 }}
          value={filterOrderId}
          onChange={handleOrderFilter}
          options={ordersData.map(o => ({
            value: o.id,
            label: `${o.project_name} · ${o.customer}`,
            search: `${o.project_name} ${o.customer}`,
          }))}
        />
      </FilterBar>

      {/* 表格区域 */}
      <div
        ref={tableContainerRef}
        className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden"
      >
        <div className="min-h-0 flex-1 overflow-x-auto">
          <TableState
            loading={isLoading && !data}
            error={error}
            hasData={Boolean(data)}
            onRetry={refetch}
          >
            <CuttingProcessTable
              loading={isLoading}
              data={data?.records ?? []}
              canEdit={!viewerDenied && canEdit}
              selectedRowKeys={selectedRowKeys}
              onSelectionChange={setSelectedRowKeys}
              onEdit={handleEdit}
              scrollY={scrollY}
            />
          </TableState>
        </div>
        <div ref={paginationRef} className="flex shrink-0 justify-end">
          <AppPagination total={data?.count ?? 0} />
        </div>
      </div>

      {/* 新建弹窗 */}
      <Modal
        title="新建切割记录"
        open={createModalOpen}
        onOk={handleCreateOk}
        onCancel={() => {
          setCreateModalOpen(false)
          setCreateFormError(null)
          formRef.current?.resetFields()
        }}
        confirmLoading={createMutation.isPending}
        okButtonProps={{ disabled: viewerDenied }}
        width={720}
        destroyOnHidden
      >
        <div className="space-y-4">
          <FormErrorAlert error={createFormError} />
          <CuttingProcessForm
            orders={ordersData}
            onFinish={async (values) => {
              if (viewerDenied) {
                message.warning(viewerOperationTip)
                return
              }

              await createMutation.mutateAsync(values)
              message.success('切割记录创建成功')
              setCreateModalOpen(false)
            }}
            setFormRef={(f) => {
              formRef.current = f
            }}
          />
        </div>
      </Modal>

      {/* 编辑弹窗 */}
      <CuttingRecordEditModal
        open={editModalOpen}
        formError={editFormError}
        initialValues={
          editingRecord
            ? {
                model: editingRecord.model,
                name: editingRecord.name,
                spec: editingRecord.spec,
                operator: editingRecord.operator,
                cut_quantity: editingRecord.cut_quantity,
                raw_scrap_quantity: editingRecord.raw_scrap_quantity,
                process_scrap_quantity: editingRecord.process_scrap_quantity,
                remarks: editingRecord.remarks,
              }
            : null
        }
        isSubmitting={updateMutation.isPending}
        onOk={handleEditOk}
        onCancel={() => {
          setEditModalOpen(false)
          setEditFormError(null)
          setEditingRecord(null)
        }}
      />
    </div>
  )
}
