import type { FormInstance } from 'antd'
import type { YoumaiFieldSearchValues } from '../YoumaiFieldSearch'
import type {
  YoumaiFinishedGoodsStockOut,
  YoumaiFinishedGoodsStockOutFormValues,
  YoumaiFinishedGoodsStockOutImportRow,
  YoumaiProductDataOption,
} from '@/services/apiYoumaiFinishedGoodsStockOut'
import type { YoumaiDelayApplicationFormInput } from '@/utils/youmaiDelayApplicationConstants'
import {
  ArrowDownTrayIcon,
  ArrowPathIcon,
  ClockIcon,
  ScaleIcon,
  ShieldCheckIcon,
} from '@heroicons/react/16/solid'
import { App, Button, Modal } from 'antd'
import { useCallback, useEffect, useMemo, useState } from 'react'

import { useSearchParams } from 'react-router-dom'
import { usePermission } from '@/hooks/usePermission'
import { useTableHeight } from '@/hooks/useTableHeight'
import { useViewerOperationGuard } from '@/hooks/useViewerOperationGuard'
import {
  parseYoumaiAuditStatus,
  readYoumaiSearchFilters,
  writeYoumaiAuditStatus,
  writeYoumaiSearchFilters,
  YOUMAI_FINISHED_GOODS_STOCK_OUT_SEARCH_FIELDS,
} from '@/services/youmaiSearchFields'
import AddButton from '@/ui/AddButton'
import AppPagination from '@/ui/AppPagination'
import DeleteButton from '@/ui/DeleteButton'
import EditButton from '@/ui/EditButton'
import FilterBar from '@/ui/FilterBar'
import FormErrorAlert from '@/ui/FormErrorAlert'
import PermissionButton from '@/ui/PermissionButton'
import PrintButton from '@/ui/PrintButton'
import SelectedSummaryBar from '@/ui/SelectedSummaryBar'
import { TableState } from '@/ui/TableState'
import { feedbackText } from '@/utils/feedbackText'
import { calculateYoumaiWeightKg } from '@/utils/youmaiWeight'
import { YOUMAI_MANAGE_PERMISSION_KEY } from '../permissions'
import { usePrintYoumaiFinishedGoodsStockOut } from './usePrintYoumaiFinishedGoodsStockOut'
import { usePrintYoumaiLabel } from './usePrintYoumaiLabel'
import {
  useBatchUpdateYoumaiFinishedGoodsStockOutStatus,
  useCreateYoumaiFinishedGoodsStockOut,
  useDeleteYoumaiFinishedGoodsStockOut,
  useImportYoumaiFinishedGoodsStockOut,
  useUpdateYoumaiFinishedGoodsStockOut,
  useYoumaiFinishedGoodsStockOutList,
} from './useYoumaiFinishedGoodsStockOut'
import YoumaiDelayApplicationModal from './YoumaiDelayApplicationModal'
import YoumaiFinishedGoodsStockDetailDrawer from './YoumaiFinishedGoodsStockDetailDrawer'
import YoumaiFinishedGoodsStockOutExcelImport from './YoumaiFinishedGoodsStockOutExcelImport'
import YoumaiFinishedGoodsStockOutForm from './YoumaiFinishedGoodsStockOutForm'
import YoumaiFinishedGoodsStockOutSearch from './YoumaiFinishedGoodsStockOutSearch'
import YoumaiFinishedGoodsStockOutTable from './YoumaiFinishedGoodsStockOutTable'
import YoumaiUnprintedOrders from './YoumaiUnprintedOrders'

function loadYoumaiFinishedGoodsStockOutExport() {
  return import('@/utils/youmaiFinishedGoodsStockOutExport')
}

function preloadYoumaiFinishedGoodsStockOutExport() {
  void loadYoumaiFinishedGoodsStockOutExport()
}

