import { useState } from 'react'
import { useDebouncedValue } from '../../hooks/useDebouncedValue'

/** Search/category/difficulty state shared by the catalog and the management list. */
export function useModuleFilters(extra = {}) {
  const [filters, setFilters] = useState({ search: '', category: '', difficulty: '', language: '', ...extra })
  const [page, setPage] = useState(1)
  const search = useDebouncedValue(filters.search.trim())

  const setFilter = (key, value) => {
    setFilters((current) => ({ ...current, [key]: value }))
    setPage(1)
  }

  const query = { ...filters, search }
  const isFiltered = Boolean(search || filters.category || filters.difficulty || filters.language)
  return { filters, setFilter, query, page, setPage, isFiltered }
}
