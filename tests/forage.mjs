import assert from 'node:assert/strict'
import {
  games, setup, step, controlsFor, cue, actionWave, role, swapJobs, advancePrivate,
  hat, mastTop, ringHeight, fallingRings, bundleShadow, gliderAt, blossomAt,
  nectar, intakeTime, draft, draftWind, mouthAt
} from '../site/challenges/forage.js'

function round(id, seed, humans = 4, seats = Math.max(4, humans), practice = true) {
  const players = Array.from({ length: seats }, (_, i) => ({ points: 18, credits: 40 + i, cores: 1 }))
  const s = { id, seed, players, humans, practice, phase: 'ready' }
  setup(s)
  return s
}

function finish(s) {
  while (s.event.tick < 840) step(s, [])
  return s.players.map(p => p.score)
}
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, a + ' != ' + b)

// 1805. One collar crossing, three runs. First compare the load, then
// move only the reversal. All runs start at x = z = 0 moving right.
function reverse(stack, turn) {
  const s = round('hatrack', 1805), e = s.event, p = s.players[0]
  const ring = { x: -.7, z: 0, at: 68, id: 4 }
  e.rings = [ring]
  e.private.queue = []
  Object.assign(p, { vx: hat.speed, stack, caught: (1 << stack) - 1 })
  const contact = 68 - stack * 4, top = mastTop(p)
  near(ringHeight(ring, contact), top)
  while (e.tick < contact) step(s, [{ x: e.tick + 1 < turn ? 1 : -1 }])
  const x = p.x
  assert.equal(Math.abs(x - ring.x) <= hat.catch, p.strike === contact)
  assert.equal(p.score, 0)
  assert.equal(fallingRings(e, p).length, p.strike === contact ? 0 : 1)
  const score = finish(s)[0]
  return { turn, contact, top, x: +x.toFixed(4), score }
}
const racks = [reverse(0, 20), reverse(4, 20), reverse(4, 1)]
assert.deepEqual(racks.map(r => r.score), [1, 4, 5])
assert.deepEqual(racks.map(r => r.contact), [68, 52, 52])
console.log('1805 right to left', racks)

// Stamp the final response at elapsed 791. The mast enters the opening
// by 0.004 on step 792, while the official score waits for step 840.
function delayed(delay, at) {
  const s = round('hatrack', 1805), e = s.event
  e.private.queue = []
  e.rings = [{ id: 0, x: hat.catch + .004, z: 0, at }]
  const turn = { seq: 1, x: 1, z: 0, response: (at - 1) / 60, action: false }
  for (let t = 1; t <= 840; t++) {
    step(s, [{ edges: t === at + delay ? [turn, turn] : [] }])
    if (t < 840) assert.equal(s.players[0].score, 0)
    if (t === 792) assert.equal(e.phase, 'transit')
  }
  assert.equal(s.players[0].tick, 792)
  return s.players[0].score
}
for (const at of [744, 792]) {
  assert.deepEqual([0, 42, 48, 49].map(d => delayed(d, at)), [1, 1, 1, 0])
}
{
  const s = round('hatrack', 1805), p = s.players[0]
  const fixed = structuredClone(s.event)
  advancePrivate('hatrack', s.event, p, { x: 1 }, 1)
  assert.deepEqual(s.event, fixed)
  const last = structuredClone(p)
  advancePrivate('hatrack', s.event, p, { z: 1 }, 793)
  assert.deepEqual(p, last)
}

