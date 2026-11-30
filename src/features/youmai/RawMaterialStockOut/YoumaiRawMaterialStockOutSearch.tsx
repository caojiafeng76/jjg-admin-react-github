import type { YoumaiSearchFilters } from '@/services/youmaiSearchFields'
import { YOUMAI_RAW_MATERIAL_STOCK_OUT_SEARCH_FIELDS } from '@/services/youmaiSearchFields'
import YoumaiFieldSearch from '../YoumaiFieldSearch'

interface Props {
  onSearch: (params: YoumaiSearchFilters) => void
  onReset: () => void
  values?: YoumaiSearchFilters
}

export default function YoumaiRawMaterialStockOutSearch(props: Props) {
  return (
    <YoumaiFieldSearch<YoumaiSearchFilters>
      fields={YOUMAI_RAW_MATERIAL_STOCK_OUT_SEARCH_FIELDS}
      {...props}
    />
  )
}
