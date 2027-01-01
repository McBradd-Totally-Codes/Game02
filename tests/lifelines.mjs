import assert from 'node:assert/strict'
import { games, setup, swapJobs, step, cue, role, controlsFor, actionWave, moth, seed } from '../site/challenges/lifelines.js'

function round(id, humans = 4, initial = 1, swap = false, n = Math.max(4, humans)) {
  const players = Array.from({ length: n }, (_, i) => ({ badge: i, points: 7 }))
  const s = { id, humans, players, seed: initial, phase: 'ready', practice: true }
  setup(s)
  if (swap) swapJobs(s)
  s.phase = 'play'
  return s
}

const idle = () => ({})
const scores = s => s.players.map(p => p.score)
const points = s => scores(s).reduce((a, b) => a + b)
const all = (s, value) => assert.deepEqual(scores(s), s.players.map(() => value))

// Presentation frames group fixed host steps, including frames with no step.
function play(s, drive = idle, hz = 60, end = 840) {
  const start = s.event.tick
  for (let frame = 1; s.event.tick < end; frame++) {
    const until = Math.min(end, start + Math.floor(frame * 60 / hz))
    while (s.event.tick < until) {
      const orders = s.players.slice(0, s.humans).map((p, i) => drive(s, p, i, s.event, s.event.tick))
      step(s, orders, 1 / 60)
    }
  }
  if (end === 840) {
    assert.equal(s.event.time, 14)
    assert.equal(s.event.phase, 'reveal')
    assert.ok(!s.event.private)
    for (const [i, p] of s.players.entries()) {
      assert.equal(p.badge, i)
      assert.equal(p.points, 7)
      assert.ok(!p.score || p.helped)
      assert.ok([p.x, p.y, p.z, p.vx, p.vz, p.angle].every(Number.isFinite))
    }
    const done = JSON.stringify(s)
    step(s, [], 1 / 60)
    assert.equal(JSON.stringify(s), done)
  }
  return s
}

function press(e, tick, delay = 0) {
  return e.tick % 168 === tick + delay ? { action: true, response: tick / 60, wave: e.wave, token: e.token } : {}
}

function lead(p, e, d) {
  const m = e.teams[p.crew].moth
  return { x: (m.x + Math.sin(m.fan) * d - p.x) * 4, z: (m.z + Math.cos(m.fan) * d - p.z) * 4 }
}

function active(s, p, i, e, tick) {
  if (s.id === 'seedling') {
    const z = Math.sign(e.gaps[p.x < -2.62 ? 0 : 1]) * 1.84
    return { x: 1, z: (z - p.z) * 4, action: p.target >= 0 }
  }
  if (s.id === 'relayreef') {
    if (e.carrier === i) return { x: 1, action: e.target >= 0 && p.bank !== 3 &&
      (p.bank > 0 || tick > e.hunters[0].launch + 65) }
    if (e.flight?.to === i) return {}
    return p.slot > 3 ? { z: 1 } : { x: -1 }
  }
  if (s.id === 'mothrun') return lead(p, e, i % 2 ? 2.5 : 1.8)
  return press(e, e.shoal[2].tick)
}

// Late rescue from the nursery. Everyone except the stranded pilot has
// already reached the arch. Seed 1, rescue at 630, verdict at 810.
function rescue(hz, stuck, returnForHelp, stale = false) {
  const s = round('seedling')
  play(s, active, hz, 625)
  for (const p of s.players) Object.assign(p, { x: 4.8, z: 0, home: true })
  Object.assign(s.players[stuck], { x: 3.35, bound: 625, home: false })
  const wave = actionWave(s, 1)
  let first
  play(s, (s, p, i, e, tick) => {
    if (!returnForHelp || i !== 1) return i === stuck ? { x: 1 } : {}
    if (s.players[stuck].bound == null) return { x: 1 }
    if (p.target < 0) return { x: -1 }
    first ??= tick
    return { action: true, wave: stale ? wave : actionWave(s, i), token: null }
  }, hz, seed.close)
  if (returnForHelp && !stale) {
    assert.ok(first - 625 < seed.bind)
    assert.equal(s.event.decided, seed.close)
    all(s, 5)
  } else {
    assert.equal(s.players[stuck].lost, true)
    assert.equal(s.event.decided, stuck === 0 ? 625 + seed.bind : seed.close)
    assert.deepEqual(scores(s), stuck === 0 ? [0, 0, 0, 0] : [5, 5, 5, 0])
  }
  const result = scores(s)
  play(s, idle, hz)
  assert.deepEqual(scores(s), result)
  return first
}

