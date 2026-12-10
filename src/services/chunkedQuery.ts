/**
 * 分片去重、有界并发工作池与防 PostgREST 1000 行静默截断查询底座。
 */

export const DEFAULT_IN_CHUNK_SIZE = 100
export const DEFAULT_POSTGREST_PAGE_SIZE = 1000
export const DEFAULT_QUERY_CONCURRENCY = 4

/** 对查询键值去重（字符串自动 trim 并过滤空串）并按 chunkSize 切块 */
export function chunkUniqueValues<T extends string | number>(
  values: readonly (T | null | undefined)[],
  chunkSize = DEFAULT_IN_CHUNK_SIZE,
): T[][] {
  const safeChunkSize = Math.max(1, Math.floor(chunkSize))
  const unique: T[] = []
  const seen = new Set<T>()

  for (const raw of values) {
    if (raw === null || raw === undefined)
      continue
    if (typeof raw === 'string') {
      const trimmed = raw.trim() as T
      if (!trimmed || seen.has(trimmed))
        continue
      seen.add(trimmed)
      unique.push(trimmed)
      continue
    }
    if (!Number.isFinite(raw) || seen.has(raw))
      continue
    seen.add(raw)
    unique.push(raw)
  }

  const chunks: T[][] = []
  for (let i = 0; i < unique.length; i += safeChunkSize) {
    chunks.push(unique.slice(i, i + safeChunkSize))
  }

  return chunks
}

/** 固定并发上限工作池，按原输入顺序返回结果 */
export async function runWithConcurrency<TInput, TResult>(
  items: readonly TInput[],
  concurrency: number,
  worker: (item: TInput, index: number) => Promise<TResult>,
): Promise<TResult[]> {
  if (items.length === 0)
    return []

  const limit = Math.max(1, Math.min(Math.floor(concurrency) || 1, items.length))
  const results = Array.from<TResult>({ length: items.length })
  let nextIndex = 0

  async function runWorker() {
    while (nextIndex < items.length) {
      const currentIndex = nextIndex
      nextIndex += 1
      results[currentIndex] = await worker(items[currentIndex], currentIndex)
    }
  }

  await Promise.all(Array.from({ length: limit }, () => runWorker()))
  return results
}

export interface FetchAllByInChunksOptions<TKey extends string | number, TRow> {
  values: readonly (TKey | null | undefined)[]
  chunkSize?: number
  pageSize?: number
  concurrency?: number
  fetchChunkPage: (chunk: TKey[], from: number, to: number) => Promise<TRow[]>
}

/**
 * 按分片执行 .in(...) 查询并对每个分片自动分页拉全，
 * 消除 HTTP 414 URI 超长与 PostgREST db-max-rows=1000 静默截断。
 * 调用方在 fetchChunkPage 内应附带确定性排序（含唯一 id 决胜键）。
 */
export async function fetchAllByInChunks<TKey extends string | number, TRow>({
  values,
  chunkSize = DEFAULT_IN_CHUNK_SIZE,
  pageSize = DEFAULT_POSTGREST_PAGE_SIZE,
  concurrency = DEFAULT_QUERY_CONCURRENCY,
  fetchChunkPage,
}: FetchAllByInChunksOptions<TKey, TRow>): Promise<TRow[]> {
  const chunks = chunkUniqueValues(values, chunkSize)
  if (chunks.length === 0)
    return []

  const safePageSize = Math.max(1, Math.floor(pageSize))

  const chunkResults = await runWithConcurrency(
    chunks,
    concurrency,
    async (chunk) => {
      const collected: TRow[] = []
      let from = 0

      while (true) {
        const to = from + safePageSize - 1
        const pageRows = await fetchChunkPage(chunk, from, to)
        if (pageRows.length > 0) {
          collected.push(...pageRows)
        }
        if (pageRows.length < safePageSize) {
          break
        }
        from += safePageSize
      }

      return collected
    },
  )

  return chunkResults.flat()
}