// 1806. Lock the mirror at the center for a reproducible dwell test.
// Same oval, independent arrival times. A real moving sail shades P1.
function silk(shade) {
  const s = round('sunspool', 1806), e = s.event
  e.mirror.phase = e.mirror.rate = 0
  e.sails = shade ? [{ phase: -652.5 * .0087, rate: .0087, z: .022 - 1.1 * .24, y: 2.1, r: .30 }] : []
  s.players[0].x = -.396
  s.players[1].x = .57
  s.players[2].x = -2.65
  s.players[3].x = 2.65
  const shaded = []
  for (let t = 1; t <= 840; t++) {
    step(s, [t >= 441 && t <= 482 ? { z: -1 } : {}, t >= 559 && t <= 607 ? { z: -1 } : {}])
    if (!shade || t <= 490) continue
    const p = s.players[0], shadow = bundleShadow(e.bundles[0])
    const blocked = Math.hypot(p.x - shadow.x, p.z - shadow.z) <= shadow.r
    assert.equal(blocked, !p.lit)
    if (blocked) shaded.push(t)
  }
  const result = s.players.slice(0, 2).map(p => [p.light, p.score])
  assert.ok(s.players[0].lit && s.players[1].lit)
  return { result, shaded }
}
const clear = silk(false), blocked = silk(true)
assert.deepEqual(clear.result, [[370, 61], [252, 42]])
assert.deepEqual(blocked.result, [[358, 59], [252, 42]])
assert.equal(blocked.shaded.length, 12)
console.log('1806 up 441–482 and 559–607', clear.result, blocked)

// 1807. P1 really delivers two single bulbs. P2 fills at 806 and
// changes only the departure time. Reverse the collar at the same pose.
function pursuit(wait, reverse) {
  const s = round('nectar', 1807), e = s.event, [a, b] = s.players
  const rare = e.flowers.find(f => f.value === 3), broad = e.flowers.find(f => f.value === 1)
  Object.assign(rare, { x: 4.3, z: 0 })
  Object.assign(broad, { x: -4.3, z: 0 })
  Object.assign(a, { x: -4.3, z: 0 })
  Object.assign(b, { x: 4.3, z: 0 })
  e.flight = { phase: Math.PI / 2 - .017 * 840, rate: .017, side: 1 }
  e.glider = gliderAt(e, 0)
  for (let t = 1; t <= 806; t++) {
    const goal = a.bulb ? e.glider : broad
    const input = { x: goal.x - a.x, z: goal.z - a.z, action: !a.bulb && !!blossomAt(e, a) }
    step(s, [a.score < 2 ? input : {}, { action: t === 806 }])
  }
  assert.deepEqual([a.score, b.bulb, b.score], [2, 3, 0])
  if (reverse) {
    e.flight.phase += 2 * e.flight.rate * e.tick
    e.flight.rate *= -1
    const reversed = gliderAt(e, e.tick)
    near(reversed.x, e.glider.x)
    near(reversed.z, e.glider.z)
    near(reversed.vx, -e.glider.vx)
  }
  for (let t = 807; t <= 840; t++) {
    step(s, [{}, t < 807 + wait ? {} : t < 825 + wait ? { x: -1 } : { z: -1 }])
  }
  return { wait, reverse, strike: b.strike, scores: [a.score, b.score], carried: b.bulb }
}
const chases = [pursuit(8, false), pursuit(0, false), pursuit(0, true)]
assert.deepEqual(chases.map(c => c.scores), [[2, 0], [2, 3], [2, 0]])
assert.deepEqual(chases.map(c => c.carried), [3, 0, 3])
console.log('1807 left 18 steps then up', chases)
{
  const s = round('nectar', 1807), e = s.event, pair = s.players.slice(0, 2)
  const f = e.flowers.find(a => a.value === 3), seed = s.seed
  for (const p of pair) Object.assign(p, { x: f.x, z: f.z })
  const fill = { action: true, wave: 0 }
  step(s, [fill, fill])
  assert.deepEqual(pair.map(p => p.bulb), [3, 3])
  assert.equal(s.seed, (Math.imul(seed, 1664525) + 1013904223) >>> 0)
  assert.equal(e.flowers.some(a => a.slot === f.slot), false)
  assert.equal(controlsFor(s, 0).control, 'steer')
  step(s, [fill, fill])
  assert.equal(actionWave(s, 0), 1)
  assert.equal(pair[0].filled, 1)
  for (const p of pair) Object.assign(p, { x: e.glider.x, z: e.glider.z })
  step(s, [fill, fill])
  assert.deepEqual(pair.map(p => p.score), [3, 3])
  const flower = e.flowers.find(a => a.value === 1)
  Object.assign(pair[0], { x: flower.x, z: flower.z })
  step(s, [{ ...fill, x: -1 }])
  assert.equal(pair[0].bulb, 0)
  assert.ok(pair[0].x < flower.x)
  step(s, [{ action: true, wave: 1 }])
  assert.equal(pair[0].bulb, 1)
  assert.equal(pair[0].vx, 0)
  e.tick = 839
  e.glider = gliderAt(e, 839)
  const g = gliderAt(e, 840)
  Object.assign(pair[0], { x: g.x + nectar.feed + .088, z: g.z })
  step(s, [{ x: -1 }])
  assert.equal(pair[0].score, 4)
  assert.equal(pair[0].strike, 840)
  near(Math.hypot(pair[0].x - g.x, pair[0].z - g.z), nectar.feed)
}

