import { withBalance } from '../content/balance/runtime'
import { validateStudioBalance } from '../content/balance/studio-fields'
import type { SimulationInput } from './simulations'

self.onmessage = async ({ data }: MessageEvent<{ config: unknown; input: SimulationInput }>) => {
  try {
    const config = validateStudioBalance(data.config)
    const { runSimulations } = await import('./simulations')
    self.postMessage({ tables: withBalance(config, () => runSimulations(data.input)) })
  } catch (cause) {
    self.postMessage({ error: cause instanceof Error ? cause.message : 'Simulação indisponível.' })
  }
}
