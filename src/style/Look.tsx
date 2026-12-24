import type { MagicMode, Style } from '../model/types'
import ArtifactView from '../magic/ArtifactView'
import GraphicStudy from './GraphicStudy'
import { ImageStudy } from './ImageChoices'
import { imageStudy, imageStyleLabel } from './imageStudies'
import { GRAPHIC_STYLES } from './presets'

const CHARTS = { line: 'Lines', bar: 'Bars', area: 'Area' }

export function lookName(mode: MagicMode, d: Style): string {
  if (mode === 'image') return imageStyleLabel(d)
  if (mode === 'graphics')
    return (
      d.customStyles?.graphics?.name ||
      GRAPHIC_STYLES.find((p) => p.direction === d.graphicDirection)?.name ||
      (d.graphicDirection.startsWith('Thin black lines') ? 'Folio' : 'Your own')
    )
  return d.customStyles?.data?.name || CHARTS[d.chartStyle]
}

/** A small picture of the story's current look for one kind of visual. */
export function LookFace({ mode, style }: { mode: MagicMode; style: Style }) {
  const study = mode === 'image' ? imageStudy(style) : undefined
  return (
    <span className="look-face" aria-hidden="true">
      {mode === 'image' ? (
        study?.preview ? (
          <img src={study.preview} alt="" />
        ) : (
          <ImageStudy kind={study?.id || 'folio'} />
        )
      ) : mode === 'graphics' ? (
        <GraphicStudy
          name={GRAPHIC_STYLES.find((p) => p.direction === style.graphicDirection)?.name || 'Folio'}
          stroke={1.6}
        />
      ) : (
        <ArtifactView
          compact
          style={{ ...style, strokeWidth: 6 }}
          output={{
            kind: 'chart',
            chartStyle: style.chartStyle,
            caption: '',
            xLabel: '',
            yLabel: '',
            points: [14, 30, 24, 48].map((value) => ({ label: '', value })),
          }}
        />
      )}
    </span>
  )
}

/** Shows what the next visual will look like, and opens Style right at that choice. */
export default function Look({
  mode,
  style,
  open,
}: {
  mode: MagicMode
  style: Style
  open: (category: string) => void
}) {
  return (
    <button
      className="look soft-pill"
      aria-label={`Look: ${lookName(mode, style)}`}
      title="Change the look"
      onClick={() => open(mode)}
    >
      <LookFace mode={mode} style={style} />
      {lookName(mode, style)}
    </button>
  )
}
