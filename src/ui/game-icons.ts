import { assetUrl } from '../assets'
import { mageIcon } from '../content/mage'

const illustratedSkills = new Set([
  'strike', 'wall', 'charge', 'ash-bastion', 'shot', 'barrage', 'mark', 'hunter-firmament',
  'reposition', 'tune-radio', 'open-floodgate',
])

const fieldArt: Readonly<Record<string, string>> = { 'cover-ally': 'hud-wall.webp' }

export function skillArt(id: string): string | undefined {
  if (illustratedSkills.has(id)) return assetUrl(`hud-${id}.webp`)
  return mageIcon(id) ?? (fieldArt[id] && assetUrl(fieldArt[id]))
}

export function hudIcon(id: 'bag' | 'formation' | 'curse' | 'forge' | 'map'): string {
  return `<img src="${assetUrl(`hud-${id}.webp`)}" width="48" height="48" alt="" aria-hidden="true">`
}
