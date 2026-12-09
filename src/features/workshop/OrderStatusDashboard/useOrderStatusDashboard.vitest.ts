import { useQuery } from '@tanstack/react-query'
import { renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  getAllProcessStandardJobRows,
  getOrderStatusDashboardRaw,
  mergeOrderStatusDashboardData,
} from '@/services/apiOrderStatusDashboard'
import {
  ORDER_STATUS_DASHBOARD_KEY,
  PROCESS_STANDARD_JOB_ROWS_KEY,
  PROCESS_STANDARDS_KEY,
  useOrderStatusDashboard,
  useProcessStandardJobRows,
} from './useOrderStatusDashboard'

vi.mock('@tanstack/react-query', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tanstack/react-query')>()
  return {
    ...actual,
    keepPreviousData: actual.keepPreviousData,
    useQuery: vi.fn(),
  }
})

vi.mock('@/services/apiOrderStatusDashboard', () => ({
  getAllProcessStandardJobRows: vi.fn(),
  getOrderStatusDashboardRaw: vi.fn(),
  mergeOrderStatusDashboardData: vi.fn(),
  REWORK_REPAIR_STATUS_COLORS: {},
  REWORK_REPAIR_STATUS_LABELS: {},
}))

const useQueryMock = vi.mocked(useQuery)
const getAllProcessStandardJobRowsMock = vi.mocked(getAllProcessStandardJobRows)
const getOrderStatusDashboardRawMock = vi.mocked(getOrderStatusDashboardRaw)
const mergeOrderStatusDashboardDataMock = vi.mocked(mergeOrderStatusDashboardData)

describe('useProcessStandardJobRows', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('uses the process-standards prefix with the job-rows suffix', () => {
    useQueryMock.mockReturnValue({ data: [] } as never)
    useProcessStandardJobRows()

    expect(useQueryMock).toHaveBeenCalledWith(
      expect.objectContaining({
        queryKey: [PROCESS_STANDARDS_KEY, PROCESS_STANDARD_JOB_ROWS_KEY],
      }),
    )
  })

  it('applies the static cache config (1 hour staleTime)', () => {
    useQueryMock.mockReturnValue({ data: [] } as never)
    useProcessStandardJobRows()

    const options = useQueryMock.mock.calls.at(-1)?.[0]
    expect(options?.staleTime).toBe(1000 * 60 * 60)
    expect(options?.gcTime).toBe(1000 * 60 * 60 * 24)
  })

  it('queries via getAllProcessStandardJobRows and honors AbortSignal', async () => {
    getAllProcessStandardJobRowsMock.mockResolvedValue([])
    useQueryMock.mockReturnValue({ data: [] } as never)
    useProcessStandardJobRows()

    const options = useQueryMock.mock.calls.at(-1)?.[0]
    const queryFn = options?.queryFn

    if (typeof queryFn !== 'function') {
      throw new TypeError('Expected the latest query to define a query function')
    }

    const signal = new AbortController().signal
    await queryFn({ signal } as never)

    expect(getAllProcessStandardJobRowsMock).toHaveBeenCalledWith(signal)
  })
})

describe('useOrderStatusDashboard', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('fetches process rows and raw dashboard data in parallel, then merges them', async () => {
    const processRows = [{ job_name: 'CNC', operation: 'CNC' }]
    const rawData = { rpcResult: { items: [], total: 0 }, packagingRows: [] }
    const mergedResult = { items: [], total: 0, jobColumns: [] }
    mergeOrderStatusDashboardDataMock.mockReturnValue(mergedResult as never)

    useQueryMock
      .mockReturnValueOnce({ data: processRows, isLoading: false, isError: false, error: null, refetch: vi.fn() } as never)
      .mockReturnValueOnce({ data: rawData, isLoading: false, isPlaceholderData: false, error: null, refetch: vi.fn() } as never)

    const { result } = renderHook(() => useOrderStatusDashboard({ page: 1, pageSize: 20 }))

    const options = useQueryMock.mock.calls.at(-1)?.[0]
    expect(options?.enabled).not.toBe(false)

    const queryFn = options?.queryFn
    if (typeof queryFn !== 'function') {
      throw new TypeError('Expected the latest query to define a query function')
    }

    const signal = new AbortController().signal
    await queryFn({ signal } as never)

    expect(getOrderStatusDashboardRawMock).toHaveBeenCalledWith({
      page: 1,
      pageSize: 20,
      filters: undefined,
      signal,
    })
    expect(mergeOrderStatusDashboardDataMock).toHaveBeenCalledWith({
      rawData,
      processRows,
    })
    expect(result.current.data).toBe(mergedResult)
  })

  it('keeps the dashboard list cache config and key', () => {
    useQueryMock
      .mockReturnValueOnce({ data: [], isLoading: false, isError: false, error: null, refetch: vi.fn() } as never)
      .mockReturnValueOnce({ data: undefined, isLoading: true, isPlaceholderData: false, error: null, refetch: vi.fn() } as never)

    renderHook(() => useOrderStatusDashboard({ page: 2, pageSize: 50 }))

    const options = useQueryMock.mock.calls.at(-1)?.[0]
    expect(options?.queryKey[0]).toBe(ORDER_STATUS_DASHBOARD_KEY)
    expect(options?.queryKey[1]).toEqual({ page: 2, pageSize: 50 })
    expect(options?.staleTime).toBe(1000 * 30)
  })

  it('does not block dashboard query while process rows are still undefined', () => {
    useQueryMock
      .mockReturnValueOnce({ data: undefined, isLoading: true, isError: false, error: null, refetch: vi.fn() } as never)
      .mockReturnValueOnce({ data: undefined, isLoading: true, isPlaceholderData: false, error: null, refetch: vi.fn() } as never)

    const { result } = renderHook(() => useOrderStatusDashboard({ page: 1, pageSize: 20 }))

    const options = useQueryMock.mock.calls.at(-1)?.[0]
    expect(options?.enabled).not.toBe(false)
    expect(result.current.data).toBeUndefined()
    expect(result.current.isLoading).toBe(true)
  })
})
