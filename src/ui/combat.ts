import { balance } from '../content/balance'
import { abyssSpecs, effectNames, encounters, items, type Skill } from '../content/adventure'
import { boundCurses, boundCurseIds } from '../content/bindings'
import { cisternCover, frostAmbush, galleryFlood, quarantineEvacuation, regions, substationIsolation, tunnelSignal, zone } from '../content/campaign'
import { equipmentTier } from '../content/equipment-tiers'
import { enemyCategoryNames } from '../content/enemy-categories'
import { dungeonDifficultyNames } from '../content/dungeon-modes'
import { dungeonRoute } from '../content/dungeons'
import { assetUrl } from '../assets'
import { skillArt } from './game-icons'
import { isZone } from '../domain/campaign'
import { commissionOffers } from '../domain/commissions'
import { materialSpec, relicSpec, type StockId } from '../content/relics'
import { classes } from '../content/classes'
import { abyssRounds, areaTargets, bossMoveThisRound, availableTargets, initiative, juraCost, shieldOf, skillBlocked, skillUsesMacula, type Battle, type Unit } from '../domain/battle'
import { type Profile } from '../domain/profile'
import { arenaCamera, arenaHeight, arenaWidth, pointFor } from '../game/layout'
import { safe, sigil } from './html'
import { rarityLabel } from './rarity'
import { lootReceipt } from './loot'
import { firstForgeAction, line7Tip, starterBrooch, stationLesson } from './tutorial'

export interface BattleDisplay {
  battle: Battle
  profile: Profile
  selected: Skill
  history: readonly string[]
  error: string
  speed: number
  skip: boolean
  paused: boolean
  saving: boolean
  overcharge: boolean
  opening: boolean
  arriving: boolean
  heroArriving: boolean
  tutorial: boolean
  battleLogOpen: boolean
  skillInfoOpen: boolean
  skillsUsed: ReadonlySet<string>
}

function healthBar(unit: Unit, shield: number): string {
  const life = Math.max(0, Math.min(100, unit.hp / unit.maxHp * 100))
  const ward = Math.max(0, Math.min(100 - life, shield / unit.maxHp * 100))
  return `<span class="health" role="meter" aria-label="Vida de ${safe(unit.name)}" aria-valuemin="0" aria-valuemax="${unit.maxHp}" aria-valuenow="${unit.hp}"
      style="--hp:${life}%;--shield:${ward}%"><i></i>${shield ? '<em aria-hidden="true"></em>' : ''}</span>`
}

function unitLabel(unit: Unit, actionable: boolean, affected: boolean, aura: boolean, flooded: boolean, marked: boolean, ambushed: boolean): string {
  const point = pointFor(unit)
  const shield = shieldOf(unit)
  const effects = unit.effects.map((effect) => effectNames[effect.kind])
  const level = unit.bindingRank ?? (unit.boss ? undefined : unit.level)
  const tag = actionable ? 'button' : 'div'
  const threat = ambushed ? '<span class="condition frost-label">Na rota do salto</span>'
    : marked ? '<span class="condition moth-mark">Alvo das escamas</span>'
    : flooded ? '<span class="condition flood-label">Na rota da água</span>' : ''
  const relay = substationIsolation.relays.some(({ id }) => id === unit.id)
  const control = actionable ? `type="button" data-action="target" data-value="${unit.id}" aria-label="Selecionar alvo: ${safe(unit.name)}, ${unit.hp} de ${unit.maxHp} de vida"` : ''
  return `<${tag} ${control} class="unit-label ${unit.team} ${unit.hp === 0 ? 'fallen' : ''} ${actionable ? 'actionable' : ''} ${affected ? 'area-target' : ''} ${relay ? 'isolation-relay' : ''} ${flooded ? 'flood-target' : ''} ${marked ? 'moth-target' : ''} ${ambushed ? 'frost-target' : ''} ${aura ? 'abyss-unit' : ''}"
      style="--lane:${(unit.slot % 3) - 1};--x:${point.x / arenaWidth * 100}%;--y:${point.y / arenaHeight * 100}%">
    <strong${unit.boss ? ' class="visually-hidden"' : ''}>${safe(unit.name)}</strong>
    ${healthBar(unit, shield)}
    <small>${level ? `Nv. ${level} · ` : ''}${unit.category && unit.category !== 'common' && !unit.boss ? `${enemyCategoryNames[unit.category]} · ` : ''}${unit.hp} / ${unit.maxHp}${shield > 0 ? ` · ${shield} escudo` : ''}</small>
    ${effects.length ? `<span class="condition">${effects.join(' · ')}</span>` : ''}
    ${threat}
  </${tag}>`
}

