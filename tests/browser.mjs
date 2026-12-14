import { chromium } from 'playwright'
import assert from 'node:assert/strict'

const appUrl = process.env.AURORA_URL ?? 'http://localhost:4173/'
const url = new URL(appUrl)
const localFile = url.protocol === 'file:'
const portable = localFile || /\/(?:warjutsu|reinos-da-aurora)\.html$/.test(url.pathname)
const checkOffline = process.env.AURORA_TEST_OFFLINE !== '0'
const executablePath = process.env.AURORA_CHROMIUM_PATH
const apps = [
  { className: 'Vanguarda', presentation: 'Masculina', name: 'Dário', heavy: 'Investida', viewport: { width: 1440, height: 960 } },
  { className: 'Atirador', presentation: 'Feminina', name: 'Liora', heavy: 'Rajada Dupla', viewport: { width: 390, height: 844 }, isMobile: true },
  { className: 'Canalizador', presentation: 'Feminina', name: 'Alda', heavy: 'Chuva Astral', viewport: { width: 1280, height: 800 } },
]

async function recruit(page, id) {
  await page.locator(`[data-action="hire"][data-value="${id}"]`).click()
  await page.locator(`.formation-spot[data-recruit="${id}"]`).waitFor()
}

async function fast(page) {
  const effects = page.getByRole('button', { name: 'Pular efeitos' })
  if (await effects.getAttribute('aria-pressed') === 'false') await effects.click()
  const speed = page.getByRole('button', { name: 'Velocidade 1 vezes' })
  if (await speed.count()) await speed.click()
}

async function verifyAbyss(page, isTouch, heavyName) {
  await page.getByRole('button', { name: 'Simulador de Combate' }).click()
  await page.getByRole('heading', { name: 'Simulador de Combate' }).waitFor()
  await page.locator('.arena-canvas canvas').waitFor()
  assert.equal(await page.locator('.unit-label').count(), 12)
  assert(await page.locator('.arena-frame').evaluate((arena) => {
    const { left, right } = arena.getBoundingClientRect()
    return left >= 0 && right <= innerWidth
  }), 'Formação completa cabe na tela')
  await fast(page)
  for (let i = 0; i < 2; i++) {
    await page.locator('.target').first().waitFor()
    await page.locator('[data-action="skill"]').first().click()
    const enemy = page.locator('.target').first()
    await (isTouch ? enemy.tap() : enemy.click())
  }
  const ultimate = page.locator('.ultimate-skill[aria-disabled="false"]')
  await ultimate.waitFor()
  await (isTouch ? ultimate.tap() : ultimate.click())
  assert.ok(await page.locator('.target-list').innerText())
  await page.getByRole('button', { name: 'Pular efeitos' }).click()
  const target = page.locator('.target').first()
  await (isTouch ? target.tap() : target.click())
  await page.locator('.arena-world.abyss-opening').waitFor()
  await page.locator('.abyss-banner').waitFor()
  if (process.env.AURORA_SCREENSHOTS) await page.screenshot({ path: `work/arena-${isTouch ? 'mobile' : heavyName.replaceAll(' ', '-')}.png` })
  await fast(page)
  for (let i = 0; i < 2; i++) {
    await page.locator('.target').first().waitFor()
    await page.locator('[data-action="skill"]').first().click()
    await page.locator('.target').first().click()
  }
  await page.locator('.abyss-banner').waitFor({ state: 'detached' })
  await page.getByRole('button', { name: 'Encerrar treino' }).click()
  await page.getByRole('heading', { name: 'Central de Contenção' }).waitFor()
}

