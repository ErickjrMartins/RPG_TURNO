import { encounters } from './adventure'
import { balance } from './balance'
import { regions, zones, type ZoneId } from './campaign'
import { equipmentTiers, tierChallengeZone } from './equipment-tiers'
import { dungeonRoute, dungeonRoutes } from './dungeons'
import type { BaseStockId } from './base-materials'
import { familyMaterialId } from './material-families'
import { familyMaterial, materialSpec, type StockId } from './materials'

export function materialOrigins(id: StockId): string[] {
  const dungeon = dungeonRoutes.find(({ materialId }) => materialId === id)
  if (dungeon) return [`Masmorra T${dungeon.tier.id} · ${dungeon.name}`]
  const material = familyMaterial(id)
  const tower = zones[tierChallengeZone].name
  if (material) {
    if (material.tier === 1) return balance.materials.families[material.family].drop.regions.map((region) => regions[region])
    const lower = materialSpec(familyMaterialId(material.tier - 1, material.family)).name
    return [`Desafio T${material.tier} da ${tower}`, `Fundição de ${lower} na Oficina`,
      ...(material.family === 'ore' ? [`Concentração de resíduos T${material.tier} na Oficina`] : [])]
  }
  const residue = equipmentTiers.find(({ materialId }) => materialId === id)
  if (residue && residue.id > 1) {
    const ownDungeon = dungeonRoute(residue.id)
    return [`Desafio T${residue.id} da ${tower}`, ...(ownDungeon ? [ownDungeon.name] : [])]
  }
  if (id === balance.crafting.signature.blueprint) return [`Primeira vitória com o projeto ainda por obter no Desafio T${balance.crafting.signature.tier} da ${tower}`]
  const baseId = id as BaseStockId
  const loot = balance.loot
  const starts = (['ruins', 'gate'] as const).filter((stage) => loot.fixed[stage][baseId]).map((stage) => encounters[stage].name)
  const expeditions: string[] = (Object.keys(zones) as ZoneId[]).filter((stage) => loot.zones[stage].materials[baseId]
    || loot.tables.dungeons[stage].some(({ item }) => item === id) || loot.tables.bosses[stage].some(({ item }) => item === id))
    .map((stage) => zones[stage].name)
  if (id === 'ichor' || id === 'curse-core') expeditions.unshift('Primeira Purificação de expedições solo')
  const conversion = Object.values(balance.materials.families).some(({ recycle }) => recycle.output === id) ? ['Conversão na Oficina de Materiais'] : []
  return [...new Set([...starts, ...expeditions, ...conversion])]
}
