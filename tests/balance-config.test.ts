import { describe, expect, it } from 'vitest'
import { balance, parseBalanceConfig } from '../src/content/balance'

describe('configuração de balanceamento', () => {
  it('carrega uma revisão serializável e devolve uma cópia imutável', () => {
    const input = { ...balance, experience: { ...balance.experience, hero: { ...balance.experience.hero, baseXp: 110 } } }
    const candidate = parseBalanceConfig(JSON.parse(JSON.stringify(input)))
    expect(candidate).toMatchObject({ schemaVersion: 13, revision: '13.0.0' })
    expect(candidate.experience.hero.baseXp).toBe(110)
    expect(balance.experience.hero.baseXp).toBe(100)
    expect(Object.isFrozen(candidate.experience.hero)).toBe(true)
    expect(Object.isFrozen(candidate.economy.city.upgrades.council)).toBe(true)
    expect(Object.isFrozen(candidate.economy.city.upgrades.council[0])).toBe(true)
    expect(Object.isFrozen(candidate.loot.zones.watch.materials)).toBe(true)
  })

  it('preserva campos pendentes e valida limiares futuros antes da ativação', () => {
    expect(balance.experience.hero.maxLevel).toBe(100)
    expect(balance.experience.hero.xpThresholds).toBeNull()
    expect(balance.crafting.recipes).toHaveLength(8)
    expect(balance.enhancement.successChance).toBeNull()
    expect(balance.combatPower.weights).toMatchObject({ criticalChance: 300, maxHealth: 1, maxMana: 0.5 })
    const candidate = (xpThresholds: number[], maxLevel: number) => ({
      ...balance, experience: { ...balance.experience, hero: { ...balance.experience.hero, xpThresholds, maxLevel } },
    })
    expect(parseBalanceConfig(candidate([0, 100, 240], 3)).experience.hero.xpThresholds).toEqual([0, 100, 240])
    expect(() => parseBalanceConfig(candidate([10, 100], 2))).toThrow('experience.hero.xpThresholds')
    expect(() => parseBalanceConfig(candidate([0, 100, 100], 3))).toThrow('experience.hero.xpThresholds')
    expect(() => parseBalanceConfig(candidate([0, 100], 3))).toThrow('experience.hero.maxLevel')
  })

  it.each([-0.01, 1.01, Number.NaN, Number.POSITIVE_INFINITY, '0.2'])('rejeita chance inválida %s', (rate) => {
    const watch = { ...balance.loot.zones.watch, rate }
    const input = { ...balance, loot: { ...balance.loot, zones: { ...balance.loot.zones, watch } } }
    expect(() => parseBalanceConfig(input)).toThrow('loot.zones.watch.rate')
  })

  it('aceita as extremidades das chances e recusa multiplicador zero', () => {
    const input = { ...balance, enhancement: { ...balance.enhancement, successChance: 0 }, loot: { ...balance.loot, voidShare: 1 } }
    expect(parseBalanceConfig(input).enhancement.successChance).toBe(0)
    expect(parseBalanceConfig(input).loot.voidShare).toBe(1)
    expect(() => parseBalanceConfig({ ...balance, enemies: { ...balance.enemies, bossMultiplier: 0 } })).toThrow('enemies.bossMultiplier')
  })

  it('rejeita materiais desconhecidos e quantidades fracionárias', () => {
    const withMaterials = (materials: Record<string, number>) => ({
      ...balance, loot: { ...balance.loot, fixed: { ...balance.loot.fixed, ruins: materials } },
    })
    expect(() => parseBalanceConfig(withMaterials({ 'cinza-invalida': 1 }))).toThrow('loot.fixed.ruins.cinza-invalida')
    expect(() => parseBalanceConfig(withMaterials({ ash: 1.5 }))).toThrow('loot.fixed.ruins.ash')
  })

  it('impede versões incompatíveis, limites contraditórios e campos desconhecidos', () => {
    expect(() => parseBalanceConfig({ ...balance, schemaVersion: 3 })).toThrow('schemaVersion')
    expect(() => parseBalanceConfig({ ...balance, revision: 'teste' })).toThrow('revision')
    expect(() => parseBalanceConfig({ ...balance, xpPorNivel: 10 })).toThrow('xpPorNivel')
    expect(() => parseBalanceConfig({
      ...balance, combat: { ...balance.combat, critical: { ...balance.combat.critical, maxChance: 0.01 } },
    })).toThrow('combat.critical')
    expect(() => parseBalanceConfig({
      ...balance, enhancement: { ...balance.enhancement, grade: { ...balance.enhancement.grade, max: 1 } },
    })).toThrow('enhancement.grade')
    expect(() => parseBalanceConfig({
      ...balance, dungeonRewards: { ...balance.dungeonRewards, sweep: { ...balance.dungeonRewards.sweep, energyPerSweep: 6 } },
    })).toThrow('dungeonRewards.sweep')
    expect(() => parseBalanceConfig({
      ...balance, economy: { ...balance.economy, inventory: { ...balance.economy.inventory, maxCapacity: 119 } },
    })).toThrow('economy.inventory')
    expect(() => parseBalanceConfig({
      ...balance, economy: { ...balance.economy, city: { ...balance.economy.city, goldLimits: [500] } },
    })).toThrow('economy.city')
  })
})
