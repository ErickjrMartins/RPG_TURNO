import type { RelicId } from '../content/relics'
import type { CampaignOutcome } from './progression-engine'

export function campaignReport(rows: readonly { at: number; outcome: string }[]) {
  let playedMs = 0
  let earned = 0
  let spent = 0
  let treasuryLoss = 0
  let dailyLoss = 0
  let wins = 0
  let previous: number | undefined
  let focus: { item: RelicId; startedAt: number; activeMs: number; obtained: boolean } | undefined
  for (const { at, outcome } of rows) {
    const entry = JSON.parse(outcome) as CampaignOutcome
    if (!entry.activity && entry.kind !== 'create') continue
    const gap = previous === undefined ? 0 : at - previous
    const activeMs = gap >= 0 && gap <= 5 * 60_000 ? gap : 0
    playedMs += activeMs
    previous = at
    if (focus && !focus.obtained) {
      focus.activeMs += activeMs
      focus.obtained = entry.activity?.acquired.includes(focus.item) ?? false
    }
    if (entry.activity?.focus) focus = { item: entry.activity.focus, startedAt: at, activeMs: 0, obtained: false }
    const change = entry.activity?.creditDelta ?? 0
    earned += Math.max(0, change)
    spent += Math.max(0, -change)
    treasuryLoss += entry.capacityLoss ?? 0
    dailyLoss += entry.dailyLoss ?? 0
    if (entry.phase === 'victory') wins++
  }
  return { playedMs, earned, spent, treasuryLoss, dailyLoss, wins, focus }
}
