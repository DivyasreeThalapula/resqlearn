import { Select } from '../../../components/ui/Select'
import { TextField } from '../../../components/ui/TextField'
import { LanguageSelect } from '../../../i18n/LanguageSelect'
import { CATEGORIES, DIFFICULTIES } from '../constants'

const CATEGORY_OPTIONS = [{ value: '', label: 'All categories' }, ...CATEGORIES.map((c) => ({ value: c.value, label: c.label }))]
const DIFFICULTY_OPTIONS = [{ value: '', label: 'All levels' }, ...DIFFICULTIES]

/** Search + category + difficulty. `filters` = { search, category, difficulty }; `onChange(key, value)`. */
export function ModuleFilters({ filters, onChange, children }) {
  return (
    <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
      <div className="min-w-[min(100%,16rem)] flex-[999_1_16rem]">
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
        className="w-full flex-[1_1_10rem] sm:w-auto"
        options={CATEGORY_OPTIONS}
        value={filters.category}
        onChange={(event) => onChange('category', event.target.value)}
      />
      <Select
        label="Difficulty"
        className="w-full flex-[1_1_9rem] sm:w-auto"
        options={DIFFICULTY_OPTIONS}
        value={filters.difficulty}
        onChange={(event) => onChange('difficulty', event.target.value)}
      />
      <LanguageSelect
        allowAll
        className="w-full flex-[1_1_9rem] sm:w-auto"
        value={filters.language ?? ''}
        onChange={(event) => onChange('language', event.target.value)}
      />
      {children}
    </div>
  )
}
