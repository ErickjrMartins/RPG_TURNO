import { installBalance } from '../content/balance/runtime'
import { validateStudioBalance } from '../content/balance/studio-fields'
import type { SimulationInput } from './simulations'

self.onmessage = async ({ data }: MessageEvent<{ config: unknown; input: SimulationInput }>) => {
  try {
    installBalance(validateStudioBalance(data.config, '18.0.0'))
    const { runSimulations } = await import('./simulations')
    self.postMessage({ tables: runSimulations(data.input) })
  } catch (cause) {
    self.postMessage({ error: cause instanceof Error ? cause.message : 'Simulação indisponível.' })
  }
}
