import type { ReactNode } from 'react'
import { ArrowPathIcon } from '@heroicons/react/16/solid'
import { InboxIcon } from '@heroicons/react/24/outline'
import { Alert, Button, Empty, Result, Skeleton } from 'antd'
import { useState } from 'react'
import { getUserErrorMessage } from '@/utils/errorHandler'
import ErrorTechnicalDetail from './ErrorTechnicalDetail'

/**
 * 表格三态通用组件（S1 UI 改版）
 *
 * 规格（docs/UI设计调研与改版指南.md §6.1）：
 * - 加载：骨架屏替代 spinner
 * - 空态：图标 + 一句话说明 + 引导动作
 * - 错误：错误说明 + 重试按钮（保留已填数据）
 *
 * 用法：
 * - `<TableState loading error onRetry>` 包裹 Table，自动处理加载/错误两态；
 *   空态通过 Table 的 `locale={{ emptyText: <TableEmpty /> }}` 注入。
 * - `loading` 传 `isLoading && !data`：首屏（无数据）显示骨架屏，
 *   分页/刷新（keepPreviousData 已有数据）不闪骨架屏，表格自带的 loading 兜底。
 */

export interface TableSkeletonProps {
  /** 骨架屏数据行数，默认 8 */
  rows?: number
}

/** 表格加载骨架屏：表头行 + 若干渐变行，替代 antd Table 默认 spinner */
export function TableSkeleton({ rows = 8 }: TableSkeletonProps) {
  return (
    <div
      role="status"
      aria-label="数据加载中"
      className="px-4 py-6"
    >
      <Skeleton active avatar={false} title={{ width: '100%' }} paragraph={false} />
      {Array.from({ length: rows }, (_, index) => (
        <Skeleton
          key={index}
          active
          avatar={false}
          title={{ width: `${100 - (index % 4) * 12}%` }}
          paragraph={false}
          className="mt-4"
        />
      ))}
    </div>
  )
}

export interface TableEmptyProps {
  /** 空态标题，默认「暂无数据」 */
  title?: string
  /** 一句话补充说明 */
  description?: string
  /** 引导动作（如「新建」按钮），透传到 Empty 的 children */
  action?: ReactNode
}

/** 引导式空态：图标 + 一句话 + 引导动作，用于 Table 的 locale.emptyText */
export function TableEmpty({
  title = '暂无数据',
  description,
  action,
}: TableEmptyProps) {
  return (
    <Empty
      image={<InboxIcon className="mx-auto size-12 text-slate-300 dark:text-slate-600" />}
      styles={{ image: { height: 48 } }}
      description={(
        <span className="text-slate-500 dark:text-slate-400">
          {title}
          {description
            ? (
                <span className="mt-1 block text-xs opacity-70">{description}</span>
              )
            : null}
        </span>
      )}
    >
      {action}
    </Empty>
  )
}

export interface TableErrorProps {
  /** 错误标题，默认「数据加载失败」 */
  title?: string
  /** 查询错误对象：用于提取中文失败原因与可展开的技术详情 */
  error?: unknown
  /** 错误说明（失败原因），默认从 error 提取，缺省为「请检查网络连接后重试」 */
  description?: string
  /** 重试回调（通常传 query 的 refetch） */
  onRetry?: () => void
}

/** 错误态：失败原因 + 重试按钮 + 可展开技术详情，保留已填数据（表格已渲染部分不受影响） */
export function TableError({
  title = '数据加载失败',
  error,
  description,
  onRetry,
}: TableErrorProps) {
  const subTitle
    = description
      ?? (error
        ? getUserErrorMessage(error, '请检查网络连接后重试')
        : '请检查网络连接后重试')

  return (
    <Result
      status="error"
      title={title}
      subTitle={subTitle}
      className="py-8"
      extra={(
        <div className="flex flex-col items-center gap-3">
          {onRetry
            ? (
                <Button type="primary" icon={<ArrowPathIcon className="size-4" />} onClick={onRetry}>
                  重试
                </Button>
              )
            : null}
          {error ? <ErrorTechnicalDetail error={error} className="max-w-xl" /> : null}
        </div>
      )}
    />
  )
}

export interface TableStateProps {
  /** 首屏加载中（建议传 `isLoading && !data`），显示骨架屏 */
  loading: boolean
  /** 查询错误对象（query 的 error），非空时在无缓存数据时显示错误态 */
  error?: unknown
  /** 是否有已缓存的表格数据：为 true 时即使刷新失败也继续展示旧数据并悬浮可关闭提示 */
  hasData?: boolean
  /** 错误态重试回调（query 的 refetch） */
  onRetry?: () => void
  /** 正常态内容（表格本身） */
  children: ReactNode
}

/**
 * 表格三态组合组件：loading → 骨架屏；无缓存数据时 error → 错误重试；
 * 已有缓存数据时保留 children 并展示非阻塞重试提示；否则直接渲染 children。
 * 空态由页面在 Table 的 `locale={{ emptyText: <TableEmpty /> }}` 注入。
 */
export function TableState({
  loading,
  error,
  hasData = false,
  onRetry,
  children,
}: TableStateProps) {
  const [dismissedError, setDismissedError] = useState<unknown>(null)

  if (loading) {
    return <TableSkeleton />
  }

  if (error) {
    if (hasData) {
      if (dismissedError === error) {
        return <>{children}</>
      }

      return (
        <div className="relative h-full min-h-0">
          {children}
          <div className="pointer-events-none absolute top-2 right-2 z-20 max-w-md">
            <Alert
              type="warning"
              showIcon
              closable={{ onClose: () => setDismissedError(error) }}
              title="刷新失败，当前展示缓存数据"
              description={getUserErrorMessage(error, '请检查网络连接后重试')}
              className="pointer-events-auto shadow-md"
              action={onRetry
                ? (
                    <Button size="small" type="link" onClick={onRetry}>
                      重试
                    </Button>
                  )
                : null}
            />
          </div>
        </div>
      )
    }

    return <TableError error={error} onRetry={onRetry} />
  }

  return <>{children}</>
}
