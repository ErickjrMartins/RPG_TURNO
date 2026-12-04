import { createServer } from 'vite'

const vite = await createServer({ appType: 'custom', server: { middlewareMode: true, hmr: false, watch: null } })
try {
  if (process.argv.includes('--previous')) {
    const { installBalance, legacyBalance } = await vite.ssrLoadModule('/src/content/balance/runtime.ts')
    installBalance(legacyBalance)
  }
  const { balance } = await vite.ssrLoadModule('/src/content/balance/index.ts')
  const { classes, classIds } = await vite.ssrLoadModule('/src/content/classes.ts')
  const { rarities } = await vite.ssrLoadModule('/src/content/rarities.ts')
  const { materialSpec } = await vite.ssrLoadModule('/src/content/materials.ts')
  const { combatPowerFor } = await vite.ssrLoadModule('/src/domain/combat-power.ts')
  const { xpAtLevel } = await vite.ssrLoadModule('/src/domain/experience.ts')
  const { newProfile } = await vite.ssrLoadModule('/src/domain/profile.ts')
  const { rootSeed, mean, quantile, simulateLoot, simulateStrengthening, simulateTarget } = await vite.ssrLoadModule('/tests/support/balance-random.ts')
  const { schedules, simulateJourneys } = await vite.ssrLoadModule('/tests/support/balance-journeys.ts')
  const { simulateCrafting } = await vite.ssrLoadModule('/tests/support/balance-crafting.ts')
  const markdown = []
  const fmt = (value, decimals = 2) => value !== undefined && Number.isFinite(value) ? value.toLocaleString('pt-BR', { maximumFractionDigits: decimals }) : '—'
  const percent = (value, decimals = 2) => Number.isFinite(value) ? `${fmt(value * 100, decimals)}%` : '—'
  const table = (columns, rows) => markdown.push(`| ${columns.join(' | ')} |`, `| ${columns.map(() => '---').join(' | ')} |`, ...rows.map((row) => `| ${row.join(' | ')} |`), '')
  markdown.push('# Resultados reproduzíveis', '', `BalanceConfig **${balance.revision}** · semente **0x${rootSeed.toString(16)}**.`, '')

  const loot = simulateLoot()
  markdown.push('## Loot e proteção contra azar', '')
  table(['Cenário', 'Vitórias por amostra', 'Queda bruta medida', 'Queda bruta prevista', 'Com proteção medida', 'Com proteção prevista', 'Maior sequência sem peça'], loot.map((caseResult) => [
    caseResult.label, fmt(caseResult.samples), percent(caseResult.equipment / caseResult.samples), percent(caseResult.odds.chance),
    percent(caseResult.effectiveHits / caseResult.samples), percent(caseResult.expectedEffective), caseResult.missesMax,
  ]))
  table(['Cenário', 'Raridade', 'Peças', 'Entre as peças medidas', 'Entre as peças previstas'], loot.flatMap((caseResult) =>
    rarities.map((rarity) => [caseResult.label, rarity, fmt(caseResult.counts[rarity]), percent(caseResult.counts[rarity] / caseResult.equipment, 3),
      percent(caseResult.odds.rarities.find((entry) => entry.rarity === rarity)?.probability ?? 0, 3)])))

  markdown.push('## Fortalecimento', '')
  const ranks = simulateStrengthening()
  table(['Grau', 'Séries', 'Primeira tentativa medida', 'Primeira tentativa prevista', 'Tentativas médias', 'Créditos médios medidos', 'Créditos médios previstos'],
    ranks.map((rank) => [`+${rank.rank}`, fmt(rank.samples), percent(rank.hitsOnFirst / rank.samples), percent(rank.expectedFirst),
      fmt(rank.observedAttempts, 3), fmt(rank.observedCredits), fmt(rank.expectedCredits)]))
  markdown.push(`Custo acumulado médio de +0 a +${ranks.length} · **${fmt(ranks.reduce((sum, rank) => sum + rank.observedCredits, 0))} Créditos**. Cada série começa com zero falhas no grau.`, '')

  markdown.push('## Fabricação e alvo específico', '')
  const craftNames = { standard: 'Básica', signature: 'Projeto', regional: 'Regional' }
  table(['Tier / método', 'Créditos cobrados', 'Insumos', 'Média de vitórias', 'Mediana', 'P90', 'Séries completas'], simulateCrafting().map((sample) => [
    `T${sample.tier} / ${craftNames[sample.method]}`, fmt(sample.credits), sample.requirements.map(([id, amount]) => `${amount} ${materialSpec(id).name}`).join(', '),
    fmt(sample.average), fmt(sample.median), fmt(sample.p90), `${fmt(sample.completed)}/${fmt(sample.samples)}`,
  ]))
  markdown.push('Os custos cobrem arma e armadura, exceto o Projeto lendário do T4, que cobre uma arma. A rota da Forja usa o desafio do tier na Torre das Cinzas após o desbloqueio. O Projeto é obtido na primeira vitória elegível. A amostra conta o tempo para reunir os insumos e Créditos após a entrada na rota.', '')
  table(['Raridade mínima da arma T2', 'Séries', 'Vitórias médias', 'Mediana', 'P90', 'Garantia por encomenda', 'Concluídas pela encomenda'], [
    simulateTarget('hard', 'Raro'), simulateTarget('nightmare', 'Épico'), simulateTarget('abyssal', 'Lendário'),
  ].map((sample) => [sample.rarity, fmt(sample.samples), fmt(sample.average), sample.median, sample.p90, sample.guaranteed, percent(sample.commissionShare)]))
  markdown.push('O alvo é a Lâmina do T2. Cada série começa com a dificuldade selecionada disponível, sem selos anteriores e com o bônus da primeira vitória nessa dificuldade. Os números consideram a primeira peça elegível no saque principal ou o resgate da encomenda.', '')

  markdown.push('## Poder base por classe', '')
  const levels = [1, 10, 20, 40, 70, 100].filter((level) => level <= balance.experience.hero.maxLevel)
  table(['Classe', ...levels.map((level) => `Nv. ${level}`)], classIds.map((id) => {
    const blank = newProfile('Simulação', id, 'feminine')
    return [classes[id].name, ...levels.map((level) => fmt(combatPowerFor({ ...blank, hero: { ...blank.hero, xp: xpAtLevel(level) } })))]
  }))

  markdown.push('## Rotinas de 28 dias', '')
  table(['Rotina', 'Sessões por semana', 'Minutos por sessão', 'Limite de dificuldade', 'Segundos ativos por rodada', 'Meta de fortalecimento'], schedules.map((schedule) => [
    schedule.name, schedule.week.length, schedule.minutes, ['Normal', 'Difícil', 'Pesadelo', 'Abissal'][schedule.maxMode], schedule.secondsPerRound, `+${schedule.maxUpgrade}`,
  ]))
  markdown.push('Cada combinação tem seis sementes pareadas. O motor resolve cada luta. A política automatizada usa uma estimativa simples de dano, cura em emergência e Abismo para romper a barreira ou interromper o pulso. Conta-se 45 segundos de preparação por luta e 45 segundos por tentativa de fortalecimento. Uma luta iniciada pode passar do orçamento da sessão. A rotina escolhe a dificuldade mais alta liberada dentro do perfil, recua após duas derrotas e faz até um fortalecimento por sessão. O calendário, as vendas e o desmonte de duplicatas seguem as regras do jogo.', '')
  const journeys = simulateJourneys()
  const totals = journeys.reduce((sum, { fights }) => sum + fights, 0)
  const groups = schedules.flatMap(({ name }) => classIds.map((id) => ({ name, id, rows: journeys.filter((entry) => entry.routine === name && entry.classId === id) })))
  const med = (rows, key) => fmt(quantile(rows.map((row) => row[key]), 0.5), 0)
  const pace = (rows, key) => {
    const timed = rows.map((row) => row[key]).filter((entry) => entry !== undefined)
    return `${fmt(quantile(timed, 0.5), 0)} (${timed.length}/${rows.length})`
  }
  markdown.push(`Combates iniciados na matriz de rotinas · **${fmt(totals)}**. O simulador encerrou como derrotas **${fmt(journeys.reduce((sum, row) => sum + row.stalled, 0))}** lutas que excederam 40 ações do jogador. Os marcos mostram medianas em minutos ativos, com a fração que chegou ao marco entre parênteses. Para o T10 a unidade é o dia da jornada.`, '')
  table(['Rotina', 'Classe', 'Nível final', 'Poder final', 'Total de min.', 'Vitórias', 'Primeiro +1', 'Primeira arma', 'T2', 'T3', 'Raro T2–T4', 'Épico T2–T4', 'Lendário T2–T4', 'Dia do T10'], groups.map(({ name, id, rows }) => [
    name, classes[id].name, med(rows, 'level'), med(rows, 'power'), med(rows, 'minutes'), percent(mean(rows.map((row) => row.wins / row.fights)), 1),
    ...['firstUpgrade', 'initialGear', 'tier2', 'tier3', 'rare', 'epic', 'legendary', 'tier10Day'].map((key) => pace(rows, key)),
  ]))
  table(['Rotina', 'Média recebida', 'Média gasta', 'Média no saldo final', 'Bloqueados pela cota', 'Bloqueados pela Tesouraria', 'Dias médios terminando com cofres cheios'], schedules.map(({ name }) => {
    const runs = journeys.filter((row) => row.routine === name)
    return [name, ...['income', 'spent', 'gold', 'dailyLoss', 'capacityLoss', 'cappedDays'].map((key) => fmt(mean(runs.map((row) => row[key]))))]
  }))
  markdown.push('A cota é aplicada antes de medir o espaço da Tesouraria, de modo que cada Crédito bloqueado pertença a uma única coluna. As rotinas usam a Tesouraria inicial.', '')

  console.log(markdown.join('\n'))
} finally {
  await vite.close()
}
