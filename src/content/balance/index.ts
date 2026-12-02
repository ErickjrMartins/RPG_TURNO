import { balanceDefaults } from './defaults'
import { parseBalanceConfig } from './schema'

export const balance = parseBalanceConfig(balanceDefaults)
export { parseBalanceConfig, type BalanceConfig } from './schema'
