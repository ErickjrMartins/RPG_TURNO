export class ProgressionError extends Error {
  constructor(readonly status: number, message: string) { super(message) }
}

function shape(value: unknown, allowed: readonly string[]): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).some((key) => !allowed.includes(key))) {
    throw new ProgressionError(400, 'A solicitação contém campos inválidos.')
  }
  return value as Record<string, unknown>
}

export function identifier(value: unknown, max = 64): string {
  if (typeof value !== 'string' || !value.length || value.length > max || !/^[a-z0-9][a-z0-9-]*$/u.test(value)) {
    throw new ProgressionError(400, 'Identificador inválido.')
  }
  return value
}

export function integer(value: unknown, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < min || value > max) {
    throw new ProgressionError(400, 'Valor numérico fora do intervalo permitido.')
  }
  return value
}

export function flag(value: unknown): boolean {
  if (value === undefined) return false
  if (typeof value !== 'boolean') throw new ProgressionError(400, 'Opção inválida.')
  return value
}

const fieldsByCommand = {
  create: ['name', 'classId', 'presentation'], start: ['encounter', 'challenge', 'evacuation', 'signal', 'isolation', 'floodgate', 'cisternCover', 'frostAmbush', 'tier', 'difficulty', 'teamSize'],
  turn: ['attempt', 'skill', 'target', 'overcharge'], abandon: ['attempt'],
  craft: ['item', 'method'], strengthen: ['key'], material: ['item', 'action'],
  equip: ['key', 'slot'], unequip: ['key', 'slot'], sell: ['key'], dissolve: ['key'], smith: ['key', 'operation'],
  evolve: ['key', 'item'], transfer: ['key', 'target'], grade: ['key'], lock: ['key'],
  'set-mark': ['key', 'mark'], 'bulk-dissolve': [], 'expand-bag': [], glyph: ['item', 'remove'], lineage: ['lineage'],
  'train-mastery': ['skill'], 'choose-mastery': ['skill', 'rank', 'path'],
  'pin-place': ['key', 'pin'], 'pin-remove': ['key', 'index'], attune: ['key', 'rate'],
  commission: ['tier', 'difficulty', 'item'], 'pin-commission': ['tier', 'difficulty', 'item'], 'clear-commission': [], 'exchange-seals': ['tier'],
  improve: ['building'], harvest: [], hire: ['troop'], train: ['troop'], move: ['troop', 'slot'],
  login: [], sweep: ['zone'], energy: [], 'exchange-core': ['lineage'],
  'train-mage': ['node'], 'slot-mage': ['node'], 'reset-mage': [], 'bind-curse': ['curse'],
  'coop-reward': ['run'], 'track-item': ['item'], organize: [], season: [],
  spin: [], 'wear-style': ['style', 'slot'], 'earn-style': ['style'],
} as const

type CommandKind = keyof typeof fieldsByCommand

export interface ProgressionCommand {
  requestId: string
  expected: number
  kind: CommandKind
  args: Record<string, unknown>
}

export function parseProgressionCommand(value: unknown): ProgressionCommand {
  const payload = shape(value, ['requestId', 'expected', 'kind', 'args'])
  const id = identifier(payload.requestId)
  if (id.length < 20) throw new ProgressionError(400, 'Use uma chave de solicitação única de pelo menos 20 caracteres.')
  const kind = payload.kind
  if (typeof kind !== 'string' || !Object.hasOwn(fieldsByCommand, kind)) throw new ProgressionError(400, 'Operação indisponível.')
  const command = kind as CommandKind
  const args = shape(payload.args, fieldsByCommand[command])
  if (Object.values(args).some((entry) => !['boolean', 'number', 'string'].includes(typeof entry))) {
    throw new ProgressionError(400, 'Os argumentos devem ser valores simples.')
  }
  return { requestId: id, expected: integer(payload.expected, 0, Number.MAX_SAFE_INTEGER - 1), kind: command,
    args: Object.fromEntries(fieldsByCommand[command].filter((key) => Object.hasOwn(args, key)).map((key) => [key, args[key]])) }
}
