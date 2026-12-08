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
const readyCount = (page) => page.locator('[data-lobby-ready-count]')
const ownConfirmation = (page) => page.locator('[data-lobby-ready-confirmation]').getByText('Você está pronto', { exact: true })
const member = (page, name) => page.locator('[data-member]').filter({ hasText: name })
const leaderTag = (page, name) => member(page, name).getByText('Líder', { exact: true })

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
  assert.equal(await host.getByText('Vaga disponível', { exact: true }).count(), 3)
  await host.getByRole('button', { name: 'Copiar', exact: true }).click()
  await host.locator('[data-lobby-copy-notice]').getByText(/Código (copiado|selecionado)/).waitFor()
  const room = [host, observer, third, fourth]
  await host.getByRole('button', { name: 'Copiar convite', exact: true }).click()
  await host.locator('[data-lobby-copy-notice]').getByText(/Convite (copiado|selecionado)/).waitFor()
  const invitation = new URL(url)
  invitation.searchParams.set('sala', code)
  await fourth.goto(invitation.href)
  await fourth.getByText(`Convite para a sala ${code}.`, { exact: false }).waitFor()
  await fourth.getByRole('button', { name: /^Continuar/ }).click()
  const prefilled = fourth.getByLabel('Código da sala', { exact: true })
  await prefilled.waitFor()
  assert.equal(await prefilled.inputValue(), code)
  await Promise.all([join(observer, code), join(third, code), fourth.getByRole('button', { name: 'Entrar', exact: true }).click()])
  await Promise.all(room.map(async (page) => {
    await count(page).getByText('4/4 online').waitFor()
    assert.equal(await visitors(page).count(), 3)
    await leaderTag(page, names[0]).waitFor()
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

  await member(observer, names[0]).locator('img').evaluate((image) => image.decode())
  await member(observer, names[0]).getByText(/Vanguarda · Nv\./).waitFor()
  await member(observer, names[0]).getByText(/^Poder \d/).waitFor()
  assert.equal(await observer.getByRole('button', { name: /Transferir liderança/ }).count(), 0)
  await Promise.all([host, observer].map((page) => page.getByRole('button', { name: 'Ficar pronto', exact: true }).click()))
  await readyCount(fourth).getByText('Prontos: 2/4').waitFor()
  await member(fourth, names[0]).getByText('Pronto', { exact: true }).waitFor()
  await ownConfirmation(host).waitFor()
  await hero(host).locator('xpath=self::*[@data-lobby-ready]').waitFor()
  await visitors(fourth).filter({ hasText: names[0] }).locator('xpath=self::*[@data-lobby-ready]').waitFor()
  await ownConfirmation(fourth).waitFor({ state: 'hidden' })
  await fourth.getByRole('button', { name: 'Ficar pronto', exact: true }).click()
  await ownConfirmation(fourth).waitFor()
  await hero(fourth).locator('xpath=self::*[@data-lobby-ready]').waitFor()
  if (process.env.AURORA_SCREENSHOTS) {
    await fourth.locator('[data-lobby-active]').screenshot({ path: 'work/santuario-pronto-390.png' })
  }
  await fourth.getByRole('button', { name: 'Cancelar preparação' }).click()
  await ownConfirmation(fourth).waitFor({ state: 'hidden' })
  await readyCount(fourth).getByText('Prontos: 2/4').waitFor()

  const remote = visitors(observer).filter({ hasText: names[0] })
  assert.match(await remote.locator('img').getAttribute('src'), /warrior-masculine/)
  const floor = host.getByRole('button', { name: 'Mover no santuário' })
  await floor.focus()
  await host.keyboard.press('y')
  await remote.locator('xpath=self::*[@data-emote]').waitFor()
  await host.keyboard.down('d')
  await waitX(hero(host), 51, 'right')
  await remote.locator('xpath=self::*[@data-emote]').waitFor({ state: 'detached' })
  await host.keyboard.press('Enter')
  const chat = host.getByRole('textbox', { name: 'Mensagem para a sala' })
  await chat.evaluate((input) => { if (document.activeElement !== input) throw new Error('Enter precisa abrir o chat.') })
  const beforeChat = await hero(host).evaluate((node) => node.style.left)
  await chat.fill('Vamos pelo portal <juntos>')
  await host.keyboard.press('y')
  assert.equal(await hero(host).evaluate((node) => node.style.left), beforeChat)
  assert.equal(await hero(host).getAttribute('data-emote'), null)
  await chat.fill('Vamos pelo portal <juntos>')
  await chat.press('Enter')
  await host.keyboard.up('d')
  await observer.getByRole('log').getByText(/Vamos pelo portal <juntos>/).waitFor()
  assert.equal(await other.getByRole('log').getByText(/Vamos pelo portal/).count(), 0)
  await floor.focus()
  await waitX(remote, 49, 'right')
  await host.keyboard.down('a')
  await waitX(hero(host), 38, 'left')
  await host.keyboard.up('a')
  await waitX(remote, 40, 'left')
  assert.equal(await visitors(other).count(), 0)
  assert.equal(await readyCount(fourth).textContent(), 'Prontos: 2/4')
  await host.getByRole('button', { name: 'Cancelar preparação' }).click()
  await readyCount(fourth).getByText('Prontos: 1/4').waitFor()
  await ownConfirmation(host).waitFor({ state: 'hidden' })
  await visitors(fourth).filter({ hasText: names[0] }).locator('xpath=self::*[@data-lobby-ready]').waitFor({ state: 'detached' })

  await host.getByRole('button', { name: `Transferir liderança para ${names[1]}` }).click()
  await leaderTag(fourth, names[1]).waitFor()
  await leaderTag(host, names[1]).waitFor()
  assert.equal(await host.getByRole('button', { name: /Transferir liderança/ }).count(), 0)

  const guest = visitors(host).filter({ hasText: names[1] })
  const guestId = await guest.getAttribute('data-visitor')
  await recruits[1].context.route('**/api/lobby', (route) => route.abort())
  await notice(observer).getByText('Reconectando à sala…').waitFor()
  await count(host).getByText(/3\/4 online · 1 em reconexão/).waitFor({ timeout: 18_000 })
  await member(host, names[1]).getByText('Desconectado', { exact: true }).waitFor()
  await leaderTag(fourth, names[0]).waitFor()
  await recruits[1].context.unroute('**/api/lobby')
  await observer.reload()
  await observer.getByRole('button', { name: 'Continuar' }).click()
  await observer.getByRole('button', { name: 'Santuário de Selamento', exact: true }).click()
  await count(observer).getByText('4/4 online').waitFor()
  await count(host).getByText('4/4 online').waitFor()
  assert.equal(await guest.getAttribute('data-visitor'), guestId)
  await member(host, names[1]).getByText('Aguardando', { exact: true }).waitFor()
  await readyCount(fourth).getByText('Prontos: 0/4').waitFor()

  await host.getByRole('button', { name: `Remover ${names[3]} da sala` }).click()
  await notice(fourth).getByText(/Você não está mais nesta sala/).waitFor()
  await count(observer).getByText('3/4 online').waitFor()
  await join(fourth, code)
  await count(fourth).getByText('4/4 online').waitFor()
  await count(observer).getByText('4/4 online').waitFor()

  await host.getByRole('button', { name: 'Sair da sala' }).click()
  await count(observer).getByText('3/4 online').waitFor()
  assert.equal(await observer.getByText('Líder', { exact: true }).count(), 1)
  await visitors(observer).filter({ hasText: names[0] }).waitFor({ state: 'detached' })
  const successor = await observer.locator('[data-member]').filter({ has: observer.getByText('Líder', { exact: true }) }).locator('strong').innerText()
  await join(host, code)
  await count(host).getByText('4/4 online').waitFor()
  assert.equal(await hero(host).evaluate((node) => node.style.left), '30%')
  assert.equal(await leaderTag(host, names[0]).count(), 0)

  const leader = room[names.findIndex((name) => successor.startsWith(name))]
  assert(leader)
  const confirm = leader.getByRole('button', { name: 'Confirmar atividade' })
  await confirm.waitFor()
  const launch = leader.getByRole('button', { name: 'Iniciar atividade' })
  const readyAll = async () => {
    await Promise.all(room.map((page) => page.getByRole('button', { name: 'Ficar pronto', exact: true }).click()))
    await readyCount(leader).getByText('Prontos: 4/4').waitFor()
    assert.equal(await readyCount(leader).getAttribute('data-all-ready'), '')
  }
  assert.equal(await launch.isDisabled(), true)
  await readyAll()
  await leader.getByLabel('Missão', { exact: true }).selectOption('convergence')
  await confirm.click()
  await readyCount(leader).getByText('Prontos: 0/4').waitFor()
  await ownConfirmation(leader).waitFor({ state: 'hidden' })
  await observer.getByRole('log').getByText(/Atividade selecionada: Convergência/).waitFor()
  assert.equal(await launch.isDisabled(), true)
  await leader.getByLabel('Missão', { exact: true }).selectOption('containment')
  await confirm.click()
  await Promise.all(room.map((page) => page.locator('[data-lobby-selection]').getByText(/Ritual de Contenção/).waitFor()))
  await readyAll()
  await launch.click()
  await Promise.all(room.map((page) => page.locator('.lobby-map[data-ritual-phase="opening"]').waitFor()))
  await Promise.all(room.map((page) => page.locator('.lobby-map[data-ritual-phase="active"]').waitFor()))
  if (process.env.AURORA_SCREENSHOTS) await fourth.locator('.lobby-map').screenshot({ path: 'work/ritual-santuario-390.png' })
  await Promise.all(room.map((page) => page.getByRole('button', { name: /Canalizar selo/ }).click()))
  await Promise.all(room.map((page) => page.getByText(/Atividade concluída/).waitFor()))
  assert.equal(await other.locator('.lobby-map[data-ritual-phase="waiting"]').count(), 1)
  await leader.getByRole('button', { name: 'Voltar à preparação' }).click()
  await Promise.all(room.map((page) => readyCount(page).getByText('Prontos: 0/4').waitFor()))

  await leader.getByLabel('Missão', { exact: true }).selectOption('warden')
  await confirm.click()
  await Promise.all(room.map((page) => page.locator('[data-lobby-selection]').getByText(/Eco do Custódio/).waitFor()))
  await readyAll()
  await launch.click()
  await Promise.all(room.map((page) => page.locator('[data-lobby-boss-field][data-outcome="active"]').waitFor()))
  if (process.env.AURORA_SCREENSHOTS) await fourth.locator('.lobby-screen').screenshot({ path: 'work/eco-custodio-390.png' })
  await host.getByRole('button', { name: /Defender/ }).click()
  await host.getByText('Ação confirmada: Defender.').waitFor()
  await Promise.all(room.slice(1).map((page) => page.getByRole('button', { name: /Atacar/ }).click()))
  for (const round of [2, 3, 4]) {
    await Promise.all(room.map((page) => page.locator('[data-lobby-boss-round]').getByText(new RegExp(`Rodada ${round} ·`)).waitFor()))
    await Promise.all(room.map(async (page) => {
      const attack = page.getByRole('button', { name: /Atacar/ })
      if (await attack.isVisible()) await attack.click()
    }))
  }
  await Promise.all(room.map(async (page) => {
    await page.getByText(/Vitória\. O grupo derrotou/).waitFor()
    assert.equal(await page.locator('[data-lobby-boss-hp]').getAttribute('value'), '0')
  }))
  assert.equal(await other.locator('[data-lobby-boss-field]:visible').count(), 0)
  await leader.getByRole('button', { name: 'Voltar à preparação' }).click()
  await Promise.all(room.map((page) => readyCount(page).getByText('Prontos: 0/4').waitFor()))
  for (const { errors } of recruits) assert.deepEqual(errors, [])
  console.log('Quatro sessões: vagas, prontidão, gestão, chat, reconexão, ritual e vitória compartilhada contra o Eco do Custódio.')
} finally {
  await browser.close()
}