function seedLoss(hz) {
  // The gardener expires a step before another pilot can be freed. A
  // guide already home and the guide with a rescue prompt both lose.
  const s = round('seedling')
  play(s, active, hz, 624)
  Object.assign(s.players[0], { home: false, x: 1.4, z: 1.9, bound: 481 })
  Object.assign(s.players[1], { home: true, x: 4.8, z: 0 })
  Object.assign(s.players[2], { home: false, x: 3.5, z: 0, bound: 482 })
  Object.assign(s.players[3], { home: false, x: 4, z: 0, target: 2 })
  assert.equal(controlsFor(s, 3).control, 'move')
  step(s, [{}, {}, {}, { x: 1 }])
  assert.equal(s.event.decided, 625)
  assert.ok(s.players[0].lost)
  assert.equal(cue(s, 0, true), 'P1 Seed lost · P2 Seed lost')
  for (const [i, p] of s.players.entries()) {
    assert.deepEqual(controlsFor(s, i), { control: 'watch', action: '' })
    assert.equal(cue(s, i, false), 'Seed lost')
    assert.equal(p.target, -1)
    assert.equal(p.helped, false)
    assert.equal(p.vx, 0)
    assert.equal(p.vz, 0)
  }
  const frozen = structuredClone([s.players, s.event.bugs])
  play(s, () => ({ x: 1, action: true }), hz)
  assert.equal(s.event.tick, 840)
  assert.equal(s.event.decided, 625)
  assert.deepEqual([s.players, s.event.bugs], frozen)
  all(s, 0)
}

function relay(hz, lure, humans) {
  const s = round('relayreef', humans)
  play(s, (s, p, i, e, t) => {
    if (i >= 4) return i === 4 && lure ? { z: 1 } : {}
    if (i === 1 && humans === 4 && lure && t < 91)
      return t < 48 ? { x: -1, z: 1 } : t < 52 ? { z: 1 } : { z: -1 }
    return { x: i === e.carrier ? 1 : -1, action: [103, 251, 371].includes(t) }
  }, hz)
  assert.equal(s.event.delivered, lure)
  assert.equal(s.event.stolen, !lure)
  assert.equal(s.event.decided, lure ? 445 : 161)
  assert.deepEqual(scores(s), s.players.map((p, i) => lure && i < 5 ? 5 : 0))
}

function miss(hz, stop) {
  const s = round('relayreef')
  const drive = (s, p, i, e, t) => {
    if (i === 1 && t >= 191 && t < 287) return { z: t < 239 ? 1 : -1 }
    if (stop && i === 3 && e.carrier === 3) return {}
    return { x: i === e.carrier ? 1 : -1, action: [190, 350, 478].includes(t) }
  }
  play(s, drive, hz, 239)
  assert.equal(s.event.carrier, -1)
  assert.equal(s.event.flight, null)
  play(s, drive, hz, 287)
  assert.equal(s.event.carrier, 1)
  play(s, drive, hz)
  assert.equal(s.event.carrier, 3)
  assert.equal(s.event.delivered, !stop)
  all(s, stop ? 0 : 5)
}

// Identical chase rule on the first pilot. The second pilot alone cuts
// ahead into the fan. The neighboring crew keeps its original finish.
function pinch(hz, cutoff) {
  const s = round('mothrun')
  play(s, (s, p, i, e) => lead(p, e, i >= 2 || cutoff && i === 1 ? 1.8 : 0), hz)
  assert.deepEqual(s.event.teams.map(t => t.finish), [cutoff ? 200 : null, 166])
  assert.deepEqual(scores(s), cutoff ? [5, 5, 5, 5] : [0, 0, 5, 5])
}

