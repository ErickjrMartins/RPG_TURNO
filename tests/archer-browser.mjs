import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { showsMirroredRestPose } from './arena-facing.mjs'

const url = process.env.AURORA_URL ?? 'http://localhost:4183/'
const browser = await chromium.launch({ executablePath: process.env.AURORA_CHROMIUM_PATH })
const forms = [['Masculina', 'Ari'], ['Feminina', 'Liora']]

async function enterBattle(page, presentation, name) {
  await page.addInitScript(() => {
    window.archerSounds = []
    const play = HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play = function () {
      const name = this.src.match(/archer-(charge|flight|flight-fall)\.mp3$/)?.[1]
      if (name) {
        const sound = { name, rate: this.playbackRate, playing: false }
        window.archerSounds.push(sound)
        const playback = play.call(this)
        void playback.then(() => { sound.playing = true }, () => {})
        return playback
      }
      return play.call(this)
    }
  })
  await page.goto(url)
  await page.getByRole('button', { name: 'Novo jogo' }).click()
  await page.getByRole('button', { name: 'Atirador', exact: true }).click()
  await page.getByRole('button', { name: presentation, exact: true }).click()
  await page.getByRole('textbox', { name: 'Nome do herói' }).fill(name)
  await page.getByRole('button', { name: 'Começar aventura' }).click()
  await page.locator('.target[data-value="crawler"]').waitFor()
}

