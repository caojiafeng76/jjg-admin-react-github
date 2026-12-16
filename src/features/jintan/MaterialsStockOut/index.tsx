import type { FormInstance } from 'antd'
import type { JintanFieldSearchValues } from '../JintanFieldSearch'
import type {
  JintanMaterialsStockOut,
  JintanMaterialsStockOutFormValues,
} from '@/services/apiJintanMaterialsStockOut'
import { App, Modal } from 'antd'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { usePermission } from '@/hooks/usePermission'
import { useTableHeight } from '@/hooks/useTableHeight'
import { useViewerOperationGuard } from '@/hooks/useViewerOperationGuard'

import { parseJintanItemType } from '@/services/jintanItemType'
import { JINTAN_MATERIALS_SEARCH_FIELDS, readJintanSearchFilters, writeJintanSearchFilters } from '@/services/jintanSearchFields'
import { MATERIALS_STOCK_OUT_FIELDS } from '@/services/jintanTable'
import AddButton from '@/ui/AddButton'
import AppPagination from '@/ui/AppPagination'
import DeleteButton from '@/ui/DeleteButton'
import EditButton from '@/ui/EditButton'
import FilterBar from '@/ui/FilterBar'
import FormErrorAlert from '@/ui/FormErrorAlert'
import { TableState } from '@/ui/TableState'
import { JINTAN_MATERIALS_STOCK_OUT_PERMISSION_KEY } from '../permissions'
import { useTableView } from '../useTableView'
import JintanMaterialsStockOutForm from './JintanMaterialsStockOutForm'
import JintanMaterialsStockOutSearch from './JintanMaterialsStockOutSearch'
import JintanMaterialsStockOutTable from './JintanMaterialsStockOutTable'
import {
  useCreateJintanMaterialsStockOut,
  useDeleteJintanMaterialsStockOut,
  useJintanMaterialsStockOutList,
  useUpdateJintanMaterialsStockOutRemarks,
} from './useJintanMaterialsStockOut'

