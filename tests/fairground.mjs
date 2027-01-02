import assert from 'node:assert/strict'
import { games, setup, step, advancePrivate, actionWave, role, controlsFor, cue,
  buckle, glove, drumPose, letter, canopyRim, maskPostmark, whaleCrew } from '../site/challenges/fairground.js'
import { createControls, prompt, sharedPrompt } from '../site/input.js'

const tap = { action: true }
const inventory = { points: 77, node: 4, laps: 3, bonus: 9, badge: true, cores: 2, credits: 55,
  gear: ['guard'], guard: 1, miles: 30, assists: 2, visits: 7, wins: 3, hits: 5 }
function party(id, humans = 4, seed = 2008, pairs = false) {
  const n = Math.max(4, humans + (pairs ? humans % 2 : 0))
  const s = { id, humans, seed, phase: 'play', players: Array.from({ length: n }, () => structuredClone(inventory)) }
  setup(s)
  return s
}
function play(s, end = 840, inputs = () => []) {
  while (s.event.tick < end) {
    step(s, inputs(s.event.tick + 1), 1 / 60)
    if (s.event.tick < 840) for (const p of s.players) assert.equal(p.score, 0)
    if (s.event.tick === 792) assert.equal(s.event.phase, 'transit')
  }
  return s
}
function scores(s) {
  play(s)
  const frozen = structuredClone(s)
  step(s, [tap, tap])
  assert.deepEqual(s, frozen)
  assert.equal(s.event.phase, 'reveal')
  assert.equal(s.event.time, 14)
  assert.ok(!('private' in s.event))
  return s.players.map(p => p.score)
}
const edge = (tick, seq, input = {}) => ({ response: (tick - 1) / 60, seq, ...input })

// 2008. Hold the opening strokes and the rivals constant. Move one tap.
function tow(last) {
  const s = party('skywhale')
  play(s, 240, t => {
    const stroke = t % 12 === 0 && t <= 144 ? tap : {}
    const partner = t % 12 === 0 && t <= 132 || last && (t === 200 || t === 200 + last)
    return [stroke, partner ? tap : {}, stroke, stroke]
  })
  return s
}
for (const [interval, total, result] of [
  [9, 25, [5, 5, 0, 0]], [8, 25, [5, 5, 0, 0]], [7, 24, [5, 5, 5, 5]], [0, 23, [0, 0, 5, 5]]
]) {
  const s = tow(interval)
  assert.deepEqual(whaleCrew(s, 0), { own: 12, partner: total - 12, total, best: 24 })
  assert.deepEqual(scores(s), result)
  assert.ok(cue(s, 0).endsWith('= ' + total))
}
{
  const s = party('skywhale')
  play(s, 792, t => t === 792 ? [tap] : [])
  assert.deepEqual(scores(s), [5, 0, 0, 0])
  const odd = party('skywhale', 5)
  play(odd)
  assert.equal(odd.players.length, 5)
  assert.deepEqual(odd.players.map(p => p.partner), [1, 0, 3, 2, -1])
  assert.ok(odd.event.ghost.pumps > 0)
  assert.equal(whaleCrew(odd, 4).partner, odd.event.ghost.pumps)
  assert.deepEqual(scores(odd), [0, 0, 0, 0, 0])
  assert.ok(!('score' in odd.event.ghost))
}

// 2005. Reach 6 on legal inputs. The next open end is right at 8.
function climb(last, side) {
  const s = party('guyline', 4, 2005)
  s.event.rungs.splice(1, 4, ...[1, -1, -1, 1].map((d, i) => ({ height: 2 * i + 2, side: d })))
  play(s, 734, t => {
    if (t === 1) return [tap] // No side chosen.
    if (t === 10) return [{ x: 1 }]
    if (t === 15) return [tap]
    if (t === 16) return [{ x: -1, ...tap }] // In-flight tap, prepare left.
    if (t === 75 || t === 140) return [tap]
    return []
  })
  assert.equal(s.players[0].height, 6)
  assert.equal(s.players[0].hand, -1)
  play(s, 792, t => t === last ? [{ x: side, z: 1, ...tap }] : [])
  return s
}
for (const [at, side, height] of [[735, 1, 8], [735, -1, 4], [762, 1, 8], [763, 1, 6]]) {
  const s = climb(at, side), p = s.players[0]
  assert.equal(p.height, height)
  if (!p.leap) {
    assert.equal(side > 0 ? p.strike : p.miss, at + (side > 0 ? 30 : 44))
    assert.deepEqual(glove(s.event, p), buckle(s.event, p.grip, undefined, 792))
  }
  assert.deepEqual(scores(s), [height, 0, 0, 0])
}

