import { build } from 'vite'

await build({ configFile: false, publicDir: false, build: {
  outDir: 'work/balance-server', emptyOutDir: true,
  lib: { entry: 'src/studio/api.ts', formats: ['es'], fileName: () => 'studio-api.mjs' },
} })