export default function JintanMaterialsStockOutPage() {
  const { message } = App.useApp()
  const canManage = usePermission(JINTAN_MATERIALS_STOCK_OUT_PERMISSION_KEY)
  const { viewerDenied, viewerOperationTip } = useViewerOperationGuard()
  const [urlParams, setUrlParams] = useSearchParams()
  const page = Number(urlParams.get('page')) || 1
  const pageSize = Number(urlParams.get('pageSize')) || 10
  const filters = useMemo(
    () => readJintanSearchFilters(urlParams, JINTAN_MATERIALS_SEARCH_FIELDS),
    [urlParams],
  )
  const itemType = parseJintanItemType(urlParams.get('itemType')) ?? undefined
  const searchValues = useMemo(
    () => ({ ...filters, itemType }),
    [filters, itemType],
  )

  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingRecord, setEditingRecord]
    = useState<JintanMaterialsStockOut | null>(null)
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([])
  const control = useTableView(MATERIALS_STOCK_OUT_FIELDS, () => setSelectedRowKeys([]))
  const view = control.view
  const [formRef, setFormRef]
    = useState<FormInstance<JintanMaterialsStockOutFormValues> | null>(null)
  const [formError, setFormError] = useState<unknown>(null)

  const { data, isLoading, error, refetch } = useJintanMaterialsStockOutList({ view, page, pageSize, filters, itemType })
  const createMutation = useCreateJintanMaterialsStockOut()
  const updateMutation = useUpdateJintanMaterialsStockOutRemarks()
  const deleteMutation = useDeleteJintanMaterialsStockOut()
  const { tableContainerRef, paginationRef, scrollY, rowHeight }
    = useTableHeight({ targetRowCount: 10 })

  const closeModal = useCallback(() => {
    setIsModalOpen(false)
    setEditingRecord(null)
    setSelectedRowKeys([])
    setFormError(null)
    formRef?.resetFields()
  }, [formRef])

  const handleCreate = useCallback(() => {
    setEditingRecord(null)
    setSelectedRowKeys([])
    setFormError(null)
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
    setIsModalOpen(true)
  }, [data?.items, message, selectedRowKeys])

  const handleFinish = useCallback(
    async (values: JintanMaterialsStockOutFormValues) => {
      if (!canManage || viewerDenied) {
        message.warning(
          viewerDenied ? viewerOperationTip : '无素材出库操作权限',
        )
        return
      }
      try {
        if (editingRecord) {
          await updateMutation.mutateAsync({
            id: editingRecord.id,
            remarks: values.remarks ?? '',
          })
          message.success('出库备注已更新')
        }
        else {
          await createMutation.mutateAsync(values)
          message.success('素材出库成功，库存已更新')
        }
        closeModal()
      }
      catch (submitError) {
        setFormError(submitError)
      }
    },
    [
      canManage,
      closeModal,
      createMutation,
      editingRecord,
      message,
      updateMutation,
      viewerDenied,
      viewerOperationTip,
    ],
  )

  const handleDelete = useCallback(async () => {
    if (!canManage || viewerDenied) {
      message.warning(viewerDenied ? viewerOperationTip : '无素材出库操作权限')
      return
    }
    if (selectedRowKeys.length !== 1) {
      message.warning('请选择一条出库记录进行删除')
      return
    }
    try {
      await deleteMutation.mutateAsync(selectedRowKeys[0] as string)
      message.success('出库记录已删除，库存已回补')
      setSelectedRowKeys([])
    }
    catch (deleteError) {
      message.error(
        deleteError instanceof Error
          ? deleteError.message
          : '删除素材出库记录失败',
      )
    }
  }, [
    canManage,
    deleteMutation,
    message,
    selectedRowKeys,
    viewerDenied,
    viewerOperationTip,
  ])

  const handleSearch = useCallback(
    (params: JintanFieldSearchValues, reset = false) => {
      const next = new URLSearchParams(urlParams)
      if (reset)
        next.delete('table')
      next.set('page', '1')
      writeJintanSearchFilters(next, params, JINTAN_MATERIALS_SEARCH_FIELDS)
      if (params.itemType)
        next.set('itemType', params.itemType)
      else next.delete('itemType')
      setSelectedRowKeys([])
      setUrlParams(next)
    },
    [setUrlParams, urlParams],
  )

  useEffect(() => {
    if (page > 1 && data && data.items.length === 0) {
      const next = new URLSearchParams(urlParams)
      next.set('page', String(Math.max(page - 1, 1)))
      setUrlParams(next)
    }
  }, [data, page, setUrlParams, urlParams])

  return (
    <div className="flex h-full flex-col gap-3 overflow-hidden">
      <div className="flex flex-wrap items-center gap-2">
        <AddButton
          handleCreate={handleCreate}
          permissionKey={JINTAN_MATERIALS_STOCK_OUT_PERMISSION_KEY}
          disabled={viewerDenied}
        />
        <EditButton
          title="编辑素材出库备注"
          handleEdit={handleEdit}
          permissionKey={JINTAN_MATERIALS_STOCK_OUT_PERMISSION_KEY}
          disabled={viewerDenied}
        />
        <DeleteButton
          onConfirm={handleDelete}
          isDeleting={deleteMutation.isPending}
          title="删除素材出库记录"
          itemName="素材出库记录"
          permissionKey={JINTAN_MATERIALS_STOCK_OUT_PERMISSION_KEY}
        />
      </div>

      <FilterBar>
        <JintanMaterialsStockOutSearch
          values={searchValues}
          onSearch={handleSearch}
          onReset={() => handleSearch({}, true)}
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
            <JintanMaterialsStockOutTable
              control={control}
              data={data?.items || []}
              loading={isLoading}
              selectedRowKeys={selectedRowKeys}
              onSelect={setSelectedRowKeys}
              page={page}
              pageSize={pageSize}
              scrollY={scrollY}
              rowHeight={rowHeight}
              emptyAction={(
                <AddButton
                  handleCreate={handleCreate}
                  permissionKey={JINTAN_MATERIALS_STOCK_OUT_PERMISSION_KEY}
                  disabled={viewerDenied}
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
        title={editingRecord ? '编辑素材出库备注' : '新增素材出库'}
        open={isModalOpen}
        destroyOnHidden
        confirmLoading={createMutation.isPending || updateMutation.isPending}
        okButtonProps={{ disabled: viewerDenied || !canManage }}
        onOk={() => formRef?.submit()}
        onCancel={closeModal}
      >
        <div className="space-y-4">
          <FormErrorAlert error={formError} />
          <JintanMaterialsStockOutForm
            onFinish={handleFinish}
            setFormRef={setFormRef}
            isSubmitting={createMutation.isPending || updateMutation.isPending}
            editingRecord={editingRecord}
          />
        </div>
      </Modal>
    </div>
  )
}
