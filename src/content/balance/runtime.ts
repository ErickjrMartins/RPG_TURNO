import { balanceDefaults } from './defaults'
import { parseBalanceConfig, type BalanceConfig } from './schema'

export const bundledBalance = parseBalanceConfig(balanceDefaults)
let installed = bundledBalance

export function installBalance(candidate: unknown): void {
  installed = parseBalanceConfig(candidate)
}

export function installedBalance(): BalanceConfig {
  return installed
}
