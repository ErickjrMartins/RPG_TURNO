import { withBalance } from '../content/balance/runtime'
import { activeBalance, balanceByRevision } from './balance-revisions'
import { applyProgression, decodeCampaign, readCampaignState, viewCampaign } from './progression-engine'
import { parseProgressionCommand, ProgressionError } from './progression-command'
import { pendingCoopRewards, readCampaign, readCampaignActivity, readCoopReward, readReceipt, writeProgression, type ProgressionDatabase, type StoredReceipt } from './progression-storage'

import { campaignReport } from './campaign-report'

export const progressionPath = '/api/progression'
export const progressionBodyLimit = 4096

function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' } })
}

async function readCommand(request: Request): Promise<unknown> {
  const reader = request.body?.getReader()
  if (!reader) throw new ProgressionError(400, 'Informe um comando JSON.')
  const decoder = new TextDecoder('utf-8', { fatal: true })
  let text = ''
  let size = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.length
      if (size > progressionBodyLimit) {
        await reader.cancel()
        throw new ProgressionError(413, 'Comando acima do limite de tamanho.')
      }
      text += decoder.decode(value, { stream: true })
    }
    return JSON.parse(text + decoder.decode())
  } catch (cause) {
    if (cause instanceof ProgressionError) throw cause
    throw new ProgressionError(400, 'Comando JSON inválido.')
  }
}

async function fingerprint(value: string): Promise<string> {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)))
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
}

async function campaignBalance(db: ProgressionDatabase, state: ReturnType<typeof readCampaignState> | null) {
  const pinned = state?.battle && await balanceByRevision(db, state.rules)
  return pinned || (await activeBalance(db)).config
}

export async function handleProgression(request: Request, player: string | null, db?: ProgressionDatabase): Promise<Response> {
  if (!player || player.length > 250) return json({ error: 'Entre na sua conta para abrir o progresso online.' }, 403)
  if (!db) return json({ error: 'Progresso online indisponível.' }, 503)
  if (request.method !== 'GET' && request.method !== 'POST') return json({ error: 'Método inválido.' }, 405)
  if (request.method === 'POST' && (request.headers.get('origin') !== new URL(request.url).origin
    || !/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type') ?? ''))) return json({ error: 'Origem da operação inválida.' }, 403)

  const selected = player
  const clientBalance = request.headers.get('x-aurora-balance')
  const balanceUpdate = (config: Awaited<ReturnType<typeof campaignBalance>>) =>
    clientBalance && clientBalance !== config.revision ? { config } : {}
  const snapshot = async () => {
    const stored = await readCampaign(db, selected)
    if (!stored) return { revision: 0, campaign: null, ...balanceUpdate(await campaignBalance(db, null)) }
    const state = readCampaignState(stored.state)
    const config = await campaignBalance(db, state)
    return { revision: stored.revision, ...balanceUpdate(config), campaign: withBalance(config, () => viewCampaign(decodeCampaign(state))) }
  }
  try {
    if (request.method === 'GET') {
      const section = new URL(request.url).searchParams.get('section')
      if (section === 'rewards') return json({ rewards: await pendingCoopRewards(db, selected) })
      if (section === 'report') {
        const since = Date.now() - 30 * 86_400_000
        return json(campaignReport(await readCampaignActivity(db, selected, since)))
      }
      return json(await snapshot())
    }
    const command = parseProgressionCommand(await readCommand(request))
    const claim = command.kind === 'coop-reward'
    if (claim && (typeof command.args.run !== 'string' || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(command.args.run)
      || command.requestId !== `coop-${command.args.run}`)) return json({ error: 'Identificador da vitória inválido.' }, 400)
    const stamp = await fingerprint(JSON.stringify(claim ? { kind: command.kind, args: command.args } : command))
    const respondReplay = async (receipt: StoredReceipt) => {
      if (receipt.fingerprint !== stamp) return json({ error: 'Esta chave pertence a outro comando.' }, 409)
      return json({ ...(await snapshot()), receipt: { revision: receipt.revision, outcome: JSON.parse(receipt.outcome) }, replayed: true })
    }
    const previousReceipt = await readReceipt(db, selected, command.requestId)
    if (previousReceipt) return await respondReplay(previousReceipt)
    const stored = await readCampaign(db, selected)
    const conflict = async () => {
      const receipt = await readReceipt(db, selected, command.requestId)
      return receipt ? respondReplay(receipt) : json({ error: 'O progresso mudou. Atualize o estado antes de enviar outro comando.' }, 409)
    }
    if ((stored?.revision ?? 0) !== command.expected) return await conflict()
    const coopReward = claim ? await readCoopReward(db, selected, command.args.run as string) : undefined
    if (claim && !coopReward) return json({ error: 'Esta vitória não está disponível para esta conta.' }, 403)
    const current = stored ? readCampaignState(stored.state) : null
    const config = await campaignBalance(db, current)
    const now = Date.now()
    const result = withBalance(config, () => {
      const decoded = current && decodeCampaign(current)
      try {
        return applyProgression(decoded, command, now, () => crypto.getRandomValues(new Uint32Array(1))[0]!, coopReward ?? undefined)
      } catch (cause) {
        if (cause instanceof ProgressionError) throw cause
        if (cause instanceof Error && cause.constructor === Error) throw new ProgressionError(422, cause.message)
        throw cause
      }
    })
    const revision = command.expected + 1
    const committed = await writeProgression(db, {
      player: selected, requestId: command.requestId, expected: command.expected, fingerprint: stamp, revision, now,
      state: JSON.stringify(result.next), outcome: JSON.stringify(result.outcome),
    })
    if (!committed) return await conflict()
    return json({ revision, ...balanceUpdate(config), campaign: withBalance(config, () => viewCampaign(result.next)), receipt: { revision, outcome: result.outcome }, replayed: false },
      command.kind === 'create' ? 201 : 200)
  } catch (cause) {
    if (cause instanceof ProgressionError) return json({ error: cause.message }, cause.status)
    return json({ error: 'Não foi possível processar o progresso online.' }, 503)
  }
}