function tide(hz, starts, delays, value, overlap) {
  const s = round('chorus')
  const token = s.event.token
  const drive = (s, p, i, e) => press(e, starts[i], delays[i])
  play(s, drive, hz, 114)
  assert.equal(s.event.phase, 'transit')
  assert.equal(s.event.token, token)
  play(s, drive, hz, 161)
  assert.equal(s.event.last, null)
  all(s, 0)
  play(s, drive, hz, 162)
  assert.equal(s.event.phase, 'reveal')
  assert.equal(s.event.last.tick, overlap)
  assert.equal(s.event.last.catch, value)
  all(s, value)
  const last = s.event.last
  play(s, idle, hz, 168)
  assert.equal(s.event.last, last)
  assert.notEqual(s.event.token, token)
  assert.equal(s.event.wave, 1)
  play(s, () => ({ action: true, wave: 0, token }), hz)
  all(s, value)
}

for (const hz of [30, 60, 120]) {
  seedLoss(hz)
  for (const stuck of [0, 3]) {
    rescue(hz, stuck, false)
    rescue(hz, stuck, true, true)
    const first = rescue(hz, stuck, true)
    assert.equal(first, 630)
  }
  for (const change of [false, true]) {
    for (const n of [4, 5, 7, 8]) relay(hz, change, n)
    miss(hz, change)
    pinch(hz, change)
  }
  for (const delays of [[0, 0, 0, 0], [42, 42, 42, 42], [48, 37, 22, 1]]) {
    tide(hz, [42, 50, 61, 77], delays, 5, 77)
    tide(hz, [42, 50, 61, 78], delays, 0, null)
  }
  const early = round('chorus').event.shoal[0].tick
  tide(hz, Array(4).fill(early), [0, 0, 0, 0], 1, early)
  tide(hz, Array(4).fill(77), [0, 0, 0, 49], 0, null)
  tide(hz, Array(4).fill(113), [48, 48, 48, 48], 0, 113)
  tide(hz, [113, 113, 113, 114], [0, 0, 0, 0], 0, null)
}

// Eligibility, exposed goals and movement remain attached to the pilot,
// even through a possession change and a stale release.
{
  const s = round('relayreef')
  const move = (s, p, i, e) => ({ x: i === e.carrier ? 1 : -1 })
  play(s, move, 60, 190)
  assert.equal(s.event.target, 1)
  const wave = actionWave(s, 0)
  step(s, [{ z: -1, action: true, wave }])
  assert.equal(s.event.carrier, 0)
  step(s, [{ x: 1, action: true, wave, token: null }])
  assert.equal(s.event.flight.to, 1)
  assert.equal(controlsFor(s, 0).control, 'steer')
  play(s, idle, 60, 240)
  assert.equal(role(s, 1), 'carrier')
  assert.equal(role(s, 0), 'receiver')
  assert.equal(controlsFor(s, 1).action, 'Pass')
  play(s, move, 60, 305)
  assert.equal(s.event.target, 2)
  step(s, [{}, { x: 1, action: true, wave }])
  assert.equal(s.event.carrier, 1)
  step(s, [{}, { x: 1, action: true, wave: actionWave(s, 1) }])
  assert.equal(s.event.flight.to, 2)
}

{
  const s = round('seedling', 8)
  for (const p of s.players) Object.assign(p, { x: 3.3, z: 0 })
  const e = s.event
  e.tick = 120
  for (const bug of e.bugs) Object.assign(bug, { cx: 3.3, cz: 0, r: 0 })
  step(s, [])
  assert.equal(s.players.filter(p => p.bound != null).length, 4)
  const bound = s.players.findIndex(p => p.bound != null)
  assert.equal(controlsFor(s, bound).control, 'steer')
  step(s, s.players.map((p, i) => ({ action: i === bound })))
  assert.equal(s.players.filter(p => p.bound != null).length, 4)
}

