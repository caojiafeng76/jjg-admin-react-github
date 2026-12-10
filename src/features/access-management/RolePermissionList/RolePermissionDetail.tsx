import type { PermissionRow } from '@/services/apiPermissions'
import type { StatusTone } from '@/ui/StatusPill'
import { ChevronDownIcon, ChevronRightIcon } from '@heroicons/react/16/solid'
import {
  App,
  Button,
  Checkbox,
  Collapse,
  Empty,
  Skeleton,
  Tooltip,
} from 'antd'
import { useCallback, useEffect, useMemo, useState } from 'react'
import StatusPill from '@/ui/StatusPill'

interface Props {
  role: string
  roleLabel: string
  allPermissions: PermissionRow[]
  checkedIds: string[]
  loading: boolean
  saving: boolean
  onSave: (permissionIds: string[]) => void
}

const SCOPE_LABELS: Record<string, string> = {
  nav: '导航',
  page: '页面',
  feature: '功能',
  field: '字段',
}

const SURFACE_TONES: Record<string, StatusTone> = {
  pc: 'info',
  mobile: 'success',
  both: 'warning',
}

export default function RolePermissionDetail({
  role,
  roleLabel,
  allPermissions,
  checkedIds,
  loading,
  saving,
  onSave,
}: Props) {
  const { modal } = App.useApp()
  const [localChecked, setLocalChecked] = useState<Set<string>>(
    () => new Set(checkedIds),
  )
  // 权限树展开态：默认收起，避免模块多时一屏铺满
  const [activeKeys, setActiveKeys] = useState<string[]>([])

  // 当外部数据变化（换角色等），同步本地状态
  useEffect(() => {
    setLocalChecked(new Set(checkedIds))
  }, [checkedIds, role])

  // 切换角色时重置权限树展开态为默认收起
  useEffect(() => {
    setActiveKeys([])
  }, [role])

  const isDirty = useMemo(() => {
    if (localChecked.size !== checkedIds.length)
      return true
    return checkedIds.some(id => !localChecked.has(id))
  }, [localChecked, checkedIds])

  // 按 module 分组并预提取 permIds
  const groupedModules = useMemo(() => {
    const map = new Map<string, PermissionRow[]>()
    for (const perm of allPermissions) {
      const list = map.get(perm.module) ?? []
      list.push(perm)
      map.set(perm.module, list)
    }
    return Array.from(map.entries()).map(([module, perms]) => ({
      module,
      perms,
      permIds: perms.map(p => p.id),
    }))
  }, [allPermissions])

  const handleToggle = useCallback((permId: string, checked: boolean) => {
    setLocalChecked((prev) => {
      const next = new Set(prev)
      if (checked)
        next.add(permId)
      else next.delete(permId)
      return next
    })
  }, [])

  const handleModuleToggleAll = useCallback((permIds: string[], allChecked: boolean) => {
    setLocalChecked((prev) => {
      const next = new Set(prev)
      permIds.forEach(id => (allChecked ? next.delete(id) : next.add(id)))
      return next
    })
  }, [])

  const collapseItems = useMemo(
    () =>
      groupedModules.map(({ module, perms, permIds }) => {
        let checkedCount = 0
        for (const id of permIds) {
          if (localChecked.has(id)) {
            checkedCount += 1
          }
        }
        const allChecked = checkedCount === permIds.length
        const indeterminate = checkedCount > 0 && !allChecked

        return {
          key: module,
          label: (
            <div className="flex items-center gap-3">
              <Checkbox
                checked={allChecked}
                indeterminate={indeterminate}
                onChange={() => handleModuleToggleAll(permIds, allChecked)}
                onClick={e => e.stopPropagation()}
              />
              <span className="font-medium">{module}</span>
              <span className="text-xs text-slate-400 dark:text-slate-500">
                {checkedCount}/{permIds.length}
              </span>
            </div>
          ),
          children: (
            <div className="grid gap-2 pl-6">
              {perms.map(perm => (
                <div
                  key={perm.id}
                  className="flex items-center justify-between gap-2"
                >
                  <Checkbox
                    checked={localChecked.has(perm.id)}
                    onChange={e => handleToggle(perm.id, e.target.checked)}
                  >
                    <span className="text-sm">{perm.label}</span>
                    <span className="ml-1 text-xs text-slate-400 dark:text-slate-500">
                      ({perm.key})
                    </span>
                  </Checkbox>
                  <div className="flex gap-1.5">
                    <StatusPill tone="neutral">
                      {SCOPE_LABELS[perm.scope] ?? perm.scope}
                    </StatusPill>
                    <StatusPill tone={SURFACE_TONES[perm.surface] ?? 'neutral'}>
                      {perm.surface}
                    </StatusPill>
                  </div>
                </div>
              ))}
            </div>
          ),
        }
      }),
    [groupedModules, handleModuleToggleAll, handleToggle, localChecked],
  )

  const handleSave = () => {
    modal.confirm({
      title: `保存「${roleLabel}」角色权限`,
      content: '此操作将立即更新该角色的所有权限绑定，确认保存？',
      okText: '确认保存',
      cancelText: '取消',
      onOk: () => onSave(Array.from(localChecked)),
    })
  }

  if (loading) {
    return <Skeleton active paragraph={{ rows: 6 }} />
  }

  if (allPermissions.length === 0) {
    return <Empty description="暂无权限数据" />
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="text-sm text-slate-500 dark:text-slate-400">
            已选 {localChecked.size} / {allPermissions.length} 项权限
          </span>
          <span className="text-xs text-slate-400 dark:text-slate-500">
            {groupedModules.length} 个模块，展开 {activeKeys.length}
          </span>
          <Tooltip
            title={
              activeKeys.length === groupedModules.length
                ? '收起全部模块'
                : '展开全部模块'
            }
          >
            <Button
              type="link"
              size="small"
              icon={
                activeKeys.length === groupedModules.length
                  ? (
                      <ChevronDownIcon className="size-4" />
                    )
                  : (
                      <ChevronRightIcon className="size-4" />
                    )
              }
              onClick={() =>
                setActiveKeys(
                  activeKeys.length === groupedModules.length
                    ? []
                    : groupedModules.map(group => group.module),
                )}
            >
              {activeKeys.length === groupedModules.length ? '收起全部' : '展开全部'}
            </Button>
          </Tooltip>
        </div>
        <Button
          type="primary"
          loading={saving}
          disabled={!isDirty}
          onClick={handleSave}
        >
          保存权限
        </Button>
      </div>

      <Collapse
        items={collapseItems}
        activeKey={activeKeys}
        onChange={keys => setActiveKeys(keys as string[])}
        size="small"
      />
    </div>
  )
}
