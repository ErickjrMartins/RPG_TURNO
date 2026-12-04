import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const url = process.env.AURORA_URL ?? 'http://127.0.0.1:8080/'
const browser = await chromium.launch({ executablePath: process.env.AURORA_CHROMIUM_PATH })
const draftName = 'Revisão de teste do Chromium'

async function begin(page, name) {
  await page.goto(url)
  await page.getByRole('button', { name: 'Novo jogo' }).click()
  await page.getByRole('textbox', { name: 'Nome do herói' }).fill(name)
  await page.getByRole('button', { name: 'Começar aventura' }).click()
  await page.getByRole('heading', { name: 'Estação Aurora', exact: true }).waitFor()
  return Number(await page.getByRole('meter', { name: 'Vida do personagem' }).getAttribute('aria-valuemax'))
}

try {
  const game = await browser.newPage({ viewport: { width: 1440, height: 930 }, reducedMotion: 'reduce' })
  const baseline = await begin(game, 'Base')
  const admin = await browser.newPage({ viewport: { width: 390, height: 900 }, isMobile: true, hasTouch: true })
  admin.on('dialog', (dialog) => dialog.accept())
  await admin.goto(new URL('?balance-studio=1', url).href)
  await admin.getByRole('heading', { name: 'Editor de configuração' }).waitFor()
  const active = (await (await admin.request.get(new URL('api/balance-studio', url).href)).json()).active
  const base = active.config.experience.hero.baseXp
  const health = active.config.character.classes.warrior.hp
  const revision = active.config.revision
  await admin.locator('[data-field="experience.hero.baseXp"]').fill(String(base + 20))
  await admin.locator('[data-field="character.classes.warrior.hp"]').fill(String(health + 20))
  await admin.getByRole('button', { name: 'Validar rascunho' }).tap()
  await admin.getByText('Configuração válida.', { exact: true }).waitFor()
  await admin.getByLabel('Nível inicial', { exact: true }).fill('1')
  await admin.getByLabel('Nível final', { exact: true }).fill('2')
  await admin.getByRole('button', { name: 'Simular rascunho' }).tap()
  await admin.getByText('Simulação concluída com o rascunho atual.', { exact: true }).waitFor()
  assert.equal(await admin.locator('.studio-result').count(), 8)
  assert.equal(await admin.locator('.studio-result').first().locator('tbody tr').first().locator('td').nth(2).textContent(), String(base + 20))
  assert.equal(await admin.evaluate(() => document.documentElement.scrollWidth), 390)
  await admin.getByLabel('Nome da revisão').fill(draftName)
  await admin.getByRole('button', { name: 'Ativar revisão' }).tap()
  await admin.locator('#studio-status').getByText(/ativada/).waitFor()
  const candidate = await browser.newPage({ reducedMotion: 'reduce' })
  assert.equal(await begin(candidate, 'Candidata'), baseline + 20)
  const activated = (await (await admin.request.get(new URL('api/balance/active', url).href)).json()).config.revision
  const cached = await browser.newPage({ reducedMotion: 'reduce' })
  await cached.goto(url)
  await cached.locator('.game-footer').getByText(new RegExp(activated.replaceAll('.', '\\.'))).waitFor()
  await cached.waitForFunction(() => navigator.serviceWorker.controller !== null)
  await game.reload()
  await game.getByRole('button', { name: 'Continuar' }).click()
  assert.equal(Number(await game.getByRole('meter', { name: 'Vida do personagem' }).getAttribute('aria-valuemax')), baseline)
  await game.locator('.game-footer').getByText(new RegExp(revision.replaceAll('.', '\\.'))).waitFor()
  await admin.locator(`[data-restore="${active.version}"]`).tap()
  await admin.locator('#studio-status').getByText(/Restauração ativada/).waitFor()
  const restored = (await (await admin.request.get(new URL('api/balance/active', url).href)).json()).config
  assert.equal(restored.character.classes.warrior.hp, health)
  assert.notEqual(restored.revision, revision)
  await candidate.reload()
  await candidate.getByRole('button', { name: 'Continuar' }).click()
  assert.equal(Number(await candidate.getByRole('meter', { name: 'Vida do personagem' }).getAttribute('aria-valuemax')), baseline + 20)
  await candidate.locator('.game-footer').getByText(new RegExp(activated.replaceAll('.', '\\.'))).waitFor()
  await cached.context().setOffline(true)
  assert.equal(await begin(cached, 'Offline'), baseline + 20)
  await cached.locator('.game-footer').getByText(new RegExp(activated.replaceAll('.', '\\.'))).waitFor()
  console.log('Studio em 390 px: edição, simulação, publicação, restauração, duas batalhas com revisões fixas e cache offline verificados.')
} finally {
  await browser.close()
}
