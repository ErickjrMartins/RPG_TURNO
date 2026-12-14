import { expect, it } from 'vitest'
import { balance } from '../src/content/balance'
import { xpAtLevel } from '../src/domain/experience'
import { expeditionMaterials, materialExpeditions } from '../src/domain/material-expeditions'
import { newProfile, type Profile } from '../src/domain/profile'

function prepared(level: number): Profile {
  const profile = newProfile('Lia de Alvor', 'warrior', 'feminine')
  return { ...profile, hero: { ...profile.hero, xp: xpAtLevel(level) }, completed: ['ruins', 'gate'] }
}

it('prioriza uma fonte aberta e identifica materiais garantidos ou possíveis', () => {
  const profile = prepared(5)
  const sources = materialExpeditions(profile, 'ash')
  expect(sources[0]).toMatchObject({ selection: { encounter: 'watch' } })
  expect(sources[0]?.blocked).toBeUndefined()
  expect(sources.find(({ selection }) => selection.encounter === 'observatory')?.blocked).toBeDefined()
  expect(expeditionMaterials(profile, { encounter: 'watch' })).toContain('ash')
})

it('aponta o desafio de tier que entrega o minério e marca seus requisitos', () => {
  const profile = prepared(3)
  expect(materialExpeditions(profile, 'material-4-ore')).toEqual([
    expect.objectContaining({ selection: { encounter: 'observatory', challenge: true, tier: 4 },
      blocked: 'Desbloqueie Torre das Cinzas.' }),
  ])
  expect(expeditionMaterials(profile, { encounter: 'observatory', challenge: true, tier: 4 })).not.toContain('material-4-ore')
  expect(expeditionMaterials(profile, { encounter: 'observatory', challenge: true, tier: 4 }, 30)).toContain('material-4-ore')
  expect(materialExpeditions(profile, 'dungeon-4-seal')).toContainEqual(
    expect.objectContaining({ selection: expect.objectContaining({ tier: 4, difficulty: 'normal' }) }),
  )
})

it('mostra o projeto no desafio e na masmorra do tier de origem', () => {
  const { tier, blueprint } = balance.crafting.signature
  const sources = materialExpeditions(prepared(30), blueprint)
  expect(sources.map(({ selection }) => selection.tier)).toEqual([tier, tier])
  expect(sources.some(({ selection }) => selection.difficulty === 'normal')).toBe(true)
})
