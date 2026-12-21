import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const url = process.env.AURORA_URL ?? 'http://localhost:4173/'
const browser = await chromium.launch({ executablePath: process.env.AURORA_CHROMIUM_PATH })
const vite = await createServer({ appType: 'custom', server: { middlewareMode: true, hmr: false, watch: null } })

async function fixture() {
  const { equip, newProfile } = await vite.ssrLoadModule('/src/domain/profile.ts')
  const { xpAtLevel } = await vite.ssrLoadModule('/src/domain/experience.ts')
  const { createRelic, addStock } = await vite.ssrLoadModule('/src/domain/relicary.ts')
  const { craftingDetails } = await vite.ssrLoadModule('/src/domain/crafting.ts')
  const { equipmentTier } = await vite.ssrLoadModule('/src/content/equipment-tiers.ts')
  const blade = equipmentTier(4).weapon
  const profile = newProfile('Iara da Forja', 'warrior', 'feminine')
  profile.hero.xp = xpAtLevel(30) + 25
  profile.completed = ['ruins', 'gate']
  profile.gold = 350
  profile.relicary.relics.push({ ...createRelic('veil-edge', 'test-blade', 'craft'), refine: 3, strengtheningStart: 0 })
  for (const [id, method] of [[blade, 'signature'], ['ash-mantle', 'regional']]) {
    const { materials, blueprint } = craftingDetails(profile, id, method)
    profile.relicary = addStock(profile.relicary, Object.fromEntries([...materials, ...(blueprint ? [blueprint] : [])].map(({ id, amount }) => [id, amount])))
  }
  profile.relicary = addStock(profile.relicary, { ash: 30, ichor: 6 })
  return { profile: equip(profile, 'test-blade'), blade }
}

async function loadCampaign(page, profile) {
  page.setDefaultTimeout(12_000)
  await page.goto(url)
  await page.getByRole('button', { name: 'Novo jogo' }).waitFor()
  await page.evaluate((save) => new Promise((resolve, reject) => {
    const request = indexedDB.open('reinos-da-aurora', 1)
    request.onerror = () => reject(request.error)
    request.onsuccess = () => {
      const db = request.result
      const transaction = db.transaction('profiles', 'readwrite')
      transaction.objectStore('profiles').put(save, 'campaign')
      transaction.oncomplete = () => { db.close(); resolve() }
      transaction.onabort = () => { db.close(); reject(transaction.error) }
    }
  }), profile)
  await page.reload()
  await page.getByRole('button', { name: 'Continuar' }).click()
  await page.getByRole('heading', { name: 'Central de Contenção' }).waitFor()
  assert.equal(await page.locator('[data-level]').textContent(), '30')
  assert.match(await page.locator('[data-gauge="xp"]').getAttribute('aria-valuetext'), /^25 \/ /)
}

const score = (page) => page.locator('.player-hud [data-power]').getAttribute('data-power')
const status = (page, text) => page.locator('[data-forge-status]').filter({ hasText: text }).waitFor({ state: 'attached' })
const waiting = (locator) => locator.waitFor({ state: 'visible' })

