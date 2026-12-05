import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const url = process.env.AURORA_URL ?? 'http://localhost:4183/'
const browser = await chromium.launch({ executablePath: process.env.AURORA_CHROMIUM_PATH })

async function enterCentral(page) {
  await page.goto(url)
  await page.getByRole('button', { name: 'Novo jogo' }).click()
  await page.getByRole('textbox', { name: 'Nome do herói' }).fill('Lina do Santuário')
  await page.getByRole('button', { name: 'Começar aventura' }).click()
  const skip = page.getByRole('button', { name: 'Pular efeitos' })
  if (await skip.getAttribute('aria-pressed') === 'false') await skip.click()
  for (let turn = 0; turn < 15; turn++) {
    await page.locator('.target, .result-panel').first().waitFor()
    if (await page.locator('.result-panel').count()) break
    await page.locator('.skill[data-value="strike"]').click()
    await page.locator('.target').first().click()
  }
  await page.getByRole('heading', { name: 'Vitória', exact: true }).waitFor()
  await page.getByRole('button', { name: 'Seguir para Alvor' }).click()
}

function waitForPosition(page, x, y, direction) {
  return page.waitForFunction(({ x, y, direction }) => {
    const actor = document.querySelector('[data-lobby-hero]')
    return actor && !actor.classList.contains('map-walking')
      && Math.abs(parseFloat(actor.style.left) - x) < .7 && Math.abs(parseFloat(actor.style.top) - y) < .7
      && (direction === undefined || actor.classList.contains('map-faces-left') === (direction === 'left'))
  }, { x, y, direction })
}

async function testLobby(width, mobile) {
  const context = await browser.newContext({
    viewport: { width, height: 900 }, isMobile: mobile, hasTouch: mobile, reducedMotion: mobile ? 'reduce' : 'no-preference',
  })
  try {
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', (cause) => errors.push(cause.message))
    await enterCentral(page)
    const enter = page.getByRole('button', { name: 'Santuário de Selamento', exact: true })
    await enter.click()
    const lobby = page.getByRole('heading', { name: 'Santuário de Selamento' })
    await lobby.waitFor()
    const board = page.locator('.lobby-map')
    const ground = page.getByRole('button', { name: 'Mover no santuário' })
    const hero = page.locator('[data-lobby-hero]')
    await hero.locator('img').evaluate((image) => image.decode())
    assert.equal(await hero.innerText(), 'Lina do Santuário')
    const asset = await board.evaluate((map) => getComputedStyle(map).backgroundImage.match(/url\("([^"]+)"\)/)?.[1])
    assert(asset, 'O tabuleiro tem uma imagem de cenário')
    const background = await page.evaluate(async (source) => {
      const image = new Image()
      image.src = source
      await image.decode()
      return [image.naturalWidth, image.naturalHeight]
    }, asset)
    assert.deepEqual(background, [1536, 1024])
    const spawns = await board.locator('[data-lobby-spawn]').evaluateAll((nodes) => nodes.map((node) => [node.style.left, node.style.top]))
    assert.equal(spawns.length, 4)
    assert.equal(new Set(spawns.map(String)).size, 4)
    const bounds = await ground.boundingBox()
    assert(bounds && bounds.x >= 0 && bounds.x + bounds.width <= width)
    assert(Math.abs(bounds.width / bounds.height - 1.5) < .04)
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width)
    await waitForPosition(page, 30, 64, 'right')

    if (process.env.AURORA_SCREENSHOTS) await page.locator('.lobby-screen').screenshot({ path: `work/santuario-${width}.png` })
    const selectGround = (x, y) => {
      const point = { position: { x: x * bounds.width, y: y * bounds.height } }
      return mobile ? ground.tap(point) : ground.click(point)
    }
    if (mobile) {
      assert.equal(await board.locator('.lobby-portal-glow').evaluate((node) => getComputedStyle(node).animationName), 'none')
    } else {
      await ground.focus()
      await page.keyboard.press('ArrowRight')
      await waitForPosition(page, 35, 64, 'right')
      await page.keyboard.press('a')
      await waitForPosition(page, 30, 64, 'left')
      await page.keyboard.press('w')
      await waitForPosition(page, 30, 59, 'left')
    }
    await selectGround(.68, .72)
    if (!mobile) {
      await hero.locator('.plaza-walk').waitFor({ state: 'visible' })
      assert.equal(await hero.locator('img').isVisible(), false)
    }
    await waitForPosition(page, 68, 72, 'right')
    await selectGround(.01, .12)
    await waitForPosition(page, 19, 48, 'left')
    await selectGround(.99, .92)
    await waitForPosition(page, 91, 77, 'right')
    await selectGround(.50, .30)
    await waitForPosition(page, 50, 48, 'left')
    assert(await lobby.isVisible())
    assert(await page.getByText('Selado', { exact: true }).isVisible())
    assert.equal(await page.locator('.battle, .target-list').count(), 0)

    await page.getByRole('button', { name: /Central de Contenção/ }).click()
    await enter.click()
    await waitForPosition(page, 30, 64, 'right')
    assert.deepEqual(errors, [])
    console.log(`Santuário em ${width} px: cenário, quatro selos, movimento, limites, portal selado e retorno verificados.`)
  } finally {
    await context.close()
  }
}

try {
  await testLobby(1440, false)
  await testLobby(390, true)
} finally {
  await browser.close()
}
