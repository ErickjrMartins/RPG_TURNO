import type { RelicId } from '../content/relics'
import type { CampaignOutcome } from './progression-engine'

interface OpeningReport {
  firstTurnMs?: number
  stationMs?: number
  equippedMs?: number
  gateMs?: number
  gateDefeats: number
}

export function campaignReport(rows: readonly { at: number; outcome: string }[]) {
  let playedMs = 0
  let earned = 0
  let spent = 0
  let treasuryLoss = 0
  let dailyLoss = 0
  let wins = 0
  let opening: OpeningReport | undefined
  let previous: number | undefined
  let focus: { item: RelicId; startedAt: number; activeMs: number; obtained: boolean } | undefined
  for (const { at, outcome } of rows) {
    const entry = JSON.parse(outcome) as CampaignOutcome
    if (!entry.activity && entry.kind !== 'create') continue
    const gap = previous === undefined ? 0 : at - previous
    const activeMs = gap >= 0 && gap <= 5 * 60_000 ? gap : 0
    playedMs += activeMs
    previous = at
    if (entry.kind === 'create') opening = { gateDefeats: 0 }
    if (opening) {
      const encounter = entry.encounter ?? entry.finalBattle?.attempt.encounter
      if (entry.kind === 'turn' && encounter === 'ruins') {
        if (entry.encounter === 'ruins') opening.firstTurnMs ??= playedMs
        if (entry.phase === 'victory') opening.stationMs ??= playedMs
      }
      if (entry.starterEquipped) opening.equippedMs ??= playedMs
      if (encounter === 'gate' && opening.gateMs === undefined) {
        if (entry.kind === 'turn' && entry.phase === 'defeat') opening.gateDefeats++
        if (entry.phase === 'victory') opening.gateMs = playedMs
      }
    }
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
  return { playedMs, earned, spent, treasuryLoss, dailyLoss, wins, focus, ...(opening ? { opening } : {}) }
}
