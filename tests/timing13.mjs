import assert from 'node:assert/strict'
import { createRequire } from 'node:module'

const { chromium } = createRequire(import.meta.url)('playwright')
const browser = await chromium.launch()
const url = process.argv[2] || 'http://localhost:8000/'
const errors = []
const latency = 350

// Keep the real host tick, controls, HUD, openRoom and serialization. Replace
// PeerJS transport with a manual inbox, and clock the frame that draws the fin.
async function pilot(seat) {
  const page = await browser.newPage(seat === 1 ? { viewport: { width: 360, height: 720 }, hasTouch: true } : {})
  page.on('pageerror', err => errors.push(err.message))
  const module = body => route => route.fulfill({ contentType: 'text/javascript', body })
  await page.route('**/world.js', module(`
    export function groundPoint() {}
    export function drawWorld(canvas, s) { window.drawn = s.event.token }
  `))
  await page.route('**/game.js', module(`
    export * from './game.js?simulation'
    import { createPractice } from './game.js?simulation'
    export function createParty(solo) { return createPractice('crackle', solo ? 1 : window.count) }
  `))
  await page.addInitScript(seat => {
    let now = 0
    window.count = 8
    window.claimSounds = []
    window.clients = []
    // Client clocks deliberately have unrelated origins.
    performance.now = () => now + seat * 13000
    window.requestAnimationFrame = callback => { window.frame = callback }
    window.advance = (ms, paint = true) => {
      now += ms
      if (paint) frame(performance.now())
    }
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      claimSounds.push(window.drawn)
      return start.call(this, ...args)
    }
    class Wire {
      open = true
      handlers = {}
      on(name, callback) { this.handlers[name] = callback }
      send(packet) { if (packet?.type) this.last = JSON.parse(JSON.stringify(packet)) }
      receive(packet) { this.handlers.data(packet) }
      close() { this.open = false }
    }
    window.Peer = class extends Wire {
      constructor(address) {
        super()
        queueMicrotask(() => {
          this.handlers.open()
          if (address) for (let i = 1; i < count; i++) {
            const wire = clients[i] = new Wire()
            this.handlers.connection(wire)
            wire.handlers.open()
            wire.receive('accepted')
          }
        })
      }
      connect() {
        const wire = clients[0] = new Wire()
        queueMicrotask(() => {
          wire.receive('welcome')
          wire.receive('roster:' + count + ':' + seat)
          wire.receive('locked')
        })
        return wire
      }
      destroy() {}
    }
  }, seat)
  await page.goto(url)
  await page.evaluate(async seat => {
    window.state = (await import('./main.js')).getParty
    if (seat === 1) document.querySelector('#mute').click()
    if (!seat) return document.querySelector('#host').click()
    document.querySelector('#join').click()
    document.querySelector('#roomCode').value = 'TEST'
    document.querySelector('#joinForm').requestSubmit()
  }, seat)
  return page
}

try {
  const [host, ...guests] = await Promise.all(Array.from({ length: 8 }, (_, i) => pilot(i)))
  const packets = () => host.evaluate(() => clients.slice(1).map(wire => wire.last))
  const advance = ms => host.evaluate(ms => advance(ms), ms)
  const sync = async () => {
    const batch = await packets()
    await Promise.all(guests.map((page, i) => page.evaluate(packet => {
      clients[0].receive(packet)
      advance(0)
    }, batch[i])))
    return batch
  }
  await host.evaluate(() => document.querySelector('#start').click())
  const initial = await sync()
  assert.ok(initial.every(m => m.type === 'start' && !m.state.event.token && !m.state.event.private))
  await advance(1800)
  await advance(1800)
  const waiting = await sync()
  for (const { state: s } of waiting) {
    assert.equal(s.event.phase, 'cold')
    assert.equal(s.event.token, null)
    assert.ok(!('private' in s.event || 'seed' in s || 'onset' in s.event))
  }
  // Stop at the first host broadcast with the token. At most 50 ms elapse
  // between first local paint and this packet.
  const { token, offset } = await host.evaluate(() => {
    let offset = 0
    for (let i = 0; i < 70 && !clients[1].last.state.event.token; i++) {
      if (drawn) offset += 1000 / 60
      advance(1000 / 60)
    }
    return { token: drawn, offset }
  })
  assert.ok(token && offset <= 50)
  const live = await packets()
  await advance(latency)
  const responses = [200, 230, 250, 500, 990, 1010, null]
  const inputs = await Promise.all(guests.map((page, i) => page.evaluate(({ packet, ms, touch }) => {
    clients[0].receive(packet)
    // The last guest taps after receipt but BEFORE the first rendered cue.
    if (ms != null) {
      advance(0)
      advance(80)
      advance(ms - 80, false)
    }
    const button = document.querySelector('#action')
    if (touch) button.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch', bubbles: true }))
    else window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }))
    const press = clients[0].last
    advance(0)
    return { press, locked: button.disabled, sounds: claimSounds }
  }, { packet: live[i], ms: responses[i], touch: !i })))

  const first = inputs[0].press
  for (const [i, { press, locked, sounds }] of inputs.entries()) {
    assert.equal(press.token, responses[i] == null ? null : token)
    assert.equal(press.response, responses[i] == null ? null : responses[i] / 1000)
    assert.ok(locked, 'Only one claim while awaiting the host')
    assert.deepEqual(sounds, i ? [token] : [], 'Cue once on draw, silent on muted phone')
  }
  await advance(450 - offset - latency)
  await host.keyboard.press('Space')
  // Deliver the guest inputs to the host in arrival order, preserving both
  // legs of latency even for the last pre-paint false start.
  let previous = 450 - offset
  for (const i of [6, 0, 1, 2, 3, 4, 5]) {
    const arrival = latency * 2 + (responses[i] ?? 0)
    await advance(arrival - previous)
    await host.evaluate(({ i, press }) => clients[i + 1].receive(press), { i, press: inputs[i].press })
    previous = arrival
  }
  await advance(50)
  const claims = () => host.evaluate(() => state().players.map(p => p.claim))
  assert.deepEqual(await claims(), [1, 0, 0, 1, 2, 3, -1, -1])
  await host.evaluate(() => advance(3410 - state().event.age * 1000))
  const outcome = await sync()
  for (const packet of outcome) assert.deepEqual(packet.state.players.map(p => p.score), [0, 2, 2, 0, 0, 0, 0, 0])
  await advance(1800)
  assert.notEqual(await host.evaluate(() => drawn), token)
  await host.evaluate(first => clients[1].receive(first), first)
  await advance(20)
  assert.equal((await claims())[1], -2, 'Old wave rejected')
  await host.evaluate(first => {
    const turn = first.turn.replace(/0$/, '1')
    clients[1].receive({ ...first, turn })
    clients[2].receive({ ...first, turn, token: drawn, response: -1 })
    clients[3].receive({ ...first, turn, token: drawn, response: '0' })
    clients[4].receive({ ...first, turn, token: drawn, response: 1 })
    advance(20)
  }, first)
  assert.deepEqual((await claims()).slice(1, 5), [-1, -1, -1, 3])
  assert.deepEqual(errors, [])
  console.log('First Crackle passed with 8 clients, 350 ms each way, muted touch, tied claims and stale tokens')
} finally {
  await browser.close()
}