async function finish(page, heavyName, isTouch) {
  const heavy = page.locator('[data-action="skill"]').filter({ hasText: heavyName })
  const basic = page.locator('[data-action="skill"]').first()
  const name = await page.locator('.player-name').textContent()
  const heroMeter = page.getByRole('meter', { name: 'Vida do personagem', exact: true })
  for (let i = 0; i < 18; i++) {
    await page.waitForFunction(() => document.querySelector('.target') || document.querySelector('.result-panel h1'))
    const outcome = page.locator('.result-panel h1')
    if (await outcome.count()) {
      assert.equal(await outcome.textContent(), 'Vitória')
      return
    }
    const arenaMeter = page.locator('.unit-label.allies').getByRole('meter', { name: `Vida de ${name}`, exact: true })
    assert.equal(await heroMeter.getAttribute('aria-valuenow'), await arenaMeter.getAttribute('aria-valuenow'), 'Vida da ficha acompanha o combate')
    const useHeavy = await heavy.getAttribute('aria-disabled') === 'false'
    const sealed = (await page.locator('.battle-brief').innerText()).startsWith('Barreira do Núcleo')
    const chosen = sealed && await page.locator('.ultimate-skill[aria-disabled="false"]').count() ? page.locator('.ultimate-skill') : useHeavy ? heavy : basic
    await (isTouch ? chosen.tap() : chosen.click())
    const target = page.locator('.target').first()
    await (isTouch ? target.tap() : target.click())
  }
  throw new Error('A batalha não terminou.')
}

