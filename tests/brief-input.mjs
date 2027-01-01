import assert from 'node:assert/strict'
import { createControls } from '../site/input.js'
import { mountBrief } from '../site/briefing.js'

// Exercise the production listeners, including native click routing, without
// a renderer. Device changes must not turn a held button into a new edge.
const events = new Map(), elements = new Map()
function el(id) {
  if (!elements.has(id)) elements.set(id, Object.assign(new EventTarget(), {
    id, dataset: {}, style: {}, closest: () => null, getClientRects: () => [1],
    children: [], classList: { add() {}, toggle() {} }, setAttribute() {},
    append(...items) { this.children.push(...items) },
    replaceChildren(...items) { this.children = items },
    querySelector(selector) { return el(id + selector) },
    focus() { document.activeElement = this },
    click() { if (!this.disabled) this.dispatchEvent(new Event('click')) },
    scrollTop: 0, clientHeight: 120, scrollHeight: 300,
    scrollBy(x, y) { this.scrollTop += y }
  }))
  return elements.get(id)
}
const pad = { index: 0, connected: true, mapping: 'standard', axes: [0, 0], buttons: [] }
globalThis.matchMedia = () => ({ matches: false })
globalThis.window = { addEventListener: (name, fn) => events.set(name, fn) }
globalThis.document = {
  body: el('body'), documentElement: new EventTarget(), addEventListener() {},
  getElementById: el, createElement: tag => el(tag + elements.size), querySelector: () => null
}
Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => [pad] }, configurable: true })

let party, shared = false, seat = 0, time = 0
const taps = [], confirmations = [], devices = []
let aim
const confirmReady = (i = seat) => confirmations.push(i)
const controls = createControls({
  state: () => party, shared: () => shared, confirmReady,
  press(key, choice = -1, index = seat) { taps.push([key, choice, index]) },
  move(x, z) { aim = [x, z] },
  onDevice(device) { devices.push(device) }
})
function phase(name) {
  party = { id: 'stars', phase: name, board: { stage: 'vote' } }
  if (name !== 'play') controls.reset(name === 'ready')
}
function key(code, repeat = false) {
  let blocked = false
  events.get('keydown')({ code, repeat, target: document.activeElement || document.body,
    preventDefault() { blocked = true } })
  return blocked
}
const release = code => events.get('keyup')({ code })
function poll(...buttons) {
  pad.buttons = []
  for (const i of buttons) pad.buttons[i] = { pressed: true }
  controls.poll(time += 20)
}

for (const code of ['Space', 'Enter']) {
  phase('board')
  party.board.stage = 'roll'
  key(code)
  assert.deepEqual(taps.splice(0), [[code === 'Space' ? 'action' : 'alt', -1, 0]])
  phase('brief')
  assert.ok(key(code, true))
  assert.deepEqual(confirmations, [])
  release(code)
  assert.ok(key(code))
  assert.ok(key(code, true))
  phase('ready')
  key(code, true)
  phase('play')
  key(code, true)
  assert.deepEqual(confirmations.splice(0), [0])
  assert.deepEqual(taps, [])
  release(code)
}

// Tab to a utility button. Let the browser activate it once, without
// confirming a pilot or repeatedly toggling sound on a held Enter.
phase('brief')
for (const id of ['exit', 'mute']) {
  el(id).focus()
  for (const code of ['Space', 'Enter']) {
    assert.equal(key(code), false, id + ' should allow native ' + code)
    assert.equal(key(code, true), true, id + ' should suppress repeated ' + code)
    release(code)
    assert.deepEqual(confirmations, [])
    assert.deepEqual(taps, [])
  }
}

// Focus on P2 must not redirect Space or make Enter confirm both pilots.
shared = true
phase('brief')
el('ready2').focus()
for (const code of ['KeyF', 'ShiftLeft', 'KeyA', 'Digit9']) key(code)
assert.ok(key('Enter'))
assert.ok(key('Enter', true))
poll(0)
assert.deepEqual(confirmations, [1])
assert.ok(key('Space'))
assert.deepEqual(confirmations.splice(0), [1, 0])
phase('ready')
key('Enter', true)
key('Space', true)
phase('play')
key('Space', true)
key('Enter', true)
assert.deepEqual(taps, [])
for (const code of ['Enter', 'Space']) {
  release(code)
  key(code)
  release(code)
}
assert.deepEqual(taps.splice(0), [['action', -1, 1], ['action', -1, 0]])
shared = false
poll()

// Charted guest holds A from voting through a device change. A new A
// confirms only the guest and never drives a game action until released.
seat = 3
phase('board')
poll(0)
assert.deepEqual(taps.splice(0), [['choice', 0, seat]])
phase('brief')
key('ArrowDown')
assert.equal(el('briefLesson').scrollTop, 40)
poll(0)
assert.equal(controls.device, 'keyboard')
poll(1)
poll(12)
assert.equal(el('briefLesson').scrollTop, 0)
assert.equal(controls.device, 'gamepad')
assert.deepEqual(confirmations, [])
poll(0, 15)
poll(0, 15)
assert.deepEqual(confirmations.splice(0), [seat])
phase('ready')
poll(0, 15)
phase('play')
poll(0, 15)
assert.deepEqual(aim, [0, 0])
assert.deepEqual(taps, [])
poll()
poll(0, 15)
assert.deepEqual(aim, [1, 0])
assert.deepEqual(taps.splice(0), [['action', -1, seat]])
poll()

// Practice starts the countdown directly. Navigation within longer rules
// scrolls the text while keeping Play reachable on the same row.
party = null
el('menu').hidden = el('online').hidden = true
const play = el('practiceStart'), more = el('practiceMore')
el('practiceGuide').querySelectorAll = () => [play, more]
el('practiceGuide').querySelector = () => el('practiceInfo')
play.addEventListener('click', () => phase('ready'))
play.focus()
poll(15)
poll(13)
assert.equal(el('practiceInfo').scrollTop, 40)
key('ArrowUp')
assert.equal(el('practiceInfo').scrollTop, 0)
poll(14)
assert.equal(document.activeElement, play)
poll(0)
assert.equal(party.phase, 'ready')
poll(0)
key('Space')
phase('play')
poll(0)
key('Space', true)
release('Space')
assert.deepEqual(confirmations, [])
assert.deepEqual(taps, [])

// Render the real Ready targets, including the online guest's seat number.
const stations = [el('first'), el('second')]
el('briefing').querySelectorAll = () => stations
const briefing = mountBrief(['Cat', 'Rabbit', 'Fox', 'Bear'], confirmReady)
const render = () => briefing.render(party, shared ? 0 : seat, shared, controls.device)
for (const [pointerType, index] of [['mouse', seat], ['touch', seat], ['touch', 1], ['mouse', 0]]) {
  shared = index !== seat
  phase('brief')
  Object.assign(party, { round: 0, remaining: 30, players: [{}, {}, {}, {}], humans: shared ? 2 : 4,
    readySeats: Array(4).fill(false) })
  render()
  const target = stations[shared ? index : 0].querySelector('button')
  events.get('pointerdown')({ pointerType, target, button: 0 })
  render()
  assert.deepEqual(confirmations, [])
  if (!shared) assert.equal(devices.at(-1), pointerType)
  target.click()
  assert.deepEqual(confirmations.splice(0), [index])
  party.readySeats[index] = true
  render()
  assert.equal(target.disabled, true)
  if (shared) assert.equal(stations[1 - index].querySelector('button').disabled, false)
  briefing.hide()
  assert.deepEqual(taps, [])
}
console.log('Briefing keyboard, shared seats, guest, touch, mouse, gamepad, held inputs and Practice passed')
