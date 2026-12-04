import { cp, mkdir, rm, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { build } from 'vite'

const output = resolve('work/sites-build/dist')
await rm(output, { recursive: true, force: true })
await mkdir(output, { recursive: true })
await cp('dist', `${output}/client`, { recursive: true })
await build({ configFile: false, publicDir: false, build: { outDir: `${output}/server`, emptyOutDir: true,
  lib: { entry: 'server/sites-worker.mjs', formats: ['es'], fileName: () => 'index.js' },
} })
await writeFile(`${output}/server/wrangler.json`, JSON.stringify({
  main: 'index.js',
  compatibility_date: '2026-06-01',
  assets: { directory: '../client', binding: 'ASSETS', run_worker_first: ['/api/*'] },
}, null, 2))
