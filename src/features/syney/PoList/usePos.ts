import {
  keepPreviousData,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { queryConfig } from '@/config/queryClient'
import { getSyneyPos } from '@/services/apiSyneyPos'
import { syneyPoKeys } from '../queryKeys'

export function usePos() {
  const queryClient = useQueryClient()
  const [searchParams] = useSearchParams()

  const page = Number(searchParams.get('page')) || 1
  const pageSize = Number(searchParams.get('pageSize')) || 10

  const status = searchParams.get('Status')?.trim() || '全部'
  const startDate = searchParams.get('startDate')?.trim() || undefined
  const endDate = searchParams.get('endDate')?.trim() || undefined
  const keyword = searchParams.get('SONo')?.trim() || undefined

  const {
    data: { syneyPos: pos, count } = { syneyPos: [], count: 0 },
    isFetching,
    isLoading: isFirstLoading,
    isPlaceholderData,
    error,
    refetch,
  } = useQuery({
    queryKey: syneyPoKeys.list({
      page,
      pageSize,
      status,
      startDate,
      endDate,
      keyword,
    }),
    queryFn: ({ signal }) =>
      getSyneyPos({
        page,
        pageSize,
        Status: status,
        startDate,
        endDate,
        SONo: keyword,
        signal,
      }),
    // 使用列表查询配置预设
    ...queryConfig.list,
    placeholderData: keepPreviousData,
    // 错误由页面 TableState 内联展示（含重试），不抛到错误边界
    throwOnError: false,
  })

  const pageCount = Math.ceil((count || 0) / pageSize)

  // 优化预取逻辑:将副作用移到 useEffect 中,避免在渲染阶段执行
  useEffect(() => {
    if (isPlaceholderData) {
      return
    }

    if (page < pageCount) {
      queryClient.prefetchQuery({
        queryKey: syneyPoKeys.list({
          page: page + 1,
          pageSize,
          status,
          startDate,
          endDate,
          keyword,
        }),
        queryFn: ({ signal }) =>
          getSyneyPos({
            page: page + 1,
            pageSize,
            Status: status,
            startDate,
            endDate,
            SONo: keyword,
            signal,
          }),
      })
    }

    if (page > 1) {
      queryClient.prefetchQuery({
        queryKey: syneyPoKeys.list({
          page: page - 1,
          pageSize,
          status,
          startDate,
          endDate,
          keyword,
        }),
        queryFn: ({ signal }) =>
          getSyneyPos({
            page: page - 1,
            pageSize,
            Status: status,
            startDate,
            endDate,
            SONo: keyword,
            signal,
          }),
      })
    }
  }, [isPlaceholderData, page, pageCount, pageSize, status, startDate, endDate, keyword, queryClient])

  return {
    pos,
    count,
    isLoading: isFetching,
    /** 首屏加载（尚无任何数据），用于 TableState 骨架屏 */
    isFirstLoading,
    error,
    refetch,
  }
}
