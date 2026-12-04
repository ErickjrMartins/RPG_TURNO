import { balance } from '../content/balance'
import { goldLimit } from './city'
import type { Profile } from './profile'

export interface EconomyDay {
  day: number
  repeat: number
  merchant: number
}

type CreditBudget = 'repeat' | 'merchant'

export function isEconomyDay(value: unknown): value is EconomyDay {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const state = value as Record<string, unknown>
  return [state.day, state.repeat, state.merchant].every((entry) => typeof entry === 'number' && Number.isSafeInteger(entry) && entry >= 0)
}

function currentDay(profile: Profile, now: number): EconomyDay {
  const day = Math.floor(now / 86_400_000)
  const previous = profile.economyDay
  return previous && previous.day >= day ? previous : { day, repeat: 0, merchant: 0 }
}

export function creditsRemaining(profile: Profile, budget: CreditBudget, now: number): number {
  const { repeatCreditsPerDay, merchantCreditsPerDay } = balance.economy
  const limit = budget === 'repeat' ? repeatCreditsPerDay : merchantCreditsPerDay
  return Math.max(0, limit - currentDay(profile, now)[budget])
}

export function grantCredits(profile: Profile, requested: number, now: number, budget?: CreditBudget): Profile {
  const { credited: amount } = creditQuote(profile, requested, now, budget)
  if (amount <= 0) return profile
  if (!budget) return { ...profile, gold: profile.gold + amount }
  const day = currentDay(profile, now)
  return { ...profile, gold: profile.gold + amount, economyDay: { ...day, [budget]: day[budget] + amount } }
}

export function creditQuote(profile: Profile, requested: number, now: number, budget?: CreditBudget) {
  const eligible = Math.min(requested, budget ? creditsRemaining(profile, budget, now) : requested)
  const available = Math.max(0, goldLimit(profile.city) - profile.gold)
  const credited = Math.max(0, Math.min(eligible, available))
  return { credited, dailyLoss: requested - eligible, capacityLoss: eligible - credited }
}

export function merchantBlock(profile: Profile, price: number, now: number): string | undefined {
  if (profile.gold + price > goldLimit(profile.city)) return 'A Tesouraria está sem espaço para esses créditos.'
  if (price > creditsRemaining(profile, 'merchant', now)) return 'Limite diário de vendas atingido.'
}