{
  const s = round('mothrun', 5)
  let x = 0, z = 0
  for (let tick = 0; tick < 840; tick++) {
    const { teams } = s.event, m = teams[1].moth
    x = m.x
    z = m.z
    step(s, s.players.map((p, i) => i === 4 ? {} : lead(p, s.event, i % 2 ? 2.5 : 1.8)))
    assert.ok(Math.hypot(m.x - x, m.z - z) <= 2.625 / 60 + 1e-8)
    for (const q of [m, ...s.players.slice(2)]) {
      assert.ok(Math.abs(q.x) <= moth.x && Math.abs(q.z) <= moth.z)
      for (const h of teams[1].hulls) assert.ok(Math.hypot(q.x - h.x, q.z - h.z) + 1e-8 >= h.r)
    }
  }
  assert.deepEqual(scores(s), [5, 5, 5, 5, 0])
}

// Each reserve can step in if a receiver on that rock is idle, including
// the last pilot at eight seats. Only the one who handles the pass scores.
for (const reserve of [4, 5, 6, 7]) {
  const s = round('relayreef', 8)
  const bank = s.players[reserve].bank
  play(s, (s, p, i, e, tick) => {
    if (i === bank) return {}
    if (i !== reserve) return active(s, p, i, e, tick)
    if (Math.abs(p.z) > .035) return { z: -Math.sign(p.z) }
    return active(s, { ...p, slot: bank }, i, e, tick)
  })
  assert.equal(s.players[reserve].score, 5)
  assert.equal(s.players[bank].score, 0)
}

const mash = (s, p, i, e, t) => ({ x: 1, action: t % 15 === 0 })
for (const game of games) {
  const { id, targets } = game
  const ready = round(id, 1)
  ready.phase = 'ready'
  const before = JSON.stringify(ready)
  const first = role(ready, 0)
  swapJobs(ready)
  assert.notEqual(role(ready, 0), first)
  swapJobs(ready)
  assert.equal(JSON.stringify(ready), before)

  for (const humans of [1, 2, 3, 4, 5, 6, 7, 8]) {
    for (const n of new Set([Math.max(4, humans), Math.max(4, humans + humans % 2)])) {
      const s = round(id, humans, 1, false, n)
      swapJobs(s)
      assert.equal(s.event.swapped, false)
      if (id === 'mothrun') assert.deepEqual(s.event.teams.flatMap(t => t.seats), s.players.map((_, i) => i))
      const guest = structuredClone(s)
      delete guest.event.private
      for (const [i] of guest.players.entries()) {
        assert.ok(role(guest, i))
        assert.ok(controlsFor(guest, i).control)
        assert.ok(cue(guest, i, false))
        assert.ok(Number.isInteger(actionWave(guest, i)))
      }
      assert.match(cue(guest, 0, true), /^P1 .* · P2 /)
      play(s, idle)
      for (const p of s.players.slice(0, humans)) assert.equal(p.score, 0)
      const sample = play(round(id, humans, 1, false, n), active)
      assert.ok(points(sample) >= targets[humans - 1], id + ' ' + humans)
    }
  }

  for (const swap of [false, true]) {
    let deliberate = 0, blind = 0
    for (let j = 1; j <= 28; j++) {
      const seed = j * 6751342
      const s = play(round(id, 1, seed, swap), active)
      deliberate += Number(s.players[0].score > 0)
      const m = play(round(id, 1, seed, swap), mash)
      blind += Number(m.players[0].score > 0)
    }
    assert.ok(deliberate > 18 && deliberate > blind * 2, [id, swap, deliberate, blind].join(' '))
    console.log(id, swap ? 'swapped' : 'initial', { trials: 28, deliberate, blind })
  }
}
console.log('Lifelines passed. Reversals, timing boundaries, helper eligibility, jobs, mixed crews and solo sweeps.')
