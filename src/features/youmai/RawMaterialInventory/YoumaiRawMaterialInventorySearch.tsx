import type { YoumaiSearchFilters } from '@/services/youmaiSearchFields'
import { YOUMAI_RAW_MATERIAL_INVENTORY_SEARCH_FIELDS } from '@/services/youmaiSearchFields'
import YoumaiFieldSearch from '../YoumaiFieldSearch'

interface Props {
  onSearch: (params: YoumaiSearchFilters) => void
  onReset: () => void
  values?: YoumaiSearchFilters
}

export default function YoumaiRawMaterialInventorySearch(props: Props) {
  return (
    <YoumaiFieldSearch<YoumaiSearchFilters>
      fields={YOUMAI_RAW_MATERIAL_INVENTORY_SEARCH_FIELDS}
      {...props}
    />
  )
}
