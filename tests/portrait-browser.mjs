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
    const readPixels = () => [sample(0, 0, 0.60, 0.36), sample(0, 0.50, 0.62, 0.42), sample(0.38, 0.32, 0.17, 0.17)]
    const before = readPixels()
    const changed = [false, false, false]
    const vertical = []
    let rigid = true
    const start = performance.now()
    do {
      await new Promise(requestAnimationFrame)
      readPixels().forEach((area, index) => {
        changed[index] ||= area.some((value, pixel) => Math.abs(value - before[index][pixel]) > 4)
      })
      const transform = new DOMMatrix(getComputedStyle(portrait).transform)
      rigid &&= transform.a === 1 && transform.b === 0 && transform.c === 0 && transform.d === 1 && transform.e === 0
      vertical.push(transform.f)
    } while (performance.now() - start < 900 && !(changed[0] && changed[1] &&
      (portrait.classList.contains('is-source-motion') || Math.min(...vertical) < -0.2)))
    return { changed, rigid, filmed: portrait.classList.contains('is-source-motion'), rise: Math.min(...vertical), height: portrait.offsetHeight }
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
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          if (pixels[(y * width + x) * 4 + 3] < 100) continue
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
          if (hero !== 'Vanguarda') {
            assert(sample.filmed && sample.changed[0] && sample.changed[1], `${hero} - ${form}: atlas filmado em movimento`)
            assert(sample.rigid && sample.rise === 0, 'O retrato filmado preserva a posição original')
            for (const frame of await filmedFraming(page)) {
              assert.equal(frame.height, 720, 'Resolução do retrato')
              assert(frame.padding >= 16 && frame.figureHeight >= 580, `${form}: figura completa e afastada das bordas`)
              if (hero === 'Atirador' && form === 'Feminina') {
                assert(frame.edgeWidth <= 56, 'O topo da cabeça e os pés terminam com contornos naturais')
              }
            }
            await page.emulateMedia({ reducedMotion: 'reduce' })
            await canvas.waitFor({ state: 'hidden' })
            await page.locator('.character-art').waitFor({ state: 'visible' })
            await page.emulateMedia({ reducedMotion: 'no-preference' })
            await canvas.waitFor({ state: 'visible' })
          } else {
            assert.deepEqual(sample.changed, [true, true, false], `${hero} - ${form}: pontas móveis, torso fixo`)
            assert(sample.rigid && sample.rise < -0.2 && sample.rise >= -sample.height * 0.0055 - 0.1, 'Respiração vertical sem alterar proporções')
          }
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
