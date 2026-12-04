import { balanceDefaults, legacyBalanceDefaults } from './defaults'
import { parseBalanceConfig, type BalanceConfig } from './schema'

export const legacyBalance = parseBalanceConfig(legacyBalanceDefaults)
export const bundledBalance = parseBalanceConfig(balanceDefaults)
export let balance = bundledBalance

export function installBalance(config: BalanceConfig): void {
  balance = config
}

// Load storage before entering this scope. A turn or quote resolves synchronously in one revision.
export function withBalance<Result>(config: BalanceConfig, run: () => Result extends PromiseLike<unknown> ? never : Result): Result {
  const previous = balance
  balance = config
  try {
    return run()
  } finally {
    balance = previous
  }
}