// 2006. Use the exact pose in the renderer to check center and tolerance.
for (const [at, swing, win] of [[72, 62, 1], [72, 51, 0], [61, 51, 1], [72, 56, 1],
  [72, 68, 1], [72, 55, 0], [72, 69, 0], [72, 42, 0]]) {
  const s = party('drumskin', 4, 2006)
  s.event.lines[0].at = at
  play(s, at, t => [t === swing || t === 62 && swing === 51 ? tap : {}])
  const p = s.players[0], { rim, knot, hit, reach } = drumPose(s.event, p)
  assert.equal(p.swung[0], swing)
  assert.equal(knot.x, 0)
  assert.equal(hit, !!win)
  assert.equal(Math.hypot(knot.y - rim.y, knot.z - rim.z) <= reach + 1e-9, hit)
  assert.deepEqual(scores(s), [win, 0, 0, 0])
}
{
  const s = party('drumskin')
  s.event.lines[7].at = 7 * 99 + 84
  play(s, 792, t => {
    const line = s.event.lines[Math.floor((t - 1) / 99)]
    return [t === line.at - 10 ? tap : {}, t % 99 === 1 || t === line.at - 10 ? tap : {}]
  })
  assert.equal(s.players[0].kites, 255)
  assert.equal(s.players[0].strike, 777)
  assert.deepEqual(scores(s), [8, 0, 0, 0])
}

// 2007. A stationary seal 4 m away, 3.90 m initial range, no crosswind.
function postal() {
  const s = party('postmark', 4, 2007)
  Object.assign(s.event, { wind: 0, seal: { x: 0, z: -4 } })
  for (const p of s.players) p.range = 3.9
  return s
}
for (const [action, cm, points] of [[{ z: -1 }, 0, [6, 3, 0, 0]], [{}, 10, [3, 6, 0, 0]],
  [{ x: 1 }, 16, [3, 6, 0, 0]]]) {
  const s = postal(), p = s.players[0]
  const masked = maskPostmark(p)
  play(s, 6, t => [t < 6 ? action : tap, t === 1 ? { z: -1 } : t === 6 ? tap : {}])
  assert.equal(p.sent, 6)
  assert.deepEqual(maskPostmark(p), masked)
  assert.equal(controlsFor(s, 0).action, '')
  play(s, 77, () => [{ ...tap, x: 1, z: 1 }])
  assert.ok(letter(s.event, p).y > 0)
  assert.equal(p.landing, null)
  play(s, 78)
  assert.equal(p.sent, 6)
  assert.equal(p.cm, cm)
  assert.equal(s.players[1].cm, 8)
  assert.equal(letter(s.event, p).y, 0)
  assert.deepEqual(maskPostmark({ ...p, futureFeedback: true }), masked)
  assert.equal(cue({ ...s, players: [masked] }, 0), '')
  assert.deepEqual(scores(s), points)
}
{
  const s = postal()
  play(s, 792, t => {
    const cmd = t < 6 ? { z: -1 } : t === 720 ? tap : {}
    return [cmd, cmd, t === 721 ? tap : {}, t < 100 ? { x: 1 } : tap]
  })
  assert.deepEqual(s.players.map(p => p.cm), [0, 0, null, null])
  assert.equal(s.players[0].strike, 792)
  assert.equal(s.players[2].sent, null)
  assert.ok(s.players[3].landing)
  assert.deepEqual(scores(s), [6, 6, 0, 0])
  const miss = postal()
  play(miss, 200, t => [t < 80 ? { x: -1 } : tap])
  assert.deepEqual(scores(miss), [0, 0, 0, 0])
}
// The scalloped rim decides validity before rounding. Check a peak and valley.
for (const angle of [-Math.PI / 2, -Math.PI / 2 + Math.PI / 12]) {
  const s = postal(), e = s.event, target = canopyRim(e, angle)
  for (const [i, pad] of [0, .00001].entries()) {
    const x = target.x + pad * Math.cos(angle), z = target.z + pad * Math.sin(angle)
    Object.assign(s.players[i], { bearing: Math.atan2(x, -z), range: Math.hypot(x, z) })
  }
  play(s, 73, () => [tap, tap])
  assert.deepEqual(scores(s), [6, 0, 0, 0])
}
{
  const s = postal()
  for (const [i, cm] of [8.49, 8.5, 8.51, 9.49].entries()) s.players[i].range = 4 - cm / 100
  play(s, 73, () => [tap, tap, tap, tap])
  assert.deepEqual(s.players.map(p => p.cm), [8, 9, 9, 9])
  assert.deepEqual(scores(s), [6, 3, 3, 3])
}

