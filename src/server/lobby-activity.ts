import { lobbyActivityView, lobbyMissions, lobbyModes, lobbySealDistance, lobbySealPositions,
  lobbySealRadius, readLobbySelection, type LobbyActivity, type LobbyActivityAction } from '../game/lobby-activity'
import type { Position } from '../game/plaza-ground'

interface Participant extends Position { id: string; ready?: boolean }
interface ActivityUpdate { activity: LobbyActivity; message?: string; resetReady?: boolean }

export class LobbyActivityError extends Error {
  constructor(message: string, readonly status = 409) { super(message) }
}

export function updateLobbyActivity(activity: LobbyActivity, action: LobbyActivityAction, body: Record<string, unknown>,
  actor: Participant, online: Participant[], leader: boolean, now: number): ActivityUpdate {
  const { phase } = lobbyActivityView(activity, now)
  const { run } = activity
  if (action !== 'seal' && !leader) throw new LobbyActivityError('Apenas o líder pode configurar a atividade.', 403)
  if (action === 'select') {
    const selection = readLobbySelection(body.selection)
    if (!selection) throw new LobbyActivityError('Escolha uma atividade e dificuldade válidas.', 400)
    if (phase !== 'waiting') throw new LobbyActivityError('Volte à preparação antes de mudar de atividade.')
    if (selection.mission === activity.mission && selection.difficulty === activity.difficulty) return { activity }
    return { activity: { ...selection, version: activity.version + 1 }, resetReady: true,
      message: `Atividade selecionada: ${lobbyMissions[selection.mission].name} · ${lobbyModes[selection.difficulty].name}. Confirme a preparação novamente.` }
  }
  if (action === 'launch') {
    if (phase !== 'waiting') throw new LobbyActivityError('Já há uma atividade em andamento ou concluída.')
    if (body.version !== activity.version) throw new LobbyActivityError('A seleção mudou. Confira a atividade do grupo.')
    const mission = lobbyMissions[activity.mission]
    if (online.length < mission.minPlayers) throw new LobbyActivityError(`Esta atividade exige pelo menos ${mission.minPlayers} jogadores conectados.`)
    if (online.some(({ ready }) => !ready)) throw new LobbyActivityError('Todos os jogadores conectados precisam ficar prontos.')
    const startsAt = now + 2400
    return { activity: { ...activity, run: { id: crypto.randomUUID(), startsAt,
      endsAt: startsAt + lobbyModes[activity.difficulty].seconds * 1000, participants: online.map(({ id }) => id), sealed: [] } },
      message: `O Portal Ritual está abrindo para ${mission.name}.` }
  }
  if (!run || body.run !== run.id) throw new LobbyActivityError('Esta atividade já mudou.')
  if (action === 'reset') {
    if (phase !== 'complete' && phase !== 'expired') throw new LobbyActivityError('A atividade ainda está em andamento.')
    return { activity: { ...activity, version: activity.version + 1, run: undefined }, resetReady: true,
      message: 'O grupo voltou à preparação.' }
  }
  if (phase !== 'active' || !run.participants.includes(actor.id)) throw new LobbyActivityError('Seu personagem não está nesta atividade ativa.')
  const node = body.node
  const positions = lobbySealPositions(activity)
  if (typeof node !== 'number' || !Number.isInteger(node) || !positions[node]) throw new LobbyActivityError('Selo inválido.', 400)
  if (run.sealed.some((entry) => entry.node === node)) throw new LobbyActivityError('O grupo já selou este ponto.')
  if (lobbySealDistance(actor, positions[node]) > lobbySealRadius) throw new LobbyActivityError('Aproxime-se de um selo para canalizar.')
  const sealed = [...run.sealed, { node, by: actor.id }]
  const complete = sealed.length === positions.length
  if (complete && activity.mission === 'convergence' && new Set(sealed.map(({ by }) => by)).size < 2) {
    throw new LobbyActivityError('Outro participante precisa canalizar o último selo.')
  }
  return { activity: { ...activity, run: { ...run, sealed } }, message: complete ? 'O grupo estabilizou todos os selos.' : undefined }
}
