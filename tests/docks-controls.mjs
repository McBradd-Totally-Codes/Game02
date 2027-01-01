import assert from 'node:assert/strict'
import { createControls, requiresNeutral } from '../site/input.js'
import { familyFor } from '../site/challenges/index.js'
import { createTiming } from '../site/challenges/timing.js'
import { setup, step } from '../site/challenges/pursuit.js'
import { games } from '../site/catalog.js'

// Drive the real device poller with a standard controller and DOM event
// targets. The test needs neither a renderer nor a network connection.
const pad = { index: 0, mapping: 'standard', connected: true, buttons: [], axes: [1, 0] }
const events = new Map()
const elements = new Map()
const element = id => {
  if (!elements.has(id)) elements.set(id, {
    style: {}, firstElementChild: { style: {} }, closest: () => null, setPointerCapture() {}
  })
  return elements.get(id)
}
globalThis.window = { addEventListener: (name, fn) => events.set(name, fn) }
globalThis.document = {
  body: { dataset: {} }, documentElement: new EventTarget(), addEventListener() {},
  getElementById: element, querySelector: () => null
}
globalThis.matchMedia = () => ({ matches: false })
Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => [pad] }, configurable: true })

let s = { phase: 'play', id: 'wake' }, shared = false
const inputs = [{}, {}], taps = []
const controls = createControls({
  state: () => s, shared: () => shared, onDevice() {},
  move(x, z, i = 0) { inputs[i] = { x, z } },
  press(key) { taps.push([key, inputs[0].x]) }
})
const poll = (time, x, z = 0) => {
  pad.axes = [x, z]
  controls.poll(time)
}
const zero = { x: 0, z: 0 }

// Holding right after Wake used to qualify an idle scout in Glimmer.
function chase(fresh) {
  s = { phase: 'play', id: 'wake' }
  poll(0, 0)
  poll(10, 1)
  assert.equal(inputs[0].x, 1)
  s.phase = 'break'
  controls.reset()
  s = { phase: 'ready', id: 'glimmer', humans: 4, players: [{}, {}, {}, {}], leg: 1,
    seed: 1, pursuitStart: 1 }
  setup(s)
  controls.reset(true)
  poll(3000, 1)
  if (fresh) {
    poll(3100, 0)
    poll(3200, 1)
  }
  s.phase = 'play'
  poll(6000, 1)
  const timing = createTiming()
  timing.sync(s, 6000)
  assert.ok(timing.receive(s, 0, timing.present(s, 0, inputs[0], 6001), 6002))
  while (s.event.tick < 840) step(s, timing.drain(s))
  assert.deepEqual(s.players.map(p => p.score), fresh ? [5, 0, 0, 0] : [0, 0, 0, 0])
  assert.equal(s.players[0].helped, fresh)
}
chase(false)
chase(true)

const docks = games.filter(g => ['shipyard', 'pursuit', 'lifelines'].includes(familyFor(g.id)))
assert.equal(docks.length, 12)
assert.ok(docks.every(g => g.jobs))
const crater = games.filter(g => ['rimworks', 'prospectors', 'hollows'].includes(familyFor(g.id)))
assert.equal(crater.length, 12)
assert.deepEqual(crater.filter(g => g.jobs).map(g => g.id), ['bellows'])
for (const game of [...docks, ...crater]) {
  const { id } = game
  s = { id, phase: 'ready' }
  controls.reset(requiresNeutral(game))
  poll(0, 1)
  assert.deepEqual(inputs[0], zero, id)
  // Tilting through the opposite side without a neutral sample stays blocked.
  poll(20, -1)
  s.phase = 'play'
  poll(40, -1)
  assert.deepEqual(inputs[0], zero, id)
  poll(60, .1)
  poll(80, 1)
  assert.equal(inputs[0].x, 1, id)
  s.event = { wave: 1 }
  poll(3000, 1)
  assert.equal(inputs[0].x, 1, id)
}

// A stale D-pad cannot take steering back from a fresh keyboard or touch
// gesture. Releasing it and aiming during the countdown still works.
pad.buttons[15] = { pressed: true }
poll(3010, 0)
s = { phase: 'ready', id: 'sluice' }
controls.reset(true)
poll(3020, 0)
assert.deepEqual(inputs[0], zero)
const key = code => events.get('keydown')({ code, preventDefault() {} })
key('KeyA')
pad.buttons[15].pressed = false
pad.buttons[14] = { pressed: true }
poll(3030, 0)
assert.equal(controls.device, 'keyboard')
assert.equal(inputs[0].x, -1)
events.get('keyup')({ code: 'KeyA' })
const touch = { pointerType: 'touch', pointerId: 1, target: element('steer'),
  clientX: 100, clientY: 200, preventDefault() {} }
events.get('pointerdown')(touch)
events.get('pointermove')({ ...touch, clientX: 66 })
pad.buttons[14].pressed = false
pad.buttons[15].pressed = true
poll(3040, 0)
assert.equal(controls.device, 'touch')
assert.equal(inputs[0].x, -1)
element('steer').onlostpointercapture(touch)
pad.buttons[15].pressed = false
poll(3050, 0)
poll(3060, 1)
s.phase = 'play'
pad.buttons[0] = { pressed: true }
poll(3070, 1)
poll(3080, 0)
assert.deepEqual(taps, [['action', 1]])
assert.deepEqual(inputs[0], zero)

shared = true
controls.reset(true)
key('KeyA')
key('ArrowRight')
poll(3090, 1)
assert.deepEqual(inputs, [{ x: -1, z: 0 }, { x: 1, z: 0 }])
console.log('Docks and Crater held stick, fresh pre-aim, Glimmer eligibility, D-pad, keyboard and touch passed')
