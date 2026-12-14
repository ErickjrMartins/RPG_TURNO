import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const url = process.env.AURORA_URL ?? 'http://127.0.0.1:4250/'
const browser = await chromium.launch({ executablePath: process.env.AURORA_CHROMIUM_PATH })
const vite = await createServer({ appType: 'custom', server: { middlewareMode: true, ws: false, hmr: false, watch: null } })

async function load(page, profile) {
  await page.goto(url)
  await page.getByRole('button', { name: 'Novo jogo' }).waitFor()
  await page.evaluate((save) => new Promise((resolve, reject) => {
    const request = indexedDB.open('reinos-da-aurora', 1)
    request.onerror = () => reject(request.error)
    request.onsuccess = () => {
      const db = request.result
      const tx = db.transaction('profiles', 'readwrite')
      tx.objectStore('profiles').put(save, 'campaign')
      tx.oncomplete = () => { db.close(); resolve() }
      tx.onabort = () => { db.close(); reject(tx.error) }
    }
  }), profile)
  await page.reload()
  await page.getByRole('button', { name: /^Continuar/ }).click()
}

try {
  const { newProfile, startAttempt, settleAttempt, equip, hire } = await vite.ssrLoadModule('/src/domain/profile.ts')
  let profile = newProfile('Iara de Alvor', 'warrior', 'feminine')
  for (const encounter of ['ruins', 'gate', 'watch', 'hollow', 'core', 'drowned', 'mothvault']) {
    profile = startAttempt(profile, encounter, 35)
    profile = settleAttempt(profile, profile.pending, 'victory')
  }
  for (const id of ['veil-edge', 'ash-mantle']) profile = equip(profile, profile.relicary.relics.find((item) => item.id === id).key)

  const { bindCurse } = await vite.ssrLoadModule('/src/domain/bindings.ts')
  profile = bindCurse(hire(hire(profile, 'sentry'), 'bowman'), 'bound-cinder')

  for (const [width, height] of [[360, 640], [390, 844], [1366, 768]]) {
    const touch = width < 500
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: touch, isMobile: touch,
      reducedMotion: 'reduce', serviceWorkers: 'block' })
    const errors = []
    page.on('pageerror', (error) => errors.push(error.message))
    await load(page, profile)
    const dock = page.getByRole('navigation', { name: 'Atalhos da Central' })
    const cityMap = page.locator('.city-map')
    await cityMap.locator('.player-hud').waitFor()
    const dockBox = await dock.boundingBox()
    const mission = await cityMap.getByRole('button', { name: 'Investigar a Cobertura da Geada' }).boundingBox()
    assert(dockBox.y + dockBox.height <= height, 'Atalhos de Alvor ao alcance')
    assert(mission.y + mission.height < dockBox.y, 'A missão do mapa aparece acima dos atalhos')
    await dock.getByRole('button', { name: 'Formação' }).click()
    await page.getByRole('heading', { name: 'Quartel das Maldições' }).waitFor()
    const board = page.getByRole('region', { name: 'Formação', exact: true })
    const bowman = board.locator('[data-recruit="bowman"]')
    const curse = board.locator('.formation-curse')
    assert.equal(await board.locator('.formation-leader').getAttribute('data-formation-slot'), '1')
    assert.equal(await bowman.getAttribute('data-formation-slot'), '4')
    assert.equal(await curse.getAttribute('data-formation-slot'), '3')
    assert(await board.locator('.formation-empty').first().isDisabled())
    await (touch ? bowman.tap() : bowman.press('Enter'))
    assert.equal(await bowman.getAttribute('aria-pressed'), 'true')
    assert.equal(await board.locator('.formation-recruit[data-destination]').count(), 0)
    assert(await curse.isEnabled(), 'A vaga automática do vínculo pode receber uma tropa')
    if (process.env.AURORA_SCREENSHOTS) await board.screenshot({ path: `/workspace/work/warjutsu-046-formacao-${width}.png` })
    await (touch ? curse.tap() : curse.press('Enter'))
    await board.getByText('Besteiro reposicionado.', { exact: true }).waitFor()
    assert.equal(await bowman.getAttribute('data-formation-slot'), '3')
    assert.equal(await curse.getAttribute('data-formation-slot'), '4')
    assert.equal(await board.locator('[data-destination]').count(), 0)
    await page.locator('.city-inspector').getByRole('button', { name: 'Fechar' }).click()
    await page.locator('.city-inspector').waitFor({ state: 'hidden' })
    if (process.env.AURORA_SCREENSHOTS) await page.screenshot({ path: `/workspace/work/warjutsu-046-city-${width}.png` })

    await dock.getByRole('button', { name: 'Bolsa', exact: true }).click()
    const brooch = page.locator('.relic-cell[data-value="dawn-brooch"]')
    const score = page.locator('[data-player-hud] [data-power]')
    const before = Number(await score.getAttribute('data-power'))
    if (touch) {
      await brooch.tap()
      const quick = page.getByRole('complementary', { name: 'Ficha rápida do item' })
      await quick.getByText(/\+\d+ Poder/).waitFor()
      if (process.env.AURORA_SCREENSHOTS) await page.screenshot({ path: `/workspace/work/warjutsu-046-bag-${width}.png` })
      await quick.getByRole('button', { name: 'Equipar', exact: true }).tap()
    } else {
      await brooch.hover()
      await page.getByRole('tooltip').getByText(/\+\d+ Poder/).waitFor()
      await brooch.dblclick()
    }
    await brooch.getByText('Equipada', { exact: true }).waitFor()
    assert(Number(await score.getAttribute('data-power')) > before)

    await page.locator('.relicary-window .back').click()
    await dock.getByRole('button', { name: 'Ferreiro', exact: true }).click()
    await page.getByRole('heading', { name: 'Ferreiro de Selamento' }).waitFor()
    await page.locator('.workbench-banner .player-hud').waitFor()
    const bench = page.getByRole('navigation', { name: 'Bancada do Ferreiro' })
    await bench.getByRole('button', { name: 'Melhorias', exact: true }).click()
    await page.getByRole('group', { name: 'Equipamentos para melhorar' }).waitFor()
    await bench.getByRole('button', { name: 'Materiais', exact: true }).click()
    await page.getByRole('heading', { name: 'Oficina de Materiais' }).waitFor()
    await bench.getByRole('button', { name: 'Fabricação', exact: true }).click()
    await page.getByRole('heading', { name: 'Fabricação' }).waitFor()
    if (process.env.AURORA_SCREENSHOTS) await page.screenshot({ path: `/workspace/work/warjutsu-046-forge-${width}.png` })
    await page.locator('[data-action="forge-family"][data-value="4"]').click()
    await page.locator('.forge-signature [data-action="forge-source"][data-value="material-4-ore"]').click()
    const chart = page.getByRole('region', { name: 'Mapa de Alvor' })
    const towerPin = chart.locator('[data-value="observatory"]')
    const hunt = page.getByRole('region', { name: 'Busca de material' })
    await hunt.getByText('Minério Abissal', { exact: true }).waitFor()
    assert.equal(await towerPin.getAttribute('data-source'), 'true')
    assert.equal(await towerPin.getAttribute('aria-pressed'), 'true')
    assert.equal(await towerPin.getAttribute('data-status'), 'locked')
    assert(await page.locator('[data-action="expedition"][data-value="observatory"]').isDisabled())
    await hunt.getByRole('button', { name: /Desafio T4/ }).click()
    assert.equal(await page.locator('#tier-challenge-4').getAttribute('data-material-source'), 'true')
    await hunt.getByRole('button', { name: 'Voltar à Forja' }).click()
    await page.locator('.forge-signature').waitFor()
    await bench.getByRole('button', { name: 'Voltar para a Central de Contenção' }).click()

    await dock.getByRole('button', { name: 'Expedições', exact: true }).click()
    await chart.waitFor()
    await chart.locator('.expedition-map-art').evaluate((image) => image.decode())
    assert.equal(await page.getByRole('button', { name: 'Romper Selo', exact: true }).getAttribute('aria-pressed'), 'false')
    const frostPin = chart.locator('[data-value="frostpath"]')
    assert.equal(await frostPin.getAttribute('data-status'), 'next')
    await chart.locator('[data-value="watch"]').click()
    await page.locator('.map-location').getByText('Núcleo da Vigília', { exact: true }).waitFor()
    assert.equal(await chart.locator('[data-value="watch"]').getAttribute('data-status'), 'clear')
    await frostPin.click()
    if (process.env.AURORA_SCREENSHOTS) await chart.screenshot({ path: `/workspace/work/warjutsu-047-map-${width}.png` })
    await page.getByRole('button', { name: 'Operação Passos na Geada' }).click()

    const skill = (id) => page.locator(`[data-action="skill"][data-value="${id}"][aria-disabled="false"]`)
    await page.locator('.arena-frame .player-hud').waitFor()
    const landed = (name) => page.locator('.unit-label.allies').filter({ has: page.getByText(name, { exact: true }) })
    assert.match(await landed('Besteiro').getAttribute('style'), /--lane:-1/)
    assert.match(await landed('Braseiro').getAttribute('style'), /--lane:0/)
    await skill('strike').locator('img').evaluate((image) => image.decode())
    const logToggle = page.getByRole('button', { name: 'Registro', exact: true })
    await logToggle.click()
    await page.getByRole('complementary', { name: 'Registro de combate' }).waitFor()
    await logToggle.click()
    await page.getByRole('complementary', { name: 'Registro de combate' }).waitFor({ state: 'hidden' })
    let dodged = false
    for (let turn = 0; turn < 25; turn++) {
      await page.locator('.target, .result-panel').first().waitFor()
      if (await page.locator('.result-panel').count()) break
      if (!dodged && await skill('reposition').count()) {
        const reposition = skill('reposition')
        assert.equal(await reposition.getAttribute('data-ready'), 'true')
        await reposition.locator('img').evaluate((image) => image.decode())
        const viewport = await page.evaluate(() => ({ width: innerWidth, height: innerHeight }))
        const arena = await page.locator('.arena-frame').boundingBox()
        const skillBox = await reposition.boundingBox()
        const player = await page.locator('.arena-frame .player-hud').boundingBox()
        const boss = await page.locator('.boss-hud').boundingBox()
        assert(player.x + player.width <= boss.x, 'HUDs separados')
        assert(arena.width <= viewport.width)
        assert(skillBox.y >= 0 && skillBox.y + skillBox.height <= viewport.height, 'A habilidade contextual cabe sem rolar')
        if (process.env.AURORA_SCREENSHOTS) await page.screenshot({ path: `/workspace/work/warjutsu-046-battle-${width}.png` })
        await (touch ? reposition.tap() : reposition.click())
        const threatened = page.locator('.unit-label.frost-target.actionable')
        await threatened.waitFor()
        const ally = await threatened.boundingBox()
        assert(ally.y >= 0 && ally.y + ally.height <= viewport.height)
        await (touch ? threatened.tap() : threatened.click())
        dodged = true
      } else {
        const attack = await skill('charge').count() ? skill('charge') : skill('strike')
        await attack.click()
        await page.locator('.target').first().click()
      }
    }
    assert(dodged)
    await page.getByRole('heading', { name: 'Vitória', exact: true }).waitFor()
    await page.locator('.battle-drop').getByText('Prego de Ataque', { exact: true }).waitFor()
    assert.deepEqual(errors, [])
    await page.close()
  }
  console.log('Formação, alvos, Bolsa, Ferreiro e recompensa em 360, 390 e 1366 px.')
} finally {
  await browser.close()
  await vite.close()
}