try {
  const { profile, blade } = await fixture()
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'no-preference' })
  await loadCampaign(page, profile)
  await page.getByRole('button', { name: 'Ferreiro', exact: true }).click()
  await page.getByRole('heading', { name: 'Ferreiro de Selamento' }).waitFor()
  await page.getByRole('button', { name: 'Melhorias', exact: true }).click()
  const strengthening = page.locator('.strengthening-panel')
  await page.locator('[data-action="forge-item"][data-value="test-blade"]').click()
  const initial = await score(page)
  const expected = await strengthening.locator('[data-power-after]').getAttribute('data-power-after')
  assert.equal(await strengthening.locator('[data-power-before]').getAttribute('data-power-before'), initial)
  assert.match(await strengthening.locator('[data-forge-chance]').textContent(), /95%/)
  await page.evaluate(() => {
    const original = crypto.getRandomValues.bind(crypto)
    let attempt = 0
    crypto.getRandomValues = (buffer) => {
      if (!(buffer instanceof Uint32Array) || buffer.length !== 1) return original(buffer)
      buffer[0] = attempt++ === 0 ? 0xffffffff : 0
      return buffer
    }
  })
  await strengthening.locator('[data-action="relic-refine"]').click()
  await waiting(strengthening.getByText(/A tentativa falhou/))
  assert.equal(await score(page), initial)
  assert.equal(await strengthening.locator('[data-forge-achievement]').count(), 0)
  assert.match(await strengthening.locator('[data-forge-chance]').textContent(), /100%/)
  await strengthening.locator('[data-action="relic-refine"]').click()
  await status(page, 'Fortalecimento concluído.')
  await waiting(strengthening.locator('.forge-celebrate[data-forge-achievement="strengthen"]'))
  assert.equal(await score(page), expected)

  await page.getByRole('button', { name: 'Fabricação', exact: true }).click()
  await page.locator('[data-action="forge-family"][data-value="4"]').click()
  const signature = page.locator('.forge-signature')
  const legendaryPower = await signature.locator('[data-power-after]').getAttribute('data-power-after')
  await signature.locator('[data-action="forge-signature"]').click()
  await status(page, 'Fabricação concluída.')
  const result = signature.locator('.forge-celebrate[data-intensity="3"]')
  await waiting(result)
  assert.equal(await result.evaluate((el) => getComputedStyle(el).animationName), 'forge-ignite')
  assert.equal(await score(page), expected, 'A peça fabricada só muda o poder ao equipar')
  if (process.env.AURORA_SCREENSHOTS) await signature.screenshot({ path: 'work/forge-legendary.png', animations: 'disabled' })
  await page.getByRole('button', { name: 'Melhorias', exact: true }).click()
  await page.locator(`[data-action="forge-item"][data-value^="forge-${blade}-"]`).click()
  await page.locator('[data-action="equip-slot"][data-value="weapon"]').click()
  await page.locator(`.player-hud [data-power="${legendaryPower}"]`).waitFor()
  await page.close()

  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' })
  const { equip } = await vite.ssrLoadModule('/src/domain/profile.ts')
  const { addRelic, addStock, createRelic } = await vite.ssrLoadModule('/src/domain/relicary.ts')
  const brooch = addRelic(profile.relicary, 'dawn-brooch', 'test-brooch', 'ruins')
  const mobileProfile = equip({ ...profile, relicary: addStock(brooch, { 'curse-core': 1 }) }, 'test-brooch')
  await loadCampaign(mobile, mobileProfile)
  await mobile.getByRole('button', { name: 'Ferreiro', exact: true }).tap()
  await mobile.locator('[data-action="forge-pick"][data-value="ash-mantle"]').tap()
  const regional = mobile.locator('details[data-forge-recipe="ash-mantle-regional"]')
  await regional.locator('summary').tap()
  assert.match(await regional.locator('[data-forge-chance]').textContent(), /100%/)
  const oldLife = Number(await mobile.locator('[data-gauge="life"]').getAttribute('aria-valuemax'))
  const mantlePower = await regional.locator('[data-power-after]').getAttribute('data-power-after')
  await regional.locator('[data-action="forge-regional"]').tap()
  const mantle = regional.locator('.forge-celebrate[data-intensity="0"]')
  await waiting(mantle)
  assert.equal(await mantle.evaluate((el) => getComputedStyle(el).animationName), 'none')
  assert(await regional.evaluate((el) => el.open))
  assert(await mobile.locator('.forge-panel').evaluate((el) => el.scrollWidth <= el.clientWidth), 'A Forja cabe em 390 px')
  if (process.env.AURORA_SCREENSHOTS) await regional.screenshot({ path: 'work/forge-mobile.png' })
  await mobile.setViewportSize({ width: 320, height: 750 })
  const overflow = await mobile.locator('.forge-panel').evaluate((el) => {
    const { right } = el.getBoundingClientRect()
    return Array.from(el.querySelectorAll('button, table, details, .chapter')).filter((node) => !node.closest('.workbench-catalog, .workbench-tiers') && node.getBoundingClientRect().right > right + 1)
      .map((node) => `${node.tagName} ${node.textContent.trim().slice(0, 45)}`)
  })
  assert.deepEqual(overflow, [], 'A Forja cabe em 320 px')
  await mobile.setViewportSize({ width: 390, height: 844 })
  await mobile.getByRole('button', { name: 'Melhorias', exact: true }).tap()
  await mobile.locator('[data-action="forge-item"][data-value^="forge-ash-mantle-"]').tap()
  await mobile.locator('[data-action="equip-slot"][data-value="mantle"]').tap()
  await mobile.locator(`.player-hud [data-power="${mantlePower}"]`).waitFor()
  assert(Number(await mobile.locator('[data-gauge="life"]').getAttribute('aria-valuemax')) > oldLife)
  await mobile.reload()
  await mobile.getByRole('button', { name: 'Continuar' }).tap()
  await mobile.locator(`.player-hud [data-power="${mantlePower}"]`).waitFor()

  await mobile.getByRole('button', { name: 'Ferreiro', exact: true }).tap()
  await mobile.getByRole('button', { name: 'Melhorias', exact: true }).tap()
  await mobile.locator('[data-action="forge-item"][data-value="test-brooch"]').tap()
  const broochPlan = mobile.locator('.strengthening-panel')
  const refinedPower = Number(await broochPlan.locator('[data-power-after]').getAttribute('data-power-after'))
  assert(refinedPower > Number(mantlePower))
  await broochPlan.locator('[data-action="relic-refine"]').tap()
  await mobile.locator(`.player-hud [data-power="${refinedPower}"]`).waitFor()
  await mobile.locator('[data-action="relic-grade"]').tap()
  await mobile.getByText(/GRAU 2 · REFINO \+1/).waitFor()
  const gradedPower = Number(await score(mobile))
  assert(gradedPower > refinedPower)
  await mobile.reload()
  await mobile.getByRole('button', { name: 'Continuar' }).tap()
  await mobile.locator(`.player-hud [data-power="${gradedPower}"]`).waitFor()
  await mobile.getByRole('button', { name: 'Abrir Relicário' }).tap()
  await mobile.locator(`[data-relicary-power="${gradedPower}"]`).waitFor()
  console.log(`Broche equipado no celular: Poder ${mantlePower} → ${refinedPower} (+1) → ${gradedPower} (grau 2), com persistência.`)

  const fullBag = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' })
  const { capacity } = profile.relicary
  const fillers = Array.from({ length: capacity - 1 }, (_, index) => createRelic('veil-edge', `occupied-${index}`))
  const backlog = [createRelic('ash-mantle', 'oldest-drop', 'watch', 'Raro'), createRelic('veil-edge', 'latest-drop', 'watch', 'Divino')]
  await loadCampaign(fullBag, { ...profile, relicary: { ...profile.relicary,
    relics: [...profile.relicary.relics, ...fillers, ...backlog], stock: { ...profile.relicary.stock, 'material-10-ore': 125_000 } } })
  await fullBag.getByRole('button', { name: 'Abrir Relicário' }).tap()
  assert.match(await fullBag.locator('[data-relic-capacity]').textContent(), new RegExp(`^${capacity}/${capacity} espaços de relíquia`))
  await waiting(fullBag.locator('.inventory-cell[data-value="stock:material-10-ore"]').getByText('×125.000', { exact: true }))
  await fullBag.getByRole('button', { name: 'Ferreiro e receitas' }).tap()
  await fullBag.locator('[data-action="forge-pick"][data-value="dawn-brooch"]').tap()
  assert(await fullBag.locator('[data-action="forge-craft"][data-value="dawn-brooch"]').isDisabled())
  await fullBag.getByRole('button', { name: 'Voltar para a Bolsa' }).tap()
  await fullBag.locator('.inventory-cell[data-value="stock:material-10-ore"]').tap()
  await fullBag.getByRole('button', { name: 'Ver ficha', exact: true }).tap()
  await fullBag.getByRole('button', { name: 'Abrir na Oficina', exact: true }).tap()
  await fullBag.getByRole('heading', { name: 'Oficina de Materiais' }).waitFor()
  const inspected = fullBag.locator('[data-action="material-pick"][aria-pressed="true"]')
  assert.equal(await inspected.getAttribute('data-value'), 'material-10-ore')
  assert(await fullBag.locator('[data-workbench-scroll="material-tiers"]').evaluate((bar) => bar.scrollLeft > 0))
  await fullBag.locator('[data-action="material-work"][data-value="material-10-ore:convert"]').tap()
  await fullBag.locator('.material-workshop-detail').getByText(/^Recebido: /).waitFor()
  await fullBag.getByRole('button', { name: 'Voltar para a Bolsa' }).tap()

  await fullBag.getByRole('button', { name: 'Reserva (2)', exact: true }).tap()
  const reserved = fullBag.getByRole('region', { name: 'Relíquias na reserva', exact: true })
  const details = fullBag.locator('[data-relic-detail]')
  const mantleButton = details.locator('[data-action="equip-slot"][data-value="mantle"]')
  assert(await mantleButton.isDisabled())
  await waiting(details.getByText('Libere espaço na Bolsa para equipar esta peça da reserva.', { exact: true }))
  await fullBag.getByRole('button', { name: 'Organizar', exact: true }).tap()
  await fullBag.waitForFunction(() => document.querySelector('#view')?.getAttribute('aria-busy') === 'false')
  assert.deepEqual(await reserved.locator('.relic-cell').evaluateAll((cells) => cells.map((cell) => cell.dataset.value)), ['oldest-drop', 'latest-drop'])

  await fullBag.getByRole('button', { name: 'Relíquias', exact: true }).tap()
  await fullBag.locator('.relic-cell[data-value="occupied-0"]').tap()
  await details.getByRole('button', { name: 'Desmontar peça', exact: true }).tap()
  await details.getByRole('button', { name: 'Confirmar desmonte da peça', exact: true }).tap()
  await fullBag.getByRole('button', { name: 'Reserva (1)', exact: true }).waitFor()
  const promoted = fullBag.locator('.relic-cell[data-value="oldest-drop"]')
  await promoted.tap()
  await mantleButton.tap()
  await waiting(promoted.getByText('Equipada', { exact: true }))
  await fullBag.reload()
  await fullBag.getByRole('button', { name: 'Continuar' }).tap()
  await fullBag.getByRole('button', { name: 'Abrir Relicário' }).tap()
  await waiting(promoted.getByText('Equipada', { exact: true }))
  await waiting(fullBag.getByRole('button', { name: 'Reserva (1)', exact: true }))

  console.log('Forja: falha, proteção, sucesso, raridade, comparação, HUD e persistência verificados em desktop e em 390 px.')
  console.log('Relicário em 390 px: capacidade, suprimentos, reserva, organização, liberação por ordem de chegada e persistência verificados.')
} finally {
  await browser.close()
  await vite.close()
}
