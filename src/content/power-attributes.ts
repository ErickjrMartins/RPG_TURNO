export const powerAttributeKeys = [
  'maxHealth', 'physicalAttack', 'magicAttack', 'generalDefense', 'physicalDefense', 'magicDefense',
  'criticalChance', 'bonusCriticalDamage', 'attackSpeed', 'penetration', 'maxMana',
  'formationSpeed', 'damageReduction', 'resistance', 'affinity',
] as const

export const percentagePowerAttributes = ['criticalChance', 'bonusCriticalDamage', 'attackSpeed', 'formationSpeed', 'damageReduction'] as const
export type PowerAttribute = typeof powerAttributeKeys[number]
