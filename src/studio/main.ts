import '@fontsource-variable/cinzel'
import '@fontsource-variable/dm-sans'
import '../style.css'
import './studio.css'
import { bundledBalance } from '../content/balance/runtime'
import { readField, studioFields, validateStudioBalance, writeField } from '../content/balance/studio-fields'
import { classIds, classes } from '../content/classes'
import { dungeonDifficulties, dungeonDifficultyNames } from '../content/dungeon-modes'
import { equipmentTiers } from '../content/equipment-tiers'
import { rarities } from '../content/rarities'
import { relics } from '../content/relics'
import { safe } from '../ui/html'
import type { BalanceConfig } from '../content/balance/schema'
import type { SimulationInput, SimulationTable } from './simulations'

interface Version {
  version: number; label: string; author: string; created_at: string | null; restored_from: number | null;
}
type FullVersion = Version & { config: BalanceConfig }
interface History { active: FullVersion; versions: Version[]; previous: number | null }

const root = document.querySelector<HTMLElement>('#app')!
const apiUrl = new URL('api/balance-studio', document.baseURI)
let history: History
let draft: BalanceConfig
let section = 0
let loadedVersion: Version
let busy = false
const labels: Record<string, string> = {
  baseXp: 'Coeficiente base de XP', exponent: 'Expoente da curva', xpThresholds: 'Patamares acumulados (ou null para a fórmula)',
  hp: 'Vida', power: 'Ataque', defense: 'Defesa', speed: 'Velocidade', multiplier: 'Multiplicador', color: 'Cor',
  successByRank: 'Chance de sucesso por grau (0 a 1)', bossStats: 'Multiplicadores do chefe', recommendedPower: 'Pesos de poder recomendado',
}

async function request<T>(query = '', payload?: unknown): Promise<T> {
  const url = new URL(apiUrl)
  url.search = query
  const response = await fetch(url, {
    cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(10_000),
    ...(payload ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) } : {}),
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.error ?? 'O servidor do Balance Studio está indisponível.')
  return data as T
}

function editor(path: string, value: unknown): string {
  const key = path.split('.').at(-1)!
  const title = safe(labels[key] ?? key)
  if (value === null || Array.isArray(value)) return `<label class="studio-field studio-array"><span>${title}</span>
    <textarea data-field="${safe(path)}" data-kind="json" rows="${Array.isArray(value) && value.length > 4 ? 8 : 3}" spellcheck="false">${safe(JSON.stringify(value, null, 2))}</textarea></label>`
  if (typeof value === 'object') {
    return `<details class="studio-tree" open><summary>${title}</summary><div class="studio-fields">${Object.entries(value as Record<string, unknown>)
      .map(([field, entry]) => editor(`${path}.${field}`, entry)).join('')}</div></details>`
  }
  return `<label class="studio-field"><span>${title}</span>${typeof value === 'boolean'
    ? `<input type="checkbox" data-field="${safe(path)}" data-kind="boolean" ${value ? 'checked' : ''}>`
    : `<input ${typeof value === 'number' ? 'type="number" step="any" data-kind="number"' : 'type="text" data-kind="text"'} data-field="${safe(path)}" value="${safe(String(value))}">`}</label>`
}

function storeEdits() {
  const copy = structuredClone(draft)
  for (const input of root.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('[data-field]')) {
    const path = input.dataset.field!
    let value: unknown = input.value
    try {
      if (input.dataset.kind === 'json') value = JSON.parse(input.value)
      if (input.dataset.kind === 'boolean') value = (input as HTMLInputElement).checked
      if (input.dataset.kind === 'number') {
        value = Number(input.value)
        if (!input.value.trim() || !Number.isFinite(value)) throw new Error()
      }
    } catch {
      input.focus()
      throw new Error(`Preencha corretamente ${path}.`)
    }
    writeField(copy, path, value)
  }
  draft = copy
}

function option(value: string, label: string, selected: string) {
  return `<option value="${safe(value)}" ${value === selected ? 'selected' : ''}>${safe(label)}</option>`
}

function select(label: string, name: string, choices: [string, string][], expected: string) {
  return `<label class="studio-field"><span>${label}</span><select name="${name}">${choices.map(([id, name]) => option(id, name, expected)).join('')}</select></label>`
}

function number(label: string, name: string, value: number, min: number, max: number) {
  return `<label class="studio-field"><span>${label}</span><input name="${name}" type="number" value="${value}" min="${min}" max="${max}" step="1" required></label>`
}

function shell(content: string) {
  root.innerHTML = `<main class="view-width studio"><header><a class="back" href="./">← Reinos da Aurora</a><h1>Balance Studio</h1></header>${content}</main>`
}

function status(text: string, failed = false) {
  const notice = root.querySelector<HTMLElement>('#studio-status')!
  notice.textContent = text
  notice.classList.toggle('form-error', failed)
}

function paintEditor() {
  root.querySelector<HTMLElement>('#studio-fields')!.innerHTML = studioFields[section]!.paths.map((path) =>
    `<div><p class="studio-path">${safe(path)}</p>${editor(path, readField(draft, path))}</div>`).join('')
  root.querySelector<HTMLElement>('#studio-revisions')!.textContent = `Ativa · ${history.active.config.revision}   |   Rascunho de trabalho · ${loadedVersion.label}`
}

