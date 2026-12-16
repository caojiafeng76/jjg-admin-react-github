import type { FormInstance } from 'antd'
import type { JintanPartsFieldSearchValues } from '../JintanPartCategoryFilterItem'
import type {
  JintanPartsStockIn,
  JintanPartsStockInFormValues,
} from '@/services/apiJintanPartsStockIn'
import { App, Modal } from 'antd'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { usePermission } from '@/hooks/usePermission'
import { useTableHeight } from '@/hooks/useTableHeight'
import { useViewerOperationGuard } from '@/hooks/useViewerOperationGuard'

import { parseJintanItemType } from '@/services/jintanItemType'
import { parseJintanPartCategory } from '@/services/jintanPartCategory'
import { JINTAN_PARTS_SEARCH_FIELDS, readJintanSearchFilters, writeJintanSearchFilters } from '@/services/jintanSearchFields'
import { PARTS_STOCK_IN_FIELDS } from '@/services/jintanTable'
import AddButton from '@/ui/AddButton'
import AppPagination from '@/ui/AppPagination'
import DeleteButton from '@/ui/DeleteButton'
import EditButton from '@/ui/EditButton'
import FilterBar from '@/ui/FilterBar'
import FormErrorAlert from '@/ui/FormErrorAlert'
import { TableState } from '@/ui/TableState'
import { JINTAN_PARTS_STOCK_IN_PERMISSION_KEY } from '../permissions'
import { useTableView } from '../useTableView'
import JintanPartsStockInForm from './JintanPartsStockInForm'
import JintanPartsStockInSearch from './JintanPartsStockInSearch'
import JintanPartsStockInTable from './JintanPartsStockInTable'
import {
  useCreateJintanPartsStockIn,
  useDeleteJintanPartsStockIn,
  useJintanPartsStockInList,
  useUpdateJintanPartsStockInRemarks,
} from './useJintanPartsStockIn'

export default function JintanPartsStockInPage() {
  const { message } = App.useApp()
  const canManage = usePermission(JINTAN_PARTS_STOCK_IN_PERMISSION_KEY)
  const { viewerDenied, viewerOperationTip } = useViewerOperationGuard()
  const [urlParams, setUrlParams] = useSearchParams()
  const page = Number(urlParams.get('page')) || 1
  const pageSize = Number(urlParams.get('pageSize')) || 10
  const filters = useMemo(
    () => readJintanSearchFilters(urlParams, JINTAN_PARTS_SEARCH_FIELDS),
    [urlParams],
  )
  const itemType = parseJintanItemType(urlParams.get('itemType')) ?? undefined
  const partCategory = parseJintanPartCategory(urlParams.get('partCategory')) ?? undefined
  const searchValues = useMemo(
    () => ({ ...filters, partCategory, itemType }),
    [filters, partCategory, itemType],
  )

  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingRecord, setEditingRecord] = useState<JintanPartsStockIn | null>(
    null,
  )
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([])
  const control = useTableView(PARTS_STOCK_IN_FIELDS, () => setSelectedRowKeys([]))
  const view = control.view
  const [formRef, setFormRef]
    = useState<FormInstance<JintanPartsStockInFormValues> | null>(null)
  const [formError, setFormError] = useState<unknown>(null)

  const { data, isLoading, error, refetch } = useJintanPartsStockInList({ view, page, pageSize, filters, partCategory, itemType })
  const createMutation = useCreateJintanPartsStockIn()
  const updateMutation = useUpdateJintanPartsStockInRemarks()
  const deleteMutation = useDeleteJintanPartsStockIn()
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
    async (values: JintanPartsStockInFormValues) => {
      if (!canManage || viewerDenied) {
        message.warning(
          viewerDenied ? viewerOperationTip : '无配件入库操作权限',
        )
        return
      }
      try {
        if (editingRecord) {
          await updateMutation.mutateAsync({
            id: editingRecord.id,
            remarks: values.remarks ?? '',
          })
          message.success('入库备注已更新')
        }
        else {
          await createMutation.mutateAsync(values)
          message.success('配件入库成功，库存已更新')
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
      message.warning(viewerDenied ? viewerOperationTip : '无配件入库操作权限')
      return
    }
    if (selectedRowKeys.length !== 1) {
      message.warning('请选择一条入库记录进行删除')
      return
    }
    try {
      await deleteMutation.mutateAsync(selectedRowKeys[0] as string)
      message.success('入库记录已删除，库存已回退')
      setSelectedRowKeys([])
    }
    catch (deleteError) {
      message.error(
        deleteError instanceof Error
          ? deleteError.message
          : '删除配件入库记录失败',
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
    (params: JintanPartsFieldSearchValues, reset = false) => {
      const next = new URLSearchParams(urlParams)
      if (reset)
        next.delete('table')
      next.set('page', '1')
      writeJintanSearchFilters(next, params, JINTAN_PARTS_SEARCH_FIELDS)
      if (params.partCategory)
        next.set('partCategory', params.partCategory)
      else next.delete('partCategory')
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
          permissionKey={JINTAN_PARTS_STOCK_IN_PERMISSION_KEY}
          disabled={viewerDenied}
        />
        <EditButton
          title="编辑配件入库备注"
          handleEdit={handleEdit}
          permissionKey={JINTAN_PARTS_STOCK_IN_PERMISSION_KEY}
          disabled={viewerDenied}
        />
        <DeleteButton
          onConfirm={handleDelete}
          isDeleting={deleteMutation.isPending}
          title="删除配件入库记录"
          itemName="配件入库记录"
          permissionKey={JINTAN_PARTS_STOCK_IN_PERMISSION_KEY}
        />
      </div>

      <FilterBar>
        <JintanPartsStockInSearch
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
            <JintanPartsStockInTable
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
                  permissionKey={JINTAN_PARTS_STOCK_IN_PERMISSION_KEY}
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
        title={editingRecord ? '编辑配件入库备注' : '新增配件入库'}
        open={isModalOpen}
        destroyOnHidden
        confirmLoading={createMutation.isPending || updateMutation.isPending}
        okButtonProps={{ disabled: viewerDenied || !canManage }}
        onOk={() => formRef?.submit()}
        onCancel={closeModal}
      >
        <div className="space-y-4">
          <FormErrorAlert error={formError} />
          <JintanPartsStockInForm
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
