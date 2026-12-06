import { balance, installBalance } from '../content/balance/runtime'
import { validateStudioBalance } from '../content/balance/studio-fields'
import type { Battle } from '../domain/battle'
import type { Profile } from '../domain/profile'
import type { campaignReport } from '../server/campaign-report'
import type { CoopReward } from '../server/coop-reward'
import type { ProgressionCommand } from '../server/progression-command'
import type { BattleDisplay, CampaignOutcome, viewCampaign } from '../server/progression-engine'

export interface AccountAction { kind: ProgressionCommand['kind']; args: Record<string, string | number | boolean | undefined> }
export function accountAction(kind: AccountAction['kind'], args: AccountAction['args'] = {}): AccountAction {
  return { kind, args }
}

type PublicCampaign = ReturnType<typeof viewCampaign>
type Report = ReturnType<typeof campaignReport>
interface AccountSnapshot {
  revision: number
  campaign: PublicCampaign | null
  config?: unknown
  receipt?: { revision: number; outcome: CampaignOutcome }
}

export class AccountError extends Error {
  constructor(readonly status: number, message: string) { super(message) }
}

export function presentAccountBattle(display: BattleDisplay): Battle {
  return { ...display, seed: 0, attempt: { ...display.attempt, seed: 0 } }
}

export class AccountCampaign {
  private revision = 0
  private pending?: ProgressionCommand

  private async request<Response>(query = '', command?: ProgressionCommand): Promise<Response> {
    const url = new URL(`api/progression${query}`, document.baseURI)
    const response = await fetch(url, { method: command ? 'POST' : 'GET', cache: 'no-store', redirect: 'error',
      headers: { ...(command ? { 'Content-Type': 'application/json' } : {}), 'X-Aurora-Balance': balance.revision },
      body: command && JSON.stringify(command), signal: AbortSignal.timeout(8000) })
    const data = await response.json().catch(() => null)
    if (!response.ok) throw new AccountError(response.status, data?.error ?? 'A campanha da conta está indisponível.')
    return data as Response
  }

  private accept(snapshot: AccountSnapshot) {
    if (snapshot.config) installBalance(validateStudioBalance(snapshot.config))
    this.revision = snapshot.revision
    const campaign = snapshot.campaign
    const profile: Profile | null = campaign && { ...campaign.profile,
      pending: campaign.profile.pending && { ...campaign.profile.pending, seed: 0 },
      loot: campaign.profile.loot && { ...campaign.profile.loot, history: campaign.profile.loot.history.map((entry) =>
        ({ ...entry, context: { ...entry.context, seed: 0 } })) },
    }
    return { profile, battle: campaign?.battle && presentAccountBattle(campaign.battle.display),
      outcome: snapshot.receipt?.revision === snapshot.revision ? snapshot.receipt?.outcome : undefined }
  }

  async load() {
    const snapshot = await this.request<AccountSnapshot>()
    this.pending = undefined
    return this.accept(snapshot)
  }

  async send({ kind, args }: AccountAction) {
    const requestId = kind === 'coop-reward' ? `coop-${args.run}` : crypto.randomUUID()
    const { pending } = this
    if (pending && (pending.kind !== kind || JSON.stringify(pending.args) !== JSON.stringify(args))) {
      throw new Error('Há uma ação aguardando confirmação. Abra Campanha da conta para sincronizar antes de tentar outra.')
    }
    const command = pending ?? { requestId, kind, args, expected: this.revision }
    this.pending = command
    try {
      const response = await this.request<AccountSnapshot>('', command).catch((cause: unknown) => {
        if (cause instanceof AccountError && cause.status < 500) throw cause
        return this.request<AccountSnapshot>('', command)
      })
      this.pending = undefined
      return this.accept(response)
    } catch (cause) {
      if (cause instanceof AccountError && cause.status < 500) this.pending = undefined
      throw cause
    }
  }

  async overview() {
    const [{ rewards }, report] = await Promise.all([
      this.request<{ rewards: CoopReward[] }>('?section=rewards'), this.request<Report>('?section=report'),
    ])
    return { rewards, report }
  }
}
export type AccountOverview = Awaited<ReturnType<AccountCampaign['overview']>>
