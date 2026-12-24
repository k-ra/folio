import type { CSSProperties } from 'react'
import { FONTS } from './constants.js'
import type { Style } from './types.js'

export const TITLES = [
  { id: 'plain', name: 'Plain' },
  { id: 'large', name: 'Large' },
  { id: 'italic', name: 'Italic' },
  { id: 'heavy', name: 'Heavy' },
] as const

/** How a story's title is set. Stories saved before this existed have none, and stay plain. */
export function titleLook(style: Style): CSSProperties {
  const face = { fontFamily: FONTS[style.headerFont] }
  switch (style.title) {
    case 'large':
      return {
        ...face,
        fontSize: 'clamp(38px, 10.5vw, 54px)',
        lineHeight: 1.04,
        letterSpacing: '-.032em',
        fontWeight: 400,
      }
    case 'italic':
      return {
        ...face,
        fontSize: 'clamp(36px, 9.6vw, 48px)',
        lineHeight: 1.08,
        letterSpacing: '-.02em',
        fontWeight: 400,
        fontStyle: 'italic',
      }
    case 'heavy':
      return {
        ...face,
        fontSize: 'clamp(36px, 9.6vw, 50px)',
        lineHeight: 1,
        letterSpacing: '-.035em',
        fontWeight: 700,
      }
    default:
      return { ...face, fontSize: 32, lineHeight: 1.15, letterSpacing: '-.4px', fontWeight: 400 }
  }
}
