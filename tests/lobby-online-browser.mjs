import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const url = process.env.AURORA_URL ?? 'http://localhost:4183/'
const browser = await chromium.launch({ executablePath: process.env.AURORA_CHROMIUM_PATH })
const names = ['Lina Guardiã', 'Ivo Atirador', 'Lua Canalizadora', 'Yara Vanguarda', 'Nilo do Vale']
const classes = ['Vanguarda', 'Atirador', 'Canalizador', 'Vanguarda', 'Atirador']

async function recruit(index) {
  const mobile = index === 3
  const context = await browser.newContext({
    viewport: { width: mobile ? 390 : 1280, height: 900 }, isMobile: mobile,
    hasTouch: mobile, reducedMotion: 'reduce', serviceWorkers: 'block',
  })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (cause) => errors.push(cause.message))
  await page.goto(url)
  await page.getByRole('button', { name: 'Novo jogo' }).click()
  await page.getByRole('button', { name: classes[index], exact: true }).click()
  await page.getByRole('textbox', { name: 'Nome do herói' }).fill(names[index])
  await page.getByRole('button', { name: 'Começar aventura' }).click()
  for (let turn = 0; turn < 18; turn++) {
    await page.locator('.target, .result-panel').first().waitFor()
    if (await page.locator('.result-panel').count()) break
    await page.locator('[data-action="skill"]').first().click()
    await page.locator('.target').first().click()
  }
  await page.getByRole('heading', { name: 'Vitória', exact: true }).waitFor()
  await page.getByRole('button', { name: 'Seguir para Alvor' }).click()
  await page.getByRole('button', { name: 'Santuário de Selamento', exact: true }).click()
  return { page, context, errors }
}

async function join(page, code) {
  await page.getByLabel('Código da sala', { exact: true }).fill(code)
  await page.getByRole('button', { name: 'Entrar', exact: true }).click()
}

const visitors = (page) => page.locator('[data-lobby-visitors] [data-visitor]')
const hero = (page) => page.locator('[data-lobby-hero]')
const notice = (page) => page.locator('[data-lobby-notice]')
const count = (page) => page.locator('[data-lobby-count]')
const codeFor = (page) => page.getByLabel('Código para compartilhar')

function waitX(actor, threshold, direction) {
  return actor.evaluate((node, { threshold, direction }) => new Promise((resolve, reject) => {
    const deadline = performance.now() + 5000
    const observe = () => {
      const x = parseFloat(node.style.left)
      if (direction === 'right' ? x > threshold : x < threshold && node.classList.contains('map-faces-left')) resolve()
      else if (performance.now() > deadline) reject(new Error(`O avatar não chegou a ${threshold}. Posição: ${x}`))
      else requestAnimationFrame(observe)
    }
    observe()
  }), { threshold, direction })
}

try {
  const recruits = await Promise.all(names.map((_, index) => recruit(index)))
  const [{ page: host }, { page: observer }, { page: third }, { page: fourth }, { page: other }] = recruits
  await host.getByRole('button', { name: 'Criar sala', exact: true }).click()
  await count(host).getByText('1/4 online').waitFor()
  const code = await codeFor(host).inputValue()
  assert.match(code, /^[0-9A-HJKMNP-TV-Z]{8}$/)
  const room = [host, observer, third, fourth]
  await Promise.all(room.slice(1).map((page) => join(page, code)))
  await Promise.all(room.map(async (page) => {
    await count(page).getByText('4/4 online').waitFor()
    assert.equal(await visitors(page).count(), 3)
  }))
  assert.deepEqual((await Promise.all(room.map((page) => hero(page).evaluate((node) => Math.round(parseFloat(node.style.left)))))).sort(),
    [30, 43, 57, 70])
  const overlap = await fourth.locator('.lobby-map .lobby-hero strong').evaluateAll((nodes) => {
    const boxes = nodes.map((node) => node.getBoundingClientRect())
    return boxes.some((a, i) => boxes.slice(i + 1).some((b) => a.left < b.right && b.left < a.right
      && a.top < b.bottom && b.top < a.bottom))
  })
  assert.equal(overlap, false, 'Os nomes dos quatro avatares se distinguem no ponto de chegada do celular')
  if (process.env.AURORA_SCREENSHOTS) {
    await host.locator('.lobby-screen').screenshot({ path: 'work/sala-santuario-desktop.png' })
    await fourth.locator('.lobby-screen').screenshot({ path: 'work/sala-santuario-390.png' })
  }

  await join(other, code)
  await notice(other).getByText('A sala está cheia.').waitFor()
  await other.getByRole('button', { name: 'Criar sala', exact: true }).click()
  await count(other).getByText('1/4 online').waitFor()
  assert.notEqual(await codeFor(other).inputValue(), code)
  assert.equal(await visitors(other).count(), 0)

  const remote = visitors(observer).filter({ hasText: names[0] })
  assert.match(await remote.locator('img').getAttribute('src'), /warrior-masculine/)
  await host.getByRole('button', { name: 'Mover no santuário' }).focus()
  await host.keyboard.down('d')
  await waitX(hero(host), 51, 'right')
  await host.keyboard.up('d')
  await waitX(remote, 49, 'right')
  await host.keyboard.down('a')
  await waitX(hero(host), 38, 'left')
  await host.keyboard.up('a')
  await waitX(remote, 40, 'left')
  assert.equal(await visitors(other).count(), 0)

  const guest = visitors(host).filter({ hasText: names[1] })
  const guestId = await guest.getAttribute('data-visitor')
  await recruits[1].context.route('**/api/lobby', (route) => route.abort())
  await notice(observer).getByText('Reconectando à sala…').waitFor()
  await count(host).getByText(/3\/4 online · 1 em reconexão/).waitFor({ timeout: 18_000 })
  await recruits[1].context.unroute('**/api/lobby')
  await observer.reload()
  await observer.getByRole('button', { name: 'Continuar' }).click()
  await observer.getByRole('button', { name: 'Santuário de Selamento', exact: true }).click()
  await count(observer).getByText('4/4 online').waitFor()
  await count(host).getByText('4/4 online').waitFor()
  assert.equal(await guest.getAttribute('data-visitor'), guestId)

  await host.getByRole('button', { name: 'Sair da sala' }).click()
  await count(observer).getByText('3/4 online').waitFor()
  assert.equal(await visitors(observer).filter({ hasText: names[0] }).count(), 0)
  await join(host, code)
  await count(host).getByText('4/4 online').waitFor()
  assert.equal(await hero(host).evaluate((node) => node.style.left), '30%')
  for (const { errors } of recruits) assert.deepEqual(errors, [])
  console.log('Quatro jogadores reais, quinta entrada recusada, movimento e direção, salas isoladas, saída e reconexão verificadas.')
} finally {
  await browser.close()
}
