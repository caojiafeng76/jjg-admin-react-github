import type { FormInstance } from 'antd'
import type { LaborProtectionRequisition, LaborProtectionRequisitionFormValues } from '@/services/apiLaborProtectionRequisitions'
import { ArrowDownTrayIcon } from '@heroicons/react/16/solid'
import { App, Button, Modal } from 'antd'
import { useCallback, useEffect, useState } from 'react'

import { useSearchParams } from 'react-router-dom'
import { useMachineEquipmentOptions } from '@/features/production-order/useMachineEquipmentOptions'
import { useTableHeight } from '@/hooks/useTableHeight'
import { useViewerOperationGuard } from '@/hooks/useViewerOperationGuard'
import { getLaborProtectionRequisitionsForExport } from '@/services/apiLaborProtectionRequisitions'
import AddButton from '@/ui/AddButton'
import AppPagination from '@/ui/AppPagination'
import DeleteButton from '@/ui/DeleteButton'
import EditButton from '@/ui/EditButton'
import FilterBar from '@/ui/FilterBar'
import FormErrorAlert from '@/ui/FormErrorAlert'
import PrintButton from '@/ui/PrintButton'
import { TableState } from '@/ui/TableState'
import { useLaborProtectionDataOptions } from '../LaborProtectionData/useLaborProtectionData'
import LaborProtectionRequisitionForm from './LaborProtectionRequisitionForm'
import LaborProtectionRequisitionSearch from './LaborProtectionRequisitionSearch'
import LaborProtectionRequisitionTable from './LaborProtectionRequisitionTable'
import {
  useCreateLaborProtectionRequisition,
  useDeleteLaborProtectionRequisition,
  useLaborProtectionRequisitionList,
  useUpdateLaborProtectionRequisition,
} from './useLaborProtectionRequisition'
import { usePrintLaborProtectionPublicQrPoster } from './usePrintLaborProtectionPublicQrPoster'

function loadLaborProtectionRequisitionExport() {
  return import('@/utils/laborProtectionRequisitionExport')
}

function preloadLaborProtectionRequisitionExport() {
  void loadLaborProtectionRequisitionExport()
}

