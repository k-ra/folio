import { useLayoutEffect, useRef, useState } from 'react'
import type { ArtifactOutput, Style } from '../model/types'
import Chart from './Chart'
import instrumentSans from '@fontsource/instrument-sans/files/instrument-sans-latin-400-normal.woff2?inline'

const FRAME = 330
const TALLEST = 720
// The page asks nothing of the frame but one number: how tall its content turned out.
const REPORT_HEIGHT =
  "addEventListener('load',()=>{const say=()=>parent.postMessage({folioHeight:document.documentElement.scrollHeight},'*');say();document.fonts&&document.fonts.ready.then(say);setTimeout(say,400)})"

export function sandboxDocument(html: string) {
  // The iframe has an opaque origin. Generated scripts cannot reach the editor or the network.
  return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'"><meta name="viewport" content="width=device-width,initial-scale=1"><style>@font-face{font-family:'Instrument Sans';src:url('${instrumentSans}') format('woff2');font-weight:400}html{scrollbar-width:thin}body{font-family:'Instrument Sans',sans-serif}</style><script>${REPORT_HEIGHT}</script></head><body>${html}</body></html>`
}

export default function ArtifactView({
  output,
  style,
  compact = false,
  fullBleed = false,
}: {
  output: ArtifactOutput
  style: Style
  compact?: boolean
  fullBleed?: boolean
}) {
  if (output.kind === 'image')
    return (
      <img
        className={`artifact-image image-${style.imageStyle}`}
        src={output.src}
        alt={output.caption}
        style={{ maxHeight: compact ? 120 : fullBleed ? undefined : 440 }}
      />
    )
  if (output.kind === 'html')
    return (
      <Frame
        html={output.html}
        title={output.caption || 'Interactive artifact'}
        height={compact ? 160 : fullBleed ? 'clamp(330px, 56.25cqw, 720px)' : undefined}
      />
    )
  return <Chart output={output} style={style} compact={compact} />
}

/** In the writing column a frame grows to fit what was made, so nobody scrolls inside a scroll. */
function Frame({ html, title, height }: { html: string; title: string; height?: number | string }) {
  const frame = useRef<HTMLIFrameElement>(null)
  const [tall, setTall] = useState(FRAME)
  // Listening starts before the frame can load, or its only answer could be missed.
  useLayoutEffect(() => {
    setTall(FRAME)
    if (height !== undefined) return
    const hear = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow) return
      const said = Number((e.data as { folioHeight?: unknown } | null)?.folioHeight)
      if (said > 0) setTall(Math.max(FRAME, Math.min(TALLEST, Math.ceil(said))))
    }
    window.addEventListener('message', hear)
    return () => window.removeEventListener('message', hear)
  }, [html, height])
  return (
    <iframe
      ref={frame}
      className="artifact-frame"
      title={title}
      sandbox="allow-scripts"
      referrerPolicy="no-referrer"
      srcDoc={sandboxDocument(html)}
      style={{ height: height ?? tall }}
    />
  )
}
