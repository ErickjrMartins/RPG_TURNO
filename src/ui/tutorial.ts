import { classes, type ClassId } from '../content/classes'
import { relicSpec } from '../content/relics'
import type { Battle } from '../domain/battle'
import { firstForgeModel, firstForgeOpen, firstForgePiece } from '../domain/first-forge'
import type { Profile } from '../domain/profile'
import { equipped, reserveEquipBlock } from '../domain/relicary'
import { safe } from './html'

const lessonSkill: Record<ClassId, string> = { warrior: 'wall', archer: 'mark', mage: 'rain' }
const line7Advice: Record<ClassId, string> = {
  warrior: 'Use Muralha para proteger quem está sob pressão. O Bastião de Cinzas protege toda a formação.',
  archer: 'Marque o Custódio e concentre os disparos nele. Use o Firmamento da Caça para ampliar o dano na presa.',
  mage: 'Use Chuva Astral se os inimigos dividirem uma fileira. Se o grupo estiver ferido, prepare Renovação ou Coro Vital.',
}

export function stationLesson(battle: Battle, selected: string, skillsUsed: ReadonlySet<string>) {
  const basic = battle.skills[0]!
  if (battle.round === 1 && !skillsUsed.size) return {
    skill: basic.id, target: basic.id === selected,
    text: `Escolha ${basic.name} e toque em um alvo. O ataque básico recupera ${classes[battle.classId].resource}.`,
  }
  const technique = battle.skills.find(({ id }) => id === lessonSkill[battle.classId])
  if (technique && !skillsUsed.has(technique.id)) return {
    skill: technique.id, target: technique.id === selected,
    text: `${technique.name} custa ${technique.cost} de ${classes[battle.classId].resource}. ${technique.description}`,
  }
  return { skill: undefined, target: false, text: 'Alterne técnicas e ataques básicos. Confira a Vida e a ordem dos turnos antes de escolher o alvo.' }
}

export function line7Tip(classId: ClassId): string { return line7Advice[classId] }

export function starterBrooch(profile: Profile) {
  return profile.relicary.relics.find(({ id, key }) => id === 'dawn-brooch' && !equipped(profile.relicary, key))
}

export function firstForgeAction(profile: Profile): string {
  if (profile.campaign.firstForge !== 'supplied') return ''
  return firstForgePiece(profile)
    ? '<button class="button primary" data-action="first-forge-bag">Abrir Manto na Bolsa</button>'
    : '<button class="button primary" data-action="first-forge-recipe">Abrir receita do Manto</button>'
}

export function firstForgeBagGuide(profile: Profile): string {
  const progress = profile.campaign.firstForge
  const piece = progress === 'supplied' ? firstForgePiece(profile) : undefined
  if (piece) {
    const blocked = reserveEquipBlock(profile.relicary, piece.key)
    return `<section class="panel operation-guide" aria-label="Primeira melhoria" data-first-forge="equip">
      <div><h2>Equipe seu Manto</h2><p>${blocked ? safe(blocked) : 'Confira a mudança de Poder no HUD ao equipar a peça.'}</p></div>
      <button class="button primary" data-action="equip" data-value="${safe(piece.key)}" ${blocked ? 'disabled' : ''}>Equipar Manto de Vigília</button>
    </section>`
  }
  if (progress !== 'complete' || profile.campaign.zones.hollow?.clears) return ''
  return `<section class="panel operation-guide" aria-label="Primeira melhoria" data-first-forge="complete">
    <div><h2>Primeira melhoria concluída</h2><p>Seu Poder no HUD já considera a nova peça.</p></div>
    ${profile.campaign.zones.watch?.rescued
      ? '<button class="button primary" data-action="tunnel-signal">Investigar o Túnel do Silêncio</button>'
      : '<button class="button primary" data-action="quarantine-rescue">Resgatar Nara no Posto</button>'}
  </section>`
}

