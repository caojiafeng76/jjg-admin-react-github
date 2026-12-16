import { isAdminRole } from '@/config/access'
import { useAuth, usePermissionContext } from '@/contexts'
import { useViewerOperationGuard } from '@/hooks/useViewerOperationGuard'
import { WORKSHOP_MISC_MATERIALS_INVENTORY_PERMISSION_KEY, WORKSHOP_MISC_MATERIALS_STOCK_OUT_PERMISSION_KEY } from './permissions'

const REQUIRED_PERMISSIONS = [
  WORKSHOP_MISC_MATERIALS_INVENTORY_PERMISSION_KEY,
  WORKSHOP_MISC_MATERIALS_STOCK_OUT_PERMISSION_KEY,
  'page:production-scheduling',
]

export function useStockAssignmentAccess() {
  const { role } = useAuth()
  const { can } = usePermissionContext()
  const { viewerDenied, viewerOperationTip } = useViewerOperationGuard()
  const missingPermission = isAdminRole(role) ? undefined : REQUIRED_PERMISSIONS.find(key => !can(key))
  const deniedTip = viewerDenied
    ? viewerOperationTip
    : missingPermission
      ? '需要材料库存、材料出库和订单现状权限'
      : undefined
  return { deniedTip, missingPermission }
}