export default function LaborProtectionRequisitionPage() {
  const { message } = App.useApp()
  const { viewerDenied, viewerOperationTip } = useViewerOperationGuard()

  const [isModalOpen, setIsModalOpen] = useState(false)
  const [modalTitle, setModalTitle] = useState('新建劳保领料单')
  const [isEdit, setIsEdit] = useState(false)
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([])
  const [editingRecord, setEditingRecord]
    = useState<LaborProtectionRequisition | null>(null)
  const [formRef, setFormRef]
    = useState<FormInstance<LaborProtectionRequisitionFormValues> | null>(null)
  const [formError, setFormError] = useState<unknown>(null)

  const [searchParamsURL, setSearchParamsURL] = useSearchParams()
  const page = Number(searchParamsURL.get('page')) || 1
  const pageSize = Number(searchParamsURL.get('pageSize')) || 10
  const [searchParams, setSearchParams] = useState<{
    keyword?: string
    categoryId?: string
    updatedStartDate?: string
    updatedEndDate?: string
  }>({
    keyword: searchParamsURL.get('keyword') || undefined,
    categoryId: searchParamsURL.get('categoryId') || undefined,
    updatedStartDate: searchParamsURL.get('updatedStartDate') || undefined,
    updatedEndDate: searchParamsURL.get('updatedEndDate') || undefined,
  })

  const { data, isLoading, error, refetch } = useLaborProtectionRequisitionList({
    page,
    pageSize,
    searchParams,
  })
  const { data: categoryOptions = [], isLoading: isCategoryOptionsLoading }
    = useLaborProtectionDataOptions()
  const { data: machineOptions = [], isLoading: isMachineOptionsLoading }
    = useMachineEquipmentOptions()

  const createMutation = useCreateLaborProtectionRequisition()
  const updateMutation = useUpdateLaborProtectionRequisition()
  const deleteMutation = useDeleteLaborProtectionRequisition()
  const { printPoster, isPrinting } = usePrintLaborProtectionPublicQrPoster()
  const [isExporting, setIsExporting] = useState(false)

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
    setModalTitle('新建劳保领料单')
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
    setModalTitle('编辑劳保领料单')
    setIsModalOpen(true)
  }, [data?.items, message, selectedRowKeys])

  const handleDelete = useCallback(async () => {
    if (selectedRowKeys.length === 0) {
      message.warning('请选择至少一条数据')
      return
    }

    try {
      await deleteMutation.mutateAsync(selectedRowKeys as string[])
      message.success('劳保领料单删除成功')
      setSelectedRowKeys([])
    }
    catch (error) {
      if (error instanceof Error) {
        message.error(error.message)
      }
      else {
        message.error('删除劳保领料单失败，请稍后重试')
      }
    }
  }, [deleteMutation, message, selectedRowKeys])

  const handleFinish = useCallback(
    async (values: LaborProtectionRequisitionFormValues) => {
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
          message.success('劳保领料单更新成功')
        }
        else {
          await createMutation.mutateAsync(values)
          message.success('劳保领料单创建成功')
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

      if (params.categoryId) {
        nextSearchParamsURL.set('categoryId', params.categoryId)
      }
      else {
        nextSearchParamsURL.delete('categoryId')
      }

      if (params.updatedStartDate) {
        nextSearchParamsURL.set('updatedStartDate', params.updatedStartDate)
      }
      else {
        nextSearchParamsURL.delete('updatedStartDate')
      }

      if (params.updatedEndDate) {
        nextSearchParamsURL.set('updatedEndDate', params.updatedEndDate)
      }
      else {
        nextSearchParamsURL.delete('updatedEndDate')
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
    nextSearchParamsURL.delete('categoryId')
    nextSearchParamsURL.delete('updatedStartDate')
    nextSearchParamsURL.delete('updatedEndDate')
    setSearchParamsURL(nextSearchParamsURL)
  }, [searchParamsURL, setSearchParamsURL])

  const handlePrintPoster = useCallback(() => {
    if (viewerDenied) {
      message.warning(viewerOperationTip)
      return
    }

    void printPoster()
  }, [message, printPoster, viewerDenied, viewerOperationTip])

  const handleExportExcel = useCallback(async () => {
    if (viewerDenied) {
      message.warning(viewerOperationTip)
      return
    }

    setIsExporting(true)
    try {
      const [items, { exportLaborProtectionRequisitionsToExcel }]
        = await Promise.all([
          getLaborProtectionRequisitionsForExport(searchParams),
          loadLaborProtectionRequisitionExport(),
        ])
      if (items.length === 0) {
        message.warning('当前筛选条件下没有可导出的劳保领料单')
        return
      }

      const categoryOption = searchParams.categoryId
        ? categoryOptions.find(
            option => option.id === searchParams.categoryId,
          )
        : undefined

      exportLaborProtectionRequisitionsToExcel(items, {
        keyword: searchParams.keyword,
        categoryName: categoryOption?.category,
        updatedStartDate: searchParams.updatedStartDate,
        updatedEndDate: searchParams.updatedEndDate,
      })
      message.success(`已导出 ${items.length} 条劳保领料单`)
    }
    catch (error) {
      console.error('导出劳保领料单失败:', error)
      if (error instanceof Error) {
        message.error(error.message)
      }
      else {
        message.error('导出失败，请稍后重试')
      }
    }
    finally {
      setIsExporting(false)
    }
  }, [categoryOptions, message, searchParams, viewerDenied, viewerOperationTip])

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
        <EditButton title="编辑劳保领料单" handleEdit={handleEdit} />
        <PrintButton handlePrint={handlePrintPoster} loading={isPrinting}>
          打印二维码
        </PrintButton>
        <Button
          type="text"
          icon={<ArrowDownTrayIcon className="size-4" />}
          onClick={handleExportExcel}
          onMouseEnter={preloadLaborProtectionRequisitionExport}
          onFocus={preloadLaborProtectionRequisitionExport}
          loading={isExporting}
          disabled={viewerDenied}
        >
          导出Excel
        </Button>
        <DeleteButton
          onConfirm={handleDelete}
          isDeleting={deleteMutation.isPending}
          count={selectedRowKeys.length}
          title="删除劳保领料单"
          itemName="劳保领料单"
        />
      </div>

      <FilterBar>
        <LaborProtectionRequisitionSearch
          onSearch={handleSearch}
          onReset={handleResetSearch}
          initialValues={searchParams}
          categoryOptions={categoryOptions}
          isCategoryOptionsLoading={isCategoryOptionsLoading}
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
            <LaborProtectionRequisitionTable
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
        okButtonProps={{ disabled: viewerDenied }}
        onOk={() => formRef?.submit()}
        onCancel={resetFormState}
      >
        <div className="space-y-4">
          <FormErrorAlert error={formError} />
          <LaborProtectionRequisitionForm
            onFinish={handleFinish}
            setFormRef={setFormRef}
            isSubmitting={createMutation.isPending || updateMutation.isPending}
            categoryOptions={categoryOptions}
            isCategoryOptionsLoading={isCategoryOptionsLoading}
            machineOptions={machineOptions}
            isMachineOptionsLoading={isMachineOptionsLoading}
            initialValues={isEdit && editingRecord ? editingRecord : undefined}
          />
        </div>
      </Modal>
    </div>
  )
}
