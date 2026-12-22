import { useContext, useState } from 'react'
import { embedUrlFor, parseVideoUrl } from '../media'
import { AuthContext } from '../../auth/context/AuthContext'
import { useOffline } from '../../offline/useOffline'
import { useI18n } from '../../../i18n/useI18n'

/** Lesson text is plain text: shown as paragraphs, never interpreted as HTML. */
function LessonText({ text }) {
  const paragraphs = text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean)
  return (
    <div className="space-y-4 text-base leading-relaxed text-slate-800">
      {paragraphs.map((paragraph, index) => (
        <p key={index} className="whitespace-pre-line">
          {paragraph}
        </p>
      ))}
    </div>
  )
}

function LessonImage({ url, alt }) {
  const [failed, setFailed] = useState(false)
  if (failed) {
    return <p className="rounded-lg bg-slate-100 p-4 text-sm text-slate-600">The image for this lesson couldn't be loaded.</p>
  }
  return (
    <img
      src={url}
      alt={alt}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="max-h-[28rem] w-full rounded-xl border border-slate-200 object-contain"
    />
  )
}

function LessonVideo({ url, title }) {
  const video = parseVideoUrl(url)
  if (!video) return <p className="rounded-lg bg-slate-100 p-4 text-sm text-slate-600">This video link isn't supported.</p>

  if (video.provider === 'file') {
    return (
      <video controls preload="metadata" className="w-full rounded-xl bg-black" src={video.url}>
        Your browser can't play this video.
      </video>
    )
  }
  return (
    <div className="aspect-video overflow-hidden rounded-xl bg-black">
      <iframe
        src={embedUrlFor(video)}
        title={title}
        className="h-full w-full"
        allow="encrypted-media; picture-in-picture; fullscreen"
        allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin"
        sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"
      />
    </div>
  )
}

/**
 * Data saver (issue #15): videos and images wait until the learner taps to
 * load them. Offline, they can't load at all, so a short note replaces them.
 */
function DeferredMedia({ kind, deferred, offline, children }) {
  const { t } = useI18n()
  const [requested, setRequested] = useState(false)
  if (!deferred || requested) return children
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-sm text-slate-600">
      <p>{kind === 'video' ? t('dataSaver.videoHidden') : t('dataSaver.imageHidden')}</p>
      {!offline && (
        <button type="button" onClick={() => setRequested(true)} className="min-h-11 rounded-lg border border-slate-300 bg-white px-4 font-semibold text-slate-800 hover:bg-slate-100">
          {kind === 'video' ? t('dataSaver.loadVideo') : t('dataSaver.loadImage')}
        </button>
      )}
    </div>
  )
}

export function LessonContent({ lesson }) {
  // Read directly: previews are also rendered without a signed-in user.
  const user = useContext(AuthContext)?.user
  const { online } = useOffline()
  const deferMedia = Boolean(user?.preferences?.dataSaver) || !online
  return (
    <div className="space-y-6">
      {lesson.videoUrl && (
        <DeferredMedia kind="video" deferred={deferMedia} offline={!online}>
          <LessonVideo url={lesson.videoUrl} title={lesson.title} />
        </DeferredMedia>
      )}
      {lesson.imageUrl && (
        <DeferredMedia kind="image" deferred={deferMedia} offline={!online}>
          <LessonImage url={lesson.imageUrl} alt={lesson.title} />
        </DeferredMedia>
      )}
      {lesson.content && <LessonText text={lesson.content} />}
    </div>
  )
}