// Delayed edge fixtures. Tick is the step that consumes the displayed
// response one frame earlier. Duplicate copies never buy extra strokes.
function replay(id, delay, hz) {
  const s = id === 'postmark' ? postal() : party(id)
  const edges = {
    postmark: [edge(715, 1, { z: -1 }), edge(720, 2, tap)],
    guyline: [edge(760, 1, { x: s.event.rungs?.[1].side }), edge(762, 2, tap)],
    drumskin: [edge((s.event.lines?.[7].at ?? 10) - 10, 1, tap)],
    skywhale: [edge(784, 1, tap), edge(792, 2, tap)]
  }[id]
  const pending = edges.map(m => ({ m, at: Math.round(m.response * 60) + 1 + delay }))
  for (let frame = 1; frame <= 14 * hz; frame++) {
    play(s, Math.floor(frame * 60 / hz), t => {
      const due = pending.filter(packet => packet.at === t).map(packet => packet.m)
      return [{ edges: due.concat(due) }, id === 'skywhale' && t === 15 ? tap : {}]
    })
  }
  return s.players
}
for (const { id } of games) {
  const reference = replay(id, 0, 60)
  assert.ok(reference[0].score > 0)
  for (const rate of [30, 60, 120]) for (const delay of [42, 48]) {
    assert.deepEqual(replay(id, delay, rate), reference)
  }
  assert.equal(replay(id, 49, 60)[0].score, 0)
}
{
  const s = postal()
  play(s, 792, t => [{
    edges: t === 740 ? [edge(720, 2, tap)] : t === 763 ? [edge(715, 1, { z: -1 })] : []
  }])
  assert.equal(s.players[0].cm, 0)
  assert.deepEqual(scores(s), [6, 0, 0, 0])

  // The first legal tap arrived last. Correcting it invalidates the
  // stroke seven steps later and permits a previously rejected final tap.
  const w = party('skywhale')
  play(w, 831, t => [
    { edges: t === 791 ? [edge(791, 2, tap)] : t === 792 ? [edge(792, 3, tap)] : [] },
    {}, t === 5 ? tap : {}
  ])
  assert.equal(w.players[0].pumps, 1)
  assert.equal(w.players[0].strike, 791)
  play(w, 832, () => [{ edges: [edge(784, 1, tap)] }])
  assert.equal(w.players[0].strike, 792)
  assert.equal(w.players[0].pumps, 2)
  assert.deepEqual(scores(w), [5, 0, 0, 0])
}

// Reach the seal on a stock course using cardinal moves in either order.
for (let seed = 0; seed < 40; seed++) {
  const s = party('postmark', 4, Math.imul(seed, 13975541))
  const { seal, wind } = s.event
  const lateral = seal.x - wind
  const turns = Math.round(Math.atan2(lateral, -seal.z) / .006)
  const pulls = Math.round((Math.hypot(lateral, seal.z) - 3.1) / .02)
  const trim = Array(Math.abs(turns)).fill({ x: Math.sign(turns) })
  const power = Array(pulls).fill({ z: -1 })
  const sequence = [[...trim, ...power, tap], [...power, ...trim, tap]]
  play(s, 300, t => sequence.map(path => path[t - 1] ?? {}))
  assert.ok(s.players[0].cm != null && s.players[0].cm <= 2)
  assert.equal(s.players[0].cm, s.players[1].cm)
  assert.deepEqual(scores(s), [6, 6, 0, 0])
}

