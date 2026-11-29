import type { Presentation } from '../content/classes'
import type { AttackPose } from './attack-playback'

export const mageCasts = ['spark', 'rain'] as const
type MageCast = typeof mageCasts[number]

export const mageCastFrame = { frameWidth: 512, frameHeight: 336 }
export const mageCastTexture = (spell: MageCast, form: Presentation) => `mage-${spell}-${form}`

const anchor = 226 / mageCastFrame.frameWidth
const poseTimes = {
  spark: [65, 105, 145, 185, 225, 270, 320, 375, 428, 480, 534, 605],
  rain: [70, 105, 146, 180, 215, 252, 300, 355, 419, 481, 543, 605],
}
const returnToIdle = { spark: 817, rain: 876 }

export function mageCastPoses(spell: MageCast, form: Presentation): AttackPose[] {
  const texture = mageCastTexture(spell, form)
  const poses: AttackPose[] = [[0], ...poseTimes[spell].map((time, frame): AttackPose => [time, texture, frame, anchor])]
  poses.push([returnToIdle[spell]])
  return poses
}
