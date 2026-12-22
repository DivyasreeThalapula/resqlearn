/*
 * Small, original illustrations drawn from the design palette (Tailwind
 * fill/stroke classes, so they always match the theme). Decorative: they are
 * hidden from screen readers.
 */

function Learning() {
  return (
    <svg viewBox="0 0 320 200" className="h-full w-full">
      <circle cx="165" cy="112" r="92" className="fill-brand-50" />
      <circle cx="252" cy="52" r="20" className="fill-alert-100" />
      <circle cx="252" cy="52" r="13" className="fill-alert-300" />
      <g className="fill-white">
        <ellipse cx="78" cy="56" rx="24" ry="11" />
        <ellipse cx="96" cy="50" rx="16" ry="12" />
        <ellipse cx="212" cy="86" rx="16" ry="7" />
      </g>
      <path d="M8 172c40-34 92-38 150-14s104 18 154-6v42H8z" className="fill-brand-200" />
      <path d="M0 184c58-22 120-20 184 0s100 14 136 2v14H0z" className="fill-brand-300" />
      {/* school */}
      <rect x="120" y="100" width="80" height="64" rx="5" className="fill-white stroke-slate-300" strokeWidth="2" />
      <path d="M112 106 160 74l48 32z" className="fill-alert-300" />
      <path d="M160 74V50" className="stroke-slate-500" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M161 50h18l-5 6 5 6h-18z" className="fill-brand-500" />
      <rect x="130" y="116" width="15" height="13" rx="2.5" className="fill-sky-200" />
      <rect x="175" y="116" width="15" height="13" rx="2.5" className="fill-sky-200" />
      <rect x="151" y="134" width="18" height="30" rx="3" className="fill-sky-300" />
      <circle cx="165" cy="150" r="1.6" className="fill-white" />
      {/* book */}
      <path d="M40 150c10-6 22-6 32 0v22c-10-6-22-6-32 0z" className="fill-white stroke-slate-300" strokeWidth="2" strokeLinejoin="round" />
      <path d="M72 150c10-6 22-6 32 0v22c-10-6-22-6-32 0z" className="fill-white stroke-slate-300" strokeWidth="2" strokeLinejoin="round" />
      <path d="M47 156h17M47 162h13M79 156h17M79 162h13" className="stroke-brand-300" strokeWidth="2" strokeLinecap="round" />
      {/* shield */}
      <path d="M248 112 228 120v14c0 12 9 22 20 26 11-4 20-14 20-26v-14z" className="fill-brand-600" />
      <path d="m239 135 6 6 12-13" className="stroke-white" strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      {/* sparkles */}
      <path d="M214 132l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" className="fill-alert-400" />
      <path d="M100 98l1.5 3.5 3.5 1.5-3.5 1.5-1.5 3.5-1.5-3.5-3.5-1.5 3.5-1.5z" className="fill-sky-400" />
      <circle cx="282" cy="120" r="3" className="fill-alert-300" />
      <circle cx="40" cy="110" r="3" className="fill-brand-300" />
    </svg>
  )
}

function Empty() {
  return (
    <svg viewBox="0 0 160 120" className="h-full w-full">
      <circle cx="80" cy="62" r="50" className="fill-slate-100" />
      <rect x="54" y="30" width="52" height="66" rx="8" className="fill-white stroke-slate-300" strokeWidth="2" />
      <rect x="67" y="23" width="26" height="13" rx="5" className="fill-brand-200" />
      <path d="M65 50h30M65 61h24M65 72h28" className="stroke-slate-200" strokeWidth="4.5" strokeLinecap="round" />
      <circle cx="108" cy="82" r="14" className="fill-sky-50 stroke-sky-400" strokeWidth="4" />
      <path d="m118 92 12 12" className="stroke-sky-400" strokeWidth="5" strokeLinecap="round" />
      <path d="M36 40l1.5 3.5 3.5 1.5-3.5 1.5-1.5 3.5-1.5-3.5-3.5-1.5 3.5-1.5z" className="fill-alert-400" />
      <circle cx="126" cy="36" r="3" className="fill-brand-300" />
    </svg>
  )
}

function Celebrate() {
  return (
    <svg viewBox="0 0 200 140" className="h-full w-full">
      <circle cx="100" cy="72" r="58" className="fill-alert-50" />
      <g strokeLinecap="round" strokeWidth="5">
        <path d="M30 34l8 6" className="stroke-brand-300" />
        <path d="M168 28l-7 8" className="stroke-sky-300" />
        <path d="M24 96l9-3" className="stroke-alert-300" />
        <path d="M176 92l-9-2" className="stroke-brand-300" />
        <path d="M52 16l3 9" className="stroke-red-300" />
        <path d="M148 120l-4-8" className="stroke-sky-300" />
      </g>
      <path d="M74 42h52v24a26 26 0 0 1-52 0z" className="fill-alert-300" />
      <path d="M74 50H63a11 11 0 0 0 13 16M126 50h11a11 11 0 0 1-13 16" className="stroke-alert-400" strokeWidth="6" fill="none" strokeLinecap="round" />
      <rect x="94" y="91" width="12" height="15" className="fill-alert-400" />
      <rect x="76" y="105" width="48" height="12" rx="4" className="fill-brand-600" />
      <path d="M100 52l3.2 6.5 7.1 1-5.2 5 1.3 7.1-6.4-3.4-6.4 3.4 1.3-7.1-5.2-5 7.1-1z" className="fill-white" />
    </svg>
  )
}

function Offline() {
  return (
    <svg viewBox="0 0 160 120" className="h-full w-full">
      <circle cx="80" cy="62" r="50" className="fill-sky-50" />
      <path d="M50 84h62a18 18 0 0 0 0-36 26 26 0 0 0-50-2 19 19 0 0 0-12 38z" className="fill-white stroke-sky-300" strokeWidth="3" strokeLinejoin="round" />
      <path d="m56 30 50 66" className="stroke-slate-400" strokeWidth="5" strokeLinecap="round" />
      <circle cx="124" cy="30" r="4" className="fill-alert-300" />
    </svg>
  )
}

function Compass() {
  return (
    <svg viewBox="0 0 160 120" className="h-full w-full">
      <circle cx="80" cy="60" r="50" className="fill-brand-50" />
      <circle cx="80" cy="60" r="34" className="fill-white stroke-brand-300" strokeWidth="6" />
      <path d="M80 34 89 60H71z" className="fill-red-400" />
      <path d="M80 86 71 60h18z" className="fill-slate-300" />
      <circle cx="80" cy="60" r="4.5" className="fill-slate-700" />
      <path d="M128 26l1.5 3.5 3.5 1.5-3.5 1.5-1.5 3.5-1.5-3.5-3.5-1.5 3.5-1.5z" className="fill-alert-400" />
      <circle cx="30" cy="90" r="3" className="fill-sky-300" />
    </svg>
  )
}

const SCENES = { learning: Learning, empty: Empty, celebrate: Celebrate, offline: Offline, compass: Compass }

export function Illustration({ name, className = 'size-32' }) {
  const Scene = SCENES[name] ?? Empty
  return (
    <div className={className} aria-hidden="true">
      <Scene />
    </div>
  )
}
