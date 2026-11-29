import type { ToolingSearchFilters } from '@/services/toolingSearchFields'
import { TOOLING_DATA_SEARCH_FIELDS } from '@/services/toolingSearchFields'
import ToolingFieldSearch from '../ToolingFieldSearch'

interface Props {
  onSearch: (params: ToolingSearchFilters) => void
  onReset: () => void
  values?: ToolingSearchFilters
}

export default function ToolingDataSearch(props: Props) {
  return (
    <ToolingFieldSearch<ToolingSearchFilters>
      fields={TOOLING_DATA_SEARCH_FIELDS}
      {...props}
    />
  )
}
