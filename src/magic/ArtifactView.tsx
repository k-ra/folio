import type { ArtifactOutput, Style } from '../model/types'
import Chart from './Chart'
import instrumentSans from '@fontsource/instrument-sans/files/instrument-sans-latin-400-normal.woff2?inline'

export function sandboxDocument(html: string) {
  // The iframe has an opaque origin. Generated scripts cannot reach the editor or the network.
  return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'"><meta name="viewport" content="width=device-width,initial-scale=1"><style>@font-face{font-family:'Instrument Sans';src:url('${instrumentSans}') format('woff2');font-weight:400}body{font-family:'Instrument Sans',sans-serif}</style></head><body>${html}</body></html>`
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
      <iframe
        className="artifact-frame"
        title={output.caption || 'Interactive artifact'}
        sandbox="allow-scripts"
        referrerPolicy="no-referrer"
        srcDoc={sandboxDocument(output.html)}
        style={{ height: compact ? 160 : fullBleed ? 'clamp(330px, 56.25cqw, 720px)' : 330 }}
      />
    )
  return <Chart output={output} style={style} compact={compact} />
}
