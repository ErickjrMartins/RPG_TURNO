import type { CoopReward } from './coop-reward'

type SqlValue = string | number

interface Statement {
  bind(...parameters: SqlValue[]): Statement
  first<T>(): Promise<T | null>
  all<T>(): Promise<{ results: T[] }>
}

export interface ProgressionDatabase {
  prepare(query: string): Statement
  batch(statements: Statement[]): Promise<{ meta: { changes: number } }[]>
}

export interface StoredCampaign { revision: number; state: string }
export interface StoredReceipt { revision: number; fingerprint: string; outcome: string }

export function readCampaign(db: ProgressionDatabase, player: string) {
  return db.prepare('SELECT revision, state FROM online_campaigns WHERE player_id = ?').bind(player).first<StoredCampaign>()
}

export function readReceipt(db: ProgressionDatabase, player: string, requestId: string) {
  return db.prepare('SELECT revision, fingerprint, outcome FROM online_command_receipts WHERE player_id = ? AND request_id = ?')
    .bind(player, requestId).first<StoredReceipt>()
}

const coopQuery = 'SELECT run_id AS run, mission, difficulty, earned_at AS earnedAt FROM coop_reward_entitlements'

export function readCoopReward(db: ProgressionDatabase, player: string, run: string) {
  return db.prepare(`${coopQuery} WHERE player_id = ? AND run_id = ?`).bind(player, run).first<CoopReward>()
}

export async function pendingCoopRewards(db: ProgressionDatabase, player: string) {
  const { results } = await db.prepare(`${coopQuery} AS win
    WHERE player_id = ? AND NOT EXISTS (SELECT 1 FROM online_command_receipts AS receipt
      WHERE receipt.player_id = win.player_id AND receipt.request_id = 'coop-' || win.run_id)
    ORDER BY earned_at DESC LIMIT 100`).bind(player).all<CoopReward>()
  return results
}

export async function readCampaignActivity(db: ProgressionDatabase, player: string, since: number) {
  const { results } = await db.prepare(`SELECT created_at AS at, outcome FROM online_command_receipts
    WHERE player_id = ? AND created_at >= ? ORDER BY revision DESC LIMIT 5000`).bind(player, since)
    .all<{ at: number; outcome: string }>()
  return results.reverse()
}

interface ProgressionWrite extends StoredReceipt {
  player: string
  requestId: string
  expected: number
  state: string
  now: number
}

export async function writeProgression(db: ProgressionDatabase, write: ProgressionWrite): Promise<boolean> {
  const { player, requestId, fingerprint, revision, outcome, expected, state, now } = write
  const [receipt, campaign] = await db.batch([
    db.prepare(`INSERT INTO online_command_receipts (player_id, request_id, fingerprint, revision, outcome, created_at)
      SELECT ?, ?, ?, ?, ?, ?
      WHERE COALESCE((SELECT revision FROM online_campaigns WHERE player_id = ?), 0) = ?
      ON CONFLICT DO NOTHING`).bind(player, requestId, fingerprint, revision, outcome, now, player, expected),
    db.prepare(`INSERT INTO online_campaigns (player_id, revision, state, updated_at)
      SELECT ?, ?, ?, ?
      WHERE EXISTS (SELECT 1 FROM online_command_receipts WHERE player_id = ? AND request_id = ? AND revision = ? AND fingerprint = ?)
        AND COALESCE((SELECT revision FROM online_campaigns WHERE player_id = ?), 0) = ?
      ON CONFLICT (player_id) DO UPDATE SET revision = excluded.revision, state = excluded.state, updated_at = excluded.updated_at`)
      .bind(player, revision, state, now, player, requestId, revision, fingerprint, player, expected),
  ])
  return receipt?.meta.changes === 1 && campaign?.meta.changes === 1
}
