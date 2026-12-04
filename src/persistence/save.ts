import { decodeProfile, isProfile, type Profile } from '../domain/profile'
import { balance, type BalanceConfig } from '../content/balance'
import { bundledBalance } from '../content/balance/runtime'
import { rebaseXp, xpThresholds, validXpBasis } from '../domain/experience'
import { backupKey, campaignKey, openGameDatabase, profileStore } from './database'

type StoredProfile = Profile & { xpBasis?: readonly number[]; pendingBalance?: BalanceConfig }

function gameProfile(data: unknown): Profile | null {
  const saved = data as Partial<StoredProfile> | undefined
  if (saved?.schemaVersion !== 10 || !saved.hero || !Number.isSafeInteger(saved.hero.xp) || saved.hero.xp < 0) return decodeProfile(data)
  const { xpBasis, ...profile } = saved
  if (xpBasis !== undefined && !validXpBasis(xpBasis)) return null
  return decodeProfile({ ...profile, hero: { ...saved.hero, xp: rebaseXp(saved.hero.xp, xpBasis) } })
}

function storeProfile(profile: Profile): StoredProfile {
  const bundled = balance.revision === bundledBalance.revision
  const current: StoredProfile = { ...profile }
  if (bundled) delete current.xpBasis
  else current.xpBasis = xpThresholds()
  if (profile.pending && !bundled) current.pendingBalance = balance
  else delete current.pendingBalance
  return current
}

export function pendingRevision(profile: Profile): string | undefined {
  if (!profile.pending) return undefined
  const saved = (profile as StoredProfile).pendingBalance
  return saved?.schemaVersion === balance.schemaVersion ? saved.revision : bundledBalance.revision
}

export class SaveRepository {
  private constructor(private readonly db: IDBDatabase) {}

  static async open(): Promise<SaveRepository> {
    return new SaveRepository(await openGameDatabase())
  }

  close(): void {
    this.db.close()
  }

  load(): Promise<Profile | null> {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(profileStore, 'readonly')
      const store = transaction.objectStore(profileStore)
      const current = store.get(campaignKey)
      const backup = store.get(backupKey)
      transaction.oncomplete = () => {
        const available = gameProfile(current.result) ?? gameProfile(backup.result)
        if (available) resolve(available)
        else if (current.result === undefined && backup.result === undefined) resolve(null)
        else reject(new Error('O salvamento local está danificado.'))
      }
      transaction.onabort = () => reject(new Error('Não foi possível ler o salvamento.'))
    })
  }

  commit(expectedRevision: string | null, change: (profile: Profile | null) => Profile): Promise<Profile> {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(profileStore, 'readwrite')
      const store = transaction.objectStore(profileStore)
      const current = store.get(campaignKey)
      const backup = store.get(backupKey)
      let saved: Profile | undefined
      let error: unknown
      backup.onsuccess = () => {
        try {
          const fromCurrent = gameProfile(current.result)
          const previous = fromCurrent ?? gameProfile(backup.result)
          if ((previous?.revision ?? null) !== expectedRevision) {
            throw new Error('O progresso mudou em outra aba. Volte ao título e recarregue o jogo.')
          }
          const next = change(previous)
          saved = { ...next, revision: Array.from(crypto.getRandomValues(new Uint32Array(3))).join('-') }
          if (!isProfile(saved)) throw new Error('O progresso gerado é inválido.')
          if (previous) store.put(fromCurrent ? current.result : backup.result, backupKey)
          const record = storeProfile(saved)
          store.put(record, campaignKey)
          saved = record
        } catch (cause) {
          error = cause
          transaction.abort()
        }
      }
      transaction.oncomplete = () => {
        if (saved) resolve(saved)
      }
      transaction.onabort = () => reject(error ?? new Error('Não foi possível salvar o progresso.'))
    })
  }
}