// 1808. A ribbed seed enters an already aligned draft. Change just
// the runner's cut, then just the angle, keeping the same release.
const seedAt = (x, z) => ({ x, z, value: 2, owner: -1, at: 0 })
function cut(run, sweep) {
  const s = round('draft', 1808), e = s.event, p = s.players[1]
  e.on = true
  e.seeds = [seedAt(0, -1.3)]
  Object.assign(p, { x: 3.2, z: -2.46, awake: true })
  for (let t = 1; t <= 840; t++) step(s, [{ x: sweep }, t <= 30 && run ? { x: -1 } : {}])
  assert.equal(s.players.reduce((n, a) => n + a.score, 0), 2)
  return { run, sweep, seed: e.seeds[0], trapped: p.captured, kept: p.score }
}
const cuts = [cut(false, 0), cut(true, 0), cut(true, -1)]
assert.deepEqual(cuts.map(c => c.seed.at), [31, 30, 52])
assert.deepEqual(cuts.map(c => c.kept), [0, 2, 0])
assert.deepEqual(cuts.map(c => c.trapped), [0, 35, 0])
console.log('1808 left steps 1–30, steady or left sweep', cuts)
{
  const m = mouthAt(0, 4)
  near(intakeTime({ x: 0, z: -3 }, { x: 0, z: -3.2 }, m, m), .5)
  near(intakeTime({ x: 1.13, z: -3.11 }, { x: 1.13, z: -3.11 }, m, { ...m, x: .2 }), .5)
  for (const tick of [0, 120, 240]) {
    const s = round('draft', 1808), e = s.event
    while (e.tick < tick) step(s, [])
    e.on = true
    e.seeds = [seedAt(m.half, draft.lip)]
    for (const p of s.players.slice(1)) Object.assign(p, { x: m.half, z: draft.lip + draft.pickup, awake: true })
    step(s, [])
    assert.equal(e.seeds[0].owner, 1 + (e.rotation + tick / 120) % 3)
    assert.equal(s.players[e.seeds[0].owner].priority, 1)
    assert.equal(s.players[0].score, 0)
    assert.equal(finish(s).reduce((n, a) => n + a), 2)
  }
}

// Steering decisions here read the same geometry that survives a guest
// snapshot. Use a single normalized stick and no privileged future draws.
const dist = (p, a) => Math.hypot(a.x - p.x, a.z - p.z)
const best = (items, cost) => items.reduce((a, b) => cost(a) <= cost(b) ? a : b)
function steer(p, a, dead = .5) {
  const size = Math.max(dead, dist(p, a))
  return { x: (a.x - p.x) / size, z: (a.z - p.z) / size }
}

