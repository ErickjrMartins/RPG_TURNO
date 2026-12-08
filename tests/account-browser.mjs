import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const url = process.env.AURORA_URL ?? 'http://127.0.0.1:4183/'
const browser = await chromium.launch({ executablePath: process.env.AURORA_CHROMIUM_PATH })
const errors = []
const mobile = await browser.newContext({ viewport: { width: 390, height: 850 }, isMobile: true, hasTouch: true,
  reducedMotion: 'reduce', serviceWorkers: 'block' })
const desktop = await browser.newContext({ viewport: { width: 1366, height: 900 }, reducedMotion: 'reduce', serviceWorkers: 'block' })

async function open(context) {
  const page = await context.newPage()
  page.on('pageerror', (cause) => errors.push(cause.message))
  await page.goto(url)
  await page.getByRole('button', { name: 'Campanha da conta', exact: true }).click()
  await page.getByRole('heading', { name: 'Campanha da conta' }).waitFor()
  return page
}

try {
  const first = await open(desktop)
  await first.getByRole('button', { name: 'Criar personagem' }).click()
  await first.getByRole('textbox', { name: 'Nome do herói' }).fill('Iara da Conta')
  await first.getByRole('button', { name: 'Começar aventura' }).click()
  const target = first.locator('.target').first()
  await target.waitFor()
  const initialTurn = first.waitForResponse((response) => response.url().endsWith('/api/progression') && response.request().method() === 'POST')
  await target.click()
  const afterTurn = await (await initialTurn).json()
  assert.ok(afterTurn.campaign.battle.display.round > 1)
  await first.reload()
  await first.getByRole('button', { name: 'Campanha da conta', exact: true }).click()
  await first.getByRole('button', { name: 'Retomar combate' }).waitFor()

  const second = await open(mobile)
  await second.getByRole('button', { name: 'Retomar combate' }).click()
  for (let turn = 0; turn < 18; turn++) {
    await second.locator('.target, .result-panel').first().waitFor()
    if (await second.locator('.result-panel').count()) break
    await second.locator('.target').first().click()
  }
  await second.getByRole('heading', { name: 'Vitória', exact: true }).waitFor()
  await second.getByRole('button', { name: 'Seguir para Alvor' }).click()
  await second.getByRole('button', { name: 'Minha campanha' }).click()
  await second.getByRole('heading', { name: 'Ritmo da campanha' }).waitFor()
  assert.equal(await second.locator('.account-metrics div').filter({ hasText: 'Vitórias na campanha' }).locator('dd').innerText(), '1')
  assert.ok(await second.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await second.getByRole('heading', { name: 'Primeira operação' }).waitFor()
  const station = second.locator('.account-metrics div').filter({ hasText: 'Vitória na Estação Aurora' }).locator('dd')
  assert.notEqual(await station.innerText(), 'Pendente')
  await second.getByText('Resumo para compartilhar').click()
  const share = await second.getByRole('textbox', { name: 'Resumo da primeira operação' }).inputValue()
  assert.match(share, /Vitória na Estação Aurora/)
  assert.ok(!share.includes('Iara da Conta'))
  const item = second.getByLabel('Acompanhar a obtenção de um equipamento')
  await item.selectOption('gate-insignia')
  await second.getByRole('button', { name: 'Acompanhar', exact: true }).click()
  await second.getByText('Credencial da Linha 7 · Em busca há', { exact: false }).waitFor()
  await second.getByRole('button', { name: 'Menu principal' }).click()
  assert.equal(await second.getByRole('button', { name: 'Continuar', exact: false }).count(), 0)
  assert.deepEqual(errors, [])
  console.log('Campanha da conta validada no desktop e no celular, com retomada entre contextos, vitória e acompanhamento de item.')
} finally {
  await browser.close()
}
