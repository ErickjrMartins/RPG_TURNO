import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const url = process.env.AURORA_URL ?? 'http://127.0.0.1:4183/'
const browser = await chromium.launch({ executablePath: process.env.AURORA_CHROMIUM_PATH })
const vite = await createServer({ appType: 'custom', server: { middlewareMode: true, hmr: false, watch: null } })

try {
  const { newProfile, startAttempt, settleAttempt, equip } = await vite.ssrLoadModule('/src/domain/profile.ts')
  let profile = newProfile('Iara de Alvor', 'warrior', 'feminine')
  for (const encounter of ['ruins', 'gate']) {
    profile = startAttempt(profile, encounter, 9)
    profile = settleAttempt(profile, profile.pending, 'victory')
  }
  profile = equip(profile, 'dawn-brooch')

  for (const width of [390, 1366]) {
    const page = await browser.newPage({ viewport: { width, height: 890 }, hasTouch: width === 390,
      reducedMotion: 'reduce', serviceWorkers: 'block' })
    const errors = []
    page.on('pageerror', (cause) => errors.push(cause.message))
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
    await page.getByRole('button', { name: 'Resgatar no Posto' }).click()
    await page.getByText('Evacuação · 0/3 rodadas', { exact: true }).waitFor()
    await page.getByRole('button', { name: /^Muralha/ }).click()
    await page.locator('.target[data-value="evacuee"]').click()
    await page.getByText('Evacuação · 1/3 rodadas', { exact: true }).waitFor()
    for (let turn = 0; turn < 20; turn++) {
      await page.locator('.target, .result-panel').first().waitFor()
      if (await page.locator('.result-panel').count()) break
      const charge = page.locator('[data-action="skill"][data-value="charge"][aria-disabled="false"]')
      if (await charge.count()) await charge.click()
      else await page.locator('[data-action="skill"][data-value="strike"]').click()
      await page.locator('.target').first().click()
    }
    await page.getByRole('heading', { name: 'Vitória', exact: true }).waitFor()
    await page.getByText('Nara foi evacuada. Você recebeu um Prego de Vida pelo resgate.').waitFor()
    await page.getByRole('button', { name: /Seguir para Alvor/ }).click()
    await page.getByRole('heading', { name: 'Nara voltou à Central' }).waitFor()
    await page.reload()
    await page.getByRole('button', { name: /^Continuar/ }).click()
    await page.getByRole('button', { name: 'Investigar o Túnel do Silêncio' }).click()
    await page.getByText('Frequência Perdida · 0/2', { exact: true }).waitFor()
    const ready = (skill) => page.locator(`[data-action="skill"][data-value="${skill}"][aria-disabled="false"]`)
    let tuned = 0
    for (let turn = 0; turn < 24; turn++) {
      await page.locator('.target, .result-panel').first().waitFor()
      if (await page.locator('.result-panel').count()) break
      if (await ready('tune-radio').count()) {
        await ready('tune-radio').click()
        await page.getByRole('button', { name: 'Ajustar frequência' }).click()
        await page.getByText(`Frequência Perdida · ${++tuned}/2`, { exact: true }).waitFor()
      } else {
        const pulse = await page.getByText('⚠ Pulso Ritual nesta rodada', { exact: true }).count()
        if (pulse && await ready('ash-bastion').count()) await ready('ash-bastion').click()
        else if (await ready('charge').count()) await ready('charge').click()
        else await ready('strike').click()
        await page.locator('.target').first().click()
      }
    }
    await page.getByRole('heading', { name: 'Vitória', exact: true }).waitFor()
    assert.equal(tuned, 2)
    await page.getByText(/A Central recebeu o sinal e confirmou a rota/).waitFor()
    await page.getByRole('button', { name: /Seguir para Alvor/ }).click()
    await page.getByRole('heading', { name: 'A Central recebeu o sinal' }).waitFor()
    await page.getByRole('button', { name: 'Ir à Subestação do Véu' }).click()
    await page.getByText('Operação Rede Contida', { exact: true }).waitFor()
    for (let turn = 0; turn < 25; turn++) {
      await page.locator('.target, .result-panel').first().waitFor()
      if (await page.locator('.result-panel').count()) break
      if (await ready('charge').count()) await ready('charge').click()
      else await ready('strike').click()
      const relay = page.locator('.target[data-value^="relay-"]').first()
      if (await relay.count()) await relay.click()
      else await page.locator('.target').first().click()
    }
    await page.getByRole('heading', { name: 'Vitória', exact: true }).waitFor()
    await page.getByText(/Os relés foram isolados antes da descarga/).waitFor()
    await page.getByRole('button', { name: /Seguir para Alvor/ }).click()
    await page.getByRole('heading', { name: 'A rede voltou a funcionar' }).waitFor()
    await page.getByRole('button', { name: 'Ir à Galeria Submersa' }).click()
    await page.getByText('Operação À Beira da Cheia', { exact: true }).waitFor()
    let diverted = false
    for (let turn = 0; turn < 26; turn++) {
      await page.locator('.target, .result-panel').first().waitFor()
      if (await page.locator('.result-panel').count()) break
      if (await ready('open-floodgate').count()) {
        await page.getByText('⚠ Enchente anunciada', { exact: true }).waitFor()
        await ready('open-floodgate').click()
        await page.getByRole('button', { name: 'Acionar a alavanca' }).click()
        await page.getByText(/Comporta já usada/).waitFor()
        diverted = true
      } else {
        if (await ready('charge').count()) await ready('charge').click()
        else await ready('strike').click()
        await page.locator('.target').first().click()
      }
    }
    await page.getByRole('heading', { name: 'Vitória', exact: true }).waitFor()
    assert.ok(diverted)
    await page.getByText(/A comporta desviou a enchente/).waitFor()
    await page.getByRole('button', { name: /Seguir para Alvor/ }).click()
    await page.getByRole('heading', { name: 'A Galeria voltou a escoar' }).waitFor()
    await page.getByRole('button', { name: 'Investigar a Cisterna das Mariposas' }).click()
    await page.getByText('Operação Escamas do Véu', { exact: true }).waitFor()
    let covered = false
    for (let turn = 0; turn < 26; turn++) {
      await page.locator('.target, .result-panel').first().waitFor()
      if (await page.locator('.result-panel').count()) break
      if (!covered && await ready('cover-ally').count()) {
        await page.getByText('⚠ Estouro de Escamas nesta rodada', { exact: true }).waitFor()
        await page.locator('.moth-target').getByText('Alvo das escamas').waitFor()
        await ready('cover-ally').click()
        await page.locator('.target').first().click()
        await page.getByText('Cobertura bem-sucedida.', { exact: true }).first().waitFor()
        covered = true
      } else {
        if (await ready('charge').count()) await ready('charge').click()
        else await ready('strike').click()
        await page.locator('.target').first().click()
      }
    }
    await page.getByRole('heading', { name: 'Vitória', exact: true }).waitFor()
    assert.ok(covered)
    await page.getByText(/Você recebeu um Prego de Precisão/).waitFor()
    await page.getByRole('button', { name: /Seguir para Alvor/ }).click()
    await page.getByRole('heading', { name: 'A formação atravessou a Cisterna' }).waitFor()
    await page.reload()
    await page.getByRole('button', { name: /^Continuar/ }).click()
    if (width === 1366) await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.getByRole('button', { name: 'Investigar a Cobertura da Geada' }).click()
    await page.getByRole('heading', { name: 'Cobertura da Geada' }).waitFor()
    await page.getByText('Operação Passos na Geada', { exact: true }).waitFor()
    let dodged = false
    for (let turn = 0; turn < 26; turn++) {
      await page.locator('.target, .result-panel').first().waitFor()
      if (await page.locator('.result-panel').count()) break
      if (!dodged && await ready('reposition').count()) {
        await page.getByText('⚠ Salto de Emboscada nesta rodada', { exact: true }).waitFor()
        await page.locator('.frost-impact').waitFor()
        await page.locator('.frost-target').getByText('Na rota do salto').waitFor()
        const ally = await page.locator('.frost-target strong').textContent()
        const position = await page.locator('.frost-target').getAttribute('style')
        await ready('reposition').click()
        await page.locator('.target').first().click()
        await page.getByText('Emboscada evitada. O Lince ficou exposto.', { exact: true }).first().waitFor()
        await ready('reposition').waitFor({ state: 'hidden' })
        const unit = page.locator('.unit-label.allies').filter({ has: page.getByText(ally, { exact: true }) })
        const moved = await unit.getAttribute('style')
        assert.notEqual(moved, position)
        await page.waitForFunction(({ before, after }) => {
          const canvas = document.querySelector('.arena-canvas canvas')
          const context = canvas?.getContext('2d')
          if (!context) return false
          const at = (style) => {
            const x = Math.round(Number(/--x:([\d.]+)%/.exec(style)[1]) * canvas.width / 100)
            const y = Math.round(Number(/--y:([\d.]+)%/.exec(style)[1]) * canvas.height / 100)
            const pixels = context.getImageData(x - 22, y - 103, 44, 52).data
            return pixels.filter((value, index) => index % 4 === 3 && value > 180).length
          }
          return at(before) < 25 && at(after) > 100
        }, { before: position, after: moved })
        dodged = true
      } else {
        if (await ready('charge').count()) await ready('charge').click()
        else await ready('strike').click()
        await page.locator('.target').first().click()
      }
    }
    await page.getByRole('heading', { name: 'Vitória', exact: true }).waitFor()
    assert.ok(dodged)
    await page.getByText(/Você recebeu um Prego de Ataque/).waitFor()
    await page.getByRole('button', { name: /Seguir para Alvor/ }).click()
    await page.getByRole('heading', { name: 'Rota pelas coberturas aberta' }).waitFor()
    await page.reload()
    await page.getByRole('button', { name: /^Continuar/ }).click()
    await page.getByRole('button', { name: 'Investigar a Torre das Cinzas' }).click()
    await page.getByRole('heading', { name: 'Torre das Cinzas' }).waitFor()
    assert.deepEqual(errors, [])
    await page.close()
  }
  console.log('Do resgate de Nara à Torre das Cinzas, em desktop e celular.')
} finally {
  await vite.close()
  await browser.close()
}
