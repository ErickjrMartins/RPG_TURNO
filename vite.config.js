import { createPlazaMiddleware } from './server/plaza.mjs'
import { createLobbyMiddleware } from './server/lobby.mjs'
import { createLocalTestAdminMiddleware } from './server/test-admin.mjs'
import { defineConfig } from 'vite'

export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [{
    name: 'aurora-plaza',
    configureServer(server) {
      server.middlewares.use(createPlazaMiddleware())
      server.middlewares.use(createLobbyMiddleware({
        lobbyPath: '/api/lobby', lobbyBodyLimit: 1024,
        handleLobby: async (...args) => (await server.ssrLoadModule('/src/server/lobby-api.ts')).handleLobby(...args),
      }))
      server.middlewares.use(createLocalTestAdminMiddleware(false))
    },
    configurePreviewServer(server) {
      server.middlewares.use(createPlazaMiddleware())
      server.middlewares.use(createLocalTestAdminMiddleware(false))
    },
  }],
  test: { include: ['tests/**/*.test.{ts,mjs}'] },
  worker: { format: 'es' },
  build: {
    // Phaser is a separately loaded engine chunk. Keep a size warning above its current baseline.
    chunkSizeWarningLimit: 1250,
    ...(mode === 'portable' ? {
      outDir: 'work/portable-build',
      modulePreload: false,
      rolldownOptions: { output: { codeSplitting: false } },
    } : {}),
  },
}))
