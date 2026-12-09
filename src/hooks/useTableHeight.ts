import { useLayoutEffect, useRef, useState } from 'react'

interface UseTableHeightOptions {
  targetRowCount?: number
  headerHeight?: number
  gap?: number
  summaryRowHeight?: number // 汇总行高度，用于有汇总行的表格
  minRowHeight?: number // 最小行高，默认 32px
  reservePaginationHeight?: boolean // 是否从容器高度中扣除分页器高度
}

/**
 * 动态计算表格高度和行高，确保指定数量的行撑满容器
 * @param options 配置选项
 * @returns 表格容器 ref、分页器 ref、表体滚动高度 scrollY 与行高 rowHeight
 */
export function useTableHeight(options: UseTableHeightOptions = {}) {
  const {
    targetRowCount = 10,
    headerHeight = 39, // size="small" 的表头高度
    gap = 16, // gap-4 = 16px
    summaryRowHeight = 0, // 汇总行高度，默认0（无汇总行）
    minRowHeight = 32, // 最小行高，默认 32px
    reservePaginationHeight = true,
  } = options

  const tableContainerRef = useRef<HTMLDivElement>(null)
  const paginationRef = useRef<HTMLDivElement>(null)
  // scrollY（表体视口高度）与 rowHeight（行高）配套计算，合成单一 state 原子更新，
  // 避免二者分属两个 state 时在连续重算中交叉不同步（如行高 50px 而视口仅 435px，
  // 导致 10 行×50px 的内容被视口截断末行）
  const [tableSize, setTableSize] = useState({ scrollY: 400, rowHeight: 40 })
  const isUpdatingRef = useRef<boolean>(false) // 防止更新期间触发新的计算
  const hasCalculatedRef = useRef<boolean>(false)
  const observedContainerRef = useRef<HTMLDivElement | null>(null)
  const resizeObserverRef = useRef<ResizeObserver | null>(null)
  const updateTableHeightRef = useRef<() => void>(() => {})
  const lastCalculatedHeightRef = useRef<{
    container: number
    pagination: number
    rowHeight: number
    scrollY: number
  } | null>(null)

  useLayoutEffect(() => {
    let resetUpdatingTimer: ReturnType<typeof setTimeout> | null = null

    const updateTableHeight = () => {
      // 如果正在更新中，跳过本次计算，避免循环
      if (isUpdatingRef.current)
        return

      const container = tableContainerRef.current
      const pagination = paginationRef.current
      if (!container || (reservePaginationHeight && !pagination))
        return

      const containerHeight = container.clientHeight
      if (containerHeight <= 0)
        return

      const paginationHeight = reservePaginationHeight
        ? (pagination?.clientHeight ?? 0)
        : 0

      // 如果容器高度和分页高度都没有变化（允许2px的容差），跳过计算
      // 这样可以避免因为表格内容变化导致的微小尺寸变化触发重新计算
      if (
        lastCalculatedHeightRef.current
        && Math.abs(lastCalculatedHeightRef.current.container - containerHeight)
        <= 2
        && Math.abs(
          lastCalculatedHeightRef.current.pagination - paginationHeight,
        ) <= 2
      ) {
        hasCalculatedRef.current = true
        return
      }

      // 可用高度 = 容器高度 - 分页高度 - gap。
      // 当容器本身已经是表格视口时，不再二次扣除分页器和间距。
      const reservedGap = reservePaginationHeight ? gap * 0.8 : 0
      const availableHeight
        = containerHeight - paginationHeight - reservedGap - 1

      if (availableHeight > 0) {
        // 表格总可用高度 = 容器高度 - 分页高度 - gap
        // 汇总行固定在表格底部，不参与滚动，需要从可用高度中减去
        const scrollableHeight = availableHeight - summaryRowHeight

        if (scrollableHeight > headerHeight) {
          // 计算行高：可滚动区域高度 / 目标行数
          // 可滚动区域 = 表头 + 数据行区域
          // antd的scroll.y只控制tbody区域，表头是独立的，所以需要减去表头高度
          const tableBodyHeight = scrollableHeight - headerHeight

          // 使用更精确的计算，确保目标行数能完整放下
          const calculatedRowHeight = tableBodyHeight / targetRowCount

          // 向下取整（而非四舍五入）：保证 rowHeight × targetRowCount ≤ 表体高度，
          // 避免最后一行被视口截成"半行"；不低于 minRowHeight
          const newRowHeight = Math.max(
            minRowHeight,
            Math.floor(calculatedRowHeight),
          )

          // scroll.y 表示 tbody 的视口高度，必须受容器可用高度约束。
          // 行数较多时通过表格内部滚动展示，不能反向撑高外层容器。
          const newScrollY = Math.max(1, Math.round(tableBodyHeight))

          hasCalculatedRef.current = true

          // 只有当计算结果真正改变时才更新状态
          // 添加阈值检查，避免因为微小变化导致的循环更新（2px 的容差）
          const shouldUpdate
            = !lastCalculatedHeightRef.current
              || Math.abs(lastCalculatedHeightRef.current.rowHeight - newRowHeight)
              > 2
              || Math.abs(lastCalculatedHeightRef.current.scrollY - newScrollY)
              > 2
              || lastCalculatedHeightRef.current.container !== containerHeight
              || lastCalculatedHeightRef.current.pagination !== paginationHeight

          if (shouldUpdate) {
            // 设置更新标志，防止在更新期间触发新的计算
            isUpdatingRef.current = true

            setTableSize((prev) => {
              // 两个值均低于 2px 阈值时保持不变，避免循环更新
              if (
                Math.abs(prev.rowHeight - newRowHeight) <= 2
                && Math.abs(prev.scrollY - newScrollY) <= 2
              ) {
                return prev
              }
              return { rowHeight: newRowHeight, scrollY: newScrollY }
            })

            // 记录当前计算的高度，用于下次比较
            lastCalculatedHeightRef.current = {
              container: containerHeight,
              pagination: paginationHeight,
              rowHeight: newRowHeight,
              scrollY: newScrollY,
            }

            // 使用 setTimeout 确保状态更新完成后再重置标志
            resetUpdatingTimer = setTimeout(() => {
              isUpdatingRef.current = false
            }, 0)
          }
        }
      }
    }

    updateTableHeightRef.current = updateTableHeight

    // 使用防抖函数，避免频繁计算
    let debounceTimer: ReturnType<typeof setTimeout> | null = null
    const debouncedUpdate = () => {
      if (debounceTimer) {
        clearTimeout(debounceTimer)
      }
      debounceTimer = setTimeout(() => {
        requestAnimationFrame(updateTableHeight)
      }, 100) // 100ms 防抖
    }

    // 只监听容器的高度变化，分页组件的高度变化不应该影响表格高度计算
    // 分页组件的高度会在计算时实时获取
    const resizeObserver = new ResizeObserver((entries) => {
      // 只处理容器的高度变化，忽略分页组件的高度变化
      for (const entry of entries) {
        if (entry.target === tableContainerRef.current) {
          debouncedUpdate()
          break
        }
      }
    })
    resizeObserverRef.current = resizeObserver

    if (tableContainerRef.current) {
      observedContainerRef.current = tableContainerRef.current
      resizeObserver.observe(tableContainerRef.current)
    }

    // 首次渲染前在 layout 阶段同步测量一次，避免初始 400px 高度闪烁与二次重绘
    hasCalculatedRef.current = false
    updateTableHeight()

    // 容器尚未挂载（如延迟赋值的 ref 或条件解锁前）时，保留一次异步兜底测量
    const timeoutId = hasCalculatedRef.current
      ? null
      : setTimeout(() => {
          requestAnimationFrame(updateTableHeight)
        }, 0)

    window.addEventListener('resize', debouncedUpdate)

    return () => {
      if (timeoutId !== null) {
        clearTimeout(timeoutId)
      }
      if (resetUpdatingTimer) {
        clearTimeout(resetUpdatingTimer)
        // 定时器被取消时同步复位，避免下一轮计算一直被跳过
        isUpdatingRef.current = false
      }
      if (debounceTimer) {
        clearTimeout(debounceTimer)
      }
      resizeObserver.disconnect()
      resizeObserverRef.current = null
      observedContainerRef.current = null
      window.removeEventListener('resize', debouncedUpdate)
    }
  }, [
    targetRowCount,
    headerHeight,
    gap,
    summaryRowHeight,
    minRowHeight,
    reservePaginationHeight,
  ])

  // 支持条件挂载场景（如生产工单管理锁解锁后才挂载表格容器）：
  // 当 tableContainerRef.current 从 null 变为真实 DOM 节点时自动补挂 ResizeObserver 并重算
  useLayoutEffect(() => {
    const currentContainer = tableContainerRef.current
    const observer = resizeObserverRef.current

    if (currentContainer !== observedContainerRef.current) {
      if (observedContainerRef.current && observer) {
        observer.unobserve(observedContainerRef.current)
      }
      observedContainerRef.current = currentContainer
      if (currentContainer && observer) {
        observer.observe(currentContainer)
      }
      if (currentContainer) {
        updateTableHeightRef.current()
      }
    }
  })

  return {
    tableContainerRef,
    paginationRef,
    scrollY: tableSize.scrollY,
    rowHeight: tableSize.rowHeight,
  }
}
