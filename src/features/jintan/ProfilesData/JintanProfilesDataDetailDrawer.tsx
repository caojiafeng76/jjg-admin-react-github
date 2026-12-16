import type { FormInstance, TabsProps } from 'antd'
import type { JintanInventoryAdjustFormValues } from '../JintanInventoryAdjustForm'
import type { JintanProfilesQuickInventory } from '../ProfilesStockIn/JintanProfilesStockInForm'
import type { JintanProfilesData } from '@/services/apiJintanProfilesData'

import type { JintanProfilesStockInFormValues } from '@/services/apiJintanProfilesStockIn'
import type { JintanProfilesStockOutFormValues } from '@/services/apiJintanProfilesStockOut'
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
import {
  JINTAN_PROFILES_DATA_PERMISSION_KEY,
  JINTAN_PROFILES_INVENTORY_PERMISSION_KEY,
  JINTAN_PROFILES_STOCK_IN_PERMISSION_KEY,
  JINTAN_PROFILES_STOCK_OUT_PERMISSION_KEY,
} from '../permissions'
import { useUpdateJintanProfilesInventory } from '../ProfilesInventory/useJintanProfilesInventory'
import JintanProfilesStockInForm from '../ProfilesStockIn/JintanProfilesStockInForm'
import { useCreateJintanProfilesStockIn } from '../ProfilesStockIn/useJintanProfilesStockIn'
import JintanProfilesStockOutForm from '../ProfilesStockOut/JintanProfilesStockOutForm'
import { useCreateJintanProfilesStockOut } from '../ProfilesStockOut/useJintanProfilesStockOut'
import {
  JintanProfilesStockInRecordsTab,
  JintanProfilesStockOutRecordsTab,
} from './JintanProfilesStockRecordsTabs'
import { useJintanProfilesInventoryDetail } from './useJintanProfilesDataDetail'

interface Props {
  open: boolean
  record: JintanProfilesData | null
  onClose: () => void
}