function snapshot(s, seat) {
  const { seed, event: { private: hidden, ...event }, ...publicState } = s
  if (s.id === 'postmark' && event.phase !== 'reveal') {
    publicState.players = s.players.map((p, i) => i === seat ? p : maskPostmark(p))
  }
  const packet = { ...publicState, event }
  const text = JSON.stringify(packet)
  assert.ok(Buffer.byteLength(text) < 16300)
  const guest = JSON.parse(text)
  assert.deepEqual(guest, packet)
  assert.deepEqual(controlsFor(s, seat), controlsFor(guest, seat))
  assert.equal(actionWave(guest, seat), 0)
  assert.equal(role(guest, seat), '')
  assert.equal(cue(guest, seat), cue(s, seat))
  assert.match(cue(s, 0, true), /^P1 .+ · P2 .+/)
  return guest
}

for (const game of games) {
  const { id } = game
  assert.equal(game.targets.length, 8)
  assert.ok(game.targets.every(x => Number.isSafeInteger(x) && x > 0))
  assert.equal(game.lane, false)
  for (let humans = 1; humans <= 8; humans++) for (const pairs of [false, true]) {
    const s = party(id, humans, 152 + humans, pairs)
    const n = s.players.length
    const initial = snapshot(s, 0)
    const sample = structuredClone(initial.players[0]), before = structuredClone(initial)
    advancePrivate(id, initial.event, sample, { ...tap, x: 1 }, 1)
    assert.deepEqual(initial, before)
    assert.equal(sample.tick, 1)
    for (const at of [64, 489, 792, 839, 840]) {
      play(s, at)
      for (let seat = 0; seat < humans; seat++) snapshot(s, seat)
    }
    assert.equal(s.players.length, n)
    for (const p of s.players) {
      for (const [key, value] of Object.entries(inventory)) assert.deepEqual(p[key], value)
    }
    assert.deepEqual(scores(s).slice(0, humans), Array(humans).fill(0))
  }
  const active = party(id, 8)
  play(active, 384, t => active.players.map((_, i) => ({
    x: i % 2 ? 1 : -1, z: -1, action: t % 15 === 1
  })))
  for (let i = 0; i < 8; i++) snapshot(active, i)
  const bots = party(id, 1), mirror = party(id, 1)
  play(bots)
  play(mirror, 840, t => [t % 15 === 1 ? tap : { x: 1, z: -1 }])
  for (let i = 1; i <= 3; i++) {
    const { score, ...pose } = bots.players[i], { score: rival, ...other } = mirror.players[i]
    assert.deepEqual(pose, other)
    assert.ok((pose.height ?? pose.count ?? pose.pumps ?? pose.sent) > 0)
  }
}

