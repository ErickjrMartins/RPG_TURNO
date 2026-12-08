import { classes, type ClassId } from '../content/classes'
import { relicSpec } from '../content/relics'
import type { Battle } from '../domain/battle'
import type { Profile } from '../domain/profile'
import { equipped } from '../domain/relicary'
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

export function firstOperation(profile: Profile) {
  const brooch = starterBrooch(profile)
  const watch = profile.campaign.zones.watch
  const hollow = profile.campaign.zones.hollow
  if (hollow?.signalRestored && !profile.campaign.zones.core?.clears) return `<section class="panel operation-guide">
    <div><h2>A Central recebeu o sinal</h2><p>A transmissão indicou que a interferência vinha da Subestação do Véu.</p></div>
    <button class="button primary" data-action="expedition" data-value="core">Ir à Subestação do Véu</button>
  </section>`
  if (hollow?.clears) return ''
  if (watch?.rescued) return `<section class="panel operation-guide">
    <div><h2>Nara voltou à Central</h2><p>Ela ouviu os últimos pedidos de socorro vindos do Túnel do Silêncio. A equipe está pronta para investigar.</p></div>
    <button class="button primary" data-action="tunnel-signal">Investigar o Túnel do Silêncio</button>
  </section>`
  if (profile.completed.includes('gate')) return `<section class="panel operation-guide">
    <div><h2>${watch?.clears ? 'Falta tirar Nara do distrito' : 'A Linha 7 voltou a operar'}</h2>
      <p>A socorrista Nara aguarda evacuação no Posto da Quarentena. Cubra a retirada dela e neutralize o núcleo.</p></div>
    <button class="button primary" data-action="quarantine-rescue">Resgatar no Posto</button>
  </section>`
  const name = relicSpec('dawn-brooch').name
  return `<section class="panel operation-guide">
    <div><h2>${brooch ? 'Prepare sua primeira operação' : 'Atravesse o Bloqueio'}</h2>
      <p>${brooch ? `Equipe o ${safe(name)} para aumentar seu Ataque e sua Defesa. Depois siga para a Linha 7.` : 'O Custódio defende a Linha 7. Use o que aprendeu na Estação Aurora e fique atento quando ele mudar de fase.'}</p></div>
    ${brooch ? `<button class="button primary" data-action="equip-starter" data-value="${safe(brooch.key)}">Equipar ${safe(name)}</button>` : '<button class="button primary" data-action="gate">Ir ao Bloqueio</button>'}
  </section>`
}
