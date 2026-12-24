import type { Style } from '../model/types'

const PATHS: Record<Style['chartStyle'], string> = {
  line: 'M2 13 7 7l4 3 7-8',
  bar: 'M4 14V8M8 14V3M12 14V6M16 14v-3',
  area: 'M2 14V11L7 6l4 3 7-6v11Z',
}

export default function ShapeIcon({ shape }: { shape: Style['chartStyle'] }) {
  return (
    <svg className="shape-icon" width="20" height="16" viewBox="0 0 20 16" aria-hidden="true">
      <path
        d={PATHS[shape]}
        fill={shape === 'area' ? 'currentColor' : 'none'}
        fillOpacity=".2"
        stroke="currentColor"
        strokeWidth={shape === 'bar' ? 2 : 1.2}
        strokeLinejoin="round"
      />
    </svg>
  )
}