function read(s, p, i) {
  const e = s.event
  if (s.id === 'hatrack') {
    const visible = fallingRings(e, p).filter(r => r.at - 4 * p.stack > p.tick)
    if (!visible.length) return {}
    const target = best(visible, r => r.at + dist(p, r))
    const braking = 5 + 1.3 * p.stack
    return steer({ x: p.x + braking * p.vx, z: p.z + braking * p.vz }, target, .94)
  }
  if (s.id === 'sunspool') {
    const g = e.sun
    return steer(p, { x: g.x + g.vx * 5, z: g.z + g.vz * 5 })
  }
  if (s.id === 'nectar') {
    const g = e.glider
    if (p.bulb) return steer(p, { x: g.x + g.vx * 9, z: g.z + g.vz * 9 })
    if (blossomAt(e, p)) return { action: true, wave: p.attempt }
    return steer(p, best(e.flowers, f => (dist(p, f) + .6 * dist(g, f)) / f.value))
  }
  const loose = e.seeds.filter(a => a.owner < 0)
  if (!loose.length || p.captured) return {}
  if (e.solo === i) {
    const target = best(loose, a => dist(e.mouth, a) / a.value)
    const dx = target.x - e.mouth.x
    return { x: !e.on ? 1 : Math.abs(dx) > .24 ? Math.sign(dx) : 0 }
  }
  const wind = draftWind(e, p)
  if (wind.z < -.06) return { x: Math.sign(p.x - e.mouth.x), z: .4 }
  return steer(p, best(loose, a => dist(p, a) / Math.sqrt(a.value)))
}

function inspect(s) {
  const guest = structuredClone(s)
  delete guest.event.private
  delete guest.seed
  const packet = JSON.stringify(guest, (key, value) => {
    assert.notEqual(value, undefined)
    if (typeof value === 'number') assert.ok(Number.isFinite(value))
    assert.ok(!(value instanceof Map))
    return value
  })
  const snapshot = JSON.parse(packet)
  for (let i = 0; i < s.players.length; i++) {
    assert.deepEqual(controlsFor(s, i), controlsFor(snapshot, i))
    assert.equal(role(s, i), role(snapshot, i))
    assert.equal(actionWave(s, i), actionWave(snapshot, i))
    assert.equal(cue(s, i, false), cue(snapshot, i, false))
    assert.ok(cue(snapshot, i, false).length < 100)
    assert.match(cue(snapshot, i, true), /^P1 .+ · P2 .+/)
  }
}

function simulate(s, strategy, verify = false) {
  if (verify) inspect(s)
  for (let t = 1; t <= 840; t++) {
    const commands = s.players.slice(0, s.humans).map((p, i) => strategy(s, p, i))
    step(s, commands, 1 / 60)
    if (verify && [1, 120, 360, 792, 840].includes(t)) inspect(s)
  }
  if (verify) {
    s.players.forEach((p, i) => {
      assert.deepEqual([p.points, p.credits, p.cores], [18, 40 + i, 1])
      assert.equal(controlsFor(s, i).control, 'watch')
      assert.ok(Number.isSafeInteger(p.score) && p.score >= 0)
    })
    assert.equal(s.event.phase, 'reveal')
    assert.equal(s.event.private, undefined)
    const frozen = structuredClone(s)
    step(s, [{ x: 1, action: true }])
    assert.deepEqual(s, frozen)
  }
  return s.players.map(p => p.score)
}

const idle = () => ({})
const spam = () => ({ action: true })
const right = () => ({ x: 1, action: true })
const cycle = s => {
  const index = Math.floor(s.event.tick / 96) % 4
  return { x: [0, 1, 0, -1][index], z: [-1, 0, 1, 0][index], action: s.event.tick % 15 === 0 }
}

