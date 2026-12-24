import type { ArtifactOutput, Attachment, BlockSize, MagicLayout, MagicMode, Style } from '../model/types.js'

/** Shared wire contract; no browser or provider implementation dependencies. */
export interface GenerateRequest {
  mode: MagicMode
  layout?: MagicLayout
  size?: BlockSize
  instruction: string
  originalPrompt: string
  attachments: Attachment[]
  previous?: ArtifactOutput
  history: string[]
  style: Style
  imageBackground?: 'opaque' | 'transparent'
}
