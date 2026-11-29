import type { ToolingSearchFilters } from '@/services/toolingSearchFields'
import { TOOLING_INVENTORY_SEARCH_FIELDS } from '@/services/toolingSearchFields'
import ToolingFieldSearch from '../ToolingFieldSearch'

interface Props {
  onSearch: (params: ToolingSearchFilters) => void
  onReset: () => void
  values?: ToolingSearchFilters
}

export default function ToolingInventorySearch(props: Props) {
  return (
    <ToolingFieldSearch<ToolingSearchFilters>
      fields={TOOLING_INVENTORY_SEARCH_FIELDS}
      {...props}
    />
  )
}