async function verifyAttacks(presentation, name) {
  const mobile = presentation === 'Feminina'
  const context = await browser.newContext({
    reducedMotion: 'no-preference',
    ...(mobile ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } : {}),
  })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  try {
    await enterBattle(page, presentation, name)
    if (mobile) {
      const skip = page.getByRole('button', { name: 'Pular efeitos' })
      await skip.click()
      assert(await showsMirroredRestPose(page, 'archer'), 'A Atiradora repousa olhando para os adversários')
      await skip.click()
    }

    const enemy = page.getByRole('meter', { name: 'Vida de Rastejante de Concreto' })
    const before = Number(await enemy.getAttribute('aria-valuenow'))
    await page.evaluate(() => {
      document.querySelector('.target[data-value="crawler"]').click()
      document.querySelector('[data-action="pause"]').click()
    })
    await page.getByRole('heading', { name: 'Em pausa' }).waitFor()
    assert.equal(await page.locator('.target').count(), 0)
    assert.equal(Number(await enemy.getAttribute('aria-valuenow')), before)
    assert.deepEqual(await page.evaluate(() => window.archerSounds), [])

    if (presentation === 'Masculina') await page.getByRole('button', { name: 'Velocidade 1 vezes' }).click()
    // The flight crosses a clear part of the canvas before the target loses life.
    const sawFlight = await page.evaluate((health) => new Promise((resolve) => {
      document.querySelector('[data-action="pause"]').click()
      const canvas = document.querySelector('.arena-canvas canvas')
      const drawing = canvas.getContext('2d', { willReadFrequently: true })
      const timeout = performance.now() + 2500
      const scan = () => {
        const meter = document.querySelector('[aria-label="Vida de Rastejante de Concreto"]')
        if (Number(meter.getAttribute('aria-valuenow')) !== health) return resolve(false)
        const pixels = drawing.getImageData(490, 168, 190, 95).data
        const arrows = pixels.some((value, index) => index % 4 === 0 && pixels[index + 1] > 158
          && pixels[index + 2] > 218 && pixels[index + 2] - value > 30)
        if (arrows || performance.now() >= timeout) resolve(arrows)
        else requestAnimationFrame(scan)
      }
      scan()
    }), before)
    assert.equal(sawFlight, true, `Flecha visível: ${presentation}`)
    await page.getByText(/usou Disparo\./).first().waitFor()
    assert(Number(await enemy.getAttribute('aria-valuenow')) < before)
    await page.getByRole('heading', { name: 'Sua vez' }).waitFor()
    const rate = mobile ? 1 : 2
    assert.deepEqual(await page.evaluate(() => window.archerSounds), [
      { name: 'charge', rate, playing: true }, { name: 'flight', rate, playing: true },
    ])
    if (mobile) {
      const skip = page.getByRole('button', { name: 'Pular efeitos' })
      await skip.click()
      assert(await showsMirroredRestPose(page, 'archer'), 'A Atiradora recupera a orientação ao voltar ao repouso')
      await skip.click()
    }

    // Both flights draw in cleared lanes away from the original footage and the target.
    const wisp = page.getByRole('meter', { name: 'Vida de Vulto do Véu' })
    const wispBefore = Number(await wisp.getAttribute('aria-valuenow'))
    const crawlerBefore = Number(await enemy.getAttribute('aria-valuenow'))
    await page.getByRole('button', { name: /Rajada Dupla/ }).click()
    const flights = await page.evaluate((health) => new Promise((resolve) => {
      const canvas = document.querySelector('.arena-canvas canvas')
      const drawing = canvas.getContext('2d', { willReadFrequently: true })
      const regions = [[489, 58, 87, 100], [903, 46, 64, 120], [969, 46, 63, 120]]
      const energy = (region) => drawing.getImageData(...region).data.reduce((count, value, index, pixels) =>
        count + Number(index % 4 === 0 && pixels[index + 1] > 158 && pixels[index + 2] > 218 && pixels[index + 2] - value > 30), 0)
      const baseline = regions.map(energy)
      const observed = regions.map(() => false)
      const timeout = performance.now() + 2200
      document.querySelector('.target[data-value="wisp"]').click()
      const scan = () => {
        const meter = document.querySelector('[aria-label="Vida de Vulto do Véu"]')
        if (Number(meter.getAttribute('aria-valuenow')) !== health) return resolve(observed)
        regions.forEach((region, index) => { observed[index] ||= energy(region) > baseline[index] + 12 })
        if (observed.every(Boolean) || performance.now() >= timeout) resolve(observed)
        else requestAnimationFrame(scan)
      }
      scan()
    }), wispBefore)
    assert.deepEqual(flights, [true, true, true], `Subida e queda das duas flechas da Rajada Dupla: ${presentation}`)
    await page.getByText(/usou Rajada Dupla\./).first().waitFor()
    assert(Number(await wisp.getAttribute('aria-valuenow')) < wispBefore)
    assert.equal(Number(await enemy.getAttribute('aria-valuenow')), crawlerBefore)
    assert.deepEqual(await page.evaluate(() => window.archerSounds.slice(2)), [
      'charge', 'flight', 'flight', 'flight-fall', 'flight-fall',
    ].map((name) => ({ name, rate, playing: true })))
    assert.deepEqual(errors, [])
  } finally {
    await context.close()
  }
}

async function verifySkip() {
  const page = await browser.newPage({ reducedMotion: 'no-preference' })
  try {
    await enterBattle(page, 'Feminina', 'Liora')
    await page.getByRole('button', { name: /Rajada Dupla/ }).click()
    const enemy = page.getByRole('meter', { name: 'Vida de Rastejante de Concreto' })
    const before = Number(await enemy.getAttribute('aria-valuenow'))
    await page.evaluate(() => {
      document.querySelector('.target[data-value="crawler"]').click()
      document.querySelector('[data-action="skip"]').click()
    })
    assert(Number(await enemy.getAttribute('aria-valuenow')) < before)
    await page.getByText(/usou Rajada Dupla\./).first().waitFor()
    assert.deepEqual(await page.evaluate(() => window.archerSounds), [])
  } finally {
    await page.close()
  }
}

try {
  for (const [form, name] of forms) await verifyAttacks(form, name)
  await verifySkip()
  console.log('Disparo e Rajada Dupla nas duas aparências, orientação, trajetória, áudio, Vida no impacto, pausa, 2× e pulo de efeitos verificados.')
} finally {
  await browser.close()
}
