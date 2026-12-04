import { bundledBalance } from '../content/balance/runtime'
import { validateStudioBalance } from '../content/balance/studio-fields'

export const adminBalancePath = '/api/balance-studio'
export const activeBalancePath = '/api/balance/active'
export const balanceBodyLimit = 192 * 1024

type Scalar = string | number | null
interface Statement {
  bind(...args: Scalar[]): Statement
  first<T>(): Promise<T | null>
  all<T>(): Promise<{ results: T[] }>
  run(): Promise<{ meta: { changes: number } }>
}
export interface BalanceDatabase { prepare(query: string): Statement }
type VersionRow = { version: number; label: string; author: string; created_at: string | null; restored_from: number | null }
const builtin = { version: 0, label: 'Configuração da build', author: 'Repositório', created_at: null, restored_from: null }

function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } })
}

async function latest(db: BalanceDatabase) {
  const row = await db.prepare('SELECT * FROM balance_versions ORDER BY version DESC LIMIT 1').first<VersionRow & { config: string }>()
  if (!row) return { ...builtin, head: 0, config: bundledBalance }
  const { config, ...metadata } = row
  const candidate = JSON.parse(config)
  if (candidate.schemaVersion !== bundledBalance.schemaVersion) return { ...builtin, head: row.version, config: bundledBalance }
  return { ...metadata, head: row.version, config: validateStudioBalance(candidate, revision(row.version)) }
}

function revision(version: number): string {
  return `${bundledBalance.schemaVersion}.0.${version}`
}

function versionId(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
}

async function readPayload(request: Request) {
  const stream = request.body?.getReader()
  if (!stream) throw new Error('Informe uma configuração JSON.')
  const decoder = new TextDecoder('utf-8', { fatal: true })
  let content = ''
  let size = 0
  while (true) {
    const { done, value } = await stream.read()
    if (done) break
    size += value.byteLength
    if (size > balanceBodyLimit) {
      await stream.cancel()
      throw new Error('A configuração excede o limite de tamanho.')
    }
    content += decoder.decode(value, { stream: true })
  }
  const data: unknown = JSON.parse(content + decoder.decode())
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Informe uma configuração JSON.')
  return data as Record<string, unknown>
}

export async function handleBalanceRequest(request: Request, actor: string | null, db?: BalanceDatabase): Promise<Response> {
  const url = new URL(request.url)
  if (url.pathname === activeBalancePath) {
    if (request.method !== 'GET') return json({ error: 'Método inválido.' }, 405)
    const config = db ? await latest(db).then((row) => row.config).catch(() => null) : bundledBalance
    return config ? json({ config }) : json({ error: 'Revisão ativa indisponível.' }, 503)
  }
  if (url.pathname === `${adminBalancePath}/access` && request.method === 'GET') return json({ allowed: !!actor && !!db })
  if (!actor) return json({ error: 'Acesso reservado aos administradores de balanceamento.' }, 403)
  if (!db) return json({ error: 'Armazenamento de revisões indisponível.' }, 503)
  if (url.pathname !== adminBalancePath) return json({ error: 'Rota inválida.' }, 404)

  try {
    if (request.method === 'GET') {
      const selected = url.searchParams.get('version')
      if (selected !== null) {
        if (!/^\d+$/.test(selected) || !versionId(Number(selected))) return json({ error: 'Revisão inválida.' }, 400)
        if (Number(selected) === 0) return json({ version: { ...builtin, config: bundledBalance } })
        const row = await db.prepare('SELECT * FROM balance_versions WHERE version = ?').bind(Number(selected)).first<VersionRow & { config: string }>()
        return row ? json({ version: { ...row, config: JSON.parse(row.config) } }) : json({ error: 'Revisão indisponível.' }, 404)
      }
      const active = await latest(db)
      const before = url.searchParams.get('before')
      if (before !== null && (!/^\d+$/.test(before) || !versionId(Number(before)))) return json({ error: 'Cursor inválido.' }, 400)
      const { results } = await db.prepare('SELECT version, label, author, created_at, restored_from FROM balance_versions WHERE version < ? ORDER BY version DESC LIMIT 31')
        .bind(before === null ? Number.MAX_SAFE_INTEGER : Number(before)).all<VersionRow>()
      const previous = results.length > 30 ? results[29]!.version : null
      return json({ active, versions: [...results.slice(0, 30), ...(previous === null ? [builtin] : [])], previous })
    }
    if (request.method !== 'POST') return json({ error: 'Método inválido.' }, 405)
    if (request.headers.get('origin') !== url.origin || !/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type') ?? '')) {
      return json({ error: 'Origem da alteração inválida.' }, 403)
    }
    const payload = await readPayload(request)
    const { action, expected, label, source } = payload
    if (!versionId(expected) || typeof label !== 'string' || !label.trim() || label.length > 100 || /[\u0000-\u001f\u007f]/u.test(label)) {
      return json({ error: 'Informe a revisão ativa esperada e um nome de até 100 caracteres.' }, 400)
    }
    const current = await latest(db)
    if (current.version !== expected) return json({ error: 'Outra revisão já foi ativada. Recarregue o histórico e revise seu rascunho.' }, 409)
    let target: unknown = payload.config
    let restoredFrom: number | null = null
    if (action === 'restore' && versionId(source)) {
      restoredFrom = source
      const row = source === 0 ? null : await db.prepare('SELECT config FROM balance_versions WHERE version = ?').bind(source).first<{ config: string }>()
      if (source && !row) return json({ error: 'A revisão de origem não existe.' }, 404)
      target = row ? JSON.parse(row.config) : bundledBalance
    } else if (action !== 'publish') return json({ error: 'Ação inválida.' }, 400)
    const next = current.head + 1
    const config = validateStudioBalance(target, revision(next))
    const created = new Date().toISOString()
    const result = await db.prepare(`INSERT INTO balance_versions (version, label, author, created_at, restored_from, config)
      SELECT ?, ?, ?, ?, ?, ? WHERE COALESCE((SELECT MAX(version) FROM balance_versions), 0) = ?`)
      .bind(next, label.trim(), actor, created, restoredFrom, JSON.stringify(config), current.head).run()
    if (result.meta.changes !== 1) return json({ error: 'Outra revisão já foi ativada. Recarregue o histórico.' }, 409)
    return json({ active: { version: next, label: label.trim(), author: actor, created_at: created, restored_from: restoredFrom, config } }, 201)
  } catch (cause) {
    const validation = cause instanceof Error && (/^(BalanceConfig\.|A revisão altera|Conserve os identificadores|A curva de XP|A configuração|Informe uma)/.test(cause.message) || cause instanceof SyntaxError)
    if (validation) return json({ error: cause instanceof SyntaxError ? 'O JSON da configuração é inválido.' : cause.message }, 400)
    return json({ error: 'Não foi possível acessar o histórico de balanceamento.' }, 503)
  }
}
