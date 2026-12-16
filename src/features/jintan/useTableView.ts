import type { TableView } from '@/services/jintanTable'
import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { normalizeView } from '@/services/jintanTable'

export interface ViewControl { view: TableView, change: (view: TableView) => void }
export function readView(params: URLSearchParams, fields: readonly string[], key = 'table') {
  try {
    return normalizeView(JSON.parse(params.get(key) ?? '{}'), fields)
  }
  catch { return {} }
}
export function useTableView(fields: readonly string[], clear: () => void, key = 'table'): ViewControl {
  const [params, set] = useSearchParams()
  const view = useMemo(() => readView(params, fields, key), [params, fields, key])
  return { view, change(next) {
    const normalized = normalizeView(next, fields)
    clear()
    set((prev) => {
      const updated = new URLSearchParams(prev)
      if (normalized.sort || normalized.filters)
        updated.set(key, JSON.stringify(normalized))
      else updated.delete(key)
      if (key === 'table')
        updated.set('page', '1')
      return updated
    }, { replace: true })
  } }
}
export function useLocalView(reset?: () => void): ViewControl {
  const [view, setView] = useState<TableView>({})
  return { view, change(next) {
    setView(next)
    reset?.()
  } }
}