async function verifyProgression(page, heavy) {
  const camp = () => page.getByRole('button', { name: /Central de Contenção/ }).click()
  const relic = (id) => page.locator(`.relic-cell[data-value="${id}"]`).click()
  await page.getByRole('button', { name: 'Abrir Relicário' }).click()
  await relic('dawn-brooch')
  await page.locator('[data-relic-detail]').locator('[data-action="relic-refine"]').click()
  await page.getByText('Transferir melhorias', { exact: true }).click()
  await page.getByLabel('Peça de destino').selectOption('gate-insignia')
  await page.getByRole('button', { name: 'Confirmar transferência' }).click()
  await relic('gate-insignia')
  await page.getByText('Incomum · GRAU 1 · REFINO +1', { exact: true }).waitFor()
  await page.getByText('Receita da Forja', { exact: true }).waitFor()
  await page.getByText('Bloqueio da Linha 7', { exact: true }).waitFor()
  await page.getByRole('button', { name: 'Encaixar Prego de Ataque' }).click()
  await page.getByRole('button', { name: 'Remover Prego de Ataque' }).click()
  await page.getByRole('button', { name: 'Equipar · Talismã de Domínio' }).click()
  await page.locator('.relic-cell[data-value="gate-insignia"]').getByText('Equipada', { exact: true }).waitFor()
  const power = page.locator('.player-hud [data-power]')
  const equippedPower = Number(await power.getAttribute('data-power'))
  await page.getByRole('button', { name: 'Encaixar Prego de Defesa' }).click()
  await page.getByRole('button', { name: 'Remover Prego de Defesa' }).waitFor()
  assert.equal(Number(await power.getAttribute('data-power')), equippedPower + 30)
  await page.locator(`[data-relicary-power="${equippedPower + 30}"]`).waitFor()
  await page.getByRole('button', { name: 'Remover Prego de Defesa' }).click()
  await page.getByRole('button', { name: 'Encaixar Prego de Defesa' }).waitFor()
  assert.equal(Number(await power.getAttribute('data-power')), equippedPower)
  await page.getByRole('button', { name: 'Organizar', exact: true }).click()
  await camp()
  const missionMenu = () => page.getByRole('button', { name: 'Expedições', exact: true }).click()
  const watch = page.locator('[data-action="expedition"][data-value="watch"]')
  const watchPin = page.locator('[data-action="map-zone"][data-value="watch"]')
  await missionMenu()
  for (let i = 0; i < 3; i++) {
    await watchPin.click()
    await watch.click()
    await page.getByRole('heading', { name: 'Posto da Quarentena', exact: true }).waitFor()
    await fast(page)
    await finish(page, heavy, false)
    assert.equal(await page.getByText(/estrelas · Primeira Purificação/).count(), i === 0 ? 1 : 0)
    await page.getByRole('button', { name: 'Seguir para Alvor' }).click()
    await missionMenu()
  }
  const sweep = page.locator('[data-action="sweep"][data-value="watch"]')
  await watchPin.click()
  await sweep.click()
  await page.getByText(/Energia diária 4\/5/).waitFor()
  await page.locator('[data-action="map-zone"][data-value="nest"]').click()
  await page.getByRole('button', { name: '4 participantes' }).click()
  await page.getByRole('button', { name: 'Romper Selo' }).click()
  await page.getByRole('button', { name: 'Entrar no Ninho da Ruptura' }).click()
  await page.getByRole('heading', { name: 'Ninho da Ruptura', exact: true }).waitFor()
  await fast(page)
  await finish(page, heavy, false)
  assert.equal(await page.locator('.expedition-loot li').count(), 4)
  await page.getByRole('button', { name: 'Seguir para Alvor' }).click()
  await missionMenu()
  await page.locator('[data-action="core"][data-value="pest"]').click()
  await page.locator('.resource-chip').filter({ hasText: /· 6 Marcas de Expurgo$/ }).waitFor()
  await camp()
  await page.getByRole('button', { name: 'Abrir Relicário' }).click()
  const pest = page.locator('[data-action="glyph-place"][data-value="glyph-pest"]')
  for (let i = 0; i < 3; i++) {
    await pest.click()
    await page.locator('#view[aria-busy="false"]').waitFor()
  }
  await page.getByText(/\+10 recurso inicial/).waitFor()
  await page.getByRole('button', { name: 'Traje de Clã' }).click()
  await page.locator('[data-action="style-earn"][data-value="purge-mantle"]').click()
  await page.locator('[data-action="style-stats"][data-value="purge-mantle"]').click()
  await page.getByRole('button', { name: 'Eventos', exact: true }).click()
  await page.getByRole('button', { name: 'Resgatar hoje' }).click()
  await page.getByRole('button', { name: 'Dia resgatado' }).waitFor()
  await page.locator('[data-action="recharge"][data-value="sparks"]').click()
  await page.getByText(/^120 Cash simulado ·/).waitFor()
  await page.getByRole('button', { name: 'Verificar último recibo' }).click()
  await page.getByText('Recibo já contabilizado. Saldo preservado.').waitFor()
  await page.locator('[data-action="recharge-claim"][data-value="0"]').click()
  await page.locator('[data-action="recharge-claim"][data-value="0"]').filter({ hasText: 'Resgatado' }).waitFor()
  await page.getByRole('button', { name: 'Ver Indumentárias' }).click()
  await page.locator('[data-action="style-earn"][data-value="nocturne-mantle"]').click()
  await page.locator('[data-action="style-look"][data-value="nocturne-mantle"]').click()
  await page.locator('.hero-style.mantle').waitFor()
  assert.equal(await page.locator('[data-action="style-stats"][data-value="purge-mantle"]').getAttribute('aria-pressed'), 'true')
  await page.reload()
  await page.getByRole('button', { name: 'Continuar' }).click()
  await page.locator('.city-hero-marker .hero-style.mantle').waitFor()
  await page.getByRole('button', { name: 'Eventos', exact: true }).click()
  await page.getByRole('button', { name: 'Dia resgatado' }).waitFor()
  await page.getByText(/^30 Cash simulado ·/).waitFor()
  console.log('Expedições, Varredura, Altar, Relicário, aparência e eventos simulados verificados pelo fluxo da interface.')
}

