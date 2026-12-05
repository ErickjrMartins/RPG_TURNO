import { testAccessPath, testAccessResponse } from './test-admin.mjs'
import { activeBalancePath, adminBalancePath, handleBalanceRequest } from '../src/studio/api.ts'
import { handleProgression, progressionPath } from '../src/server/progression-api.ts'
import { lobbyPath } from '../src/game/lobby-protocol.ts'
import { handleLobby } from '../src/server/lobby-api.ts'

export default {
  fetch(request, env) {
    const path = new URL(request.url).pathname
    if (path === lobbyPath) {
      return handleLobby(request, request.headers.get('oai-authenticated-user-id'), env.DB)
    }
    if (path === progressionPath) {
      return handleProgression(request, request.headers.get('oai-authenticated-user-id'), env.DB)
    }
    if (path === activeBalancePath || path === adminBalancePath || path === `${adminBalancePath}/access`) {
      const identity = request.headers.get('oai-authenticated-user-id')
      const email = request.headers.get('oai-authenticated-user-email')?.trim().toLowerCase()
      const admins = (env.AURORA_BALANCE_ADMIN_IDS ?? '').split(',').map((value) => value.trim())
      const owner = env.AURORA_BALANCE_ADMIN_EMAIL?.trim().toLowerCase()
      const allowed = !!identity && (admins.includes(identity) || !!owner && email === owner)
      return handleBalanceRequest(request, allowed ? identity : null, env.DB)
    }
    if (path !== testAccessPath) return env.ASSETS.fetch(request)
    const owner = env.AURORA_ADMIN_EMAIL?.trim().toLowerCase()
    const email = request.headers.get('oai-authenticated-user-email')?.trim().toLowerCase()
    const user = request.headers.get('oai-authenticated-user-id')
    return testAccessResponse(!!owner && !!user && email === owner, request.method)
  },
}
