import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const url = process.env.AURORA_URL ?? 'http://localhost:4183/'
const browser = await chromium.launch({ executablePath: process.env.AURORA_CHROMIUM_PATH })
const forms = [['Masculina', 'Ari'], ['Feminina', 'Liora']]

async function enterBattle(page, presentation, name) {
  await page.addInitScript(() => {
    window.archerSounds = []
    const play = HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play = function () {
      const cue = this.src.match(/archer-(charge|release|fall|impact)\.mp3$/)?.[1]
      if (this.src.match(/battle-(pulso-neon|cerco-veu)\.mp3$/)) window.combatTrack = this
      const playback = play.call(this)
      if (cue) {
        const event = { cue, rate: this.playbackRate, played: false }
        window.archerSounds.push(event)
        void playback.then(() => { event.played = true }, () => {})
      }
      return playback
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

async function checkCues(page, cues, rate, offset = 0) {
  await page.waitForFunction((total) => window.archerSounds.filter(({ played }) => played).length >= total,
    offset + cues.length, { timeout: 4000 }).catch(async () => {
    assert.fail(`Sons esperados: ${cues.join(', ')}. Sons ouvidos: ${JSON.stringify(await page.evaluate(() => window.archerSounds))}`)
  })
  assert.deepEqual(await page.evaluate((start) => window.archerSounds.slice(start), offset),
    cues.map((cue) => ({ cue, rate, played: true })))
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
    await page.waitForFunction(() => window.combatTrack?.src.endsWith('battle-pulso-neon.mp3')
      && !window.combatTrack.paused && window.combatTrack.loop && window.combatTrack.currentTime > 0)
    const mute = page.getByRole('button', { name: 'Áudio', exact: true })
    await mute.click()
    assert.equal(await page.evaluate(() => window.combatTrack.paused), true)
    await mute.click()
    await page.waitForFunction(() => !window.combatTrack.paused)

    const enemy = page.getByRole('meter', { name: 'Vida de Rastejante de Concreto' })
    const before = Number(await enemy.getAttribute('aria-valuenow'))
    await page.evaluate(() => {
      document.querySelector('.target[data-value="crawler"]').click()
      document.querySelector('[data-action="pause"]').click()
    })
    await page.locator('.turn-status').filter({ hasText: /^Em pausa$/ }).waitFor()
    assert.equal(await page.locator('.target').count(), 0)
    assert.equal(Number(await enemy.getAttribute('aria-valuenow')), before)
    assert.deepEqual(await page.evaluate(() => window.archerSounds), [])
    assert.equal(await page.evaluate(() => window.combatTrack.paused), true)

    if (presentation === 'Masculina') await page.getByRole('button', { name: 'Velocidade 1 vezes' }).click()
    const speed = mobile ? 1 : 2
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
    await page.locator('#combat-record').getByText(/usou Disparo\./).first().waitFor({ state: 'attached' })
    assert(Number(await enemy.getAttribute('aria-valuenow')) < before)
    await page.locator('.turn-status').filter({ hasText: /^Sua vez$/ }).waitFor()
    await checkCues(page, ['charge', 'release', 'impact'], speed)
    assert.equal(await page.evaluate(() => window.combatTrack.paused), false)

    // Both flights draw in cleared lanes away from the original footage and the target.
    if (speed === 2) await page.getByRole('button', { name: 'Velocidade 2 vezes' }).click()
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
      // Wait through the wind-up before sampling three canvas regions on every frame.
      setTimeout(scan, 350)
    }), wispBefore)
    assert.deepEqual(flights, [true, true, true], `Subida e queda das duas flechas da Rajada Dupla: ${presentation}`)
    await page.locator('#combat-record').getByText(/usou Rajada Dupla\./).first().waitFor({ state: 'attached' })
    assert(Number(await wisp.getAttribute('aria-valuenow')) < wispBefore)
    assert.equal(Number(await enemy.getAttribute('aria-valuenow')), crawlerBefore)
    await checkCues(page, ['charge', 'release', 'release', 'fall', 'fall', 'impact', 'impact'], 1, 3)
    assert.deepEqual(errors, [])
  } finally {
    await context.close()
  }
}

async function verifySkip() {
  const context = await browser.newContext({ reducedMotion: 'no-preference' })
  const page = await context.newPage()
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
    await page.locator('#combat-record').getByText(/usou Rajada Dupla\./).first().waitFor({ state: 'attached' })
    await checkCues(page, ['impact'], 1)

    for (let turn = 0; turn < 12; turn++) {
      await page.locator('.target, .result-panel').first().waitFor()
      if (await page.locator('.result-panel').count()) break
      await page.locator('.skill[data-value="shot"]').click()
      await page.locator('.target').first().click()
    }
    await page.getByRole('heading', { name: 'Vitória', exact: true }).waitFor()
    assert.equal(await page.evaluate(() => window.combatTrack.paused), true)
    await page.getByRole('button', { name: 'Seguir para Alvor' }).click()
    await page.getByRole('button', { name: 'Ir ao Bloqueio' }).click()
    await page.getByRole('heading', { name: 'Bloqueio da Linha 7' }).waitFor()
    await page.waitForFunction(() => window.combatTrack.src.endsWith('battle-cerco-veu.mp3')
      && !window.combatTrack.paused && window.combatTrack.currentTime > 0)

    await page.waitForFunction(() => navigator.serviceWorker.controller !== null)
    await context.setOffline(true)
    const range = await page.evaluate(async () => {
      const response = await fetch(window.combatTrack.src, { headers: { Range: 'bytes=0-31' } })
      return { status: response.status, extent: response.headers.get('Content-Range'), bytes: (await response.arrayBuffer()).byteLength }
    })
    assert.equal(range.status, 206)
    assert.match(range.extent, /^bytes 0-31\/[0-9]+$/)
    assert.equal(range.bytes, 32)
  } finally {
    await context.close()
  }
}

try {
  for (const [form, name] of forms) await verifyAttacks(form, name)
  await verifySkip()
  console.log('Flechas e áudio nas duas aparências, pausa, 2×, pulo de efeitos, duas trilhas e áudio offline verificados.')
} finally {
  await browser.close()
}
