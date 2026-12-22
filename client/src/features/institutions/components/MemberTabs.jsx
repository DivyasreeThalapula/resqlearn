import { useState } from 'react'
import { MEMBER_KINDS } from '../constants'
import { MemberManager } from './MemberManager'

/** Tabs that switch between member lists, e.g. ['teachers', 'students']. */
export function MemberTabs({ institutionId, kinds, canAdd, onChanged }) {
  const [active, setActive] = useState(kinds[0])

  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
      <div role="tablist" aria-label="People" className="mb-6 flex gap-1 border-b border-slate-200">
        {kinds.map((kind) => (
          <button
            key={kind}
            type="button"
            role="tab"
            aria-selected={active === kind}
            onClick={() => setActive(kind)}
            className={`-mb-px border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors ${
              active === kind
                ? 'border-brand-600 text-brand-700'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            {MEMBER_KINDS[kind].title}
          </button>
        ))}
      </div>
      {/* `key` gives each tab its own fresh search, filter and page state. */}
      <MemberManager key={active} institutionId={institutionId} kind={active} canAdd={canAdd} onChanged={onChanged} />
    </section>
  )
}