export default function YoumaiFinishedGoodsStockOutPage() {
  const { message, modal } = App.useApp()
  const canManageYoumai = usePermission(YOUMAI_MANAGE_PERMISSION_KEY)
  const { viewerDenied, viewerOperationTip } = useViewerOperationGuard({
    bypassPermissionKey: YOUMAI_MANAGE_PERMISSION_KEY,
  })

  const [isModalOpen, setIsModalOpen] = useState(false)
  const [modalTitle, setModalTitle] = useState('新建优迈成品出库')
  const [isEdit, setIsEdit] = useState(false)
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([])
  const [editingRecord, setEditingRecord]
    = useState<YoumaiFinishedGoodsStockOut | null>(null)
  const [formRef, setFormRef] = useState<FormInstance | null>(null)
  const [formError, setFormError] = useState<unknown>(null)
  const [detailProduct, setDetailProduct]
    = useState<YoumaiProductDataOption | null>(null)
  const [isDelayModalOpen, setIsDelayModalOpen] = useState(false)
  const [isExportingDelayApplication, setIsExportingDelayApplication]
    = useState(false)
  const [delayFormError, setDelayFormError] = useState<unknown>(null)

  const [searchParamsURL, setSearchParamsURL] = useSearchParams()
  const page = Number(searchParamsURL.get('page')) || 1
  const pageSize = Number(searchParamsURL.get('pageSize')) || 10
  const filters = useMemo(
    () =>
      readYoumaiSearchFilters(
        searchParamsURL,
        YOUMAI_FINISHED_GOODS_STOCK_OUT_SEARCH_FIELDS,
      ),
    [searchParamsURL],
  )
  const status = parseYoumaiAuditStatus(searchParamsURL.get('status'))
  const searchParams = useMemo(() => ({ filters, status }), [filters, status])
  const searchValues = useMemo<YoumaiFieldSearchValues>(
    () => ({ ...filters, status }),
    [filters, status],
  )

  const { data, isLoading, error, refetch } = useYoumaiFinishedGoodsStockOutList({
    page,
    pageSize,
    searchParams,
  })
  const createMutation = useCreateYoumaiFinishedGoodsStockOut()
  const updateMutation = useUpdateYoumaiFinishedGoodsStockOut()
  const batchStatusMutation = useBatchUpdateYoumaiFinishedGoodsStockOutStatus()
  const importMutation = useImportYoumaiFinishedGoodsStockOut()
  const deleteMutation = useDeleteYoumaiFinishedGoodsStockOut()
  const { printSelected, isPrinting, preloadPrint }
    = usePrintYoumaiFinishedGoodsStockOut()
  const {
    printLabels,
    isPrinting: isLabelPrinting,
    preloadPrint: preloadLabelPrint,
  } = usePrintYoumaiLabel()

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

  const totalSelectedWeight = useMemo(() => {
    let sum = 0
    let hasValid = false
    for (const item of selectedRecords) {
      const weight = calculateYoumaiWeightKg({
        specification: item.specification,
        specificGravity: item.specific_gravity,
        quantity: item.stock_out_quantity,
      })
      if (weight !== null) {
        sum += weight
        hasValid = true
      }
    }
    return hasValid ? Number(sum.toFixed(3)) : null
  }, [selectedRecords])

  const handlePrint = useCallback(() => {
    if (!canManageYoumai) {
      message.warning('无优迈模块操作权限')
      return
    }

    if (viewerDenied) {
      message.warning(viewerOperationTip)
      return
    }

    void printSelected(selectedRecords)
  }, [
    message,
    canManageYoumai,
    printSelected,
    selectedRecords,
    viewerDenied,
    viewerOperationTip,
  ])

  const handlePrintLabel = useCallback(async () => {
    if (!canManageYoumai) {
      message.warning('无优迈模块操作权限')
      return
    }

    if (viewerDenied) {
      message.warning(viewerOperationTip)
      return
    }

    if (selectedRecords.length === 0) {
      message.warning('请选择要打印标签的数据')
      return
    }

    try {
      await printLabels(selectedRecords)
    }
    catch (error) {
      console.error('打印优迈标签失败:', error)
      message.error(error instanceof Error ? error.message : '打印标签失败')
    }
  }, [
    message,
    canManageYoumai,
    printLabels,
    selectedRecords,
    viewerDenied,
    viewerOperationTip,
  ])

  const handleExportExcel = useCallback(async () => {
    if (!canManageYoumai) {
      message.warning('无优迈模块操作权限')
      return
    }

    if (viewerDenied) {
      message.warning(viewerOperationTip)
      return
    }

    if (selectedRecords.length === 0) {
      message.warning('请选择要导出的出库数据')
      return
    }

    try {
      const { exportYoumaiFinishedGoodsStockOutToExcel }
        = await loadYoumaiFinishedGoodsStockOutExport()
      await exportYoumaiFinishedGoodsStockOutToExcel(selectedRecords)
      message.success(`已导出 ${selectedRecords.length} 条优迈成品出库`)
    }
    catch (error) {
      console.error('导出优迈成品出库失败:', error)
      message.error('导出失败，请稍后重试')
    }
  }, [
    canManageYoumai,
    message,
    selectedRecords,
    viewerDenied,
    viewerOperationTip,
  ])

  const handleOpenDelayModal = useCallback(() => {
    if (!canManageYoumai) {
      message.warning('无优迈模块操作权限')
      return
    }

    if (viewerDenied) {
      message.warning(viewerOperationTip)
      return
    }

    if (selectedRecords.length === 0) {
      message.warning(feedbackText.selectRequired('生成延期申请表'))
      return
    }

    setDelayFormError(null)
    setIsDelayModalOpen(true)
  }, [
    canManageYoumai,
    message,
    selectedRecords.length,
    viewerDenied,
    viewerOperationTip,
  ])

  const handleCloseDelayModal = useCallback(() => {
    if (isExportingDelayApplication) {
      return
    }
    setIsDelayModalOpen(false)
    setDelayFormError(null)
  }, [isExportingDelayApplication])

  const handleExportDelayApplication = useCallback(
    async (input: YoumaiDelayApplicationFormInput) => {
      if (!canManageYoumai) {
        message.warning('无优迈模块操作权限')
        return
      }

      if (viewerDenied) {
        message.warning(viewerOperationTip)
        return
      }

      if (selectedRecords.length === 0) {
        message.warning(feedbackText.selectRequired('生成延期申请表'))
        return
      }

      setDelayFormError(null)
      setIsExportingDelayApplication(true)
      try {
        const { exportYoumaiDelayApplicationToExcel }
          = await loadYoumaiFinishedGoodsStockOutExport()
        await exportYoumaiDelayApplicationToExcel(selectedRecords, input)
        message.success(
          feedbackText.exported('延期申请表', selectedRecords.length),
        )
        setIsDelayModalOpen(false)
      }
      catch (error) {
        console.error('生成优迈延期申请表失败:', error)
        setDelayFormError(error)
      }
      finally {
        setIsExportingDelayApplication(false)
      }
    },
    [
      canManageYoumai,
      message,
      selectedRecords,
      viewerDenied,
      viewerOperationTip,
    ],
  )

  const resetFormState = useCallback(() => {
    setIsModalOpen(false)
    setIsEdit(false)
    setEditingRecord(null)
    setSelectedRowKeys([])
    setFormError(null)
    formRef?.resetFields()
  }, [formRef])

  const handleOpenDetail = useCallback(
    (record: YoumaiFinishedGoodsStockOut) => {
      setDetailProduct({
        id: record.product_data_id,
        material_code: record.material_code,
        material_name: record.material_name,
        model: record.model,
        specification: record.specification,
        specific_gravity: Number(record.specific_gravity ?? 0),
      })
    },
    [],
  )

  const handleCloseDetail = useCallback(() => {
    setDetailProduct(null)
  }, [])

  const handleCreate = useCallback(() => {
    setIsEdit(false)
    setEditingRecord(null)
    setSelectedRowKeys([])
    setModalTitle('新建优迈成品出库')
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
    setModalTitle(
      record.status === '已审核' ? '编辑优迈成品出库备注' : '编辑优迈成品出库',
    )
    setIsModalOpen(true)
  }, [data?.items, message, selectedRowKeys])

  const handleDelete = useCallback(async () => {
    if (selectedRowKeys.length === 0) {
      message.warning('请选择至少一条数据')
      return
    }

    if (hasAuditedSelection) {
      message.warning('已审核的优迈成品出库不允许删除')
      return
    }

    try {
      await deleteMutation.mutateAsync(selectedRowKeys as string[])
      message.success('优迈成品出库删除成功')
      setSelectedRowKeys([])
    }
    catch (error) {
      if (error instanceof Error) {
        message.error(error.message)
      }
      else {
        message.error('删除优迈成品出库失败，请稍后重试')
      }
    }
  }, [deleteMutation, hasAuditedSelection, message, selectedRowKeys])

  const handleBatchAudit = useCallback(
    (status: '待审核' | '已审核') => {
      if (!canManageYoumai) {
        message.warning('无优迈模块操作权限')
        return
      }

      if (viewerDenied) {
        message.warning(viewerOperationTip)
        return
      }

      if (selectedRowKeys.length === 0) {
        message.warning(
          `请选择要${status === '已审核' ? '审核' : '反审'}的优迈成品出库`,
        )
        return
      }

      modal.confirm({
        title: `批量${status === '已审核' ? '审核' : '反审'}优迈成品出库`,
        content: `确定要将选中的 ${selectedRowKeys.length} 条优迈成品出库标记为${status}吗？`,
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
      canManageYoumai,
      message,
      modal,
      selectedRowKeys,
      viewerDenied,
      viewerOperationTip,
    ],
  )

  const handleImport = useCallback(
    async (rows: YoumaiFinishedGoodsStockOutImportRow[]) => {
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
        message.success(`优迈成品出库导入成功，共 ${rows.length} 条`)
        setSelectedRowKeys([])
      }
      catch (error) {
        if (error instanceof Error) {
          message.error(error.message)
        }
        else {
          message.error('导入优迈成品出库失败，请稍后重试')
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
    async (values: YoumaiFinishedGoodsStockOutFormValues) => {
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
          message.success('优迈成品出库更新成功')
        }
        else {
          await createMutation.mutateAsync(values)
          message.success('优迈成品出库创建成功')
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
    (params: YoumaiFieldSearchValues) => {
      setSelectedRowKeys([])
      setSearchParamsURL((prev) => {
        const nextSearchParamsURL = new URLSearchParams(prev)
        nextSearchParamsURL.set('page', '1')
        writeYoumaiSearchFilters(
          nextSearchParamsURL,
          params,
          YOUMAI_FINISHED_GOODS_STOCK_OUT_SEARCH_FIELDS,
        )
        writeYoumaiAuditStatus(nextSearchParamsURL, params.status)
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
        YOUMAI_FINISHED_GOODS_STOCK_OUT_SEARCH_FIELDS,
      )
      writeYoumaiAuditStatus(nextSearchParamsURL, undefined)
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
        <Button
          type="text"
          icon={<ShieldCheckIcon className="size-4" />}
          onClick={() => handleBatchAudit('已审核')}
          loading={batchStatusMutation.isPending}
          disabled={viewerDenied || !canManageYoumai}
        >
          批量审核
        </Button>
        <Button
          type="text"
          icon={<ArrowPathIcon className="size-4" />}
          onClick={() => handleBatchAudit('待审核')}
          loading={batchStatusMutation.isPending}
          disabled={viewerDenied || !canManageYoumai}
        >
          批量反审核
        </Button>
        <EditButton
          title="编辑优迈成品出库"
          handleEdit={handleEdit}
          permissionKey={YOUMAI_MANAGE_PERMISSION_KEY}
        />
        <PrintButton
          handlePrint={handlePrint}
          loading={isPrinting}
          count={selectedRowKeys.length}
          permissionKey={YOUMAI_MANAGE_PERMISSION_KEY}
          onPreload={preloadPrint}
        >
          打印选中项
        </PrintButton>
        <PrintButton
          handlePrint={handlePrintLabel}
          loading={isLabelPrinting}
          count={selectedRowKeys.length}
          permissionKey={YOUMAI_MANAGE_PERMISSION_KEY}
          onPreload={preloadLabelPrint}
        >
          打印标签
        </PrintButton>
        <Button
          type="text"
          icon={<ArrowDownTrayIcon className="size-4" />}
          onClick={handleExportExcel}
          onMouseEnter={preloadYoumaiFinishedGoodsStockOutExport}
          onFocus={preloadYoumaiFinishedGoodsStockOutExport}
          disabled={
            viewerDenied || !canManageYoumai || selectedRowKeys.length === 0
          }
        >
          导出Excel
          {selectedRowKeys.length > 0 && (
            <span className="ml-1 text-xs">({selectedRowKeys.length})</span>
          )}
        </Button>
        <PermissionButton
          type="text"
          icon={<ClockIcon className="size-4" />}
          onClick={handleOpenDelayModal}
          onMouseEnter={preloadYoumaiFinishedGoodsStockOutExport}
          onFocus={preloadYoumaiFinishedGoodsStockOutExport}
          disabled={selectedRowKeys.length === 0}
          permissionKey={YOUMAI_MANAGE_PERMISSION_KEY}
          noPermissionTip="无优迈模块操作权限"
        >
          生成延期申请表
          {selectedRowKeys.length > 0 && (
            <span className="ml-1 text-xs">({selectedRowKeys.length})</span>
          )}
        </PermissionButton>
        <YoumaiUnprintedOrders disabled={importMutation.isPending} />
        <YoumaiFinishedGoodsStockOutExcelImport
          onImport={handleImport}
          isImporting={importMutation.isPending}
          permissionKey={YOUMAI_MANAGE_PERMISSION_KEY}
        />
        <DeleteButton
          onConfirm={handleDelete}
          isDeleting={deleteMutation.isPending}
          count={selectedRowKeys.length}
          title="删除优迈成品出库"
          itemName="优迈成品出库"
          permissionKey={YOUMAI_MANAGE_PERMISSION_KEY}
        />
      </div>

      {selectedRowKeys.length > 0
        ? (
            <SelectedSummaryBar
              selectedCount={selectedRowKeys.length}
              matchedCount={selectedRecords.length}
              stats={
                totalSelectedWeight === null
                  ? []
                  : [
                      {
                        label: '总出库重量(KG)',
                        value: totalSelectedWeight,
                        tone: 'primary',
                        icon: <ScaleIcon className="size-4" />,
                      },
                    ]
              }
            />
          )
        : null}

      <FilterBar>
        <YoumaiFinishedGoodsStockOutSearch
          onSearch={handleSearch}
          onReset={handleResetSearch}
          values={searchValues}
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
            <YoumaiFinishedGoodsStockOutTable
              loading={isLoading}
              data={data?.items || []}
              selectedRowKeys={selectedRowKeys}
              onSelect={setSelectedRowKeys}
              page={page}
              pageSize={pageSize}
              scrollY={scrollY}
              rowHeight={rowHeight}
              onOpenDetail={handleOpenDetail}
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
        confirmLoading={
          createMutation.isPending
          || updateMutation.isPending
          || batchStatusMutation.isPending
        }
        okButtonProps={{ disabled: viewerDenied || !canManageYoumai }}
        onOk={() => formRef?.submit()}
        onCancel={resetFormState}
      >
        <div className="space-y-4">
          <FormErrorAlert error={formError} />
          <YoumaiFinishedGoodsStockOutForm
            onFinish={handleFinish}
            setFormRef={setFormRef}
            isSubmitting={createMutation.isPending || updateMutation.isPending}
            initialValues={isEdit && editingRecord ? editingRecord : undefined}
            isAuditLocked={editingRecord?.status === '已审核'}
          />
        </div>
      </Modal>

      {detailProduct
        ? (
            <YoumaiFinishedGoodsStockDetailDrawer
              open
              product={detailProduct}
              onClose={handleCloseDetail}
            />
          )
        : null}

      <YoumaiDelayApplicationModal
        open={isDelayModalOpen}
        selectedCount={selectedRecords.length}
        isExporting={isExportingDelayApplication}
        error={delayFormError}
        onCancel={handleCloseDelayModal}
        onSubmit={handleExportDelayApplication}
      />
    </div>
  )
}
