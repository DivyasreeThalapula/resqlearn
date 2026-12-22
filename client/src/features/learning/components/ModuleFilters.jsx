import { Select } from '../../../components/ui/Select'
import { TextField } from '../../../components/ui/TextField'
import { LanguageSelect } from '../../../i18n/LanguageSelect'
import { CATEGORIES, DIFFICULTIES } from '../constants'

const CATEGORY_OPTIONS = [{ value: '', label: 'All categories' }, ...CATEGORIES.map((c) => ({ value: c.value, label: `${c.icon} ${c.label}` }))]
const DIFFICULTY_OPTIONS = [{ value: '', label: 'All levels' }, ...DIFFICULTIES]

/** Search + category + difficulty. `filters` = { search, category, difficulty }; `onChange(key, value)`. */
export function ModuleFilters({ filters, onChange, children }) {
  return (
    <div className="flex flex-col gap-3 md:flex-row md:items-end">
      <div className="flex-1">
        <TextField
          label="Search modules"
          type="search"
          placeholder="Title or description"
          value={filters.search}
          onChange={(event) => onChange('search', event.target.value)}
        />
      </div>
      <Select
        label="Category"
        className="md:w-52"
        options={CATEGORY_OPTIONS}
        value={filters.category}
        onChange={(event) => onChange('category', event.target.value)}
      />
      <Select
        label="Difficulty"
        className="md:w-40"
        options={DIFFICULTY_OPTIONS}
        value={filters.difficulty}
        onChange={(event) => onChange('difficulty', event.target.value)}
      />
      <LanguageSelect
        allowAll
        className="md:w-40"
        value={filters.language ?? ''}
        onChange={(event) => onChange('language', event.target.value)}
      />
      {children}
    </div>
  )
}
