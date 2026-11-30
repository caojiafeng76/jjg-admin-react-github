import type { YoumaiSearchFilters } from '@/services/youmaiSearchFields'
import { YOUMAI_PRODUCT_DATA_SEARCH_FIELDS } from '@/services/youmaiSearchFields'
import YoumaiFieldSearch from '../YoumaiFieldSearch'

interface Props {
  onSearch: (params: YoumaiSearchFilters) => void
  onReset: () => void
  values?: YoumaiSearchFilters
}

export default function YoumaiProductDataSearch(props: Props) {
  return (
    <YoumaiFieldSearch<YoumaiSearchFilters>
      fields={YOUMAI_PRODUCT_DATA_SEARCH_FIELDS}
      {...props}
    />
  )
}
