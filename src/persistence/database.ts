export const profileStore = 'profiles'
export const campaignKey = 'campaign'
export const backupKey = 'last-valid'

export function openGameDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('reinos-da-aurora', 1)
    request.onupgradeneeded = () => request.result.createObjectStore(profileStore)
    request.onerror = () => reject(new Error('O navegador não conseguiu abrir o salvamento local.'))
    request.onblocked = () => reject(new Error('Feche outras abas do jogo para abrir o salvamento.'))
    request.onsuccess = () => resolve(request.result)
  })
}

export async function readCampaignHeader(): Promise<{ pending?: unknown; pendingBalance?: unknown } | undefined> {
  const database = await openGameDatabase()
  try {
    return await new Promise((resolve, reject) => {
      const tx = database.transaction(profileStore, 'readonly')
      const data = tx.objectStore(profileStore).get(campaignKey)
      tx.oncomplete = () => resolve(data.result)
      tx.onabort = reject
    })
  } finally {
    database.close()
  }
}
