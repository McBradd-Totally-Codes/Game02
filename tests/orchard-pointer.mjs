import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { games } from '../site/catalog.js'
import { createPractice, stepParty } from '../site/game.js'
import { createControls, pilotGame } from '../site/input.js'
import { createTiming } from '../site/challenges/timing.js'
import { barkPoint, setup } from '../site/challenges/runways.js'

// Run the game's pointer callback without a renderer. Supply coordinates
// on the projected ground plane, exactly where groundPoint returns them.
const source = readFileSync(new URL('../site/main.js', import.meta.url), 'utf8').replaceAll('\r', '')
const callback = source.match(/  point\(x, y\) \{[\s\S]*?\n  \}(?=\n\}\))/)
assert.ok(callback, 'Missing game pointer callback')
const squad = new Set(['snail', 'ember', 'lung', 'copper'])
const context = { games, pilotGame, squad, displayed: null, seat: 0, canvas: {},
  groundPoint: (canvas, x, z) => ({ x, z }) }
const point = runInNewContext('({' + callback[0] + '}).point', context)

// No other game changes its pilot-relative directions, dead zones or
// per-role axis restrictions. Check both preview and host poses.
let samples = 0
for (const g of games) {
  if (g.id === 'barkecho') continue
  const s = context.party = createPractice(g.id, 2)
  for (const i of [0, 1]) {
    context.seat = i
    const horizontal = pilotGame(g, s, i).horizontal
    for (context.displayed of [null, { id: g.id, players: [{ x: 1, z: 2 }, { x: 3, z: -1 }] }]) {
      const p = (context.displayed || s).players[i]
      assert.ok(Number.isFinite(p.x + p.z), g.id)
      for (const [x, z] of [[0, 0], [.1, .01], [.26, .4], [-2.5, .8], [2.5, 0], [0, -1]]) {
        const u = p.x + x, v = p.z + z
        const dx = u - p.x, dz = horizontal ? 0 : v - p.z
        const neutral = Math.hypot(dx, dz) < (squad.has(g.id) ? .8 : .12)
        const actual = point(u, v)
        assert.deepEqual([actual.x, actual.z], neutral ? [0, 0] : [2 * dx, 2 * dz], g.id)
        samples++
      }
    }
  }
}

const listeners = new Map(), elements = new Map()
const element = id => {
  if (!elements.has(id)) elements.set(id, { style: {}, closest: () => null })
  return elements.get(id)
}
globalThis.window = { addEventListener: (name, fn) => listeners.set(name, fn) }
globalThis.document = { body: { dataset: {} }, documentElement: { addEventListener() {} }, addEventListener() {},
  querySelector: () => null, getElementById: element }
globalThis.matchMedia = () => ({ matches: false })
Object.defineProperty(globalThis, 'navigator', { configurable: true, value: {} })
context.seat = 0
context.displayed = null
const tubes = [0, 1, 2].map(line => barkPoint(0, line, false, 0).x)
for (const humans of [1, 2, 3, 4, 5, 6, 7, 8]) for (const hz of [30, 60, 120]) {
  for (const line of [0, 1, 2]) for (const change of [false, true]) {
    const next = change ? (line === 1 ? 2 : 1) : line
    const s = context.party = createPractice('barkecho', humans)
    s.local = false
    s.seed = 1804
    setup(s)
    stepParty(s, [], 3)
    const host = createTiming(), client = createTiming()
    host.sync(s, 0)
    let now = 0, stick = { x: 0, z: 0 }
    const send = packet => { if (packet) assert.ok(host.receive(s, 0, packet, now)) }
    const controls = createControls({
      state: () => s, shared: () => false, onDevice() {}, point,
      move(x, z) {
        stick = { x, z }
        send(client.capture(0, stick, undefined, now))
      },
      press(key) { send(client.capture(0, stick, key, now)) }
    })
    const mouse = (x, click = false) => listeners.get(click ? 'pointerdown' : 'pointermove')({
      target: element('canvas'), pointerType: 'mouse', clientX: x, clientY: 0,
      button: 0, preventDefault() {}
    })
    const p = s.players[0]
    for (let frame = 0; frame < 260; frame++) {
      now = frame * 1000 / 120
      if (!(frame % (120 / hz))) {
        controls.poll(now)
        send(client.present(s, 0, stick, now))
      }
      if (!frame) {
        if (line === 1) mouse(tubes[2])
        mouse(tubes[line])
      }
      if (frame === 56) {
        mouse(tubes[line], true)
        if (change) mouse(tubes[next])
      }
      if (frame === 224) mouse(tubes[next], true)
      if (frame % 2) continue
      stepParty(s, host.drain(s), 1 / 60)
      host.sync(s, now)
      if (frame === 54) {
        assert.equal(p.x, tubes[line])
        assert.equal(p.line, line)
      }
      if (frame === 56) {
        assert.equal(p.attempt, 1)
        assert.equal(p.line, line)
        assert.ok(p.ride)
      }
      if (frame === 58) assert.equal(p.held, next - 1)
    }
    assert.equal(p.ride, 0)
    assert.equal(p.attempt, 1, 'Stationary cursor must not board again')
    assert.equal(p.steered, false)
  }
}
console.log('Bark Echo mouse passed 144 runs at 30/60/120 Hz, 1–8 humans, exact tubes, center flick, quick release and stationary repeat.')
console.log(samples, 'unchanged pointer mappings for the other', games.length - 1, 'games.')