function paintHistory() {
  root.querySelector<HTMLElement>('#studio-history')!.innerHTML = history.versions.map((version) => `<li>
    <div><strong>${safe(version.label)}</strong><small>${version.version === history.active.version ? 'Ativa · ' : ''}Revisão ${version.version}${version.created_at ? ` · ${new Date(version.created_at).toLocaleString('pt-BR')}` : ''}${version.restored_from !== null ? ` · Restaurada da revisão ${version.restored_from}` : ''}</small></div>
    <div class="detail-actions"><button class="small-button" data-load="${version.version}">Abrir no editor</button><button class="small-button" data-restore="${version.version}" ${version.version === history.active.version ? 'disabled' : ''}>Restaurar</button></div>
    </li>`).join('') + (history.previous === null ? '' : `<li><button class="small-button" data-more="${history.previous}">Mostrar revisões anteriores</button></li>`)
}

function table(table: SimulationTable) {
  return `<details class="studio-result" open><summary>${safe(table.title)}</summary>${table.note ? `<p>${safe(table.note)}</p>` : ''}
    ${table.rows.length ? `<div class="studio-table"><table><thead><tr>${table.columns.map((heading) => `<th scope="col">${safe(heading)}</th>`).join('')}</tr></thead>
    <tbody>${table.rows.map((row) => `<tr>${row.map((value) => `<td>${safe(typeof value === 'number' ? value.toLocaleString('pt-BR', { maximumFractionDigits: 2 }) : value)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : ''}</details>`
}

function paint() {
  const gear = Object.entries(relics).map(([id, spec]): [string, string] => [id, spec.name])
  shell(`<p id="studio-revisions"></p><p id="studio-status" role="status" aria-live="polite"></p>
    <div class="studio-layout">
      <section class="panel studio-panel" aria-labelledby="studio-editor-title"><h2 id="studio-editor-title">Editor de configuração</h2>
        <label class="studio-field" for="studio-section"><span>Sistema</span><select id="studio-section">${studioFields.map(({ title }, index) => option(String(index), title, String(section))).join('')}</select></label>
        <div id="studio-fields" class="studio-fields"></div>
        <div class="detail-actions"><button class="small-button" data-validate>Validar rascunho</button><button class="small-button" data-export>Exportar JSON</button></div>
        <label class="studio-field studio-import"><span>Importar configuração JSON</span><input type="file" id="studio-import" accept=".json,application/json"></label>
        <form id="studio-publish" class="studio-publish"><label class="studio-field"><span>Nome da revisão</span><input name="label" maxlength="100" required></label><button class="button primary">Ativar revisão</button></form>
      </section>
      <section class="panel studio-panel" aria-labelledby="studio-sim-title"><h2 id="studio-sim-title">Simuladores</h2>
        <form id="studio-sim" class="studio-fields">
          ${select('Classe', 'classId', classIds.map((id) => [id, classes[id].name]), 'warrior')}
          ${number('Nível inicial', 'level', 10, 1, bundledBalance.experience.hero.maxLevel)}
          ${number('Nível final', 'targetLevel', 30, 1, bundledBalance.experience.hero.maxLevel)}
          ${select('Masmorra por tier', 'tier', equipmentTiers.map(({ id, label }) => [String(id), label]), '2')}
          ${select('Dificuldade', 'difficulty', dungeonDifficulties.map((id) => [id, dungeonDifficultyNames[id]]), 'normal')}
          ${select('Cenário de combate', 'battlefield', [['dungeon', 'Masmorra selecionada'], ['gate', 'Bloqueio da Linha 7'], ['nest', 'Ninho da Ruptura'], ['tower', 'Torre das Cinzas a partir do T2']], 'dungeon')}
          ${select('Equipamento A', 'itemA', gear, 'tier-2-weapon')}${select('Equipamento B', 'itemB', gear, 'veil-edge')}
          ${select('Raridade base da comparação', 'rarity', rarities.map((id) => [id, id]), 'Raro')}
          ${number('Grau de fortalecimento', 'rank', 5, 0, bundledBalance.enhancement.refine.maxRank)}
          ${number('Vitórias anteriores sem equipamento', 'misses', 0, 0, 99)}
          ${select('Receita da peça A', 'method', [['standard', 'Padrão'], ['regional', 'Materiais regionais'], ['fragments', 'Fragmentos'], ['signature', 'Projeto lendário']], 'standard')}
          ${number('Minutos ativos por vitória', 'minutes', 4, 1, 180)}${number('Vitórias no mesmo dia', 'wins', 10, 1, 100)}
          ${number('Créditos gastos após cada vitória', 'spend', 10, 0, 1000)}
          <button class="button primary">Simular rascunho</button>
        </form><div id="studio-results" aria-live="polite"></div>
      </section>
    </div>
    <section class="panel studio-panel" aria-labelledby="studio-history-title"><h2 id="studio-history-title">Histórico de revisões</h2><ol id="studio-history"></ol></section>`)
  paintEditor()
  paintHistory()
}

async function refresh() {
  history = await request<History>()
  draft = structuredClone(history.active.config)
  loadedVersion = history.active
  paintEditor()
  paintHistory()
}

async function run(action: () => void | Promise<void>) {
  if (busy) return
  busy = true
  try { await action() } catch (cause) { status(cause instanceof Error ? cause.message : 'Não foi possível executar a ação.', true) }
  finally { busy = false }
}

function simulate(config: BalanceConfig, input: SimulationInput): Promise<SimulationTable[]> {
  const worker = new Worker(new URL('./sim-worker.ts', import.meta.url), { type: 'module' })
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => finish(new Error('A simulação excedeu o tempo disponível.')), 15_000)
    const finish = (error?: Error, tables?: SimulationTable[]) => {
      clearTimeout(timeout)
      worker.terminate()
      if (error) reject(error)
      else resolve(tables ?? [])
    }
    worker.onmessage = ({ data }) => finish(data.error ? new Error(data.error) : undefined, data.tables)
    worker.onerror = () => finish(new Error('Não foi possível iniciar a simulação.'))
    worker.postMessage({ config, input })
  })
}

shell('<p role="status">Conferindo permissão administrativa…</p>')
try {
  history = await request<History>()
  draft = structuredClone(history.active.config)
  loadedVersion = history.active
  paint()
} catch (cause) {
  shell(`<p role="status">${safe(cause instanceof Error ? cause.message : 'Não foi possível abrir o Studio.')}</p>`)
}

root.addEventListener('change', (event) => {
  const control = event.target
  if (control instanceof HTMLInputElement && control.id === 'studio-import' && control.files?.[0]) {
    const file = control.files[0]
    control.value = ''
    void run(async () => {
      if (file.size > 192 * 1024) throw new Error('O arquivo JSON excede o limite do Studio.')
      draft = structuredClone(validateStudioBalance(JSON.parse(await file.text()), history.active.config.revision))
      loadedVersion = { ...history.active, label: file.name }
      paintEditor()
      status('Configuração importada como rascunho.')
    })
    return
  }
  if (!(control instanceof HTMLSelectElement) || control.id !== 'studio-section') return
  try {
    storeEdits()
    section = Number(control.value)
    paintEditor()
  } catch (cause) {
    control.value = String(section)
    status((cause as Error).message, true)
  }
})

root.addEventListener('submit', (event) => {
  const form = event.target
  if (!(form instanceof HTMLFormElement)) return
  event.preventDefault()
  void run(async () => {
    storeEdits()
    const config = validateStudioBalance(draft, draft.revision)
    const fields = Object.fromEntries(new FormData(form))
    if (form.id === 'studio-publish') {
      if (!window.confirm('Ativar esta revisão para novas sessões do jogo?')) return
      await request('', { action: 'publish', expected: history.active.version, label: fields.label, config })
      await refresh()
      form.reset()
      status(`Revisão ${history.active.config.revision} ativada. Ela será usada em novas sessões.`)
    } else if (form.id === 'studio-sim') {
      status('Simulando o rascunho…')
      const numeric = ['level', 'targetLevel', 'tier', 'rank', 'misses', 'minutes', 'wins', 'spend']
      const input = Object.fromEntries(Object.entries(fields).map(([key, value]) => [key, numeric.includes(key) ? Number(value) : value])) as unknown as SimulationInput
      const tables = await simulate(config, input)
      root.querySelector<HTMLElement>('#studio-results')!.innerHTML = tables.map(table).join('')
      status('Simulação concluída com o rascunho atual.')
    }
  })
})

root.addEventListener('click', (event) => {
  if (!(event.target instanceof HTMLButtonElement) || event.target.type === 'submit' && event.target.form) return
  const action = event.target.dataset
  void run(async () => {
    if ('validate' in action || 'export' in action) {
      storeEdits()
      const candidate = validateStudioBalance(draft, draft.revision)
      if ('export' in action) {
        const url = URL.createObjectURL(new Blob([JSON.stringify(candidate, null, 2)], { type: 'application/json' }))
        const link = document.createElement('a')
        link.href = url
        link.download = `aurora-balance-${candidate.revision}.json`
        link.click()
        window.setTimeout(() => URL.revokeObjectURL(url), 1000)
      }
      status('Configuração válida.')
    } else if (action.load) {
      const { version } = await request<{ version: FullVersion }>(`version=${action.load}`)
      draft = structuredClone(version.config)
      loadedVersion = version
      paintEditor()
      status('Revisão aberta para edição e simulação.')
    } else if (action.restore) {
      if (!window.confirm(`Restaurar a revisão ${action.restore} e ativar seus valores?`)) return
      await request('', { action: 'restore', expected: history.active.version, source: Number(action.restore), label: `Restauração da revisão ${action.restore}` })
      await refresh()
      status(`Restauração ativada como revisão ${history.active.config.revision}.`)
    } else if (action.more) {
      const page = await request<History>(`before=${action.more}`)
      history.versions.push(...page.versions)
      history.previous = page.previous
      paintHistory()
    }
  })
})
