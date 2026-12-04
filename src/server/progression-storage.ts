type SqlValue = string | number

interface Statement {
  bind(...parameters: SqlValue[]): Statement
  first<T>(): Promise<T | null>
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
