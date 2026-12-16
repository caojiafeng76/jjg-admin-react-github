import type { FormInstance, TabsProps } from 'antd'
import type { JintanInventoryAdjustFormValues } from '../JintanInventoryAdjustForm'
import type { JintanPartsQuickInventory } from '../PartsStockIn/JintanPartsStockInForm'
import type { JintanPartsData } from '@/services/apiJintanPartsData'

import type { JintanPartsStockInFormValues } from '@/services/apiJintanPartsStockIn'
import type { JintanPartsStockOutFormValues } from '@/services/apiJintanPartsStockOut'
import {
  Alert,
  App,
  Button,
  Drawer,

  Modal,
  Tabs,

  Tooltip,
} from 'antd'
import { useCallback, useMemo, useState } from 'react'
import { usePermission } from '@/hooks/usePermission'
import { useViewerOperationGuard } from '@/hooks/useViewerOperationGuard'
import { formatJintanColor, jintanColorSegment } from '@/services/jintanColor'
import FormErrorAlert from '@/ui/FormErrorAlert'
import JintanInventoryAdjustForm from '../JintanInventoryAdjustForm'
import JintanInventoryAdjustmentRecordsTab from '../JintanInventoryAdjustmentRecordsTab'
import { useUpdateJintanPartsInventory } from '../PartsInventory/useJintanPartsInventory'
import JintanPartsStockInForm from '../PartsStockIn/JintanPartsStockInForm'
import { useCreateJintanPartsStockIn } from '../PartsStockIn/useJintanPartsStockIn'
import JintanPartsStockOutForm from '../PartsStockOut/JintanPartsStockOutForm'
import { useCreateJintanPartsStockOut } from '../PartsStockOut/useJintanPartsStockOut'
import {
  JINTAN_PARTS_DATA_PERMISSION_KEY,
  JINTAN_PARTS_INVENTORY_PERMISSION_KEY,
  JINTAN_PARTS_STOCK_IN_PERMISSION_KEY,
  JINTAN_PARTS_STOCK_OUT_PERMISSION_KEY,
} from '../permissions'
import {
  JintanPartsStockInRecordsTab,
  JintanPartsStockOutRecordsTab,
} from './JintanPartsStockRecordsTabs'
import { useJintanPartsInventoryDetail } from './useJintanPartsDataDetail'

interface Props {
  open: boolean
  record: JintanPartsData | null
  onClose: () => void
}

