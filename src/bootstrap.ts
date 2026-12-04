import { bundledBalance, installBalance, legacyBalance } from './content/balance/runtime'
import { validateStudioBalance } from './content/balance/studio-fields'
import { readCampaignHeader } from './persistence/database'

const cacheKey = `aurora-balance-${bundledBalance.schemaVersion}`

async function loadBalance(): Promise<void> {
  const campaign = await readCampaignHeader().catch(() => undefined)
  if (campaign?.pending) {
    try { installBalance(campaign.pendingBalance ? validateStudioBalance(campaign.pendingBalance) : legacyBalance) } catch { /* A revisão da build segue disponível. */ }
    return
  }
  if (import.meta.env.MODE === 'portable') return
  try {
    if (navigator.onLine) {
      const response = await fetch(new URL('api/balance/active', document.baseURI), {
        redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(1800),
      })
      if (response.ok) {
        const { config } = await response.json()
        installBalance(validateStudioBalance(config))
        try { localStorage.setItem(cacheKey, JSON.stringify(config)) } catch { /* Jogável sem espaço para cache. */ }
        return
      }
    }
  } catch { /* O modo offline usa a última revisão válida. */ }
  try { installBalance(validateStudioBalance(JSON.parse(localStorage.getItem(cacheKey) ?? 'null'))) } catch { /* Usa a revisão da build. */ }
}

if (import.meta.env.MODE !== 'portable' && new URL(location.href).searchParams.has('balance-studio')) {
  await import('./studio/main')
} else {
  await loadBalance()
  await import('./main')
}
