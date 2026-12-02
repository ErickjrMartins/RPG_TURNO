import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const url = process.env.AURORA_URL ?? 'http://localhost:4183/'
const browser = await chromium.launch({ executablePath: process.env.AURORA_CHROMIUM_PATH })
const classes = ['Vanguarda', 'Atirador', 'Canalizador']
const forms = ['Masculina', 'Feminina']

async function measureMotion(page) {
  return page.evaluate(async () => {
    const portrait = document.querySelector('.character-portrait')
    const canvas = portrait.querySelector('canvas')
    const brush = canvas.getContext('2d')
    const sample = (x, y, width, height) => brush.getImageData(Math.floor(x * canvas.width), Math.floor(y * canvas.height),
      Math.floor(width * canvas.width), Math.floor(height * canvas.height)).data
    const readPixels = () => [sample(0.06, 0.08, 0.88, 0.43), sample(0.06, 0.52, 0.88, 0.40)]
    const before = readPixels()
    const changed = [false, false]
    const start = performance.now()
    do {
      await new Promise(requestAnimationFrame)
      readPixels().forEach((area, index) => {
        changed[index] ||= area.some((value, pixel) => Math.abs(value - before[index][pixel]) > 4)
      })
    } while (performance.now() - start < 900 && !changed.every(Boolean))
    return { changed, transformed: getComputedStyle(portrait).transform !== 'none' }
  })
}

async function filmedFraming(page) {
  return page.locator('.character-portrait').evaluate((portrait) => {
    const frame = portrait.querySelector('canvas')
    const image = portrait.querySelector('img')
    const still = document.createElement('canvas')
    still.width = image.naturalWidth
    still.height = image.naturalHeight
    still.getContext('2d').drawImage(image, 0, 0)
    return [frame, still].map((canvas) => {
      const { width, height } = canvas
      const pixels = canvas.getContext('2d').getImageData(0, 0, width, height).data
      const rows = new Uint16Array(height)
      let left = width
      let right = -1
      let olivePixels = 0
      let alphaEnergy = 0
      let featheredPixels = 0
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const index = (y * width + x) * 4
          const alpha = pixels[index + 3]
          if (x >= 3 && x < width - 3 && y >= 3 && y < height - 3) {
            const a = index + 3
            const stride = width * 4
            const laplacian = 4 * alpha - pixels[a - 4] - pixels[a + 4] - pixels[a - stride] - pixels[a + stride]
            alphaEnergy += (laplacian / 255) ** 2
            if (alpha >= 20 && alpha <= 235) featheredPixels++
            const fringe = Math.min(pixels[a - 12], pixels[a + 12], pixels[a - stride * 3], pixels[a + stride * 3]) < 60
            const red = pixels[index]
            const green = pixels[index + 1]
            const blue = pixels[index + 2]
            if (alpha > 40 && fringe && green > 0.83 * red + 0.17 * blue + 5 && green > blue + 16) olivePixels++
          }
          if (alpha < 100) continue
          rows[y]++
          left = Math.min(left, x)
          right = Math.max(right, x)
        }
      }
      const top = rows.findIndex(Boolean)
      const bottom = rows.findLastIndex(Boolean)
      return {
        height,
        padding: Math.min(top, height - 1 - bottom, left, width - 1 - right),
        figureHeight: bottom - top + 1,
        edgeWidth: Math.max(rows[top + 2], rows[bottom - 2]),
        olivePixels,
        edgeEnergy: alphaEnergy / Math.max(1, featheredPixels),
      }
    })
  })
}

try {
  for (const viewport of [{ width: 1440, height: 960 }, { width: 390, height: 844 }]) {
    const context = await browser.newContext({ viewport, reducedMotion: 'no-preference' })
    try {
      const page = await context.newPage()
      const errors = []
      page.on('pageerror', (error) => errors.push(error.message))
      await page.goto(url)
      await page.getByRole('button', { name: 'Novo jogo' }).click()
      const canvas = page.locator('.character-motion')
      for (const hero of classes) {
        await page.getByRole('button', { name: hero, exact: true }).click()
        for (const form of forms) {
          await page.getByRole('button', { name: form, exact: true }).click()
          await canvas.waitFor({ state: 'visible' })
          const sample = await measureMotion(page)
          assert(sample.changed.every(Boolean), `${hero} - ${form}: movimento nos quadros`)
          assert.equal(sample.transformed, false, 'Os quadros não deformam o retrato')
          for (const frame of await filmedFraming(page)) {
            assert.equal(frame.height, 720, 'Resolução do retrato')
            assert(frame.padding >= 16 && frame.figureHeight >= 580, `${hero} - ${form}: figura completa e afastada das bordas`)
            if (hero === 'Atirador' && form === 'Feminina') {
              assert(frame.edgeWidth <= 56, 'O topo da cabeça e os pés terminam com contornos naturais')
            }
            if (hero === 'Canalizador' && form === 'Feminina') {
              assert(frame.padding >= 32 && frame.edgeWidth <= 60, 'A Canalizadora tem margem e uma silhueta completa')
              assert(frame.olivePixels < 180, `Contorno da Canalizadora com ${frame.olivePixels} pixels oliva`)
            }
            if (hero === 'Vanguarda' && form === 'Masculina') {
              assert(frame.edgeEnergy < 0.10, `Suavidade do contorno da Vanguarda: ${frame.edgeEnergy.toFixed(3)}`)
            }
          }
          await page.emulateMedia({ reducedMotion: 'reduce' })
          await canvas.waitFor({ state: 'hidden' })
          await page.locator('.character-art').waitFor({ state: 'visible' })
          await page.emulateMedia({ reducedMotion: 'no-preference' })
          await canvas.waitFor({ state: 'visible' })
        }
      }
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await canvas.waitFor({ state: 'hidden' })
      await page.locator('.character-art').waitFor({ state: 'visible' })
      await page.emulateMedia({ reducedMotion: 'no-preference' })
      await canvas.waitFor({ state: 'visible' })
      await page.getByRole('button', { name: /Voltar/ }).click()
      await canvas.waitFor({ state: 'detached' })
      assert.deepEqual(errors, [])
      console.log(`Seis retratos verificados em ${viewport.width}px, com movimento reduzido e troca de tela.`)
    } finally {
      await context.close()
    }
  }
} finally {
  await browser.close()
}
