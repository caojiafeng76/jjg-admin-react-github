import type { FormInstance } from 'antd'
import type {
  WorkshopMiscMaterialsStockDirection,
  WorkshopMiscMaterialsStockFormValues,
  WorkshopMiscMaterialsStockRecord,
} from '@/services/apiWorkshopMiscMaterialsStock'
import { App, Modal } from 'antd'
import { useCallback, useEffect, useState } from 'react'

import { usePermission } from '@/hooks/usePermission'
import { useTableHeight } from '@/hooks/useTableHeight'
import { useViewerOperationGuard } from '@/hooks/useViewerOperationGuard'
import { WORKSHOP_MISC_MATERIALS_STOCK_LABELS } from '@/services/apiWorkshopMiscMaterialsStock'
import { STOCK_IN_SEARCH_FIELDS, STOCK_OUT_SEARCH_FIELDS } from '@/services/workshopMiscMaterialsSearchFields'
import AddButton from '@/ui/AddButton'
import AppPagination from '@/ui/AppPagination'
import DeleteButton from '@/ui/DeleteButton'
import EditButton from '@/ui/EditButton'
import FormErrorAlert from '@/ui/FormErrorAlert'
import { TableState } from '@/ui/TableState'
import { getUserErrorMessage } from '@/utils/errorHandler'
import { feedbackText } from '@/utils/feedbackText'
import { WORKSHOP_MISC_MATERIALS_STOCK_PERMISSION_KEYS } from '../permissions'
import { useStockAssignmentAccess } from '../useStockAssignmentAccess'
import { useWorkshopMiscMaterialsListParams } from '../useWorkshopMiscMaterialsListParams'
import WorkshopMiscMaterialsSearch from '../WorkshopMiscMaterialsSearch'
import {
  useCreateWorkshopMiscMaterialsStock,
  useDeleteWorkshopMiscMaterialsStock,
  useUpdateWorkshopMiscMaterialsStockRemarks,
  useWorkshopMiscMaterialsStockList,
} from './useWorkshopMiscMaterialsStock'
import WorkshopMiscMaterialsStockForm from './WorkshopMiscMaterialsStockForm'
import WorkshopMiscMaterialsStockTable from './WorkshopMiscMaterialsStockTable'

export interface WorkshopMiscMaterialsStockPageProps {
  direction: WorkshopMiscMaterialsStockDirection
}

