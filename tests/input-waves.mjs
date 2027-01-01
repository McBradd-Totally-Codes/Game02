import assert from 'node:assert/strict'
import { createRequire } from 'node:module'

const { chromium } = createRequire(import.meta.url)('playwright')
const browser = await chromium.launch()
const url = process.argv[2] || 'http://localhost:8000/'

// Keep the real input handlers, host queue and simulations. Start at the
// countdown, and control when a guest packet arrives relative to a 60 Hz tick.
async function pilot() {
  const page = await browser.newPage()
  const module = body => route => route.fulfill({ contentType: 'text/javascript', body })
  await page.route('**/world.js', module('export function drawWorld() {} export function groundPoint() {}'))
  await page.route('**/game.js', module(`
    export * from './game.js?simulation'
    import { createPractice } from './game.js?simulation'
    export const createParty = () => createPractice(window.game, 2)
  `))
  await page.route('**/net.js', module(`
    export function openRoom({ code, onCode, onRoster, onMessage }) {
      window.receive = packet => onMessage(packet, 1)
      window.packets = []
      if (!code) onCode('TEST')
      onRoster(2, Number(!!code))
      return { lock: () => true, close() {}, send: data => packets.push(structuredClone(data)) }
    }
  `))
  await page.addInitScript(() => {
    let now = 0
    performance.now = () => now
    window.requestAnimationFrame = callback => { window.frame = callback }
    window.advance = ticks => {
      while (ticks > 0) {
        const batch = Math.min(90, ticks)
        now += batch * 1000 / 60
        frame(now)
        ticks -= batch
      }
    }
  })
  await page.goto(url)
  await page.evaluate(async () => { window.state = (await import('./main.js')).getParty })
  return page
}

try {
  const host = await pilot(), guest = await pilot()
  const advance = ticks => host.evaluate(ticks => advance(ticks), ticks)
  const sync = async () => guest.evaluate(s => receive({ type: 'sync', state: s }), await host.evaluate(() => state()))
  const deliver = async () => host.evaluate(batch => batch.forEach(receive), await guest.evaluate(() => packets.splice(0)))
  async function start(id) {
    const initial = await host.evaluate(id => {
      window.game = id
      document.querySelector('#host').click()
      document.querySelector('#start').click()
      return state()
    }, id)
    await guest.evaluate(s => {
      document.querySelector('#join').click()
      document.querySelector('#roomCode').value = 'TEST'
      document.querySelector('#joinForm').requestSubmit()
      receive({ type: 'start', state: s })
    }, initial)
    await advance(181)
    await sync()
  }

  for (const [id, length] of [
    ['census', 210], ['bluff', 168], ['conduit', 168], ['orbitals', 140], ['mirror', 168]
  ]) {
    await start(id)
    await advance(length - 2)
    await sync()
    await guest.keyboard.press('Enter')
    for (let i = 0; i < 5; i++) await host.keyboard.press('Space')
    await advance(2)
    await deliver()
    await advance(6)
    const locked = () => host.evaluate(() => {
      const s = state()
      return s.players.slice(0, 2).map((p, i) => s.id === 'bluff' ? s.event.locked[i] : p.choice !== -1)
    })
    assert.deepEqual(await locked(), [false, false], id + ' should discard queued and delayed votes')
    await sync()
    await guest.keyboard.press('Enter')
    await deliver()
    await host.keyboard.press('Space')
    await advance(2)
    assert.deepEqual(await locked(), [true, true], id + ' should accept both new votes')
  }

  // Send a guest tap just before the boundary, but deliver it just after.
  // Even when a jump or dash is available again, it must require a fresh tap.
  for (const [id, field, length] of [
    ['tempest', 'heat', 280], ['keeper', 'shot', 97], ['lifeline', 'wave', 210], ['maze', 'wave', 280]
  ]) {
    await start(id)
    await advance(length - 2)
    await sync()
    assert.equal(await guest.evaluate(key => state().event[key], field), 0, id)
    await guest.keyboard.press('Space')
    const reset = id === 'tempest' || id === 'maze'
    if (reset) {
      for (let i = 0; i < 5; i++) await host.keyboard.press('Space')
    }
    await advance(3)
    assert.equal(await host.evaluate(key => state().event[key], field), 1, id)
    await deliver()
    await advance(19)
    assert.equal(await host.evaluate(() => state().players[1].cooldown), 0, id + ' delayed tap')
    if (reset) assert.equal(await host.evaluate(() => state().players[0].cooldown), 0, id + ' queued tap')
    await sync()
    await guest.keyboard.press('Space')
    await deliver()
    await advance(2)
    assert.ok(await host.evaluate(() => state().players[1].cooldown > 0), id + ' fresh tap')
  }

  await start('forge')
  const part = await host.evaluate(() => state().players[0].part ? 'Enter' : 'Space')
  await guest.keyboard.press(part)
  await host.keyboard.press(part)
  await advance(2)
  await deliver()
  await advance(2)
  assert.equal(await host.evaluate(() => state().players[1].ready), true, 'A tap before delivery cannot build')
  await sync()
  await guest.keyboard.press(part)
  await advance(105)
  await deliver()
  await advance(2)
  assert.equal(await host.evaluate(() => state().players[1].ready), true, 'A late build cannot supply')

  await start('bridge')
  await guest.keyboard.down('d')
  await guest.keyboard.press('Space')
  await advance(122)
  await deliver()
  await advance(1)
  const moving = await host.evaluate(() => state().players[1])
  assert.ok(moving.vx > 0 && !moving.cooldown && !moving.hit)
  await guest.keyboard.up('d')
  await deliver()
  await advance(1)
  assert.equal(await host.evaluate(() => state().players[1].vx), 0)

  await start('echo')
  await advance(85)
  const code = await host.evaluate(() => state().code)
  for (const symbol of code) await host.keyboard.press(symbol ? 'Enter' : 'Space')
  await advance(5)
  assert.equal(await host.evaluate(() => state().players[0].score), code.length)
  console.log('Late guest taps, queued taps, movement, releases and ordered rapid input passed')
} finally {
  await browser.close()
}
