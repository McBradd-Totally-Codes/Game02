import assert from 'node:assert/strict'
import { createRequire } from 'node:module'

const { chromium } = createRequire(import.meta.url)('playwright')
const browser = await chromium.launch()
const url = process.argv[2] || 'http://localhost:8000/'
const errors = []

// Exercise main.js, net.js, keyboard handling and the full simulation.
// Skip travel, record the scene passed to the renderer and replace PeerJS
// so each direction of the connection can have a controlled delay.
async function pilot(offset) {
  const page = await browser.newPage()
  page.on('pageerror', e => errors.push(e.message))
  const module = body => route => route.fulfill({ contentType: 'text/javascript', body })
  await page.route('**/world.js', module(`
    export function drawWorld(canvas, state) { window.scene = state }
    export function groundPoint() {}
  `))
  await page.route('**/game.js', module(`
    export * from './game.js?simulation'
    import { createPractice } from './game.js?simulation'
    export function createParty() { return createPractice(window.game, 2) }
  `))
  await page.addInitScript(offset => {
    let now = offset
    performance.now = () => now
    window.requestAnimationFrame = fn => { window.frame = fn }
    window.elapse = ticks => { now += ticks * 1000 / 60 }
    window.advance = ticks => {
      do {
        elapse(Math.min(1, ticks))
        frame(now)
      } while (--ticks > 0)
    }
    class Events extends EventTarget {
      on(key, fn) { this.addEventListener(key, event => fn(event.detail)) }
      emit(key, detail) { this.dispatchEvent(new CustomEvent(key, { detail })) }
    }
    window.Peer = class extends Events {
      constructor(address) {
        super()
        window.packets = []
        const wire = this.wire = new Events()
        wire.send = data => packets.push(JSON.parse(JSON.stringify(data)))
        window.receive = data => wire.emit('data', data)
        queueMicrotask(() => {
          this.emit('open')
          if (address) this.emit('connection', wire)
          wire.open = true
          wire.emit('open')
        })
      }
      connect() { return this.wire }
      destroy() {}
    }
  }, offset)
  await page.goto(url)
  await page.evaluate(async () => { window.state = (await import('./main.js')).getParty })
  return page
}

const advance = (page, ticks) => page.evaluate(ticks => advance(ticks), ticks)
const take = page => page.evaluate(() => packets.splice(0))
const send = (page, packets) => page.evaluate(batch => batch.forEach(receive), packets)
const relay = async (from, to) => send(to, await take(from))
const view = page => page.evaluate(() => ({
  cue: document.querySelector('#cue').textContent,
  disabled: document.querySelector('#action').disabled,
  event: scene.event, player: scene.players[1]
}))

