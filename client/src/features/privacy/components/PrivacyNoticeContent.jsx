import {
  PRIVACY_NOTICE_SECTIONS,
  PRIVACY_NOTICE_STATUS,
  PRIVACY_NOTICE_UPDATED,
  PRIVACY_NOTICE_VERSION,
} from '../privacyNotice'

export function PrivacyNoticeContent() {
  return (
    <article className="space-y-6 text-sm leading-6 text-slate-700">
      <p className="text-xs text-slate-500">
        Version {PRIVACY_NOTICE_VERSION} · Last updated {PRIVACY_NOTICE_UPDATED}
      </p>
      {PRIVACY_NOTICE_STATUS === 'draft' && (
        <p role="note" className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-amber-900">
          <strong>Draft.</strong> This notice has not yet been reviewed by a privacy adviser. Parts marked “to be
          confirmed” are still being decided.
        </p>
      )}
      {PRIVACY_NOTICE_SECTIONS.map((section) => (
        <section key={section.title} className="space-y-2">
          <h2 className="text-base font-semibold text-slate-900">{section.title}</h2>
          {section.items && (
            <ul className="list-disc space-y-1 pl-5">
              {section.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          )}
          {section.paragraphs?.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </section>
      ))}
    </article>
  )
}