/** 材料入库 / 出库页：新增（可同时填三项形态数量）、只改备注、删除（数据库回退库存） */
export default function WorkshopMiscMaterialsStockPage({
  direction,
}: WorkshopMiscMaterialsStockPageProps) {
  const label = WORKSHOP_MISC_MATERIALS_STOCK_LABELS[direction]
  const entity = `材料${label}记录`
  const permissionKey = WORKSHOP_MISC_MATERIALS_STOCK_PERMISSION_KEYS[direction]

  const { message } = App.useApp()
  const canManage = usePermission(permissionKey)
  const { viewerDenied, viewerOperationTip } = useViewerOperationGuard()
  const { page, pageSize, filters, setFilters, stepBackIfEmpty }
    = useWorkshopMiscMaterialsListParams()

  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingRecord, setEditingRecord]
    = useState<WorkshopMiscMaterialsStockRecord | null>(null)
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([])
  const [formRef, setFormRef]
    = useState<FormInstance<WorkshopMiscMaterialsStockFormValues> | null>(null)
  const [formError, setFormError] = useState<unknown>(null)

  const { data, isLoading, error, refetch } = useWorkshopMiscMaterialsStockList(
    direction,
    { page, pageSize, filters },
  )
  const createMutation = useCreateWorkshopMiscMaterialsStock(direction)
  const updateMutation = useUpdateWorkshopMiscMaterialsStockRemarks(direction)
  const deleteMutation = useDeleteWorkshopMiscMaterialsStock(direction)
  const selected = data?.items.find(item => item.id === selectedRowKeys[0])
  const sourceProject = direction === 'in' ? selected?.source_project_no : null
  const targetProject = direction === 'out' ? selected?.target_project_no : null
  const assignment = useStockAssignmentAccess()
  const deleteTitle = targetProject
    ? `删除后将从项目 ${targetProject} 扣回 ${selected?.finished_quantity} 支并退回成品库存，项目库存不足时无法撤销`
    : sourceProject
      ? `删除后将扣减${selected?.category}库存，并恢复项目 ${sourceProject} 的 ${selected?.total_quantity} 支库存`
      : `删除材料${label}记录`
  const { tableContainerRef, paginationRef, scrollY, rowHeight }
    = useTableHeight({ targetRowCount: 10 })

  useEffect(() => {
    stepBackIfEmpty(data?.items.length)
  }, [data, stepBackIfEmpty])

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
    const record = selectedRowKeys.length === 1
      ? data?.items.find(item => item.id === selectedRowKeys[0])
      : undefined
    if (!record) {
      message.warning(feedbackText.selectRequired('编辑'))
      return
    }
    setEditingRecord(record)
    setFormError(null)
    setIsModalOpen(true)
  }, [data?.items, message, selectedRowKeys])

  const guard = useCallback(() => {
    if (viewerDenied) {
      message.warning(viewerOperationTip)
      return false
    }
    if (!canManage) {
      message.warning(`无材料${label}操作权限`)
      return false
    }
    return true
  }, [canManage, label, message, viewerDenied, viewerOperationTip])

  const handleFinish = useCallback(
    async (values: WorkshopMiscMaterialsStockFormValues) => {
      if (!guard())
        return
      try {
        if (editingRecord) {
          await updateMutation.mutateAsync({
            id: editingRecord.id,
            remarks: values.remarks ?? '',
          })
          message.success(feedbackText.updated(`${label}备注`))
        }
        else {
          await createMutation.mutateAsync(values)
          message.success(`${feedbackText.created(`材料${label}`)}，库存已更新`)
        }
        closeModal()
      }
      catch (submitError) {
        setFormError(submitError)
      }
    },
    [
      closeModal,
      createMutation,
      editingRecord,
      guard,
      label,
      message,
      updateMutation,
    ],
  )

  const handleDelete = useCallback(async () => {
    if (!guard())
      return
    if (selectedRowKeys.length !== 1 || !selected) {
      message.warning(feedbackText.selectRequired('删除'))
      return
    }
    if (targetProject && assignment.deniedTip) {
      message.warning(assignment.deniedTip)
      return
    }
    try {
      await deleteMutation.mutateAsync(selected.id)
      const result = targetProject
        ? `已从项目 ${targetProject} 退回 ${selected.finished_quantity} 支成品`
        : sourceProject ? `项目 ${sourceProject} 的库存已恢复` : '库存已回退'
      message.success(`${feedbackText.deleted(entity)}，${result}`)
      setSelectedRowKeys([])
    }
    catch (deleteError) {
      message.error(
        getUserErrorMessage(deleteError, feedbackText.failed('删除', entity)),
      )
    }
  }, [assignment.deniedTip, deleteMutation, entity, guard, message, selected, selectedRowKeys.length, sourceProject, targetProject])

  const handleSearch = useCallback(
    (next?: Parameters<typeof setFilters>[0]) => {
      setSelectedRowKeys([])
      setFilters(next)
    },
    [setFilters],
  )

  const addButton = (
    <AddButton
      handleCreate={handleCreate}
      permissionKey={permissionKey}
      disabled={viewerDenied}
    />
  )

  return (
    <div className="flex h-full flex-col gap-3 overflow-hidden">
      <div className="flex flex-wrap items-center gap-2">
        {addButton}
        <EditButton
          title={`编辑材料${label}备注`}
          handleEdit={handleEdit}
          permissionKey={permissionKey}
          disabled={viewerDenied}
        />
        <DeleteButton
          onConfirm={handleDelete}
          isDeleting={deleteMutation.isPending}
          count={selectedRowKeys.length}
          title={deleteTitle}
          itemName={entity}
          permissionKey={viewerDenied ? undefined : (targetProject && assignment.missingPermission) || permissionKey}
          noPermissionTip={targetProject ? assignment.deniedTip : undefined}
        />
      </div>

      <WorkshopMiscMaterialsSearch
        fields={direction === 'in' ? STOCK_IN_SEARCH_FIELDS : STOCK_OUT_SEARCH_FIELDS}
        values={filters}
        onSearch={handleSearch}
        onReset={() => handleSearch(undefined)}
      />

      <div
        ref={tableContainerRef}
        className="flex min-h-0 flex-1 flex-col gap-2 overflow-hidden"
      >
        <div className="min-h-0 flex-1 overflow-hidden">
          <TableState
            loading={isLoading && !data}
            error={error}
            hasData={Boolean(data)}
            onRetry={refetch}
          >
            <WorkshopMiscMaterialsStockTable
              direction={direction}
              data={data?.items || []}
              loading={isLoading}
              selectedRowKeys={selectedRowKeys}
              onSelect={setSelectedRowKeys}
              page={page}
              pageSize={pageSize}
              scrollY={scrollY}
              rowHeight={rowHeight}
              emptyAction={addButton}
            />
          </TableState>
        </div>
        <div ref={paginationRef} className="flex shrink-0 justify-end">
          <AppPagination total={data?.total || 0} />
        </div>
      </div>

      <Modal
        title={editingRecord ? `编辑材料${label}备注` : `新增材料${label}`}
        width={720}
        open={isModalOpen}
        destroyOnHidden
        confirmLoading={createMutation.isPending || updateMutation.isPending}
        okButtonProps={{ disabled: viewerDenied || !canManage }}
        onOk={() => formRef?.submit()}
        onCancel={closeModal}
      >
        <div className="space-y-4">
          <FormErrorAlert error={formError} />
          <WorkshopMiscMaterialsStockForm
            direction={direction}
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