export function battleView(display: BattleDisplay) {
  const { battle, profile, selected, speed, skip, paused, saving, error, history, overcharge, opening, arriving, heroArriving, battleLogOpen, skillInfoOpen } = display
  const location = encounters[battle.attempt.encounter]
  const dungeon = battle.enemyScale.dungeon
  const tier = battle.attempt.tier === undefined ? undefined : equipmentTier(battle.attempt.tier)
  const region = isZone(battle.attempt.encounter) ? zone(battle.attempt.encounter).region : 'fields'
  const canAct = battle.phase === 'player' && !paused && !saving && !arriving
  const selectedBlocked = skillBlocked(battle, selected)
  const targets = canAct && !selectedBlocked ? availableTargets(battle, selected) : []
  const ownClass = classes[profile.hero.classId]
  const ahead = battle.phase === 'player' ? initiative(battle).map((unit) => unit.name)
    : battle.queue.flatMap((id) => battle.units.find((unit) => unit.id === id && unit.hp > 0)?.name ?? [])
  const spec = abyssSpecs[battle.classId]
  const active = battle.abyss
  const hero = battle.units[0]!
  const cost = juraCost(battle, selected.id)
  const { resources, oath } = balance.combat
  const canJura = !skillUsesMacula(selected) && selected.cost > 0
  const canOvercharge = canAct && canJura && !selectedBlocked && hero.hp > cost && battle.corrosion < oath.maxCorrosion
  const area = selected.target === 'allies' || selected.target === 'enemies' || selected.target === 'row'
    ? new Set(targets.flatMap((entry) => areaTargets(battle, selected, entry).map((target) => target.id)))
    : new Set()
  const affectedByAbyss = (unit: Unit) => active && (active.classId === 'warrior'
    ? unit.team === 'allies'
    : active.classId === 'mage' ? unit.team === 'enemies' && (unit.slot >= 3) === active.rear : unit.id === active.target)
  const isGate = battle.attempt.encounter === 'gate'
  const training = battle.attempt.encounter === 'ruins'
  const warden = isGate && battle.units.find(({ id, hp }) => id === 'warden' && hp > 0)
  const gateWarning = canAct && warden && bossMoveThisRound(battle, warden)
  const abyssReady = isGate && canAct && battle.skills.some((skill) => skill.abyss && !skillBlocked(battle, skill))
  const relayWarning = canAct && battle.dungeonPulseRound === battle.round

  const lesson = training && display.tutorial ? stationLesson(battle, selected.id, display.skillsUsed) : undefined
  const civilian = battle.units.find(({ id }) => id === quarantineEvacuation.civilianId)
  const focus = battle.units.find(({ id, hp }) => id === quarantineEvacuation.focusId && hp > 0)
  const rescueMessage = battle.evacuation === 'holding' && civilian
    ? `Nara está com ${civilian.hp}/${civilian.maxHp} PV. ${focus ? `${focus.name} mira nela.` : 'O foco que a atacava foi destruído.'}`
    : battle.evacuation === 'rescued' ? 'Nara está a salvo. Conclua a purificação.' : 'A evacuação falhou. A purificação do Posto continua.'
  const signal = battle.signalFrequencies
  const moving = selected.id === frostAmbush.skill
  const ambush = battle.ambush
  const frostSlot = ambush?.leapAt === battle.round ? ambush.slot : undefined
  const frostPoint = frostSlot === undefined ? undefined : pointFor({ team: 'allies', slot: frostSlot })
  const endangered = frostSlot === undefined ? undefined : battle.units.find(({ team, slot, hp }) => team === 'allies' && hp > 0 && slot === frostSlot)
  const frostMessage = endangered
    ? `O Lince vai saltar onde ${endangered.name} está. Use Reposicionar para tirar o aliado da área marcada.`
    : frostPoint ? 'A posição marcada está vazia. O Lince já iniciou o salto.'
      : ambush ? `Próximo Salto de Emboscada na rodada ${ambush.leapAt}.`
        : 'Atravesse a cobertura até o Lince do Degelo. Fique de olho nas marcas no chão.'
  const covering = selected.id === cisternCover.skill
  const cistern = battle.cistern
  const mark = cistern?.mark && battle.units.find(({ id, hp }) => hp > 0 && id === (cistern.cover ?? cistern.mark))
  const cisternMessage = mark
    ? `${mark.name} vai receber o impacto no fim da rodada. ${cistern?.cover ? 'Cobertura preparada.' : 'Use Cobrir aliado para interceptar o ataque ou use um escudo.'}`
    : cistern ? `Próximo Estouro de Escamas na rodada ${cistern.strikeAt}.` : 'Derrote os focos para atrair a Matriarca. Observe quem ela marca quando preparar as escamas.'
  const tuning = selected.id === tunnelSignal.skill
  const openingGate = selected.id === galleryFlood.skill
  const flood = battle.flood
  const imminentFlood = flood?.waveAt === battle.round
  const floodedRow = flood?.rear ? 'retaguarda' : 'vanguarda'
  const floodMessage = flood
    ? `${imminentFlood ? 'Enchente nesta rodada' : `Próxima onda na rodada ${flood.waveAt}`} na ${floodedRow}. ${flood.gateOpened
      ? 'Comporta já usada.' : 'Abra a comporta na rodada da enchente para desviar a água e expor o Patriarca.'}`
    : 'Derrote os inimigos que bloqueiam as comportas. A água começa a subir quando o Patriarca emerge.'

  const signalMessage = signal === tunnelSignal.frequencies ? 'Transmissão entregue. Derrote o núcleo para concluir a operação.'
    : !battle.nucleus ? 'Desfaça os focos para ligar o rádio.'
      : relayWarning ? 'O Pulso Ritual bloqueia o rádio nesta rodada. Você pode romper o pulso com um Abismo.'
        : 'Use Sintonizar rádio entre os pulsos para estabilizar a próxima frequência.'
  const isolation = battle.isolation
  const relays = battle.units.filter((unit) => unit.hp > 0 && substationIsolation.relays.some(({ id }) => id === unit.id)).length
  const isolationMessage = isolation?.phase === 'overload'
    ? `Relés ativos ${relays}/${substationIsolation.relays.length}. Destrua os dois antes da descarga no fim da rodada ${isolation.deadline}.`
    : isolation?.phase === 'cut' ? 'Circuito isolado. Termine o combate para religar a rede.'
      : isolation?.phase === 'discharged' ? 'Houve descarga. A purificação pode continuar.'
        : 'Quando a Calamidade chegar à metade da Vida, os relés vão entrar em sobrecarga.'
  const criticalBrief = !!(paused || battle.sealed || battle.dungeonPulseRound)
  const heading = `
      <header class="battle-head">
        <div>
          <div class="battle-region">${regions[region]}${tier ? ` · ${tier.label}` : ''}${dungeon ? ` · ${dungeonDifficultyNames[dungeon.difficulty]}` : ''}</div>
          <h1 id="battle-title">${safe(dungeon?.route.name ?? location.name)}</h1>
        </div>
        <div class="battle-tools">
          <button class="small-button" data-action="speed" aria-label="Velocidade ${speed} vezes">${speed}×</button>
          <button class="small-button" data-action="skip" aria-pressed="${skip}" aria-label="Pular efeitos" title="Pular efeitos">Efeitos</button>
          ${training ? `<button class="small-button" data-action="tutorial-toggle" aria-pressed="${display.tutorial}">Dicas</button>` : ''}
          ${battle.attempt.encounter === 'drill' ? '<button class="small-button" data-action="leave-drill">Encerrar treino</button>' : ''}
          <button class="small-button" data-action="pause" aria-pressed="${paused}">${paused ? 'Retomar' : 'Pausar'}</button>
        </div>
      </header>
      <p class="battle-brief ${criticalBrief ? 'critical-brief' : ''}" style="--choice:${ownClass.color}">${paused ? 'Batalha pausada.' : battle.sealed ? 'Barreira do Núcleo ativa. Abra um Abismo Pessoal agora para quebrá-la.'
        : battle.dungeonPulseRound ? 'Pulso Ritual iminente. Abra um Abismo para interromper ou proteja a equipe.'
          : heroArriving ? `<q>${ownClass.entranceLine}</q>` : isGate && battle.reinforced ? 'O Custódio entrou na segunda fase. Atenção ao Corte do Véu.'
            : dungeon ? 'Derrote a primeira onda e vença o chefe da masmorra.' : location.intro}</p>
      ${battle.attempt.frostAmbush ? `<p class="battle-warning frost-warning" role="status">
        <strong>${frostPoint ? '⚠ Salto de Emboscada nesta rodada' : 'Operação Passos na Geada'}</strong>
        <span>${safe(frostMessage)}</span></p>` : ''}
      ${battle.attempt.cisternCover ? `<p class="battle-warning" role="status">
        <strong>${mark ? '⚠ Estouro de Escamas nesta rodada' : 'Operação Escamas do Véu'}</strong>
        <span>${safe(cisternMessage)}</span></p>` : ''}
      ${battle.attempt.floodgate ? `<p class="signal-progress" role="status">
        <strong>${imminentFlood ? '⚠ Enchente anunciada' : 'Operação À Beira da Cheia'}</strong>
        <span>${floodMessage}</span></p>` : ''}
      ${isolation ? `<p class="battle-warning" role="status">
        <strong>${isolation.phase === 'overload' ? '⚠ Sobrecarga da Subestação' : 'Operação Rede Contida'}</strong>
        <span>${isolationMessage}</span></p>` : ''}
      ${signal !== undefined ? `<div class="signal-progress" role="status">
        <strong>Frequência Perdida · ${signal}/${tunnelSignal.frequencies}</strong>
        <progress value="${signal}" max="${tunnelSignal.frequencies}" aria-label="Frequências recuperadas"></progress>
        <span>${signalMessage}</span></div>` : ''}
      ${battle.evacuation ? `<p class="battle-warning" role="status"><strong>Evacuação · ${battle.evacuation === 'holding'
        ? `${Math.min(battle.round - 1, quarantineEvacuation.rounds)}/${quarantineEvacuation.rounds} rodadas` : battle.evacuation === 'rescued' ? 'Concluída' : 'Falhou'}</strong>
        <span>${rescueMessage}</span></p>` : ''}
      ${gateWarning || relayWarning ? `<p class="battle-warning" role="status"><strong>⚠ ${gateWarning ? 'Corte do Véu nesta rodada' : 'Pulso Ritual nesta rodada'}</strong>
        <span>${gateWarning ? safe(line7Tip(battle.classId)) : 'Abra um Abismo para interromper o pulso ou prepare escudos para a formação.'}</span></p>` : ''}`
  const arenaClass = `arena-frame terrain-${region} ${isGate ? 'gate-arena' : ''} ${active ? `is-abyss abyss-${active.classId}` : ''} ${battle.units.length > 8 ? 'full-formation' : ''} ${arriving ? 'is-arriving' : ''}`
  const arenaStyle = `--abyss-tint:${spec.tint};--activation-zoom:${arenaCamera.activationZoom};--activation-duration:${360 / speed}ms`
  const arena = `
        <div class="arena-world ${opening && !skip ? 'abyss-opening' : ''}">
          <div class="arena-canvas" data-stage-slot aria-hidden="true"></div>
          ${frostPoint ? `<span class="frost-impact" aria-hidden="true" style="--x:${frostPoint.x / arenaWidth * 100}%;--y:${frostPoint.y / arenaHeight * 100}%"></span>` : ''}
          ${battle.units.map((unit) => unitLabel(unit, targets.some((target) => target.id === unit.id), area.has(unit.id), Boolean(affectedByAbyss(unit)),
            imminentFlood && unit.team === 'allies' && unit.hp > 0 && (unit.slot >= 3) === flood?.rear, Boolean(mark && mark.id === unit.id), endangered?.id === unit.id)).join('')}
        </div>
        <div class="arena-badges"><span>Rodada ${battle.round}</span></div>
        ${active ? `<div class="abyss-banner" role="status"><b>${spec.name}</b><span>${active.rounds} ${active.rounds === 1 ? 'rodada restante' : 'rodadas restantes'}</span></div>` : ''}`
  const body = `
      <div class="combat-columns" style="--field-accent:${ownClass.color}">
        <section class="panel command-panel" aria-label="Comandos de combate">
          <div class="command-heading">
            <span class="turn-status" data-active="${canAct}" role="status">${canAct ? 'Sua vez' : paused ? 'Em pausa' : saving ? 'Salvando' : arriving ? 'Entrada' : 'Resolução'}</span>
            <div class="energy" style="--energy:${battle.energy * 100 / resources.energyCap}%"><span>${ownClass.resource}</span><strong>${battle.energy} / ${resources.energyCap}</strong></div>
            <button class="small-button combat-info-toggle" data-action="combat-skill-info" aria-expanded="${skillInfoOpen}" aria-controls="combat-skill-detail">Habilidade</button>
            <button class="small-button combat-log-toggle" data-action="combat-log" aria-expanded="${battleLogOpen}" aria-controls="combat-record">Registro</button>
          </div>
          ${abyssReady ? `<p class="tutorial-callout">Abismo pronto · <strong>${safe(spec.name)}</strong></p>` : ''}
          ${lesson && canAct ? `<p class="tutorial-callout" role="status"><strong>Treino de campo</strong> ${safe(lesson.text)}</p>` : ''}
          <div class="skill-list">
            ${battle.skills.map((skill, index) => {
              const blocked = skillBlocked(battle, skill)
              const art = skillArt(skill.id)
              const cooldown = battle.cooldowns[skill.id] ?? 0
              const fieldReady = canAct && !blocked && [frostAmbush.skill, cisternCover.skill, galleryFlood.skill, tunnelSignal.skill].some((id) => id === skill.id)
              const readyAbyss = canAct && skill.abyss && !blocked
              return `<button class="skill ${skill.abyss ? 'ultimate-skill' : ''}" data-action="skill" data-value="${skill.id}" data-ready="${fieldReady || !!readyAbyss}" ${lesson?.skill === skill.id && canAct && !blocked ? 'data-tutorial-highlight' : ''} aria-pressed="${selected.id === skill.id}" aria-disabled="${!canAct || !!blocked}" aria-label="${safe(skill.name)}" title="${safe(blocked ? `${skill.name} · ${blocked}` : `${skill.name} · ${skill.description}`)}">
                <span class="skill-icon" aria-hidden="true">${art ? `<img src="${art}" width="48" height="48" alt="">` : skill.icon}</span>
                <kbd aria-hidden="true">${index + 1}</kbd>
                ${cooldown > 0 ? `<span class="skill-cooldown" aria-label="${cooldown} em recarga">${cooldown}</span>` : skill.cost ? `<small class="skill-cost">${skill.cost}</small>` : ''}
                <strong>${safe(skill.name)}</strong>
              </button>`
            }).join('')}
          </div>
          <div class="skill-info" id="combat-skill-detail" ${skillInfoOpen ? '' : 'hidden'}>
            <strong>${safe(selected.name)}</strong><span>${safe(selected.description)}${selected.abyss ? ` Nível ${battle.abyssRank} · ${abyssRounds(battle)} rodadas.` : ''}</span>
            ${selectedBlocked && canAct ? `<small>${safe(selectedBlocked)}</small>` : ''}
          </div>
          ${battle.jurasUnlocked ? `<div class="jura-controls">
            <span>Mácula <strong>${battle.macula}/${resources.maculaCap}</strong></span>
            <span>Corrosão Interna <strong>${battle.corrosion}/${oath.maxCorrosion}</strong></span>
            <button class="small-button" data-action="jura" aria-pressed="${overcharge}" ${!canOvercharge && !overcharge ? 'disabled' : ''}>Jura Profana</button>
            ${canJura ? `<small>+${Math.round(oath.potencyBonus * 100)}% de potência · −${cost} Vida · +1 Corrosão (${oath.corrosionDamage} de dano por acúmulo no fim da rodada)</small>` : ''}
          </div>` : ''}
          <div class="target-list">
            ${canAct && !selectedBlocked ? `<span class="field-label">${tuning || openingGate ? 'Comando de campo' : moving ? 'Escolha quem sai da rota do salto' : covering ? 'Quem vai interceptar o ataque?' : selected.target === 'row' ? 'Escolha uma fileira' : selected.target === 'allies' ? 'Área aliada' : selected.target === 'lowest-ally' ? 'Aliado com menor porcentagem de Vida' : 'Escolha o alvo'}</span>${targets.map((target) => `<button class="small-button target" data-action="target" data-value="${target.id}" ${lesson?.target ? 'data-tutorial-highlight' : ''}>${tuning ? 'Ajustar frequência' : openingGate ? 'Acionar a alavanca' : covering && targets.length === 1 && target.id === cistern?.mark ? 'Proteger-se' : selected.target === 'allies' ? (selected.abyss ? 'Abrir Abismo' : 'Toda a formação') : safe(target.name)}</button>`).join('')}` : ''}
          </div>
          <p class="form-error" role="status">${safe(error)}</p>
          ${error && (battle.phase === 'victory' || battle.phase === 'defeat') ? '<button class="small-button" data-action="save-result">Tentar salvar novamente</button>' : ''}
        </section>
        <div class="combat-feed" aria-live="polite">${history.filter((line) => !line.startsWith('Rodada ')).slice(-2).map((line) => `<span>${safe(line)}</span>`).join('')}</div>
        <aside class="panel battle-log" id="combat-record" aria-label="Registro de combate" ${battleLogOpen ? '' : 'hidden'}>
          <h2>Registro</h2>
          <p class="turn-order"><b>Ordem</b> ${ahead.length ? ahead.slice(0, 4).map(safe).join(' → ') : 'Fim da rodada'}</p>
          <ol>${history.slice(-12).reverse().map((line) => `<li>${safe(line)}</li>`).join('')}</ol>
          <p class="visually-hidden" role="status">${safe(history.at(-1) ?? '')}</p>
        </aside>
      </div>`
  return { heading, arenaClass, arenaStyle, arena, body }
}

