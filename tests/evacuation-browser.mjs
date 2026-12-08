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
    await page.getByRole('button', { name: 'Investigar o Túnel do Silêncio' }).waitFor()
    assert.deepEqual(errors, [])
    await page.close()
  }
  console.log('Evacuação no desktop e no celular, com proteção da socorrista, recompensa e retomada na Central.')
} finally {
  await vite.close()
  await browser.close()
}
