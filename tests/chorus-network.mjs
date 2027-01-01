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
    export function drawWorld(canvas, state, seat) { window.scene = state; window.seat = seat }
    export function groundPoint() {}
  `))
  await page.route('**/game.js', module(`
    export * from './game.js?simulation'
    import { createPractice } from './game.js?simulation'
    export function createParty() { return createPractice('chorus', 2) }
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
const visible = (page, shown) => page.evaluate(shown => {
  Object.defineProperty(document, 'hidden', { value: !shown, configurable: true })
  document.dispatchEvent(new Event('visibilitychange'))
}, shown)

const frame = page => page.evaluate(() => ({
  age: Math.floor(scene.event.age * 60 + 1e-8),
  lift: scene.players[seat].liftTick ?? null,
  disabled: document.querySelector('#action').disabled,
  cue: document.querySelector('#cue').textContent
}))

// Both pilots press on the center of the first shoal. Random bot lifts
// fall within three ticks of center, so a synchronized pair always scores.
async function lift(page, tick) {
  const { age } = await frame(page)
  assert.ok(age <= tick)
  await advance(page, tick - age)
  assert.equal((await frame(page)).age, tick)
  await page.keyboard.press('Space')
  await page.keyboard.press('Space')
  await advance(page, 0)
  assert.deepEqual(await frame(page), { age: tick, lift: tick, disabled: true, cue: 'Lift sent' })
}

try {
  const host = await pilot(0), guest = await pilot(80000)
  const step = ticks => advance(host, ticks)
  const sync = async () => {
    await relay(host, guest)
    await advance(guest, 0)
  }
  async function start() {
    await host.evaluate(() => document.querySelector('#host').click())
    await guest.evaluate(code => {
      document.querySelector('#join').click()
      document.querySelector('#roomCode').value = code
      document.querySelector('#joinForm').requestSubmit()
    }, await host.locator('#code').textContent())
    await relay(host, guest)
    await relay(guest, host)
    await host.evaluate(() => document.querySelector('#start').click())
    await sync()
    // The onset lands inside a slow frame spanning ten simulation steps.
    await host.evaluate(() => {
      advance(179.01)
      elapse(10)
      advance(0)
      advance(.01)
    })
    assert.equal(await host.evaluate(() => state().event.tick), 0)
  }

  for (const mode of ['normal', 'delayed', 'hidden guest', 'hidden host', 'resume', 'missed onset', 'late delayed']) {
    const lag = mode.endsWith('delayed') ? 21 : 0 // 350 ms each way
    const missed = mode === 'missed onset' || mode === 'late delayed'
    await visible(host, mode !== 'hidden host')
    await visible(guest, mode !== 'hidden guest')
    await start()
    if (!missed) {
      const onset = await take(host)
      await step(lag)
      await send(guest, onset)
      await advance(guest, 0)
    }
    if (mode === 'resume') {
      await advance(guest, 4)
      await visible(guest, false)
    }
    if (missed || mode.startsWith('hidden') || mode === 'resume') {
      const snapshot = lag ? 49 : 61
      await step(snapshot)
      const updates = await take(host)
      await step(lag)
      await send(guest, missed ? updates.slice(-1) : updates)
      await guest.evaluate(ticks => elapse(ticks), snapshot + lag - (mode === 'resume' ? 4 : 0))
      await visible(guest, true)
      await visible(host, true)
      await advance(guest, 0)
      await step(0)
      assert.equal((await frame(host)).age, snapshot + lag, mode)
      assert.equal((await frame(guest)).age, snapshot, mode)
    } else assert.equal((await frame(guest)).age, 0)

    const center = await host.evaluate(() => scene.event.shoal[2].tick)
    await lift(host, center)
    await step(lag)
    await lift(guest, center)
    const taps = await take(guest)
    assert.equal(taps.length, 1)
    await step(lag)
    await send(host, taps)
    await step(161 - center - 2 * lag)
    const presses = await host.evaluate(() => state().event.private.presses)
    assert.deepEqual(presses.slice(0, 2), [center, center], mode)
    for (const { state } of await take(host)) {
      assert.ok(!('private' in state.event) && !state.event.last && !state.event.total)
      assert.ok(state.players.every(p => !p.locked && !p.score && !('liftTick' in p)))
    }
    await step(4)
    await sync()
    const result = await guest.evaluate(() => state().event.last)
    assert.deepEqual(result.presses, presses)
    assert.ok(result.catch > 0, mode)
    await step(4)
    await sync()
    assert.equal((await frame(guest)).lift, null)
    assert.equal((await frame(guest)).disabled, false)
    await send(host, taps)
    await step(2)
    assert.equal(await host.evaluate(() => state().event.private.presses[1]), null)
  }

  await start()
  await step(117)
  await sync()
  assert.equal((await frame(guest)).cue, 'Checking')
  assert.ok((await frame(guest)).disabled)
  await guest.keyboard.press('Space')
  assert.deepEqual(await take(guest), [], 'First sight in transit cannot arm Lift')
  assert.deepEqual(errors, [])
  console.log('Pearl Chorus passed slow onset, 350 ms each way, late draw, visibility, private lifts and rearming')
} finally {
  await browser.close()
}
