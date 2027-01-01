import assert from 'node:assert/strict'
import { createRequire } from 'node:module'

const { chromium } = createRequire(import.meta.url)('playwright')
const url = process.argv[2] || 'http://localhost:8000/'
const args = process.platform === 'win32' ? ['--enable-gpu', '--use-angle=d3d11'] : []
const browser = await chromium.launch({ args })
try {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  // Deliver real voyage snapshots to a guest without a signalling server.
  await page.route('**/net.js', route => route.fulfill({ contentType: 'text/javascript', body: `
    export function openRoom({ onRoster, onMessage }) {
      onRoster(2, 1)
      window.deliver = message => onMessage(structuredClone(message), 0)
      window.sent = []
      return { close() {}, send(packet) { sent.push(structuredClone(packet)); return true } }
    }
  ` }))
  await page.addInitScript(() => {
    window.pad = { connected: true, index: 0, mapping: 'standard', axes: [0, 0], buttons: [{ pressed: false }] }
    Object.defineProperty(navigator, 'getGamepads', { value: () => [pad] })
    window.hide = hidden => {
      if (hidden) window.dispatchEvent(new Event('blur'))
      Object.defineProperty(document, 'hidden', { configurable: true, value: hidden })
      document.dispatchEvent(new Event('visibilitychange'))
      if (!hidden) window.dispatchEvent(new Event('focus'))
    }
    window.framesAndPackets = async () => {
      for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame)
      return sent.splice(0)
    }
  })
  await page.goto(url)
  await page.click('#join')
  await page.fill('#roomCode', 'TEST')
  await page.click('#connect')
  const start = phase => page.evaluate(async initial => {
    const { createParty, stepParty, readyPilot } = await import('./game.js')
    const { games } = await import('./catalog.js')
    const state = createParty(false)
    state.voyageId = 'test-' + initial
    state.lineup = ['stars', 'glacier'].map(id => games.findIndex(g => g.id === id))
    state.round = state.lineup[0]
    state.id = 'stars'
    const inputs = [0, 1].map(choice => ({ action: true, choice, x: 0, z: 0 }))
    stepParty(state, inputs, 1 / 60)
    if (state.board.stage !== 'roll') throw Error('Expected roll after drop')
    window.snapshot = (leg, phase, type = 'sync') => {
      for (let i = 0; i < 6000 && (state.leg !== leg || state.phase !== phase); i++) {
        stepParty(state, inputs, 1 / 60)
      }
      if (state.leg !== leg || state.phase !== phase) throw Error('Host did not reach ' + phase)
      deliver({ type, state })
    }
    window.confirmBoth = () => { readyPilot(state, 0); readyPilot(state, 1) }
    snapshot(0, initial, 'start')
    await framesAndPackets()
  }, phase)

  // The board and Star Scramble have the same turn and game ID. Inject
  // Space synchronously so no browser frame can paint between focus and input.
  await start('board')
  const early = await page.evaluate(() => {
    hide(true)
    snapshot(0, 'play')
    hide(false)
    if (document.querySelector('#board').hidden) throw Error('Expected the board to still be visible')
    for (const type of ['keydown', 'keyup']) {
      document.body.dispatchEvent(new KeyboardEvent(type, { code: 'Space', key: ' ', bubbles: true, cancelable: true }))
    }
    return framesAndPackets()
  })
  assert.deepEqual(early.filter(p => p.action), [], 'Space before the first resumed draw must not spend a dash')
  await page.keyboard.press('Space')
  const dash = await page.evaluate(() => framesAndPackets())
  assert.deepEqual(dash.filter(p => p.action).map(p => p.decision), ['0/stars'])

  await start('brief')
  await page.locator('#ready').waitFor()
  const resumed = await page.evaluate(() => {
    hide(true)
    pad.buttons[0].pressed = true
    hide(false)
    return framesAndPackets()
  })
  assert.deepEqual(resumed, [], 'A pressed off-screen must not confirm the briefing')
  const fresh = await page.evaluate(async () => {
    pad.buttons[0].pressed = false
    await framesAndPackets()
    pad.buttons[0].pressed = true
    return framesAndPackets()
  })
  assert.deepEqual(fresh.map(p => p.type), ['briefReady'])

  // A visible countdown allows aiming before the first frame of play.
  const aim = await page.evaluate(async () => {
    pad.buttons[0].pressed = false
    confirmBoth()
    snapshot(0, 'ready')
    await framesAndPackets()
    pad.axes[0] = 1
    return framesAndPackets()
  })
  assert.ok(aim.some(p => p.type === 'input' && p.x === 1))
  await page.evaluate(async () => { snapshot(0, 'play'); await framesAndPackets() })
  assert.equal(await page.locator('#controls').getAttribute('data-control'), 'move')

  // Miss every intervening draw, including the next game's countdown.
  const stale = await page.evaluate(() => {
    hide(true)
    sent.length = 0
    snapshot(1, 'play')
    hide(false)
    return framesAndPackets()
  })
  assert.ok(!stale.some(p => p.x || p.z || p.action || p.alt), 'Held steering escaped into the next game')
  assert.equal(await page.locator('#title').textContent(), 'Glacier Run')
  assert.equal(await page.locator('#turn').textContent(), 'Turn 2/2')
  assert.equal(await page.locator('#controls').getAttribute('data-control'), 'steer')
  const steering = await page.evaluate(async () => {
    pad.axes[0] = 0
    await framesAndPackets()
    pad.axes[0] = -1
    return framesAndPackets()
  })
  assert.ok(steering.some(p => p.type === 'input' && p.x === -1))
  assert.deepEqual(errors, [])
  console.log('Guest board recovery, briefing, countdown aim, missed turn, fresh controls and steering passed')
} finally {
  await browser.close()
}