export default function JintanPartsDataDetailDrawer({
  open,
  record,
  onClose,
}: Props) {
  const { message } = App.useApp()
  const canManageParts = usePermission(JINTAN_PARTS_DATA_PERMISSION_KEY)
  const canViewInventory = usePermission(JINTAN_PARTS_INVENTORY_PERMISSION_KEY)
  const canViewStockIn = usePermission(JINTAN_PARTS_STOCK_IN_PERMISSION_KEY)
  const canViewStockOut = usePermission(JINTAN_PARTS_STOCK_OUT_PERMISSION_KEY)
  const { viewerDenied, viewerOperationTip } = useViewerOperationGuard()

  const [quickMode, setQuickMode] = useState<
    'stock-in' | 'stock-out' | 'adjust' | null
  >(null)
  const [stockInFormRef, setStockInFormRef]
    = useState<FormInstance<JintanPartsStockInFormValues> | null>(null)
  const [stockOutFormRef, setStockOutFormRef]
    = useState<FormInstance<JintanPartsStockOutFormValues> | null>(null)
  const [adjustFormRef, setAdjustFormRef]
    = useState<FormInstance<JintanInventoryAdjustFormValues> | null>(null)
  const [adjustError, setAdjustError] = useState<unknown>(null)

  const {
    data: inventory,
    isLoading: isInventoryLoading,
    error: inventoryError,
    refetch: refetchInventory,
  } = useJintanPartsInventoryDetail(record?.id)
  const createStockInMutation = useCreateJintanPartsStockIn()
  const createStockOutMutation = useCreateJintanPartsStockOut()
  const updateInventoryMutation = useUpdateJintanPartsInventory()

  const quickInventory = useMemo<JintanPartsQuickInventory | null>(() => {
    if (!inventory)
      return null

    return {
      id: inventory.id,
      label: `${inventory.part_category} / ${inventory.item_type} / ${inventory.part_name} / ${inventory.specification || '无规格'}${jintanColorSegment(inventory.color)}（库存 ${inventory.quantity}）`,
      quantity: inventory.quantity,
    }
  }, [inventory])

  const quickCreateDisabled = viewerDenied || !canManageParts || !quickInventory
  const quickCreateTip = viewerDenied
    ? viewerOperationTip
    : !canManageParts
        ? '无金檀木业模块操作权限'
        : !quickInventory
            ? '尚未产生库存记录，暂不能建单'
            : null

  const adjustDisabled = viewerDenied || !canViewInventory || !inventory
  const adjustTip = viewerDenied
    ? viewerOperationTip
    : !inventory
        ? '尚未产生库存记录，暂不能调整'
        : null

  const closeQuickModal = useCallback(() => {
    setQuickMode(null)
    setAdjustError(null)
    stockInFormRef?.resetFields()
    stockOutFormRef?.resetFields()
    adjustFormRef?.resetFields()
  }, [adjustFormRef, stockInFormRef, stockOutFormRef])

  const handleClose = useCallback(() => {
    closeQuickModal()
    onClose()
  }, [closeQuickModal, onClose])

  const handleQuickStockInFinish = useCallback(
    async (values: JintanPartsStockInFormValues) => {
      if (!canManageParts) {
        message.warning('无金檀木业模块操作权限')
        return
      }

      if (viewerDenied) {
        message.warning(viewerOperationTip)
        return
      }

      try {
        await createStockInMutation.mutateAsync(values)
        message.success('配件入库创建成功，库存已更新')
        closeQuickModal()
      }
      catch (error) {
        message.error(
          error instanceof Error
            ? error.message
            : '创建配件入库失败，请稍后重试',
        )
      }
    },
    [
      canManageParts,
      closeQuickModal,
      createStockInMutation,
      message,
      viewerDenied,
      viewerOperationTip,
    ],
  )

  const handleQuickStockOutFinish = useCallback(
    async (values: JintanPartsStockOutFormValues) => {
      if (!canManageParts) {
        message.warning('无金檀木业模块操作权限')
        return
      }

      if (viewerDenied) {
        message.warning(viewerOperationTip)
        return
      }

      try {
        await createStockOutMutation.mutateAsync(values)
        message.success('配件出库创建成功，库存已更新')
        closeQuickModal()
      }
      catch (error) {
        message.error(
          error instanceof Error
            ? error.message
            : '创建配件出库失败，请稍后重试',
        )
      }
    },
    [
      canManageParts,
      closeQuickModal,
      createStockOutMutation,
      message,
      viewerDenied,
      viewerOperationTip,
    ],
  )

  const handleAdjustFinish = useCallback(
    async (values: JintanInventoryAdjustFormValues) => {
      if (!canViewInventory) {
        message.warning('无金檀木业模块操作权限')
        return
      }

      if (viewerDenied) {
        message.warning(viewerOperationTip)
        return
      }

      if (!inventory) {
        return
      }

      setAdjustError(null)
      try {
        // 更新接口会同时写入安全库存字段，需原样带上，避免被清空
        await updateInventoryMutation.mutateAsync({
          id: inventory.id,
          values: {
            ...values,
            unit_quantity: inventory.unit_quantity,
            safety_multiple: inventory.safety_multiple,
          },
        })
        message.success('配件库存调整成功')
        closeQuickModal()
      }
      catch (error) {
        setAdjustError(error)
      }
    },
    [
      canViewInventory,
      closeQuickModal,
      inventory,
      message,
      updateInventoryMutation,
      viewerDenied,
      viewerOperationTip,
    ],
  )

  const tabItems = useMemo<NonNullable<TabsProps['items']>>(() => {
    if (!record)
      return []

    const items: NonNullable<TabsProps['items']> = []

    if (canViewStockIn) {
      items.push({
        key: 'stock-in',
        label: '入库记录',
        children: <JintanPartsStockInRecordsTab partDataId={record.id} />,
      })
    }

    if (canViewStockOut) {
      items.push({
        key: 'stock-out',
        label: '出库记录',
        children: <JintanPartsStockOutRecordsTab partDataId={record.id} />,
      })
    }

    if (canViewInventory) {
      items.push({
        key: 'adjustments',
        label: '调整记录',
        children: (
          <JintanInventoryAdjustmentRecordsTab
            category="parts"
            inventoryId={inventory?.id}
            isInventoryLoading={isInventoryLoading}
          />
        ),
      })
    }

    return items
  }, [canViewInventory, canViewStockIn, canViewStockOut, inventory?.id, isInventoryLoading, record])

  const canQuickCreate = canViewStockIn || canViewStockOut

  return (
    <Drawer
      title="配件详情"
      size={880}
      open={open}
      destroyOnHidden
      onClose={handleClose}
    >
      {record
        ? (
            <div className="space-y-4">
              <div className="rounded-lg border border-slate-200 p-4 dark:border-slate-700">
                <div className="text-base font-medium text-slate-900 dark:text-slate-100">
                  {record.part_category} / {record.item_type} / {record.part_name} /{' '}
                  {record.specification || '无规格'}
                  {jintanColorSegment(record.color)}
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2 text-sm text-slate-600 md:grid-cols-3 dark:text-slate-300">
                  <div>类别：{record.part_category}</div>
                  <div>类型：{record.item_type}</div>
                  <div>颜色：{formatJintanColor(record.color)}</div>
                  <div>材质：{record.material || '-'}</div>
                  <div>采购厂家：{record.supplier || '-'}</div>
                  <div className="col-span-2 md:col-span-3">备注：{record.remarks || '-'}</div>
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-sm font-medium text-slate-700 dark:text-slate-200">
                  库存
                </div>
                {canViewInventory
                  ? (
                      inventoryError
                        ? (
                            <Alert
                              type="error"
                              showIcon
                              title="获取配件库存失败"
                              action={(
                                <Button size="small" onClick={() => refetchInventory()}>
                                  重试
                                </Button>
                              )}
                            />
                          )
                        : (
                            <div className="space-y-2">
                              <div className="grid grid-cols-2 gap-3">
                                <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3 dark:border-slate-700 dark:bg-slate-800/60">
                                  <div className="text-xs text-slate-400 dark:text-slate-500">
                                    当前库存
                                  </div>
                                  <div className="mt-1 text-lg font-medium text-slate-800 tabular-nums dark:text-slate-100">
                                    {isInventoryLoading
                                      ? '-'
                                      : Number(inventory?.quantity ?? 0).toLocaleString(
                                          'zh-CN',
                                        )}
                                  </div>
                                </div>
                              </div>
                              {inventory?.remarks
                                ? (
                                    <div className="text-xs text-slate-400 dark:text-slate-500">
                                      库存备注：{inventory.remarks}
                                    </div>
                                  )
                                : null}
                              {!isInventoryLoading && !inventory
                                ? (
                                    <div className="text-xs text-amber-600 dark:text-amber-500">
                                      尚未产生库存记录，暂不能新建出入库单
                                    </div>
                                  )
                                : null}
                            </div>
                          )
                    )
                  : (
                      <div className="text-xs text-slate-400 dark:text-slate-500">
                        无配件库存页面权限，暂不能查看库存
                      </div>
                    )}
              </div>

              {canQuickCreate || canViewInventory
                ? (
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        {canViewStockIn
                          ? (
                              <Tooltip title={quickCreateTip}>
                                <Button
                                  type="primary"
                                  disabled={quickCreateDisabled}
                                  onClick={() => setQuickMode('stock-in')}
                                >
                                  新建入库
                                </Button>
                              </Tooltip>
                            )
                          : null}
                        {canViewStockOut
                          ? (
                              <Tooltip title={quickCreateTip}>
                                <Button
                                  disabled={quickCreateDisabled}
                                  onClick={() => setQuickMode('stock-out')}
                                >
                                  新建出库
                                </Button>
                              </Tooltip>
                            )
                          : null}
                        {canViewInventory
                          ? (
                              <Tooltip title={adjustTip}>
                                <Button
                                  disabled={adjustDisabled}
                                  onClick={() => setQuickMode('adjust')}
                                >
                                  调整库存
                                </Button>
                              </Tooltip>
                            )
                          : null}
                      </div>
                      {canQuickCreate
                        ? (
                            <div className="text-xs text-slate-400 dark:text-slate-500">
                              新建单据将直接更新库存；历史单据请前往配件入库 /
                              配件出库页面管理。
                            </div>
                          )
                        : null}
                    </div>
                  )
                : null}

              {tabItems.length > 0
                ? (
                    <Tabs
                      key={record?.id}
                      defaultActiveKey={String(tabItems[0]?.key ?? '')}
                      items={tabItems}
                    />
                  )
                : (
                    <div className="text-xs text-slate-400 dark:text-slate-500">
                      {inventory
                        ? '无配件入库 / 出库页面权限，暂不能查看出入库记录'
                        : '暂无出入库记录可查看'}
                    </div>
                  )}
            </div>
          )
        : null}

      <Modal
        title="新建配件入库"
        open={quickMode === 'stock-in'}
        destroyOnHidden
        confirmLoading={createStockInMutation.isPending}
        okButtonProps={{ disabled: quickCreateDisabled }}
        onOk={() => stockInFormRef?.submit()}
        onCancel={closeQuickModal}
      >
        <JintanPartsStockInForm
          onFinish={handleQuickStockInFinish}
          setFormRef={setStockInFormRef}
          isSubmitting={createStockInMutation.isPending}
          quickInventory={quickInventory}
        />
      </Modal>

      <Modal
        title="新建配件出库"
        open={quickMode === 'stock-out'}
        destroyOnHidden
        confirmLoading={createStockOutMutation.isPending}
        okButtonProps={{ disabled: quickCreateDisabled }}
        onOk={() => stockOutFormRef?.submit()}
        onCancel={closeQuickModal}
      >
        <JintanPartsStockOutForm
          onFinish={handleQuickStockOutFinish}
          setFormRef={setStockOutFormRef}
          isSubmitting={createStockOutMutation.isPending}
          quickInventory={quickInventory}
        />
      </Modal>

      <Modal
        title="调整配件库存"
        open={quickMode === 'adjust'}
        destroyOnHidden
        confirmLoading={updateInventoryMutation.isPending}
        okButtonProps={{ disabled: adjustDisabled }}
        onOk={() => adjustFormRef?.submit()}
        onCancel={closeQuickModal}
      >
        {inventory
          ? (
              <div className="space-y-4">
                <FormErrorAlert error={adjustError} />
                <JintanInventoryAdjustForm
                  currentQuantity={inventory.quantity}
                  initialRemarks={inventory.remarks}
                  onFinish={handleAdjustFinish}
                  setFormRef={setAdjustFormRef}
                  isSubmitting={updateInventoryMutation.isPending}
                  allowNegative
                />
              </div>
            )
          : null}
      </Modal>
    </Drawer>
  )
}
