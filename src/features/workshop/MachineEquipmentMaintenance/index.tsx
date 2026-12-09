import type { FormInstance } from 'antd'
import type {
  MachineEquipmentMaintenance,
  MachineEquipmentMaintenanceFormValues,
} from '@/services/apiMachineEquipmentMaintenances'
import { App, Modal, Splitter } from 'antd'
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
import MachineEquipmentMaintenanceDetail from './MachineEquipmentMaintenanceDetail'
import MachineEquipmentMaintenanceForm from './MachineEquipmentMaintenanceForm'
import MachineEquipmentMaintenanceSearch from './MachineEquipmentMaintenanceSearch'
import MachineEquipmentMaintenanceTable from './MachineEquipmentMaintenanceTable'
import {
  useCreateMachineEquipmentMaintenance,
  useDeleteMachineEquipmentMaintenances,
  useMachineEquipmentMaintenancesList,
  useUpdateMachineEquipmentMaintenance,
} from './useMachineEquipmentMaintenances'

export default function MachineEquipmentMaintenancePage() {
  const { message } = App.useApp()

  const [isModalOpen, setIsModalOpen] = useState(false)
  const [modalTitle, setModalTitle] = useState('新建机器设备维护')
  const [isEdit, setIsEdit] = useState(false)
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([])
  const [editingRecord, setEditingRecord]
    = useState<MachineEquipmentMaintenance | null>(null)
  const [activeRecord, setActiveRecord]
    = useState<MachineEquipmentMaintenance | null>(null)
  const [formError, setFormError] = useState<unknown>(null)
  const formRef = useRef<FormInstance<MachineEquipmentMaintenanceFormValues> | null>(
    null,
  )
  const setFormRef = useCallback(
    (form: FormInstance<MachineEquipmentMaintenanceFormValues>) => {
      formRef.current = form
    },
    [],
  )

  const [searchParamsURL, setSearchParamsURL] = useSearchParams()
  const page = Number(searchParamsURL.get('page')) || 1
  const pageSize = Number(searchParamsURL.get('pageSize')) || 10
  const [searchParams, setSearchParams] = useState<{
    unifiedDeviceNo?: string
    operation?: string
    machineName?: string
  }>({
    unifiedDeviceNo: searchParamsURL.get('unifiedDeviceNo') || undefined,
    operation: searchParamsURL.get('operation') || undefined,
    machineName: searchParamsURL.get('machineName') || undefined,
  })

  const { data, isLoading, error, refetch } = useMachineEquipmentMaintenancesList({
    page,
    pageSize,
    searchParams,
  })

  const createMutation = useCreateMachineEquipmentMaintenance()
  const updateMutation = useUpdateMachineEquipmentMaintenance()
  const deleteMutation = useDeleteMachineEquipmentMaintenances()

  const { tableContainerRef, paginationRef, scrollY, rowHeight }
    = useTableHeight({
      targetRowCount: 10,
      minRowHeight: 28,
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
    setModalTitle('新建机器设备维护')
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
    setModalTitle('编辑机器设备维护')
    setIsModalOpen(true)
  }, [data?.items, message, selectedRowKeys])

  const handleDelete = useCallback(async () => {
    if (selectedRowKeys.length === 0) {
      message.warning('请选择至少一条数据')
      return
    }

    try {
      await deleteMutation.mutateAsync(selectedRowKeys as string[])
      message.success('机器设备维护删除成功')
      setSelectedRowKeys([])
    }
    catch (error) {
      if (error instanceof Error) {
        message.error(error.message)
      }
      else {
        message.error('删除机器设备维护失败，请稍后重试')
      }
    }
  }, [deleteMutation, message, selectedRowKeys])

  const handleFinish = useCallback(
    async (values: MachineEquipmentMaintenanceFormValues) => {
      setFormError(null)
      try {
        if (isEdit && selectedRowKeys[0]) {
          await updateMutation.mutateAsync({
            id: selectedRowKeys[0] as string,
            values,
          })
          message.success('机器设备维护更新成功')
        }
        else {
          await createMutation.mutateAsync(values)
          message.success('机器设备维护创建成功')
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

      if (params.unifiedDeviceNo) {
        nextSearchParamsURL.set('unifiedDeviceNo', params.unifiedDeviceNo)
      }
      else {
        nextSearchParamsURL.delete('unifiedDeviceNo')
      }

      if (params.operation) {
        nextSearchParamsURL.set('operation', params.operation)
      }
      else {
        nextSearchParamsURL.delete('operation')
      }

      if (params.machineName) {
        nextSearchParamsURL.set('machineName', params.machineName)
      }
      else {
        nextSearchParamsURL.delete('machineName')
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
    nextSearchParamsURL.delete('unifiedDeviceNo')
    nextSearchParamsURL.delete('operation')
    nextSearchParamsURL.delete('machineName')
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
    <div className="flex h-full flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <AddButton handleCreate={handleCreate} />
        <EditButton title="编辑机器设备维护" handleEdit={handleEdit} />
        <DeleteButton
          onConfirm={handleDelete}
          isDeleting={deleteMutation.isPending}
          count={selectedRowKeys.length}
          title="删除机器设备维护"
          itemName="机器设备"
        />
      </div>

      <FilterBar>
        <MachineEquipmentMaintenanceSearch
          onSearch={handleSearch}
          onReset={handleResetSearch}
          initialValues={searchParams}
        />
      </FilterBar>

      <div className="min-h-0 flex-1 overflow-hidden">
        <Splitter orientation="vertical" style={{ flex: 1, minHeight: 0 }}>
          <Splitter.Panel defaultSize="65%" min="34%">
            <div
              ref={tableContainerRef}
              className="flex h-full flex-col gap-2 overflow-hidden"
            >
              <div className="min-h-0 flex-1 overflow-x-auto">
                <TableState loading={isLoading && !data} error={error} hasData={Boolean(data)} onRetry={refetch}>
                  <MachineEquipmentMaintenanceTable
                    loading={isLoading}
                    data={data?.items || []}
                    selectedRowKeys={selectedRowKeys}
                    onSelect={setSelectedRowKeys}
                    onRowClick={setActiveRecord}
                    page={page}
                    pageSize={pageSize}
                    scrollY={scrollY}
                    rowHeight={rowHeight}
                    activeRowId={activeRecord?.id ?? null}
                  />
                </TableState>
              </div>
              <div ref={paginationRef} className="flex shrink-0 justify-end">
                <AppPagination total={data?.total || 0} />
              </div>
            </div>
          </Splitter.Panel>
          <Splitter.Panel min="20%">
            <div className="h-full overflow-hidden">
              <MachineEquipmentMaintenanceDetail
                selectedRecord={activeRecord}
              />
            </div>
          </Splitter.Panel>
        </Splitter>
      </div>

      <Modal
        title={modalTitle}
        open={isModalOpen}
        destroyOnHidden
        width={960}
        confirmLoading={createMutation.isPending || updateMutation.isPending}
        onOk={() => formRef.current?.submit()}
        onCancel={resetFormState}
      >
        <FormErrorAlert error={formError} className="mb-3" />
        <MachineEquipmentMaintenanceForm
          onFinish={handleFinish}
          setFormRef={setFormRef}
          isCreating={createMutation.isPending || updateMutation.isPending}
          initialValues={isEdit && editingRecord ? editingRecord : undefined}
        />
      </Modal>
    </div>
  )
}
