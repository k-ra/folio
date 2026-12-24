import { DEF_STYLE } from '../model/constants'
import type { Style, StylePreset } from '../model/types'
import { GRADIENT_DEFAULTS } from './backgrounds'

export const GRAPHIC_STYLES = [
  {
    name: 'Folio',
    stroke: 1,
    direction: 'Precise fine-line diagrams, generous negative space, restrained labels and focus details.',
  },
  {
    name: 'Living field',
    stroke: 0.5,
    direction:
      'A field of organic particles with gentle spring motion, subtle depth, and connections revealed by pointer or keyboard focus. Pause motion and honor reduced motion.',
  },
  {
    name: 'Orbital',
    stroke: 1,
    direction:
      'Radial constellations of fine marks, layered orbital geometry, atmospheric color and a scrubber that reveals successive states. Hover and keyboard focus reveal details.',
  },
]

export const FOLIO_STYLE: Style = {
  ...DEF_STYLE,
  ink: '#111111',
  bg: '#fdfbf6',
  bodyFont: 'Instrument Sans',
  headerFont: 'Instrument Sans',
  strokeWidth: 1,
  chartStyle: 'line',
  imageStyle: 'linework',
  graphicDirection: 'Thin black lines, restrained labels, Instrument Sans. Generous negative space.',
}
/** Rooms, not tints: each has its own paper, its own title and its own way of drawing. */
export const PRESETS: StylePreset[] = [
  { id: 'folio', name: 'Folio', style: FOLIO_STYLE },
  {
    id: 'broadsheet',
    name: 'Broadsheet',
    style: {
      ...FOLIO_STYLE,
      bodyFont: 'Newsreader',
      headerFont: 'Archivo',
      title: 'heavy',
      size: 17,
      bg: '#ffffff',
      ink: '#0d0d0d',
      linkStyle: 'quiet',
      chartStyle: 'bar',
    },
  },
  {
    id: 'fieldnotes',
    name: 'Field notes',
    style: {
      ...FOLIO_STYLE,
      bodyFont: 'Newsreader',
      headerFont: 'Libre Caslon Text',
      title: 'italic',
      size: 17,
      bg: '#e6e8d6',
      ink: '#33422f',
      imageStyle: 'grain',
      chartStyle: 'area',
    },
  },
  {
    id: 'riso',
    name: 'Riso',
    style: {
      ...FOLIO_STYLE,
      bodyFont: 'Archivo',
      headerFont: 'Archivo',
      title: 'heavy',
      bg: '#ffe1d6',
      ink: '#b3240f',
      strokeWidth: 1.5,
      linkStyle: 'highlight',
      imageStyle: 'grain',
      chartStyle: 'area',
    },
  },
  {
    id: 'citron',
    name: 'Citron',
    style: {
      ...FOLIO_STYLE,
      bodyFont: 'Libre Caslon Text',
      headerFont: 'Libre Caslon Text',
      title: 'large',
      size: 15,
      bg: '#f4dc62',
      ink: '#33270a',
      chartStyle: 'line',
    },
  },
  {
    id: 'daybreak',
    name: 'Daybreak',
    style: {
      ...FOLIO_STYLE,
      bodyFont: 'Newsreader',
      headerFont: 'Newsreader',
      title: 'large',
      size: 17,
      bg: '#fbe6dc',
      ink: '#33304f',
      backdrop: 'gradient',
      backgroundFrom: '#ffd3bd',
      backgroundVia: '#f5dfe8',
      backgroundTo: '#b9d2ee',
      backgroundAngle: 170,
      backgroundMotion: false,
      imageStyle: 'natural',
      chartStyle: 'line',
    },
  },
  {
    id: 'blueprint',
    name: 'Blueprint',
    style: {
      ...FOLIO_STYLE,
      bodyFont: 'IBM Plex Mono',
      headerFont: 'IBM Plex Mono',
      size: 14,
      bg: '#2142a8',
      ink: '#eaf0ff',
      chartStyle: 'bar',
    },
  },
  {
    id: 'greenhouse',
    name: 'Greenhouse',
    style: {
      ...FOLIO_STYLE,
      bodyFont: 'Instrument Sans',
      headerFont: 'Newsreader',
      title: 'italic',
      bg: '#12392d',
      ink: '#dff0cf',
      imageStyle: 'natural',
      chartStyle: 'area',
    },
  },
  {
    id: 'afterhours',
    name: 'After hours',
    style: {
      ...FOLIO_STYLE,
      bodyFont: 'Newsreader',
      headerFont: 'Newsreader',
      title: 'large',
      size: 17,
      bg: '#1c1822',
      ink: '#f6e6d8',
      backdrop: 'gradient',
      backgroundFrom: '#16141d',
      backgroundVia: '#2c2138',
      backgroundTo: '#70383f',
      backgroundAngle: 175,
      backgroundMotion: false,
      linkStyle: 'quiet',
      imageStyle: 'grain',
      chartStyle: 'line',
    },
  },
  {
    id: 'porcelain',
    name: 'Porcelain',
    style: {
      ...FOLIO_STYLE,
      bodyFont: 'Newsreader',
      headerFont: 'Libre Caslon Text',
      title: 'large',
      size: 17,
      bg: '#eef3f7',
      ink: '#1f3f77',
      chartStyle: 'line',
    },
  },
  {
    id: 'persimmon',
    name: 'Persimmon',
    style: {
      ...FOLIO_STYLE,
      bodyFont: 'Archivo',
      headerFont: 'Archivo',
      title: 'heavy',
      bg: '#bf3a12',
      ink: '#fff1e2',
      strokeWidth: 1.5,
      linkStyle: 'highlight',
      imageStyle: 'grain',
      chartStyle: 'bar',
    },
  },
  {
    id: 'lilac',
    name: 'Lilac',
    style: {
      ...FOLIO_STYLE,
      bodyFont: 'Newsreader',
      headerFont: 'Newsreader',
      title: 'italic',
      size: 17,
      bg: '#ddd3ec',
      ink: '#3d2559',
      imageStyle: 'natural',
      chartStyle: 'area',
    },
  },
  {
    id: 'matcha',
    name: 'Matcha',
    style: { ...FOLIO_STYLE, bg: '#c9d79a', ink: '#25310f', linkStyle: 'quiet', chartStyle: 'bar' },
  },
  {
    id: 'graphite',
    name: 'Graphite',
    style: { ...FOLIO_STYLE, bg: '#2b2d30', ink: '#e9e7e1', linkStyle: 'quiet', chartStyle: 'line' },
  },
  {
    id: 'oxblood',
    name: 'Oxblood',
    style: {
      ...FOLIO_STYLE,
      bodyFont: 'Newsreader',
      headerFont: 'Libre Caslon Text',
      title: 'italic',
      size: 17,
      bg: '#4a1219',
      ink: '#f5d9cf',
      imageStyle: 'grain',
      chartStyle: 'area',
    },
  },
  {
    id: 'seaglass',
    name: 'Seaglass',
    style: {
      ...FOLIO_STYLE,
      bodyFont: 'Instrument Sans',
      headerFont: 'Newsreader',
      title: 'large',
      bg: '#c4e0da',
      ink: '#0f4043',
      imageStyle: 'natural',
      chartStyle: 'line',
    },
  },
]
export const sameStyle = (a: Style, b: Style) =>
  Object.keys({ ...a, ...b }).every((k) => a[k as keyof Style] === b[k as keyof Style])

/** Dormant background controls and generation directions are configuration, not a visible theme. */
function appearance(style: Style): Style {
  const {
    backgroundFrom,
    backgroundVia,
    backgroundTo,
    backgroundAngle,
    backgroundMotion,
    backgroundCode,
    backgroundPrompt: _prompt,
    customStyles: _custom,
    dataDirection: _dataDirection,
    imageBackground: _imageBackground,
    ...rest
  } = style
  return {
    ...rest,
    imageModel: 'default',
    ...(style.backdrop === 'gradient'
      ? {
          backgroundFrom: backgroundFrom || GRADIENT_DEFAULTS.backgroundFrom,
          backgroundVia: backgroundVia || GRADIENT_DEFAULTS.backgroundVia,
          backgroundTo: backgroundTo || GRADIENT_DEFAULTS.backgroundTo,
          backgroundAngle: backgroundAngle ?? GRADIENT_DEFAULTS.backgroundAngle,
          backgroundMotion: backgroundMotion ?? false,
        }
      : {}),
    ...(style.backdrop === 'custom' ? { backgroundCode: backgroundCode || '' } : {}),
  }
}

export const sameAppearance = (a: Style, b: Style) => sameStyle(appearance(a), appearance(b))
