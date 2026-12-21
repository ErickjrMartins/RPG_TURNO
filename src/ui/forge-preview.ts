import { gearSlots } from '../content/relics'
import { combatPowerFor } from '../domain/combat-power'
import { equipmentBlock } from '../domain/equipment-scaling'
import { heroGearWearer, type Profile } from '../domain/profile'
import { equipRelic, quickEquipSlot, reserveEquipBlock, type Relic } from '../domain/relicary'

export function forgePowerPreview(profile: Profile, next: Relic, operation: 'craft' | 'strengthen', before = combatPowerFor(profile)) {
  const { relicary } = profile
  const stored = operation === 'strengthen' ? relicary.relics.find((item) => item.key === next.key) : undefined
  if (stored && Object.values(relicary.slots).includes(next.key)) {
    const relics = relicary.relics.map((item) => item === stored ? next : item)
    return { before, after: combatPowerFor({ ...profile, relicary: { ...relicary, relics } }), label: 'Após o fortalecimento', slot: undefined }
  }

  let key = next.key
  if (!stored) while (relicary.relics.some((item) => item.key === key)) key += '-preview'
  const slot = quickEquipSlot(relicary, { ...next, key })
  const label = `Ao equipar · ${gearSlots[slot]}`
  const restriction = (stored && reserveEquipBlock(relicary, stored.key)) ?? equipmentBlock(next, heroGearWearer(profile.hero))
  if (restriction) return { before, label, restriction, slot }

  // A fabricação e seus custos continuam sujeitos à receita. Esta ficha hipotética compara somente o equipamento.
  const relics = stored ? relicary.relics.map((item) => item === stored ? next : item) : [{ ...next, key }, ...relicary.relics]
  const projected = equipRelic({ ...relicary, relics }, key, slot)
  return { before, after: combatPowerFor({ ...profile, relicary: projected }), label, slot }
}
