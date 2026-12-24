import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Segmented } from '../data/DataPanel'
import './ground.css'

const GROUNDS = [
  { id: 'shade', name: 'Shade' },
  { id: 'gradient', name: 'Gradient' },
  { id: 'lifted', name: 'Lifted' },
  { id: 'ink', name: 'Ink' },
] as const
type GroundId = (typeof GROUNDS)[number]['id']

const GROUND: GroundId = 'lifted'
const comparing = typeof location !== 'undefined' && new URLSearchParams(location.search).has('menus')

/** What tells a menu from the page. `?menus` shows the candidates side by side, one press apart. */
export default function Ground() {
  const [ground, setGround] = useState<GroundId>(GROUND)
  useEffect(() => {
    document.documentElement.dataset.ground = ground
  }, [ground])
  if (!comparing) return null
  return createPortal(
    <div className="ground-switch">
      <Segmented label="Menu ground" value={ground} options={[...GROUNDS]} choose={setGround} />
    </div>,
    document.body,
  )
}
