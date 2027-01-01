import assert from 'node:assert/strict'
import { createControls } from '../site/input.js'

// Browser focus and page visibility can change independently. Exercise both
// listeners without assuming the platform sends a matching pair of events.
const pad = { index: 0, mapping: 'standard', connected: true, axes: [0, 0], buttons: [] }
const nodes = new Map()
globalThis.window = new EventTarget()
globalThis.matchMedia = () => ({ matches: false })
globalThis.document = Object.assign(new EventTarget(), {
  body: { dataset: {} }, documentElement: new EventTarget(), hidden: false,
  querySelector: () => null,
  getElementById(id) {
    if (!nodes.has(id)) nodes.set(id, {})
    return nodes.get(id)
  }
})
Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => [pad] }, configurable: true })

const party = { phase: 'brief', id: 'stars' }
const events = []
let now = 0, aim
const controls = createControls({
  state: () => party, shared: () => false, onDevice() {},
  move(x, z) { aim = [x, z] },
  press(key) { events.push(key) },
  confirmReady() { events.push('ready') }
})
function sample(x = 0, z = 0, ...buttons) {
  pad.axes = [x, z]
  pad.buttons = []
  for (const i of buttons) pad.buttons[i] = { pressed: true }
  controls.poll(now += 20)
}
function visibility(hidden) {
  document.hidden = hidden
  document.dispatchEvent(new Event('visibilitychange'))
}

for (const pause of ['blur', 'hidden']) {
  const leave = () => pause === 'blur' ? window.dispatchEvent(new Event('blur')) : visibility(true)
  const resume = () => pause === 'blur' ? window.dispatchEvent(new Event('focus')) : visibility(false)
  party.id = 'stars'
  party.phase = 'brief'
  controls.reset()
  sample()
  leave()
  sample(0, 0, 0)
  resume()
  sample(0, 0, 0)
  sample(0, 0, 0)
  assert.deepEqual(events, [], pause + ' must not confirm the displayed briefing')
  sample()
  sample(0, 0, 0)
  assert.deepEqual(events.splice(0), ['ready'])

  // A direction chosen while reading is stale. A fresh aim during a
  // visible countdown should survive the start with no automatic tap.
  sample(-1, 0, 0)
  party.phase = 'ready'
  controls.reset(true)
  sample(-1, 0, 0)
  assert.deepEqual(aim, [0, 0])
  sample()
  sample(0, -1, 0)
  party.phase = 'play'
  sample(0, -1, 0)
  assert.deepEqual(aim, [0, -1])
  assert.deepEqual(events, [])

  // The next game can already be in play when the guest draws again.
  // Test both an unchanged stick and new buttons first sampled on return.
  sample(-1)
  leave()
  assert.deepEqual(aim, [0, 0])
  resume()
  sample(-1)
  sample(-1)
  assert.deepEqual(aim, [0, 0], pause + ' leaked held steering')
  sample()
  party.phase = 'ready'
  leave()
  party.phase = 'play'
  resume()
  sample(1, 0, 0, 1)
  sample(1, 0, 0, 1)
  assert.deepEqual(events, [], pause + ' spent a hidden button press')
  assert.deepEqual(aim, [0, 0])
  sample(0, 0, 14)
  assert.deepEqual(aim, [0, 0], 'D-pad change must not bypass centering')
  sample(0, 0, 14, 0)
  assert.deepEqual(events.splice(0), ['action'], 'fresh buttons remain independent of steering')
  assert.deepEqual(aim, [0, 0])
  sample()
  sample(0, 0, 15, 1)
  assert.deepEqual(aim, [1, 0])
  assert.deepEqual(events.splice(0), ['alt'])

  // In Vane the first direction itself can commit a choice.
  party.id = 'vane'
  sample()
  leave()
  sample(0, -1)
  resume()
  sample(0, -1)
  sample(0, 1)
  assert.deepEqual(aim, [0, 0], 'hidden Vane direction must wait for center')
  sample()
  sample(0, 1)
  assert.deepEqual(aim, [0, 1])
}
console.log('Controller recovery passed for blur, hidden tabs, Ready, countdown and play.')