try {
  const host = await pilot(0), guest = await pilot(80000)
  const step = ticks => advance(host, ticks)
  const input = () => relay(guest, host)
  const sync = async () => {
    await relay(host, guest)
    await advance(guest, 0)
  }
  const player = () => host.evaluate(() => state().players[1])
  async function start(id) {
    await host.evaluate(id => {
      window.game = id
      document.querySelector('#host').click()
    }, id)
    await guest.evaluate(code => {
      document.querySelector('#join').click()
      document.querySelector('#roomCode').value = code
      document.querySelector('#joinForm').requestSubmit()
    }, await host.locator('#code').textContent())
    await relay(host, guest) // welcome
    await input() // accepted
    await host.evaluate(() => document.querySelector('#start').click())
    await sync() // roster, lock and countdown
    // Leave a small fraction in the accumulator for floating point drift.
    await step(180.01)
    await sync()
    assert.deepEqual(await guest.evaluate(() => [state().id, state().phase]), [id, 'play'])
    assert.ok(!(await guest.evaluate(() => 'private' in state().event || 'seed' in state())))
  }

  for (const id of ['whisker', 'spritz']) {
    await start(id)
    if (id === 'whisker') {
      await guest.keyboard.press('Space')
      assert.deepEqual(await take(guest), [], 'Warm-up gestures never reach the wire')
    }
    const key = await host.evaluate(() => {
      for (let i = 0; i < 640 && !scene.event.token; i++) advance(1)
      if (!scene.event.token) throw Error('Missing live cue')
      return scene.id === 'whisker' ? (scene.event.bend ? 'Enter' : 'Space') :
        ['aw', 'w', 'dw', 'a', 's', 'd'][scene.event.crack]
    })
    const cue = await take(host)
    const spray = id === 'spritz'
    const wait = spray ? 30 : 16
    if (spray) for (const k of key) await host.keyboard.down(k)
    await step(21)
    await send(guest, cue)
    await advance(guest, 0)
    if (spray) for (const k of key) await guest.keyboard.down(k)
    await step(wait + 8 - 21)
    await host.keyboard.press(spray ? 'Space' : key)
    await advance(guest, wait)
    assert.equal((await view(guest)).cue, spray ? 'Spray!' : key === 'Space' ? 'Curl' : 'Fan')
    await guest.keyboard.press(spray ? 'Space' : key)
    await guest.keyboard.press('Space')
    const batch = await take(guest)
    const taps = batch.filter(m => m.action || m.alt)
    assert.equal(taps.length, 1)
    assert.equal(Math.round(60 * taps[0].response), wait)
    if (spray) for (const k of key) {
      await host.keyboard.up(k)
      await guest.keyboard.up(k)
    }
    await step(34) // guest response + 21 ticks each way
    await send(host, batch)
    await step(3)
    await sync()
    const locked = await view(guest)
    assert.equal(locked.cue, 'Locked')
    assert.ok(locked.disabled)
    assert.equal(locked.player.claim, -2)
    assert.equal(locked.player.score, 0)
    if (spray) assert.deepEqual(await guest.evaluate(() => state().players[0].aim), { x: 0, z: 0 })
    await step((spray ? 144 : 138) - wait - 45 + 2)
    await sync()
    const result = await guest.evaluate(() => state().players.slice(0, 2).map(p => [p.claim, p.score]))
    assert.deepEqual(result, [[wait + 8, 0], [wait, spray ? 1 : 5]], id + ' ranks by visible time')
    if (spray) {
      await step(15)
      await send(host, batch)
      await step(3)
      assert.equal((await player()).locked, false, 'Old spray cannot lock the next crack')
    }
  }

  // Receiving a cue is not seeing it. Hold the draw for 350 ms, then
  // sync during transit before the last legal local response.
  await start('whisker')
  await host.evaluate(() => {
    for (let i = 0; i < 640 && !scene.event.token; i++) advance(1)
  })
  await relay(host, guest)
  await step(21)
  await guest.evaluate(() => elapse(21))
  await guest.keyboard.press('Space')
  assert.deepEqual(await take(guest), [], 'Receipt cannot arm an undrawn Whisker cue')
  await advance(guest, 0)
  const repair = (await view(guest)).event.bend ? 'Enter' : 'Space'
  await step(79)
  await advance(guest, 79)
  await sync()
  assert.equal(await guest.evaluate(() => state().event.phase), 'transit')
  assert.equal((await view(guest)).event.phase, 'live')
  await advance(guest, 10)
  await guest.keyboard.press(repair)
  await step(31)
  await input()
  await step(10)
  assert.equal((await player()).claim, 89, 'A sync cannot restart or truncate the visible clock')

  // Local instruments respond before feedback from the host. Reconcile
  // the complete player state after the delayed edges, including a release.
  for (const id of ['inlay', 'caliper', 'gondola', 'vapor']) {
    await start(id)
    const before = await player()
    if (id === 'caliper') await guest.keyboard.press('Space')
    const key = id === 'vapor' ? 'w' : 'd'
    await guest.keyboard.down(key)
    await advance(guest, 12)
    await guest.keyboard.up(key)
    const preview = (await view(guest)).player
    if (id === 'caliper') assert.equal(preview.dish, 1)
    else if (id === 'vapor') assert.ok(preview.z < before.z)
    else assert.ok(preview.x > before.x)
    assert.deepEqual(await player(), before)
    await step(42)
    await input()
    await step(2)
    await advance(guest, 32)
    await sync()
    assert.deepEqual((await view(guest)).player, await player(), id + ' replay diverged from preview')
  }

  await start('vane')
  await guest.keyboard.down('d')
  await step(4)
  await sync()
  await input()
  await step(3)
  assert.equal((await player()).fin, -1, 'Held before the gust')
  await guest.keyboard.up('d')
  await guest.keyboard.press('d')
  await input()
  await step(2)
  assert.equal((await player()).fin, 1, 'Release and fresh flick between host ticks')

  for (const id of ['tiller', 'knuckle']) {
    await start(id)
    if (id === 'tiller') await guest.keyboard.down('d')
    await input()
    await step(7)
    if (id === 'tiller') assert.equal((await player()).lean, 1)
    await guest.keyboard.press('Space')
    if (id === 'tiller') await guest.keyboard.up('d')
    await step(id === 'tiller' ? 80 : 67)
    await input()
    await step(3)
    const p = await player()
    if (id === 'tiller') {
      assert.equal(p.lean, 0, 'A release must cross the pulse boundary')
      assert.equal(p.pump, -84, 'A pump must not cross the pulse boundary')
    } else {
      assert.ok(!p.out && p.hop === 1)
      assert.equal(p.planted, false, 'An old plant cannot spend the new hop')
    }
    await sync()
    await guest.keyboard.press('Space')
    await input()
    await step(2)
    const next = await player()
    assert.ok(id === 'tiller' ? next.pump > 84 : next.planted, id + ' fresh press')
  }

  let previous
  for (const id of ['faultline', 'gimbal', 'warren', 'warren']) {
    await start(id)
    if (previous) {
      await send(host, previous)
      await step(2)
      assert.equal((await player()).cut, -60, 'Stale prune in a new round of the same game')
    }
    await guest.keyboard.down('d')
    if (id === 'warren') await guest.keyboard.press('Space')
    const events = await take(guest)
    if (id === 'warren') previous = events
    await send(host, events)
    await step(4)
    const p = await player()
    assert.ok(p.vx > 0, id + ' movement')
    if (id === 'warren') assert.ok(p.cooldown > 0)
    await guest.keyboard.up('d')
    await input()
    await step(1)
    assert.ok((await player()).vx < p.vx, id + ' release')
  }
  assert.deepEqual(errors, [])
  console.log('Weather games passed browser input and delayed room checks')
} finally {
  await browser.close()
}