export function firstOperation(profile: Profile) {
  const brooch = starterBrooch(profile)
  const watch = profile.campaign.zones.watch
  const hollow = profile.campaign.zones.hollow
  const core = profile.campaign.zones.core
  const gallery = profile.campaign.zones.drowned
  const cistern = profile.campaign.zones.mothvault
  const rooftops = profile.campaign.zones.frostpath
  const forge = firstForgeAction(profile)
  const battle = firstForgeOpen(profile)
  if (rooftops?.clears && !profile.campaign.zones.observatory?.clears) return `<section class="panel operation-guide">
    <div><h2>${rooftops.dodged ? 'Rota pelas coberturas aberta' : 'A Cobertura foi purificada'}</h2>
      <p>A Central localizou o Vigia do Gelo Antigo na Torre das Cinzas. Prepare a formação para atravessar sua muralha.</p></div>
    <button class="button primary" data-action="expedition" data-value="observatory">Investigar a Torre das Cinzas</button>
  </section>`
  if (cistern?.clears && !rooftops?.clears) return `<section class="panel operation-guide">
    <div><h2>${cistern.covered ? 'A formação atravessou a Cisterna' : 'A Cisterna foi purificada'}</h2>
      <p>Os linces atacam pela retaguarda. Equipe a ${safe(relicSpec('veil-edge').name)} e o ${safe(relicSpec('ash-mantle').name)} antes de subir.</p></div>
    <div class="goal-actions">
      <button class="button primary" data-action="frost-ambush">Investigar a Cobertura da Geada</button>
      <button class="small-button" data-action="relicary">Preparar equipamento</button>
    </div>
  </section>`
  if (gallery?.clears && !cistern?.clears) return `<section class="panel operation-guide">
    <div><h2>${gallery.drained ? 'A Galeria voltou a escoar' : 'A Galeria foi purificada'}</h2>
      <p>O caminho leva à Cisterna das Mariposas. A equipe de Alvor avistou escamas nas paredes da passagem.</p></div>
    <button class="button primary" data-action="cistern-cover">Investigar a Cisterna das Mariposas</button>
  </section>`
  if (core?.clears && !gallery?.clears) return `<section class="panel operation-guide">
    <div><h2>${core.isolated ? 'A rede voltou a funcionar' : 'A Subestação foi purificada'}</h2>
      <p>A Central detectou outro foco nas galerias de drenagem. Equipe as recompensas da campanha antes de enfrentar a enchente.</p></div>
    <div class="goal-actions">
      <button class="button primary" data-action="gallery-floodgate">Ir à Galeria Submersa</button>
      <button class="small-button" data-action="relicary">Preparar equipamento</button>
    </div>
  </section>`
  if (hollow?.clears && !core?.clears) return `<section class="panel operation-guide">
    <div><h2>${hollow.signalRestored ? 'A Central recebeu o sinal' : 'A Subestação do Véu'}</h2>
      <p>A interferência vem da rede elétrica. Isole os relés e derrote a Calamidade do Véu.</p>
      <p>Equipe ${safe(relicSpec('veil-edge').name)} e ${safe(relicSpec('ash-mantle').name)} para preparar a formação.</p></div>
    <div class="goal-actions">
      <button class="button primary" data-action="substation-isolation">Ir à Subestação do Véu</button>
      <button class="small-button" data-action="relicary">Preparar equipamento</button>
    </div>
  </section>`
  if (hollow?.clears) return ''
  if (watch?.rescued) return `<section class="panel operation-guide">
    <div><h2>Nara voltou à Central</h2><p>${forge ? 'Prepare o Manto de Vigília antes de seguir para o Túnel.' : 'Ela ouviu os últimos pedidos de socorro vindos do Túnel do Silêncio. A equipe está pronta para investigar.'}</p></div>
    <div class="goal-actions">${forge}<button class="button ${forge ? 'secondary' : 'primary'}" data-action="tunnel-signal">Investigar o Túnel do Silêncio</button></div>
  </section>`
  if (profile.completed.includes('gate')) return `<section class="panel operation-guide">
    <div><h2>${watch?.clears ? 'Falta tirar Nara do distrito' : 'A Linha 7 voltou a operar'}</h2>
      <p>${battle ? `Vença no Posto e garanta os materiais para fabricar o ${relicSpec(firstForgeModel).name}.`
        : forge ? 'Prepare o Manto de Vigília para proteger a retirada de Nara.' : 'A socorrista Nara aguarda evacuação no Posto da Quarentena. Cubra a retirada dela e neutralize o núcleo.'}</p></div>
    <div class="goal-actions">${battle ? '<button class="button primary" data-action="missions">Ver missão no mapa</button>' : forge}
    <button class="button ${battle || forge ? 'secondary' : 'primary'}" data-action="quarantine-rescue">Resgatar no Posto</button></div>
  </section>`
  const name = relicSpec('dawn-brooch').name
  return `<section class="panel operation-guide">
    <div><h2>${brooch ? 'Prepare sua primeira operação' : 'Atravesse o Bloqueio'}</h2>
      <p>${brooch ? `Equipe o ${safe(name)} para aumentar seu Ataque e sua Defesa. Depois siga para a Linha 7.` : 'O Custódio defende a Linha 7. Use o que aprendeu na Estação Aurora e fique atento quando ele mudar de fase.'}</p></div>
    ${brooch ? `<button class="button primary" data-action="equip-starter" data-value="${safe(brooch.key)}">Equipar ${safe(name)}</button>` : '<button class="button primary" data-action="gate">Ir ao Bloqueio</button>'}
  </section>`
}