// Exercise the actual input adapter with tiny stand-ins for event targets.
// No browser, physical device or network is involved in this fixture.
function exerciseInputs() {
  const listeners = {}, elements = {}
  const element = id => elements[id] ??= {
    id, dataset: {}, style: {}, closest: () => id === 'action' ? element('action') : null,
    firstElementChild: { style: {} }, setPointerCapture() {}
  }
  const pad = { index: 0, connected: true, mapping: 'standard', axes: [0, 0], buttons: [] }
  const environment = {
    matchMedia: () => ({ matches: false }),
    navigator: { getGamepads: () => [pad] },
    window: { addEventListener: (type, fn) => { listeners[type] = fn } },
    document: { getElementById: element, body: element('body'), querySelector: () => null,
      addEventListener() {}, documentElement: { addEventListener() {} } }
  }
  const originals = Object.getOwnPropertyDescriptors(globalThis)
  for (const [name, value] of Object.entries(environment)) {
    Object.defineProperty(globalThis, name, { value, configurable: true })
  }
  try {
    let s, shared = false, now = 0
    const axes = [{}, {}], presses = [0, 0]
    const controls = createControls({
      state: () => s, shared: () => shared, point: (x, z) => ({ x, z }),
      move: (x, z, i = 0) => { axes[i] = { x, z } },
      press: (key, _, i = 0) => { if (key === 'action') presses[i]++ }, onDevice() {}
    })
    const dispatch = (type, fields = {}) => listeners[type]({ target: element('body'), preventDefault() {}, ...fields })
    const key = (code, repeat = false) => dispatch('keydown', { code, repeat })
    const frame = () => {
      controls.poll(now += 1000 / 60)
      const inputs = axes.map((stick, i) => ({ ...stick, action: presses[i] > 0 }))
      assert.ok(presses.every(n => n <= 1))
      presses.fill(0)
      step(s, inputs)
    }
    // Single held actions do not repeat. The stick is tested separately.
    s = party('skywhale')
    key('Space')
    frame()
    for (let i = 0; i < 40; i++) { key('Space', true); frame() }
    assert.equal(s.players[0].pumps, 1)
    assert.equal(controls.device, 'keyboard')
    dispatch('pointerdown', { pointerType: 'mouse', button: 0, clientX: 0, clientY: 0 })
    frame()
    assert.equal(s.players[0].pumps, 2)
    assert.equal(controls.device, 'mouse')
    for (let i = 0; i < 8; i++) frame()
    dispatch('pointerdown', { target: element('action'), pointerType: 'touch' })
    frame()
    assert.equal(s.players[0].pumps, 3)
    assert.equal(controls.device, 'touch')
    for (let i = 0; i < 8; i++) frame()
    pad.buttons[0] = { pressed: true }
    for (let i = 0; i < 40; i++) frame()
    assert.equal(controls.device, 'gamepad')
    assert.equal(s.players[0].pumps, 4)
    dispatch('blur')
    dispatch('focus')
    frame()
    assert.equal(s.players[0].pumps, 4)
    pad.buttons.length = 0
    frame()

    // Mouse chooses a side and leaps in one click.
    s = party('guyline')
    controls.reset()
    dispatch('pointerdown', { pointerType: 'mouse', button: 0, clientX: s.event.rungs[1].side, clientY: 0 })
    for (let i = 0; i <= 30; i++) frame()
    assert.equal(s.players[0].grip, 1)
    // A held stick on resume must center before steering again.
    s = postal()
    controls.reset()
    pad.axes = [0, -1]
    dispatch('blur')
    dispatch('focus')
    frame()
    frame()
    assert.equal(s.players[0].range, 3.9)
    pad.axes = [0, 0]
    frame()
    pad.axes = [.1, .1]
    frame()
    assert.equal(s.players[0].range, 3.9)
    pad.axes = [0, -1]
    for (let i = 0; i < 5; i++) frame()
    pad.axes = [0, 0]
    pad.buttons[0] = { pressed: true }
    frame()
    pad.buttons.length = 0
    for (let i = 0; i < 72; i++) frame()
    assert.equal(s.players[0].cm, 0)

    // Touch drag, release and a separate tap use the same two axes.
    s = postal()
    controls.reset()
    const finger = { pointerType: 'touch', pointerId: 1, clientX: 0, clientY: 0, target: element('steer') }
    dispatch('pointerdown', finger)
    dispatch('pointermove', { ...finger, clientY: -34 })
    for (let i = 0; i < 5; i++) frame()
    element('steer').onlostpointercapture(finger)
    dispatch('pointerdown', { pointerType: 'touch', target: element('action') })
    for (let i = 0; i <= 72; i++) frame()
    assert.equal(s.players[0].cm, 0)

    // Shared players use different keys. An early strike spends only P2.
    shared = true
    s = party('drumskin')
    controls.reset()
    key('Enter')
    frame()
    while (s.event.tick < s.event.lines[0].at - 11) frame()
    key('Enter')
    key('Space')
    for (let i = 0; i <= 10; i++) frame()
    assert.deepEqual(s.players.map(p => p.count), [1, 0, 0, 0])

    for (const game of games) {
      for (const [device, primary] of [['keyboard', 'Space'], ['mouse', 'Left click'],
        ['touch', 'Right button'], ['gamepad', 'A']]) {
        const hint = prompt(game, device)
        assert.ok(hint.includes(primary) && hint.toLowerCase().includes(game.action.toLowerCase()))
        if (game.horizontal) assert.match(hint, /left|sideways/i)
      }
      assert.match(sharedPrompt(game, 0), /Space/)
      assert.match(sharedPrompt(game, 1), /Enter/)
    }
  } finally {
    for (const name of Object.keys(environment)) {
      if (originals[name]) Object.defineProperty(globalThis, name, originals[name])
      else delete globalThis[name]
    }
  }
}
exerciseInputs()
console.log('Fairground passed: four decisive fixtures, 1–8 humans, both fills, privacy, replay, 40 seal courses and input adapter.')
