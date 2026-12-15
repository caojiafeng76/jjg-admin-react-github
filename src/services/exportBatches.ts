import { runWithConcurrency } from './chunkedQuery'

const EXPORT_CONCURRENCY = 3

/** 每轮全部成功再按输入顺序交付，失败后不再派发下一轮。 */
export async function readExportBatches<T, R>(
  inputs: readonly T[],
  read: (input: T) => Promise<R>,
  append: (result: R) => void,
  signal?: AbortSignal,
) {
  for (let i = 0; i < inputs.length; i += EXPORT_CONCURRENCY) {
    signal?.throwIfAborted()
    const batch = inputs.slice(i, i + EXPORT_CONCURRENCY)
    const results = await runWithConcurrency(batch, EXPORT_CONCURRENCY, read)
    for (const result of results) {
      signal?.throwIfAborted()
      append(result)
    }
  }
  signal?.throwIfAborted()
}
