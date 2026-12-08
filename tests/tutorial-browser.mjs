import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const browser = await chromium.launch({ executablePath: process.env.AURORA_CHROMIUM_PATH })
const url = process.env.AURORA_URL ?? 'http://127.0.0.1:4183/'
try {
  const context = await browser.newContext({ viewport: { width: 390, height: 840 }, isMobile: true, hasTouch: true,
    reducedMotion: 'reduce', serviceWorkers: 'block' })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (cause) => errors.push(cause.message))
  await page.goto(url)
  await page.getByRole('button', { name: 'Novo jogo' }).tap()
  await page.getByLabel('Nome do herói').fill('Iara dos Selos')
  await page.getByRole('button', { name: 'Começar aventura' }).tap()
  await page.getByText(/Escolha Golpe Firme e toque em um alvo/).waitFor()
  const tips = page.getByRole('button', { name: 'Dicas', exact: true })
  await tips.tap()
  assert.equal(await page.locator('.tutorial-callout').count(), 0)
  await tips.tap()
  const target = page.locator('.target').first()
  assert.ok((await target.boundingBox()).height >= 44)
  await target.tap()
  await page.getByText(/Muralha custa 20/).waitFor()
  await page.getByRole('button', { name: /^Muralha/ }).tap()
  await page.locator('.target[data-value="hero"]').tap()
  await page.getByText(/Alterne técnicas e ataques básicos/).waitFor()
  for (let action = 0; action < 15; action++) {
    await page.locator('.target, .result-panel').first().waitFor()
    if (await page.locator('.result-panel').count()) break
    await page.locator('[data-action=skill][data-value=strike]').tap()
    await target.tap()
  }
  await page.getByRole('heading', { name: 'Vitória', exact: true }).waitFor()
  await page.getByRole('button', { name: 'Equipar Broche do Alvorecer' }).tap()
  await page.getByRole('heading', { name: 'Central de Contenção' }).waitFor()
  await page.getByRole('heading', { name: 'Atravesse o Bloqueio' }).waitFor()
  await page.getByText('Equipado', { exact: true }).waitFor()
  await page.reload()
  await page.getByRole('button', { name: /^Continuar/ }).tap()
  await page.getByText('Equipado', { exact: true }).waitFor()
  await page.getByRole('button', { name: 'Ir ao Bloqueio' }).tap()
  await page.getByRole('heading', { name: 'Bloqueio da Linha 7' }).waitFor()
  assert.deepEqual(errors, [])
  console.log('Tutorial, botões de toque, técnica de classe, Broche persistente e acesso à Linha 7 verificados.')
} finally {
  await browser.close()
}
