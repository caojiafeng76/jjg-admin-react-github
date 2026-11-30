import type { YoumaiSearchFilters } from '@/services/youmaiSearchFields'
import { YOUMAI_RAW_MATERIAL_STOCK_IN_SEARCH_FIELDS } from '@/services/youmaiSearchFields'
import YoumaiFieldSearch from '../YoumaiFieldSearch'

interface Props {
  onSearch: (params: YoumaiSearchFilters) => void
  onReset: () => void
  values?: YoumaiSearchFilters
}

export default function YoumaiRawMaterialStockInSearch(props: Props) {
  return (
    <YoumaiFieldSearch<YoumaiSearchFilters>
      fields={YOUMAI_RAW_MATERIAL_STOCK_IN_SEARCH_FIELDS}
      {...props}
    />
  )
}
