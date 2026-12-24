import type { ArtifactOutput, BlockSize, Style } from '../model/types'
import Chart from './Chart'
import Frame from './Frame'

export default function ArtifactView({
  output,
  style,
  compact = false,
  fullBleed = false,
  size,
}: {
  output: ArtifactOutput
  style: Style
  compact?: boolean
  fullBleed?: boolean
  size?: BlockSize
}) {
  if (output.kind === 'image')
    return (
      <img
        className={`artifact-image image-${style.imageStyle}`}
        src={output.src}
        alt={output.caption}
        style={{
          height: size?.height,
          maxHeight: compact ? 120 : fullBleed || size ? undefined : 440,
        }}
      />
    )
  if (output.kind === 'html')
    return (
      <Frame
        html={output.html}
        title={output.caption || 'Interactive artifact'}
        height={compact ? 160 : size?.height}
        start={fullBleed ? 'clamp(330px, 56.25cqw, 720px)' : undefined}
      />
    )
  return <Chart output={output} style={style} compact={compact} height={compact ? undefined : size?.height} />
}