// Batch the same 60 Hz commands between simulated displays. Compare
// every half second, including the resolved seed owners and pilot poses.
function batch(id, hz) {
  const s = round(id, 1821, 2)
  const frames = []
  for (let frame = 1; frame <= 14 * hz; frame++) {
    while (s.event.tick < Math.floor(frame * 60 / hz)) {
      step(s, [read(s, s.players[0], 0), cycle(s)])
    }
    if (frame % (hz / 2) === 0) {
      const { private: hidden, ...event } = s.event
      frames.push(structuredClone({ event, players: s.players }))
    }
  }
  return frames
}
for (const [j, game] of games.entries()) {
  const baseline = batch(game.id, 60)
  for (const hz of [30, 120]) assert.deepEqual(batch(game.id, hz), baseline)
  assert.equal(game.targets.length, 8)
  assert.ok(game.targets.every(t => Number.isInteger(t) && t > 0))
  for (let humans = 1; humans <= 8; humans++) for (const pairs of [false, true]) {
    const seats = Math.max(4, humans + (pairs ? humans % 2 : 0))
    const fresh = () => round(game.id, 1805 + j + 7 * humans, humans, seats, false)
    for (const strategy of [idle, spam]) {
      const scores = simulate(fresh(), strategy)
      assert.ok(scores.slice(0, humans).every(n => n === 0))
    }
    const s = fresh()
    const scores = simulate(s, read, true)
    if (game.id === 'draft') {
      assert.equal(scores.reduce((a, b) => a + b), s.event.seeds.reduce((a, b) => a + (b.owner < 0 ? 0 : b.value), 0))
    }
    assert.ok(scores.some(n => n > 0), game.id + ' ' + humans)
  }
}

{
  const s = round('draft', 1808, 1), saved = structuredClone(s)
  assert.deepEqual(controlsFor(s, 0), { control: 'steer', action: '', horizontal: true })
  swapJobs(s)
  assert.equal(role(s, 0), 'Gatherer')
  assert.equal(role(s, 1), 'Operator')
  assert.deepEqual(controlsFor(s, 0), { control: 'steer', action: '' })
  assert.deepEqual(s.event.seeds, saved.event.seeds)
  assert.equal(s.seed, saved.seed)
  const reversed = structuredClone(s)
  swapJobs(s)
  assert.deepEqual(s, saved)
  for (const trial of [s, reversed]) {
    const solo = trial.event.solo
    assert.equal(trial.event.on, false)
    step(trial, [{ z: -1 }])
    assert.equal(trial.event.on, false)
    if (!solo) assert.equal(trial.event.angle, 0)
    swapJobs(trial)
    assert.equal(trial.event.solo, solo)
    const scores = simulate(trial, read)
    assert.ok(scores[0] > 0)
    assert.ok(scores.slice(1).some(n => n > 0))
    console.log('1808', role(trial, 0), scores)
  }
}

console.log('Forage passed 192 crew runs at 1–8 humans, regular and Wingmates fill, both Practice jobs and masked snapshots.')

// Optional balance sweep. Each row compares the same 40 courses, with
// all human seats sharing a strategy and bots on their ordinary controls.
if (process.argv.includes('--balance')) {
  for (const game of games) for (let humans = 1; humans <= 8; humans++) {
    for (const swapped of game.jobs && humans === 1 ? [false, true] : [false]) {
      const row = { game: game.id, humans, swapped }
      for (const strategy of [read, idle, spam, right, cycle]) {
        let total = 0, fuel = 0, wins = 0
        for (let trial = 0; trial < 40; trial++) {
          const s = round(game.id, 1805 + trial * 104729, humans, Math.max(4, humans), humans === 1)
          if (swapped) swapJobs(s)
          const scores = simulate(s, strategy)
          total += scores.slice(0, humans).reduce((a, b) => a + b)
          if (scores.reduce((a, b) => a + b) >= game.targets[humans - 1]) fuel++
          if (scores[0] > 0 && scores[0] === Math.max(...scores)) wins++
        }
        row[strategy.name] = { mean: +(total / humans / 40).toFixed(2), fuel, wins }
      }
      console.log(JSON.stringify(row))
    }
  }
}
