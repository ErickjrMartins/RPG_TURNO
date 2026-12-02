import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const url = process.env.AURORA_URL ?? 'http://localhost:4183/'
const browser = await chromium.launch({ executablePath: process.env.AURORA_CHROMIUM_PATH })

async function win(page) {
  const skip = page.getByRole('button', { name: 'Pular efeitos' })
  if (await skip.getAttribute('aria-pressed') === 'false') await skip.click()
  for (let turn = 0; turn < 15; turn++) {
    await page.locator('.target, .result-panel').first().waitFor()
    if (await page.locator('.result-panel').count()) break
    const strong = page.locator('.skill[data-value="charge"][aria-disabled="false"]')
    if (await strong.count()) await strong.click()
    else await page.locator('.skill[data-value="strike"]').click()
    await page.locator('.target').first().click()
  }
  await page.getByRole('heading', { name: 'Vitória', exact: true }).waitFor()
}

try {
  for (const width of [1440, 390]) {
    const mobile = width < 500
    const context = await browser.newContext({ viewport: { width, height: 940 }, isMobile: mobile, hasTouch: mobile,
      reducedMotion: 'no-preference' })
    try {
      const page = await context.newPage()
      await page.addInitScript(() => {
        window.mapSteps = []
        const play = HTMLMediaElement.prototype.play
        HTMLMediaElement.prototype.play = function () {
          const sample = this.src.match(/warrior-step(?:-alt|-third)?\.mp3$/)?.[0]
          if (sample) window.mapSteps.push(sample)
          return play.call(this)
        }
      })
      const errors = []
      page.on('pageerror', (cause) => errors.push(cause.message))
      page.on('response', (response) => { if (response.status() >= 400) errors.push(response.url()) })
      await page.goto(url)
      await page.getByRole('button', { name: 'Novo jogo' }).click()
      await page.getByRole('textbox', { name: 'Nome do herói' }).fill('Lina')
      await page.getByRole('button', { name: 'Começar aventura' }).click()
      await win(page)
      await page.getByRole('button', { name: 'Ver Maldições' }).click()
      await page.getByRole('heading', { name: 'Reino dos Céus' }).waitFor()
      assert.match(await page.locator('.sky-map').evaluate((map) => getComputedStyle(map).backgroundImage), /reino-dos-ceus/)
      assert.equal(await page.getByRole('button', { name: 'Vincular Vigia do Limiar' }).count(), 0)
      await page.getByRole('button', { name: 'Vincular Braseiro' }).click()
      await page.locator('.sky-familiar').filter({ hasText: 'Braseiro' }).waitFor()

      const hero = page.locator('.sky-hero')
      const getX = () => hero.evaluate((node) => parseFloat(node.style.left))
      const waitX = (expected) => page.waitForFunction((x) =>
        Math.abs(parseFloat(document.querySelector('.sky-hero').style.left) - x) < 0.001, expected)
      const initial = await getX()
      await page.evaluate(() => { window.mapSteps.length = 0 })
      await page.keyboard.press('d')
      await waitX(initial + 4)
      assert.equal(await page.evaluate(() => window.mapSteps.length), 1, 'Um toque de tecla soa um passo ao iniciar')
      const walking = await getX()
      const step = page.getByRole('button', { name: 'Passo de Fenda' })
      await step.click()
      assert.equal(await step.getAttribute('aria-pressed'), 'true')
      await page.keyboard.press('d')
      await waitX(walking + 9)
      const passing = await getX()
      assert(passing - walking > (walking - initial) * 1.9, 'A técnica aumenta a distância do movimento por tecla')
      await step.click()
      const ground = page.locator('.plaza-ground')
      const corner = { position: { x: 3, y: 3 } }
      if (mobile) await ground.tap(corner)
      else await ground.click(corner)
      const frames = await hero.evaluate((node) => new Promise((resolve) => {
        const sheet = node.querySelector('.plaza-walk')
        const shown = new Set()
        const deadline = performance.now() + 2500
        const scan = () => {
          const x = parseFloat(node.style.left)
          if (x < 57 && x > 29 && node.classList.contains('map-walking')
              && node.classList.contains('map-faces-left') && getComputedStyle(sheet).visibility === 'visible') {
            shown.add(sheet.style.backgroundPosition)
          }
          if (x <= 28.001 || performance.now() > deadline) resolve(shown.size)
          else requestAnimationFrame(scan)
        }
        requestAnimationFrame(scan)
      }))
      assert(frames >= 3, 'O toque ou clique percorre o piso com quadros e direção de caminhada')
      await page.waitForFunction(() => {
        const avatar = document.querySelector('.sky-hero')
        return avatar.style.left === '28%' && avatar.style.top === '48%' && !avatar.classList.contains('map-walking')
      })
      const steps = await page.evaluate(() => window.mapSteps)
      assert(new Set(steps).size >= 2, 'O percurso alterna amostras dos passos')
      await page.waitForTimeout(500)
      assert.deepEqual(await page.evaluate(() => window.mapSteps), steps, 'O som dos passos cessa ao chegar')
      const size = await ground.evaluate((node) => ({ width: node.clientWidth, height: node.clientHeight }))
      const chooseGround = (x, y) => {
        const point = { position: { x: size.width * x, y: size.height * y } }
        return mobile ? ground.tap(point) : ground.click(point)
      }
      await chooseGround(0.65, 0.70)
      await page.waitForFunction(() => {
        const avatar = document.querySelector('.sky-hero')
        return parseFloat(avatar.style.left) > 34 && parseFloat(avatar.style.left) < 59 && avatar.classList.contains('map-walking')
      })
      if (process.env.AURORA_SCREENSHOTS) await page.locator('.sky-map').screenshot({ path: `work/caminhada-${width}.jpg` })
      await chooseGround(0.32, 0.68)
      await page.waitForFunction(() => {
        const avatar = document.querySelector('.sky-hero')
        return Math.abs(parseFloat(avatar.style.left) - 32) < 1
          && Math.abs(parseFloat(avatar.style.top) - 68) < 1
          && avatar.classList.contains('map-faces-left') && !avatar.classList.contains('map-walking')
      })
      if (mobile) await page.emulateMedia({ reducedMotion: 'reduce' })

      await page.getByRole('button', { name: 'Bolsa', exact: true }).click()
      await page.getByRole('heading', { name: 'Relicário', exact: true }).waitFor()
      await page.getByRole('button', { name: /Reino dos Céus/ }).click()
      await page.getByRole('button', { name: 'Portal de Caça' }).click()
      assert(await getX() < 73, 'O portal só aceita a entrada após o herói se aproximar')
      await page.getByRole('button', { name: 'Entrar no Portal' }).click()
      await page.getByRole('heading', { name: 'Bloqueio da Linha 7' }).waitFor()
      await page.getByRole('meter', { name: 'Vida de Braseiro' }).waitFor()
      const skip = page.getByRole('button', { name: 'Pular efeitos' })
      if (await skip.getAttribute('aria-pressed') === 'false') await skip.click()
      await page.locator('.target[data-value="warden"]').click()
      await page.getByText('Braseiro usou Casca de Brasa.', { exact: true }).first().waitFor()
      await win(page)

      await page.getByRole('button', { name: 'Ver Maldições' }).click()
      const progress = page.getByRole('progressbar', { name: 'Experiência de Braseiro' })
      assert.equal(await progress.getAttribute('value'), '24')
      await page.getByRole('button', { name: 'Vincular Vigia do Limiar' }).click()
      await page.locator('.sky-familiar').filter({ hasText: 'Vigia do Limiar' }).waitFor()
      if (process.env.AURORA_SCREENSHOTS) await page.screenshot({ path: `work/reino-dos-ceus-${width}.jpg`, fullPage: true, type: 'jpeg' })

      await page.reload()
      await page.getByRole('button', { name: 'Continuar' }).click()
      await page.getByRole('button', { name: 'Reino dos Céus', exact: true }).click()
      await page.locator('.sky-familiar').filter({ hasText: 'Vigia do Limiar' }).waitFor()
      await page.getByRole('button', { name: 'Portal de Caça' }).click()
      await page.getByRole('button', { name: 'Entrar no Portal' }).click()
      await page.getByRole('heading', { name: 'Expedições', exact: true }).waitFor()
      assert.deepEqual(errors, [])
      console.log(`Reino dos Céus, deslocamento, Bolsa, portal, combate, XP e save verificados a ${width}px.`)
    } finally {
      await context.close()
    }
  }
} finally {
  await browser.close()
}
