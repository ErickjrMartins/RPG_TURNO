import 'fake-indexeddb/auto'
import { afterEach, expect, it, vi } from 'vitest'
import { heroArt } from '../src/content/classes'
import { equipmentOutfits, outfitCatalog } from '../src/content/equipment-outfits'
import { xpAtLevel } from '../src/domain/experience'
import { attributesFor, equip, newProfile, startAttempt, unequip } from '../src/domain/profile'
import { addRelic } from '../src/domain/relicary'
import { heroOutfit, heroVisualArt, profileLook } from '../src/game/hero-appearance'
import { SaveRepository } from '../src/persistence/save'

const catalog = equipmentOutfits as Map<string, NonNullable<ReturnType<typeof equipmentOutfits.get>>>
const fighter = { classId: 'warrior', presentation: 'feminine' } as const

function sprites(prefix: string) {
  return {
    front: `${prefix}-front.webp`, back: `${prefix}-back.webp`, side: `${prefix}-side.webp`,
    attack: `${prefix}-attack.webp`, walk: `${prefix}-walk.webp`, motion: { warrior: `${prefix}-motion.webp` },
  }
}

function insert(id: string, prefix: string): void {
  const entry = outfitCatalog([{ id, variants: { 'warrior-feminine': sprites(prefix) } }]).get(id)!
  catalog.set(id, entry)
}

class TestImage {
  src = ''
  naturalWidth = 512
  naturalHeight = 512

  async decode() {
    if (this.src.endsWith('broken-motion.webp')) throw new Error('Arquivo ausente.')
    if (this.src.endsWith('-walk.webp')) {
      this.naturalWidth = 2048
      this.naturalHeight = 1536
    }
    if (this.src.endsWith('-motion.webp')) this.naturalWidth = this.naturalHeight = 2048
  }
}

afterEach(() => {
  for (const id of ['ash-mantle', 'tier-4-armor', 'broken-mantle', 'working-mantle', 'base']) catalog.delete(id)
  vi.unstubAllGlobals()
})

it('separa classe e gênero e descarta variantes incompletas ou com paths fora do catálogo', () => {
  const complete = sprites('vigilia')
  const manifest = outfitCatalog([{ id: 'ash-mantle', variants: {
    'warrior-feminine': complete,
    'warrior-masculine': { ...complete, back: '../invalido.webp' },
    'mage-feminine': complete,
  } }])
  expect(manifest.get('ash-mantle')?.variants).toEqual({ 'warrior-feminine': complete })
})

it('usa um conjunto pronto inteiro enquanto o próximo falha e mantém a identidade das outras variantes', async () => {
  vi.stubGlobal('Image', TestImage)
  insert('working-mantle', 'working')
  insert('broken-mantle', 'broken')
  const previous = { ...fighter, outfit: 'working-mantle' }
  const next = { ...fighter, outfit: 'broken-mantle', previousOutfits: ['working-mantle'] }
  expect(heroVisualArt(previous)).toBe(heroArt(fighter.classId, fighter.presentation))
  await vi.waitFor(() => expect(heroOutfit(previous)?.id).toBe('working-mantle'))
  expect(heroVisualArt(next, 'back')).toMatch(/working-back\.webp$/)
  expect(heroVisualArt(next, 'attack')).toMatch(/working-attack\.webp$/)
  expect(heroOutfit({ ...next, presentation: 'masculine' })).toBeUndefined()
  expect(heroOutfit({ ...next, classId: 'archer' })).toBeUndefined()
})

it('persiste manto e visual de reserva, recalcula atributos e restaura o padrão ao desequipar', async () => {
  insert('ash-mantle', 'vigilia')
  const hero = newProfile('Iara', fighter.classId, fighter.presentation)
  hero.relicary = addRelic(addRelic(hero.relicary, 'ash-mantle', 'vigilia'), 'tier-4-armor', 'armadura')
  expect(() => equip(hero, 'armadura')).toThrow(/nível/i)
  const profile = { ...hero, hero: { ...hero.hero, xp: xpAtLevel(50) } }
  const ready = equip(profile, 'vigilia')
  expect(attributesFor(ready).hp).toBeGreaterThan(attributesFor(profile).hp)
  const next = equip(ready, 'armadura')
  expect(profileLook(next)).toMatchObject({ outfit: 'tier-4-armor', previousOutfits: ['ash-mantle'] })
  const repository = await SaveRepository.open()
  try {
    const saved = await repository.commit(null, () => next)
    const restored = (await repository.load())!
    expect(profileLook(restored)).toEqual(profileLook(next))
    expect(() => unequip(restored, 'mantle', 'vigilia')).toThrow(/mudou/)
    expect(() => unequip(startAttempt(restored, 'ruins', 7), 'mantle', 'armadura')).toThrow(/base/)
    const clear = await repository.commit(saved.revision, (current) => unequip(current!, 'mantle', 'armadura'))
    expect(profileLook(clear).outfit).toBeUndefined()
    expect(clear.relicary.mantleLooks).toBeUndefined()
    expect(clear.relicary.relics).toHaveLength(2)
    expect(attributesFor(clear).hp).toBe(attributesFor(profile).hp)
    expect((await repository.load())?.relicary.slots.mantle).toBeUndefined()
  } finally {
    repository.close()
  }
})
