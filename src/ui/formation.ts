import { combatantArt } from '../assets'
import { troops, type TroopId } from '../content/adventure'
import { boundCurses } from '../content/bindings'
import { heroVisualArt, profileLook } from '../game/hero-appearance'
import { bindingRank } from '../domain/bindings'
import { curseFormationSlot, heroFormationSlot } from '../domain/formation'
import { levelFor, recruitAttributes, trainingCost, type Profile } from '../domain/profile'
import { safe } from './html'

const lanes = ['esquerda', 'centro', 'direita'] as const
const rows = [
  { name: 'Linha de frente', slots: [0, 1, 2] },
  { name: 'Retaguarda', slots: [3, 4, 5] },
] as const

export interface FormationViewState {
  recruit?: TroopId
  notice: string
}

export function formationView(profile: Profile, state: FormationViewState): string {
  const { hero, recruits, bindings } = profile
  const curseId = bindings.active
  const curseSlot = curseId ? curseFormationSlot(recruits) : undefined
  const selected = recruits.find(({ id }) => id === state.recruit)
  const picked = selected ? troops[selected.id].name : undefined
  const hint = picked ? `${picked} selecionado. Escolha uma posição destacada.`
    : recruits.length ? 'Selecione um aliado para mudar sua posição.' : 'Recrute um aliado para montar sua formação.'

  return `<section class="field-formation" aria-labelledby="formation-title">
    <div class="formation-head"><h3 id="formation-title">Formação</h3><span>${recruits.length + 1 + Number(curseSlot !== undefined)}/6 posições</span></div>
    <div class="formation-board">
      ${rows.map(({ name, slots }) => `<fieldset class="formation-row">
        <legend>${name}</legend>
        <div class="formation-slots">${slots.map((slot, lane) => {
          const location = `${name} · ${lanes[lane]}`
          const recruit = recruits.find((entry) => entry.slot === slot)
          if (slot === heroFormationSlot) {
            return `<div class="formation-spot formation-leader" role="group" data-formation-slot="${slot}" aria-label="${safe(hero.name)} · ${location} · posição do líder">
              <img src="${heroVisualArt(profileLook(profile))}" alt="" width="64" height="64">
              <strong>${safe(hero.name)}</strong><small>Líder · Nv. ${levelFor(hero.xp)}</small>
            </div>`
          }
          if (recruit) {
            const { id, level } = recruit
            const { name: troop } = troops[id]
            return `<button class="formation-spot formation-recruit" data-formation-slot="${slot}" data-recruit="${id}" data-action="formation-spot" data-value="${slot}"
              aria-pressed="${selected?.id === id}" aria-label="${troop} · ${location}" ${profile.pending ? 'disabled' : ''}>
              <img src="${combatantArt(id)}" alt="" width="64" height="64"><strong>${troop}</strong><small>Nv. ${level}</small>
            </button>`
          }
          const destination = !!picked && !profile.pending
          const curse = curseId && curseSlot === slot ? boundCurses[curseId] : undefined
          const label = destination ? `Mover ${picked} para ${location}${curse ? ' (vínculo se ajusta)' : ''}`
            : curse ? `${curse.name} · ${location} · posição automática` : `${location} · vaga livre`
          return `<button class="formation-spot ${curse ? 'formation-curse' : 'formation-empty'}" data-formation-slot="${slot}" data-action="formation-spot" data-value="${slot}" aria-label="${label}" ${destination ? 'data-destination="true"' : 'disabled'}>
            ${curse && curseId ? `<img src="${combatantArt(curseId)}" alt="" width="64" height="64"><strong>${curse.name}</strong><small>${destination ? 'Cede a vaga' : `Vínculo · Grau ${bindingRank(bindings, curseId)}`}</small>`
              : `<i aria-hidden="true"></i><strong>${destination ? 'Mover aqui' : 'Livre'}</strong><small>${lanes[lane]}</small>`}
          </button>`
        }).join('')}</div>
      </fieldset>`).join('')}
    </div>
    <p class="formation-hint" role="status">${profile.pending ? 'Conclua o encontro em andamento para mudar a formação.' : safe(state.notice || hint)}</p>
    ${curseId ? '<p class="formation-note">O vínculo se ajusta às vagas livres nas expedições da campanha.</p>' : ''}
    <div class="formation-roster" aria-label="Recrutar e treinar">
      ${(Object.keys(troops) as TroopId[]).map((id) => {
        const { name, role, gold, supplies } = troops[id]
        const recruit = recruits.find((entry) => entry.id === id)
        if (!recruit) {
          const blocked = !!profile.pending || profile.gold < gold || profile.supplies < supplies
          return `<article class="formation-roster-card">
            <img src="${combatantArt(id)}" alt="" width="48" height="48">
            <div><strong>${name}</strong><small>${role}</small></div>
            <button class="small-button" data-action="hire" data-value="${id}" ${blocked ? 'disabled' : ''}>Recrutar · ${gold} créditos + ${supplies} prov.</button>
          </article>`
        }
        const { hp, power, defense } = recruitAttributes(recruit, profile.relicary)
        const canTrain = recruit.level < profile.city.buildings.barracks.level
        const cost = trainingCost(recruit.level)
        const blocked = !!profile.pending || profile.gold < cost.gold || profile.supplies < cost.supplies
        return `<article class="formation-roster-card">
          <img src="${combatantArt(id)}" alt="" width="48" height="48">
          <div><strong>${name} · Nv. ${recruit.level}</strong><small>${hp} Vida · ${power} Ataque · ${defense} Defesa</small></div>
          ${canTrain ? `<button class="small-button" data-action="train" data-value="${id}" ${blocked ? 'disabled' : ''}>Treinar ${name} · ${cost.gold} créditos + ${cost.supplies} prov.</button>` : ''}
        </article>`
      }).join('')}
    </div>
  </section>`
}
