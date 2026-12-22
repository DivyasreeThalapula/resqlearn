import { NavLink } from 'react-router-dom'
import { Icon } from '../ui/Icon'

/** The grouped navigation links, shared by the sidebar and the mobile menu. */
export function NavList({ groups, onNavigate }) {
  return (
    <div className="space-y-6">
      {groups.map((group) => (
        <div key={group.id}>
          <p className="px-3 text-[0.7rem] font-extrabold tracking-[0.14em] text-slate-500 uppercase">{group.label}</p>
          <ul className="mt-2 space-y-1">
            {group.items.map(({ to, label, icon }) => (
              <li key={to}>
                <NavLink
                  to={to}
                  end={to === '/dashboard'}
                  onClick={onNavigate}
                  className={({ isActive }) =>
                    `group flex min-h-11 items-center gap-3 rounded-xl px-3 text-[0.95rem] font-bold transition-colors ${
                      isActive
                        ? 'bg-brand-600 text-white shadow-sm'
                        : 'text-slate-700 hover:bg-brand-50 hover:text-brand-800'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      {icon && (
                        <Icon
                          name={icon}
                          className={`size-5 ${isActive ? 'text-white' : 'text-slate-500 group-hover:text-brand-700'}`}
                        />
                      )}
                      <span className="truncate">{label}</span>
                    </>
                  )}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  )
}
