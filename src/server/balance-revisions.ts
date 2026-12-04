import { bundledBalance, legacyBalance } from '../content/balance/runtime'
import { validateStudioBalance } from '../content/balance/studio-fields'

interface ReadStatement {
  bind(version: number): ReadStatement
  first<Row>(): Promise<Row | null>
}

interface BalanceReader {
  prepare(query: string): ReadStatement
}

export type BalanceVersion = { version: number; label: string; author: string; created_at: string | null; restored_from: number | null }
export const bundledVersion = { version: 0, label: 'Configuração da build', author: 'Repositório', created_at: null, restored_from: null }

export const versionRevision = (version: number) => `${bundledBalance.schemaVersion}.0.${version}`

export async function activeBalance(db: BalanceReader) {
  const row = await db.prepare('SELECT * FROM balance_versions ORDER BY version DESC LIMIT 1').first<BalanceVersion & { config: string }>()
  if (!row) return { ...bundledVersion, head: 0, config: bundledBalance }
  const { config, ...metadata } = row
  const candidate = JSON.parse(config)
  if (candidate.schemaVersion !== bundledBalance.schemaVersion) return { ...bundledVersion, head: row.version, config: bundledBalance }
  return { ...metadata, head: row.version, config: validateStudioBalance(candidate, versionRevision(row.version)) }
}

export async function balanceByRevision(db: BalanceReader, revision: string) {
  if (revision === bundledBalance.revision) return bundledBalance
  if (revision === legacyBalance.revision) return legacyBalance
  const match = /^(\d+)\.0\.([1-9]\d*)$/.exec(revision)
  if (!match || Number(match[1]) !== bundledBalance.schemaVersion) return undefined
  const version = Number(match[2])
  if (!Number.isSafeInteger(version) || versionRevision(version) !== revision) return undefined
  const row = await db.prepare('SELECT config FROM balance_versions WHERE version = ?').bind(version).first<{ config: string }>()
  if (!row) return undefined
  const candidate = JSON.parse(row.config)
  if (candidate.schemaVersion !== bundledBalance.schemaVersion) return undefined
  return validateStudioBalance(candidate, revision)
}