async function testCampaign(browser, setup) {
  const { className, presentation, name, heavy, viewport, isMobile = false } = setup
  const context = await browser.newContext({ viewport, isMobile, hasTouch: isMobile })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (entry) => { if (entry.type() === 'error') errors.push(entry.text()) })
  page.on('response', (response) => { if (response.status() >= 400) errors.push(response.url()) })
  page.on('request', (request) => {
    if (portable && /^(https?:|file:)/.test(request.url()) && request.url() !== appUrl) {
      errors.push(`Recurso externo na versão portátil: ${request.url()}`)
    }
  })
  try {
    const response = await page.goto(appUrl)
    if (isMobile && checkOffline) {
      if (!portable) await page.waitForFunction(() => navigator.serviceWorker.controller !== null)
      if (portable && !localFile) {
        const body = await response.body()
        await context.route(appUrl, (route) => route.fulfill({ body, contentType: 'text/html; charset=utf-8' }))
      }
      await context.setOffline(true)
      await page.reload()
    }
    await page.getByRole('button', { name: 'Novo jogo' }).click()
    if (className === 'Vanguarda') {
      for (const choice of ['Vanguarda', 'Atirador', 'Canalizador']) {
        await page.getByRole('button', { name: choice, exact: true }).click()
        for (const form of ['Masculina', 'Feminina']) {
          await page.getByRole('button', { name: form, exact: true }).click()
          await page.locator('.character-art').evaluate(image => image.decode())
        }
      }
    }
    await page.getByRole('textbox', { name: 'Nome do herói' }).fill(name)
    await page.getByRole('button', { name: className, exact: true }).click()
    await page.getByRole('button', { name: presentation, exact: true }).click()
    const source = await page.locator('.character-art').getAttribute('src')
    const form = presentation === 'Feminina' ? 'feminine' : 'masculine'
    const id = { Vanguarda: 'warrior', Atirador: 'archer', Canalizador: 'mage' }[className]
    const refined = (id === 'mage' && form === 'feminine') || (id === 'warrior' && form === 'masculine')
    const suffix = refined ? 'portrait-refined' : 'portrait-hd'
    const portrait = `urban-${id}-${form}-${suffix}.webp`
    if (portable) {
      const assets = JSON.parse(await page.locator('#aurora-assets').textContent())
      assert.equal(source, assets[portrait])
      assert.match(source, /^data:image\/webp;base64,/)
    } else {
      assert(new URL(source, page.url()).pathname.endsWith(`/${portrait}`))
    }
    await page.locator('.character-art').evaluate(image => image.decode())
    await page.getByRole('button', { name: 'Começar aventura' }).click()
    await page.getByRole('heading', { name: 'Estação Aurora' }).waitFor()
    const hud = page.getByRole('region', { name: 'Ficha do personagem' })
    const xpGauge = hud.getByRole('meter', { name: 'Experiência do personagem' })
    const power = hud.locator('[data-power]')
    assert.equal(await hud.locator('[data-name]').textContent(), name)
    assert.equal(await hud.locator('[data-level]').textContent(), '1')
    assert.equal(await xpGauge.getAttribute('aria-valuetext'), '0 / 100 (0%)')
    await hud.locator('[data-portrait]').evaluate(image => image.decode())
    assert(await hud.evaluate((panel) => {
      const { top, left, right, width } = panel.getBoundingClientRect()
      const arena = panel.closest('.arena-frame').getBoundingClientRect()
      return left >= arena.left && left < arena.left + 25 && right < arena.right && width > 0
        && top >= arena.top && top < arena.top + 25
    }), 'A ficha fica alinhada no canto superior esquerdo')
    if (process.env.AURORA_SCREENSHOTS) await hud.screenshot({ path: `work/hud-${id}-${form}.png` })
    await page.locator('.arena-canvas canvas').waitFor()
    await page.waitForFunction(() => {
      const canvas = document.querySelector('.arena-canvas canvas')
      const imageData = canvas?.getContext('2d')?.getImageData(250, 150, 630, 250).data
      return imageData?.some((value, index) => index % 4 === 3 && value > 50)
    })
    await page.getByRole('button', { name: 'Pausar', exact: true }).click()
    assert.equal(await page.locator('.target').count(), 0)
    await page.getByRole('button', { name: 'Retomar', exact: true }).click()
    await page.getByRole('button', { name: 'Pular efeitos' }).click()
    await page.getByRole('button', { name: 'Velocidade 1 vezes' }).click()
    await page.getByRole('button', { name: 'Velocidade 2 vezes' }).waitFor()
    if (!isMobile && className === 'Canalizador') {
      await page.keyboard.press('2')
      assert.equal(await page.locator('[data-value="rain"]').getAttribute('aria-pressed'), 'true')
    }
    await finish(page, heavy, isMobile)
    if (className === 'Canalizador') {
      await page.getByRole('button', { name: 'Melhorar o Broche', exact: true }).click()
      await page.locator('#relic-details').getByText('Broche do Alvorecer', { exact: true }).waitFor()
      assert(await page.locator('[data-relic-detail] [data-action="relic-refine"]').isEnabled())
      await page.getByRole('button', { name: /Central de Contenção/ }).click()
    } else await page.getByRole('button', { name: 'Seguir para Alvor' }).click()
    await page.getByRole('heading', { name: 'Central de Contenção' }).waitFor()
    assert.equal(await xpGauge.getAttribute('aria-valuetext'), '60 / 100 (60%)')
    const initialPower = Number(await power.getAttribute('data-power'))
    if (className === 'Vanguarda') {
      await page.getByRole('button', { name: 'Abrir Relicário' }).click()
      const brooch = page.locator('.relic-cell[data-value="dawn-brooch"]')
      await brooch.hover()
      const preview = page.getByRole('tooltip')
      await preview.getByText('Broche do Alvorecer', { exact: true }).waitFor()
      await preview.getByText(/\+3 Ataque/).waitFor()
      await page.keyboard.press('Escape')
      await preview.waitFor({ state: 'hidden' })
      await brooch.dblclick()
      await brooch.getByText('Equipada', { exact: true }).waitFor()
      await page.getByRole('button', { name: /Central de Contenção/ }).click()
    } else await page.getByRole('button', { name: 'Equipar', exact: true }).click()
    await page.getByText('Equipado', { exact: true }).waitFor()
    assert.equal(Number(await power.getAttribute('data-power')), initialPower + 65)
    await page.getByRole('button', { name: 'Formação', exact: true }).click()
    await recruit(page, 'sentry')
    await recruit(page, 'bowman')
    const bowman = page.locator('.formation-spot[data-recruit="bowman"]')
    await bowman.click()
    await page.getByRole('button', { name: 'Mover Besteiro para Retaguarda · direita' }).click()
    await page.locator('.formation-hint').getByText('Besteiro reposicionado.').waitFor()
    await page.waitForFunction(() => document.querySelector('#view')?.getAttribute('aria-busy') === 'false')
    await page.reload()
    await page.getByRole('button', { name: 'Continuar' }).click()
    await page.getByRole('heading', { name: 'Central de Contenção' }).waitFor()
    await page.getByRole('button', { name: 'Formação', exact: true }).click()
    assert.equal(await bowman.getAttribute('data-formation-slot'), '5')
    await page.getByText('Equipado', { exact: true }).waitFor()
    assert.equal(Number(await power.getAttribute('data-power')), initialPower + 65)
    await page.getByRole('button', { name: 'Ir ao Bloqueio' }).click()
    await page.getByRole('heading', { name: 'Bloqueio da Linha 7' }).waitFor()
    const bossPortrait = page.locator('.boss-hud .boss-face')
    await bossPortrait.evaluate(image => image.decode())
    if (!portable) assert(new URL(await bossPortrait.getAttribute('src'), page.url()).pathname.endsWith('/urban-portrait-warden.webp'))
    await page.getByRole('button', { name: 'Pular efeitos' }).click()
    await finish(page, heavy, isMobile)
    await page.getByRole('button', { name: 'Seguir para Alvor' }).click()
    await page.getByText('Nível 2 · 140 XP', { exact: false }).waitFor()
    assert.equal(await hud.locator('[data-level]').textContent(), '2')
    assert.equal(await xpGauge.getAttribute('aria-valuetext'), '40 / 348 (11,5%)')
    assert.equal(await page.locator('[data-balance=gold]').textContent(), '94')
    await page.reload()
    await page.getByRole('button', { name: 'Continuar' }).click()
    await page.getByText('Nível 2 · 140 XP', { exact: false }).waitFor()
    assert.equal(await xpGauge.getAttribute('aria-valuetext'), '40 / 348 (11,5%)')
    assert.equal(await page.getByRole('button', { name: 'Ir ao Bloqueio' }).count(), 0)
    assert.equal(await page.locator('[data-balance=gold]').textContent(), '94')
    await verifyAbyss(page, isMobile, heavy)
    if (className === 'Vanguarda') {
      const choose = (id) => page.locator(`.city-marker[data-value="${id}"]`).click()
      const upgrade = page.getByRole('button', { name: 'Melhorar', exact: true })
      await page.clock.install()
      await choose('farm')
      assert.equal(await upgrade.isDisabled(), true)
      await choose('council')
      await upgrade.click()
      await page.getByText('Melhoria em andamento', { exact: true }).waitFor()
      assert.equal(await page.locator('[data-balance=gold]').textContent(), '76')
      await page.reload()
      await page.getByRole('button', { name: 'Continuar' }).click()
      await choose('council')
      await page.getByText('Melhoria em andamento', { exact: true }).waitFor()
      await page.clock.fastForward(13000)
      await page.getByText('Edifícios até o nível 2', { exact: true }).waitFor()
      await choose('farm')
      const beforeHarvest = Number(await page.locator('[data-balance=supplies]').textContent())
      await page.getByRole('button', { name: 'Coletar provisões' }).click()
      await page.waitForFunction((before) => Number(document.querySelector('[data-balance=supplies]')?.textContent) > before, beforeHarvest)
      await page.locator('#view[aria-busy="false"]').waitFor()
      assert.equal(await page.getByRole('button', { name: 'Coletar provisões' }).isDisabled(), true)
      await upgrade.click()
      await page.getByText('Melhoria em andamento', { exact: true }).waitFor()
      await choose('barracks')
      await upgrade.click()
      await page.getByText('Melhoria em andamento', { exact: true }).waitFor()
      await choose('treasury')
      await upgrade.click()
      await page.getByText('Melhoria em andamento', { exact: true }).waitFor()
      await page.clock.fastForward(17000)
      await page.getByText('Capacidade de 750 créditos', { exact: true }).waitFor()
      await choose('farm')
      const storedBeforeTraining = Number(await page.locator('[data-balance=supplies]').textContent())
      await page.getByRole('button', { name: 'Coletar provisões' }).click()
      await page.waitForFunction((before) => Number(document.querySelector('[data-balance=supplies]')?.textContent) > before, storedBeforeTraining)
      await choose('barracks')
      await page.getByRole('button', { name: /^Treinar Sentinela/ }).click()
      await page.getByText('Sentinela · Nv. 2', { exact: true }).waitFor()
      await page.reload()
      await page.getByRole('button', { name: 'Continuar' }).click()
      await choose('barracks')
      await page.getByText('Sentinela · Nv. 2', { exact: true }).waitFor()
      if (process.env.AURORA_SCREENSHOTS) await page.locator('.city').screenshot({ path: 'work/refugio-m2.png' })
      console.log('Cidade: melhorias dos quatro edifícios, colheita, limites, recarga e treinamento verificados.')
    }
    if (className === 'Vanguarda') await verifyProgression(page, heavy)
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true)
    assert.deepEqual(errors, [])
    console.log(`${className}/${presentation} ${isMobile ? '390 px, toque' + (checkOffline ? ', offline' : '') : 'desktop'}: dois encontros, recompensas, recrutamento, retomada e console verificados.`)
  } finally {
    await context.close()
  }
}

const browser = await chromium.launch({ executablePath })
try {
  const outcomes = await Promise.allSettled(apps.map((setup) => testCampaign(browser, setup)))
  for (const result of outcomes) if (result.status === 'rejected') throw result.reason
} finally {
  await browser.close()
}