export default function JintanProfilesDataDetailDrawer({
  open,
  record,
  onClose,
}: Props) {
  const { message } = App.useApp()
  const canManageProfiles = usePermission(JINTAN_PROFILES_DATA_PERMISSION_KEY)
  const canViewInventory = usePermission(
    JINTAN_PROFILES_INVENTORY_PERMISSION_KEY,
  )
  const canViewStockIn = usePermission(JINTAN_PROFILES_STOCK_IN_PERMISSION_KEY)
  const canViewStockOut = usePermission(
    JINTAN_PROFILES_STOCK_OUT_PERMISSION_KEY,
  )
  const { viewerDenied, viewerOperationTip } = useViewerOperationGuard()

  const [quickMode, setQuickMode] = useState<
    'stock-in' | 'stock-out' | 'adjust' | null
  >(null)
  const [stockInFormRef, setStockInFormRef]
    = useState<FormInstance<JintanProfilesStockInFormValues> | null>(null)
  const [stockOutFormRef, setStockOutFormRef]
    = useState<FormInstance<JintanProfilesStockOutFormValues> | null>(null)
  const [adjustFormRef, setAdjustFormRef]
    = useState<FormInstance<JintanInventoryAdjustFormValues> | null>(null)
  const [adjustError, setAdjustError] = useState<unknown>(null)

  const {
    data: inventory,
    isLoading: isInventoryLoading,
    error: inventoryError,
    refetch: refetchInventory,
  } = useJintanProfilesInventoryDetail(record?.id)
  const createStockInMutation = useCreateJintanProfilesStockIn()
  const createStockOutMutation = useCreateJintanProfilesStockOut()
  const updateInventoryMutation = useUpdateJintanProfilesInventory()

  const quickInventory = useMemo<JintanProfilesQuickInventory | null>(() => {
    if (!inventory)
      return null

    return {
      id: inventory.id,
      label: `${inventory.item_type} / ${inventory.profile_model ? `${inventory.profile_model} / ` : ''}${inventory.profile_name} / ${inventory.specification || '无规格'}${jintanColorSegment(inventory.color)}（库存 ${inventory.quantity}）`,
      quantity: inventory.quantity,
    }
  }, [inventory])

  const quickCreateDisabled
    = viewerDenied || !canManageProfiles || !quickInventory
  const quickCreateTip = viewerDenied
    ? viewerOperationTip
    : !canManageProfiles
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
    async (values: JintanProfilesStockInFormValues) => {
      if (!canManageProfiles) {
        message.warning('无金檀木业模块操作权限')
        return
      }

      if (viewerDenied) {
        message.warning(viewerOperationTip)
        return
      }

      try {
        await createStockInMutation.mutateAsync(values)
        message.success('型材入库创建成功，库存已更新')
        closeQuickModal()
      }
      catch (error) {
        message.error(
          error instanceof Error
            ? error.message
            : '创建型材入库失败，请稍后重试',
        )
      }
    },
    [
      canManageProfiles,
      closeQuickModal,
      createStockInMutation,
      message,
      viewerDenied,
      viewerOperationTip,
    ],
  )

  const handleQuickStockOutFinish = useCallback(
    async (values: JintanProfilesStockOutFormValues) => {
      if (!canManageProfiles) {
        message.warning('无金檀木业模块操作权限')
        return
      }

      if (viewerDenied) {
        message.warning(viewerOperationTip)
        return
      }

      try {
        await createStockOutMutation.mutateAsync(values)
        message.success('型材出库创建成功，库存已更新')
        closeQuickModal()
      }
      catch (error) {
        message.error(
          error instanceof Error
            ? error.message
            : '创建型材出库失败，请稍后重试',
        )
      }
    },
    [
      canManageProfiles,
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
        await updateInventoryMutation.mutateAsync({ id: inventory.id, values })
        message.success('型材库存调整成功')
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
        children: (
          <JintanProfilesStockInRecordsTab profileDataId={record.id} />
        ),
      })
    }

    if (canViewStockOut) {
      items.push({
        key: 'stock-out',
        label: '出库记录',
        children: (
          <JintanProfilesStockOutRecordsTab profileDataId={record.id} />
        ),
      })
    }

    if (canViewInventory) {
      items.push({
        key: 'adjustments',
        label: '调整记录',
        children: (
          <JintanInventoryAdjustmentRecordsTab
            category="profiles"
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
      title="型材详情"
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
                  {record.item_type} /{' '}
                  {record.profile_model ? `${record.profile_model} / ` : ''}
                  {record.profile_name} / {record.specification || '无规格'}
                  {jintanColorSegment(record.color)}
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2 text-sm text-slate-600 md:grid-cols-3 dark:text-slate-300">
                  <div>类型：{record.item_type}</div>
                  <div>颜色：{formatJintanColor(record.color)}</div>
                  <div>材质：{record.material || '-'}</div>
                  <div className="col-span-2">备注：{record.remarks || '-'}</div>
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
                              title="获取型材库存失败"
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
                        无型材库存页面权限，暂不能查看库存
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
                              新建单据将直接更新库存；历史单据请前往型材入库 /
                              型材出库页面管理。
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
                        ? '无型材入库 / 出库页面权限，暂不能查看出入库记录'
                        : '暂无出入库记录可查看'}
                    </div>
                  )}
            </div>
          )
        : null}

      <Modal
        title="新建型材入库"
        open={quickMode === 'stock-in'}
        destroyOnHidden
        confirmLoading={createStockInMutation.isPending}
        okButtonProps={{ disabled: quickCreateDisabled }}
        onOk={() => stockInFormRef?.submit()}
        onCancel={closeQuickModal}
      >
        <JintanProfilesStockInForm
          onFinish={handleQuickStockInFinish}
          setFormRef={setStockInFormRef}
          isSubmitting={createStockInMutation.isPending}
          quickInventory={quickInventory}
        />
      </Modal>

      <Modal
        title="新建型材出库"
        open={quickMode === 'stock-out'}
        destroyOnHidden
        confirmLoading={createStockOutMutation.isPending}
        okButtonProps={{ disabled: quickCreateDisabled }}
        onOk={() => stockOutFormRef?.submit()}
        onCancel={closeQuickModal}
      >
        <JintanProfilesStockOutForm
          onFinish={handleQuickStockOutFinish}
          setFormRef={setStockOutFormRef}
          isSubmitting={createStockOutMutation.isPending}
          quickInventory={quickInventory}
        />
      </Modal>

      <Modal
        title="调整型材库存"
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
                />
              </div>
            )
          : null}
      </Modal>
    </Drawer>
  )
}