export function resultView(battle: Battle, profile: Profile, earned: { gold: number; xp: number; dailyLoss: number; capacityLoss: number }): string {
  const { attempt: { encounter, id: attemptId, tier: tierId, difficulty }, evacuation, signalFrequencies: signal, isolation, flood, cistern, ambush } = battle
  const victory = battle.phase === 'victory'
  const reward = encounters[encounter].reward
  const brooch = victory && encounter === 'ruins' ? starterBrooch(profile) : undefined
  const drill = encounter === 'drill'
  const discovered = victory && !difficulty ? boundCurseIds.find((id) => boundCurses[id].unlock === encounter) : undefined
  const last = victory && profile.campaign.last?.attempt === attemptId ? profile.campaign.last : null
  const forge = last?.zone === 'watch' && last.first && !difficulty ? firstForgeAction(profile) : ''
  const receipt = victory ? profile.loot?.history.find(({ id }) => id === `battle-${attemptId}`) : undefined
  const tier = tierId === undefined ? undefined : equipmentTier(tierId)
  const dungeon = difficulty ? dungeonRoute(tierId) : undefined
  const order = victory && dungeon && difficulty ? commissionOffers(profile, dungeon.tier.id, tierId === 1 ? 'normal' : difficulty)[0] : undefined
  const supplies = dungeon && difficulty ? balance.dungeons.difficulties[difficulty].supplies : reward.supplies
  return `
    <section class="view-width camp result field-result ${victory ? 'field-victory' : 'field-defeat'}">
      <div class="panel camp-panel result-panel">
        <div class="result-sigil">${sigil}</div>
        <div class="eyebrow">${safe(dungeon?.name ?? encounters[encounter].name)}${tier ? ` · ${tier.label}` : ''}${difficulty ? ` · ${dungeonDifficultyNames[difficulty]}` : ''}</div>
        <h1>${victory ? 'Vitória' : 'Derrota'}</h1>
        <p>${drill ? 'Exercício concluído. O treinamento está disponível para repetir.' : victory ? `A passagem está livre, ${safe(profile.hero.name)}. Seu progresso foi salvo.` : 'Sua formação recuou. Reagrupe-se e tente o encontro novamente.'}</p>
        ${victory && !drill ? `<ul class="rewards"><li><strong>+${earned.xp.toLocaleString('pt-BR')}</strong> XP</li><li><strong>+${earned.gold}</strong> Créditos</li><li><strong>+${supplies}</strong> Provisões</li>${reward.itemId ? `<li><strong>${items[reward.itemId].name}</strong></li>` : ''}</ul>` : ''}
        ${victory && (earned.dailyLoss || earned.capacityLoss) ? `<p>${earned.dailyLoss ? `${earned.dailyLoss} Créditos ficaram fora pela cota diária. ` : ''}${earned.capacityLoss ? `${earned.capacityLoss} Créditos ultrapassaram a capacidade da Tesouraria.` : ''}</p>` : ''}
        ${last ? `<p>${last.stars}/3 estrelas${last.first && last.zone !== 'nest' ? dungeon ? ' · Primeira vitória no modo' : ' · Primeira Purificação' : ''}</p><ul class="expedition-loot">${last.spoils.map((entry) => {
          const material = (Object.keys(entry.rewards) as StockId[]).map((id) => {
            const spec = materialSpec(id)
            return `<span class="battle-drop"><img src="${assetUrl(spec.icon)}" width="42" height="42" alt=""><b>×${entry.rewards[id]}</b><span>${safe(spec.name)}</span></span>`
          })
          const relic = entry.relic ? relicSpec(entry.relic) : null
          if (relic) material.push(`<span class="battle-drop"><img src="${assetUrl(relic.icon)}" width="42" height="42" alt=""><b>${rarityLabel(entry.rarity ?? relic.rarity)}</b><span>${safe(relic.name)} · T${relic.family ?? 1}</span></span>`)
          for (const { item, rarity } of entry.enemyGear ?? []) {
            const gear = relicSpec(item)
            material.push(`<span class="battle-drop"><img src="${assetUrl(gear.icon)}" width="42" height="42" alt=""><b>${rarityLabel(rarity)}</b><span>${safe(gear.name)}</span></span>`)
          }
          return `<li><b>${entry.seat === 1 ? 'Seu espólio' : `Aliado local ${entry.seat}`}</b><div class="battle-drops">${material.join('')}</div></li>`
        }).join('')}</ul>` : ''}
        ${receipt ? `<details class="loot-details"><summary>Registro da recompensa</summary>${lootReceipt(receipt)}</details>` : ''}
        ${order && dungeon ? `<p>Arma por encomenda · ${rarityLabel(order.rarity)} · ${order.available}/${order.cost} ${safe(dungeon.material)}</p>` : ''}
        ${victory && battle.attempt.frostAmbush ? `<p>${ambush?.dodged
          ? 'Emboscada evitada. Você recebeu um Prego de Ataque.'
          : 'A Cobertura foi purificada. Você pode voltar para desviar do salto.'}</p>` : ''}
        ${victory && battle.attempt.cisternCover ? `<p>${cistern?.protected
          ? 'Cobertura bem-sucedida. Você recebeu um Prego de Precisão por interceptar o Estouro de Escamas.'
          : 'A Cisterna foi purificada. Você pode voltar para interceptar o Estouro de Escamas.'}</p>` : ''}
        ${victory && battle.attempt.floodgate ? `<p>${flood?.gateOpened
          ? 'A comporta desviou a enchente. A Central confirmou a abertura da passagem e você recebeu um Prego de Defesa.'
          : 'A Galeria foi purificada. Você pode voltar para testar a comporta na próxima operação.'}</p>` : ''}
        ${victory && isolation ? `<p>${isolation.phase === 'cut'
          ? 'Os relés foram isolados antes da descarga. A Central recuperou a rede e você recebeu uma Pedra de Fortalecimento.'
          : 'A Subestação foi purificada. Você pode voltar para isolar os dois relés antes da descarga.'}</p>` : ''}
        ${victory && signal !== undefined ? `<p>${signal === tunnelSignal.frequencies
          ? 'A Central recebeu o sinal e confirmou a rota para a Subestação do Véu. Você ganhou um Prego de Resistência.'
          : 'A área foi purificada. Você pode voltar ao Túnel para terminar de restaurar o sinal.'}</p>` : ''}
        ${victory && evacuation === 'rescued' ? '<p>Nara foi evacuada. Você recebeu um Prego de Vida pelo resgate.</p>' : ''}
        ${victory && evacuation === 'failed' ? '<p>O Posto está livre. Você pode voltar em outra operação para resgatar Nara.</p>' : ''}
        ${forge ? '<p class="tutorial-callout"><strong>Primeira melhoria</strong> O espólio da primeira operação cobre os materiais do Manto de Vigília.</p>' : ''}
        ${encounter === 'gate' ? `<p>${victory ? 'A Linha 7 recuperou a energia. A Central já atende os primeiros pedidos de socorro.' : safe(line7Tip(profile.hero.classId))}</p>` : ''}
        ${victory && encounter === 'ruins' ? '<p>Você já tem materiais para equipar e fortalecer o Broche do Alvorecer. A primeira tentativa é garantida.</p>' : ''}
        ${discovered ? `<p><strong>${boundCurses[discovered].name}</strong> disponível para vínculo no Reino dos Céus.</p>` : ''}
        <div class="title-actions">
          ${brooch ? `<button class="button primary" data-action="equip-starter" data-value="${safe(brooch.key)}">Equipar Broche do Alvorecer</button>` : ''}
          ${forge}
          <button class="button ${brooch || forge ? 'secondary' : 'primary'}" data-action="${victory ? 'camp' : 'retry'}">${victory ? 'Seguir para Alvor' : 'Tentar novamente'} <span aria-hidden="true">→</span></button>
          ${victory && encounter === 'gate' ? '<button class="button secondary" data-action="quarantine-rescue">Atender o chamado do Posto</button>' : ''}
          ${victory && evacuation === 'failed' ? '<button class="button secondary" data-action="quarantine-rescue">Tentar o resgate novamente</button>' : ''}
          ${victory && encounter === 'watch' && !difficulty && !profile.campaign.zones.hollow?.signalRestored ? '<button class="button secondary" data-action="tunnel-signal">Investigar o Túnel do Silêncio</button>' : ''}
          ${victory && signal !== undefined && signal < tunnelSignal.frequencies ? '<button class="button secondary" data-action="tunnel-signal">Tentar recuperar o sinal</button>' : ''}
          ${victory && encounter === 'hollow' && !difficulty && !profile.campaign.zones.core?.clears ? `<button class="button secondary" data-action="substation-isolation">Ir à Subestação do Véu</button>
            <button class="small-button" data-action="relicary">Preparar equipamento</button>` : ''}
          ${victory && isolation?.phase === 'discharged' ? '<button class="button secondary" data-action="substation-isolation">Tentar isolar os relés</button>' : ''}
          ${victory && encounter === 'core' && !difficulty && !profile.campaign.zones.drowned?.clears ? '<button class="button secondary" data-action="gallery-floodgate">Ir à Galeria Submersa</button>' : ''}
          ${victory && battle.attempt.floodgate && !flood?.gateOpened ? '<button class="button secondary" data-action="gallery-floodgate">Tentar abrir a comporta</button>' : ''}
          ${victory && encounter === 'drowned' && !difficulty && !profile.campaign.zones.mothvault?.clears ? '<button class="button secondary" data-action="cistern-cover">Investigar a Cisterna das Mariposas</button>' : ''}
          ${victory && battle.attempt.cisternCover && !cistern?.protected ? '<button class="button secondary" data-action="cistern-cover">Tentar a cobertura</button>' : ''}
          ${victory && encounter === 'mothvault' && !difficulty && !profile.campaign.zones.frostpath?.clears ? '<button class="button secondary" data-action="frost-ambush">Investigar a Cobertura da Geada</button>' : ''}
          ${victory && battle.attempt.frostAmbush && !ambush?.dodged ? '<button class="button secondary" data-action="frost-ambush">Tentar evitar o salto</button>' : ''}
          ${victory && encounter === 'frostpath' && !battle.attempt.challenge && !difficulty && !profile.campaign.zones.observatory?.clears ? '<button class="button secondary" data-action="expedition" data-value="observatory">Investigar a Torre das Cinzas</button>' : ''}
          ${order ? '<button class="button secondary" data-action="dungeon-commissions">Ver encomendas</button>' : ''}
          ${victory && earned.capacityLoss && encounter !== 'ruins' ? '<button class="button secondary" data-action="relicary">Abrir Relicário</button>' : ''}
          ${victory && encounter === 'ruins' ? '<button class="button secondary" data-action="relicary" data-value="dawn-brooch">Melhorar o Broche</button>' : ''}
          ${discovered ? '<button class="button secondary" data-action="sky-vinculos">Ver Maldições</button>' : ''}
          ${drill && victory ? '<button class="button secondary" data-action="retry">Treinar novamente</button>' : victory ? '' : '<button class="button secondary" data-action="return-from-defeat">Recuar</button>'}
        </div>
      </div>
    </section>`
}
