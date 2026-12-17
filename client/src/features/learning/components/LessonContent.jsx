import { useState } from 'react'
import { embedUrlFor, parseVideoUrl } from '../media'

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

export function LessonContent({ lesson }) {
  return (
    <div className="space-y-6">
      {lesson.videoUrl && <LessonVideo url={lesson.videoUrl} title={lesson.title} />}
      {lesson.imageUrl && <LessonImage url={lesson.imageUrl} alt={lesson.title} />}
      {lesson.content && <LessonText text={lesson.content} />}
    </div>
  )
}
