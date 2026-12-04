import { build } from 'vite'

await build({ configFile: false, publicDir: false, build: {
  outDir: 'work/balance-server', emptyOutDir: true,
  lib: { entry: 'src/server/game-api.ts', formats: ['es'], fileName: () => 'studio-api.mjs' },
} })
