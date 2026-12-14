import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const browser = await chromium.launch({ executablePath: process.env.AURORA_CHROMIUM_PATH })
const url = process.env.AURORA_URL ?? 'http://127.0.0.1:4183/'

async function win(page) {
  const effects = page.getByRole('button', { name: 'Pular efeitos' })
  if (await effects.getAttribute('aria-pressed') === 'false') await effects.tap()
  for (let turn = 0; turn < 24; turn++) {
    await page.locator('.target, .result-panel').first().waitFor()
    if (await page.locator('.result-panel').count()) break
    const charge = page.locator('[data-action="skill"][data-value="charge"][aria-disabled="false"]')
    await (await charge.count() ? charge : page.locator('[data-action="skill"][data-value="strike"]')).tap()
    await page.locator('.target').first().tap()
  }
  await page.getByRole('heading', { name: 'Vitória', exact: true }).waitFor()
}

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
  await page.getByRole('button', { name: 'Formação', exact: true }).tap()
  await page.locator('[data-action="hire"][data-value="sentry"]').tap()
  await page.locator('.formation-spot[data-recruit="sentry"]').waitFor()
  await page.locator('[data-action="hire"][data-value="bowman"]').tap()
  await page.locator('.formation-spot[data-recruit="bowman"]').waitFor()
  await page.getByRole('button', { name: 'Ir ao Bloqueio' }).tap()
  await page.getByRole('heading', { name: 'Bloqueio da Linha 7' }).waitFor()
  await win(page)
  await page.getByRole('button', { name: /Seguir para Alvor/ }).tap()
  await page.getByRole('button', { name: 'Ver missão no mapa' }).tap()
  const post = page.locator('[data-action="map-zone"][data-value="watch"]')
  assert.equal(await post.getAttribute('data-status'), 'next')
  assert.equal(await post.getAttribute('aria-pressed'), 'true')
  const location = page.locator('#map-location')
  await location.getByText('Primeira melhoria', { exact: true }).waitFor()
  await location.getByRole('button', { name: 'Iniciar capítulo' }).tap()
  await page.getByRole('heading', { name: 'Posto da Quarentena', exact: true }).waitFor()
  await win(page)
  await page.getByRole('button', { name: 'Abrir receita do Manto' }).tap()
  const recipe = page.locator('[data-first-forge="recipe"]')
  await recipe.getByRole('heading', { name: 'Manto de Vigília' }).waitFor()
  const predicted = recipe.locator('[data-power-after]').first()
  const expectedPower = Number(await predicted.getAttribute('data-power-after'))
  const hudPower = page.locator('.player-hud [data-power]')
  const before = Number(await hudPower.getAttribute('data-power'))
  assert.ok(expectedPower > before)
  await recipe.locator('[data-action="forge-craft"]').tap()
  await recipe.getByText('Fabricação concluída').waitFor()
  assert.equal(Number(await hudPower.getAttribute('data-power')), before)
  await page.reload()
  await page.getByRole('button', { name: /^Continuar/ }).tap()
  await page.getByRole('button', { name: 'Abrir Manto na Bolsa' }).tap()
  const equipGuide = page.locator('[data-first-forge="equip"]')
  await equipGuide.getByRole('button', { name: 'Equipar Manto de Vigília' }).tap()
  const complete = page.locator('[data-first-forge="complete"]')
  await complete.getByRole('heading', { name: 'Primeira melhoria concluída' }).waitFor()
  assert.equal(Number(await hudPower.getAttribute('data-power')), expectedPower)
  await complete.getByRole('button', { name: 'Resgatar Nara no Posto' }).tap()
  await page.getByText('Evacuação · 0/3 rodadas', { exact: true }).waitFor()
  assert.deepEqual(errors, [])
  console.log('Novo jogo por toque, Linha 7, mapa, fabricação do Manto, progresso salvo, Poder confirmado e resgate seguinte verificados.')
} finally {
  await browser.close()
}
