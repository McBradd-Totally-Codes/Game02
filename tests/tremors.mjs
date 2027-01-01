import { readyCrew } from './ready-crew.mjs'
import assert from 'node:assert/strict'
import { games as catalog } from '../site/catalog.js'
import { createParty, createPractice, stepParty } from '../site/game.js'
import { games, setup, step, cue, deck, rampRadius, supported } from '../site/challenges/tremors.js'

const dt = 1 / 60
const axes = [{ z: -1 }, { x: 1 }, { z: 1 }, { x: -1 }]
function round(id, humans = 4, seed = 1, pairs = false) {
  const count = Math.max(4, humans + (pairs ? humans % 2 : 0))
  const s = { id, seed, humans, players: Array.from({ length: count }, () => ({})), remaining: 14, tick: 0 }
  setup(s)
  return s
}

function advance(s, inputs = [], random) {
  s.remaining = 14 - ++s.tick / 60
  step(s, inputs, dt, random)
}
const scores = s => s.players.map(p => p.score)
const alive = s => s.players.filter(p => !p.out)
const result = s => ({
  scores: scores(s), winners: s.players.flatMap((p, i) => p.score ? [i] : []),
  labels: s.players.map((_, i) => cue(s, i)), time: s.event.finishedAt
})
// Mid-round contact fixtures start after the pilots have left their ramps.
const place = (p, x, z, vx = 0, vz = 0) => Object.assign(p, { x, z, vx, vz, secured: false })
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-7, a + ' differs from ' + b)

function trace(s, kind) {
  const [p] = s.players, e = s.event
  if (kind === 'idle') return {}
  if (s.id === 'vane') return e.age < .35 || e.wind === -1 ? {} :
    axes[(e.wind + Number(kind === 'miss')) % 4]
  if (kind === 'miss') return { x: p.x, z: p.z }
  if (s.id === 'faultline') {
    const target = deck(e).find(tile => tile.drop === 15)
    return { x: target.x - p.x, z: target.z - p.z }
  }
  return { x: -p.x, z: -p.z, action: !p.planted && p.y > .25 }
}

// Check 840 fixed host steps with reads grouped at three display cadences.
// A read uses only public state. This does not exercise an actual WebGL canvas.
function replay(id, kind, hz) {
  const s = round(id)
  for (let frame = 1; frame <= 14 * hz; frame++) {
    while (s.tick < Math.floor(frame * 60 / hz)) advance(s, [trace(s, kind)])
    const { private: _, ...event } = s.event
    const guest = { ...s, event }
    assert.ok(cue(guest, 0))
    assert.match(cue(guest, 0, true), /^P1 .+ · P2 .+/)
    assert.ok(JSON.stringify(event).length < 1000)
    if (!event.done) assert.ok(scores(s).every(v => !v))
  }
  assert.ok(s.event.done)
  assert.deepEqual(scores(s), [kind === 'good' ? 5 : 0, 0, 0, 0])
  return result(s)
}

for (const { id, targets } of games) {
  assert.deepEqual(targets, Array(8).fill(5))
  for (const kind of ['good', 'miss', 'idle']) {
    const reference = replay(id, kind, 60)
    for (const hz of [30, 120]) assert.deepEqual(replay(id, kind, hz), reference)
  }
  for (let humans = 1; humans <= 8; humans++) {
    // Replay the same seeded game through Practice and a voyage. Skip
    // travel so no fuel has been collected before the round starts.
    const run = mode => {
      const s = mode ? createParty(humans === 1, [], mode, humans) : createPractice(id, humans)
      if (mode) {
        const game = catalog.findIndex(entry => entry.id === id)
        const slot = s.lineup.indexOf(game)
        s.lineup[slot] = s.lineup[0]
        s.round = s.lineup[0] = game
        s.board.stage = 'land'
        s.remaining = 0
        stepParty(s, [], dt)
        readyCrew(s)
      }
      assert.equal(s.id, id)
      assert.equal(s.players.length, Math.max(4, humans + (mode === 'pairs' ? humans % 2 : 0)))
      s.seed = humans * 189
      setup(s)
      stepParty(s, [], 3)
      assert.equal(s.phase, 'play')
      for (let tick = 0; tick < 840; tick++) stepParty(s, [trace(s, 'good')], dt)
      assert.equal(s.phase, mode ? 'break' : 'final')
      assert.ok(s.event.done)
      assert.ok(s.players.every(p => Number.isFinite(p.x + p.y + p.z) && [0, 5].includes(p.score)))
      if (humans < s.players.length) assert.ok(s.players.slice(humans).some(p => p.fellAt > 0 || p.score))
      assert.deepEqual(s.winners, result(s).winners)
      assert.equal(s.lit[s.round], s.winners.length > 0)
      assert.equal(s.fuel, mode && s.winners.length ? 2 : 0)
      assert.deepEqual(s, JSON.parse(JSON.stringify(s)))
      const outcome = result(s)
      if (mode) {
        stepParty(s, [], 3)
        assert.equal(s.phase, 'board')
        assert.equal(s.event, undefined)
        assert.ok(s.players.every(p => p.fellAt === undefined && p.fin === undefined))
      }
      return outcome
    }
    assert.deepEqual(run(), run('orbit'))
    if (humans === 5 || humans === 7) assert.deepEqual(run('pairs'), run('pairs'))
    const idle = round(id, humans, 7)
    while (idle.tick < 840) advance(idle)
    if (humans >= 4) assert.deepEqual(scores(idle), Array(humans).fill(0))
  }
}

// All three rivals go over the lip at or before 2.4 s with this seed.
// A sole pilot who never leaves the ramp must still face its fold.
{
  const previous = Math.random
  let s
  try {
    Math.random = () => 125 / 4096
    s = createPractice('knuckle')
  } finally {
    Math.random = previous
  }
  stepParty(s, [], 3)
  for (let tick = 0; tick < 144; tick++) stepParty(s, [], dt)
  assert.deepEqual(alive(s), [s.players[0]])
  assert.equal(s.event.done, false)
  assert.equal(s.players[0].score, 0)
  for (let tick = 144; tick < 840; tick++) stepParty(s, [], dt)
  close(s.players[0].fellAt, 2.5)
  assert.deepEqual(scores(s), [0, 0, 0, 0])
  assert.deepEqual(s.winners, [])
  assert.equal(s.lit[s.round], false)
}

// A second pilot leaning into an idle rider cannot carry them to safety.
// Tapping Plant alone also leaves the boots secured. Only the pilot who
// actually steers onto lasting ground qualifies at the first hazard.
for (const id of ['faultline', 'knuckle', 'gimbal']) {
  const s = round(id)
  const [idle, rival, pilot] = s.players
  const start = { x: idle.x, z: idle.z }
  const end = id === 'faultline' ? 180 : 150
  place(rival, idle.x + .15, idle.z + .15)
  while (s.tick < end) {
    advance(s, [{ action: true }, { x: -1, z: -1 }, { x: -pilot.x, z: -pilot.z }])
    close(idle.x, start.x)
    close(idle.z, start.z)
    if (s.tick < end) assert.ok(scores(s).every(score => score === 0))
  }
  assert.ok(idle.out && !idle.score)
  assert.ok(!pilot.out && !pilot.secured)
}

// The starts straddle two distinct inward lanes. Every later safe tile
// either stays or touches a longer-lived refuge before the next break.
for (const columnFirst of [true, false]) for (const nose of [-1, 1]) {
  const s = round('faultline', 8), e = s.event
  Object.assign(e, { columnFirst, nose })
  for (const p of s.players) {
    const routes = deck(e, 0).filter(q => q.drop > 3 && Math.hypot(q.x - p.x, q.z - p.z) < 2.3)
    assert.ok(routes.length >= 2)
  }
  for (const at of [3, 6.91, 9.91]) {
    const tiles = deck(e, at)
    const expiry = Math.min(...tiles.map(t => t.drop))
    for (const tile of tiles.filter(t => t.drop === expiry)) {
      assert.ok(tiles.some(t => t.drop > expiry && Math.hypot(tile.x - t.x, tile.z - t.z) <= 2))
    }
  }
}
{
  const s = round('faultline')
  s.event.columnFirst = true
  for (const [i, p] of s.players.entries()) place(p, i & 1 ? -2 : 2, i < 2 ? -2 : 2)
  while (s.tick < 601) advance(s)
  assert.deepEqual(scores(s), [0, 0, 0, 0])
  for (const p of s.players) {
    close(Math.abs(p.x), 1)
    close(Math.abs(p.z), 1)
  }
}
function crossing(when) {
  const s = round('faultline')
  s.tick = 660
  Object.assign(s.event, { columnFirst: true, nose: 1, wave: 3, cleared: true })
  const [a, b, c, d] = s.players
  place(a, 1, 1)
  place(b, 1, -1)
  place(c, -1, -1)
  d.out = 1
  for (let n = 0; n < 180; n++) advance(s, [{ x: n >= when && n < when + 27 ? -1 : 0 }])
  assert.equal(b.fellAt, 12)
  return result(s)
}
assert.deepEqual(crossing(20).scores, [5, 0, 5, 0])
assert.deepEqual(crossing(60).scores, [0, 0, 5, 0])
assert.equal(crossing(60).time, 12)

// Steer toward the visible green floats. Their positions move with
// the banks. The same escapes should allow both sole and shared wins.
{
  function ferryRuns(humans) {
    const totals = { human: 0, sole: 0, all: 0 }
    for (let i = 0; i < 64; i++) {
      const s = round('faultline', humans, Math.imul(912347, i))
      while (!s.event.done && s.tick < 840) {
        const refuge = deck(s.event).filter(tile => tile.drop === 15)
        const moves = s.players.slice(0, humans).map((p, j) => {
          const tile = refuge[1 - j]
          return { x: tile.x - p.x, z: tile.z - p.z }
        })
        advance(s, moves)
      }
      const winners = result(s).winners
      if (winners.includes(0)) totals.human++
      if (winners.length === 1 && winners[0] === 0) totals.sole++
      if (winners.length === s.players.length) totals.all++
    }
    return totals
  }
  const solo = ferryRuns(1), shared = ferryRuns(2)
  assert.ok(solo.human > 48 && shared.human > 48)
  assert.ok(solo.sole > 0 && solo.sole < solo.human)
  assert.ok(solo.all < 32 && shared.all < 32)
  console.log('Faultline Ferry, 64 starts per group', { solo, shared })
}

// The same near-lip contact gives three outcomes depending on approach.
function hit(speed, tangent = false, plant = false) {
  const s = round('knuckle')
  s.tick = 230
  s.event.cleared = true
  const [a, b, c, d] = s.players, lip = rampRadius(s.event, 0)
  place(a, lip - 1.47, 0, tangent ? 0 : speed, tangent ? speed : 0)
  place(b, lip - .55, 0)
  c.out = d.out = 1
  advance(s, [{ action: plant }])
  const first = { vx: b.vx, vz: a.vz }
  for (let i = 0; i < 40; i++) advance(s)
  return { ...first, s }
}
assert.equal(alive(hit(.5).s).length, 2)
assert.deepEqual(scores(hit(4.8).s), [5, 0, 0, 0])
const tangent = hit(4.8, true)
assert.equal(alive(tangent.s).length, 2)
assert.ok(tangent.vz > 4.5 && tangent.vx === 0)
assert.equal(hit(4.8, false, true).vx, 0)
{
  const s = round('knuckle')
  const [p] = s.players
  assert.ok(supported(s, p, 4, 2.49))
  assert.ok(!supported(s, p, 4, 2.5))
  while (s.tick < 71) advance(s)
  advance(s, [{ action: true, hop: 0 }])
  assert.equal(p.planted, false)
  advance(s, [{ action: true, hop: 1 }])
  assert.equal(p.planted, true)
  while (s.tick < 144) advance(s)
  assert.equal(p.planted, false)
}
function simultaneous(reverse) {
  const s = round('knuckle')
  s.tick = 230
  const [a, b, c, d] = s.players
  place(a, -.95, 0, 4.8)
  place(b, 0, 0)
  place(c, .95, 0, -4.8)
  place(d, 0, 2.4)
  if (reverse) s.players.reverse()
  advance(s)
  close(b.vx, 0)
  assert.ok(a.vx < 1 && c.vx > -1)
  assert.equal(d.bump, -1)
  return [a, b, c, d].map(p => [p.x, p.z, p.vx, p.vz])
}
assert.deepEqual(simultaneous(false), simultaneous(true))
{
  // Plant only when the projected landing leads outward. Do not use
  // rival positions, future inputs or the private bot plan.
  function survives(seed, plant) {
    const s = round('knuckle', 1, seed), [p] = s.players
    while (s.tick < 840) {
      const danger = Math.hypot(p.shadowX, p.shadowZ) > 2.5 && Math.hypot(p.x, p.z) < 3.7
      advance(s, [{ x: -p.x, z: -p.z, action: plant && danger, hop: p.hop }])
    }
    return Number(p.score === 5)
  }
  let planted = 0, centered = 0
  for (let i = 0; i < 60; i++) {
    const seed = Math.imul(912347, i)
    planted += survives(seed, true)
    centered += survives(seed, false)
  }
  assert.ok(planted > centered)
  console.log('Knuckle Springs, 60 solo seeds', { planted, centered })
}
{
  // Use ordinary starting positions and unmodified bots. Compare steering
  // toward center and tapping every 1, 6, 20 or 30 ticks with a pilot who
  // adjusts course five times a second. All choices use visible state.
  const radius = p => Math.hypot(p.x, p.z)
  const outward = p => (p.x * p.vx + p.z * p.vz) / Math.max(.001, radius(p))
  function contest(policy) {
    const totals = { wins: 0, sole: 0, launched: 0, followedByFall: 0 }
    for (let i = 0; i < 60; i++) {
      const s = round('knuckle', 1, Math.imul(912347, i)), [p] = s.players
      const distance = q => Math.hypot(p.x - q.x, p.z - q.z)
      const hits = new Map()
      let input, fell = false
      while (!s.event.done && s.tick < 840) {
        const e = s.event
        const q = alive(s).filter(q => q !== p).sort((a, b) => distance(a) - distance(b))[0]
        if (typeof policy === 'number') {
          input = { x: -p.x, z: -p.z, action: s.tick % policy === 0, hop: p.hop }
        } else if (s.tick % 12 === 0) {
          const rim = rampRadius(e, Math.atan2(p.shadowZ, p.shadowX))
          const danger = Math.hypot(p.shadowX, p.shadowZ) > rim - .5
          const home = s.tick < 75 || radius(p) > 2.35 || danger || !q
          input = {
            x: (home ? 0 : q.x) - p.x, z: (home ? 0 : q.z) - p.z, hop: p.hop,
            action: danger || policy === 'immediate' || p.y > .65
          }
        }
        const speed = q ? ((q.x - p.x) * p.vx + (q.z - p.z) * p.vz) / distance(q) : 0
        const before = q && outward(q)
        // Apply the same radial cap and two-decimal axis encoding as move().
        const scale = Math.max(1, Math.hypot(input.x, input.z))
        const axis = v => Math.round(v / scale * 100) / 100
        advance(s, [{ ...input, x: axis(input.x), z: axis(input.z) }])
        input.action = false
        // Count isolated, fast, head-on contacts with an observed increase
        // in the opponent's outward speed. Exclude later intervening hits.
        if (q && speed >= 3 && p.bump === e.time && q.bump === e.time &&
            s.players.filter(a => a.bump === e.time).length === 2 &&
            outward(q) > 4 && outward(q) > before + 2) hits.set(q, e.time)
        if (s.players.some(a => a.fellAt === e.time && a.bump === hits.get(a) && e.time - a.bump < .65)) fell = true
      }
      if (p.score) {
        totals.wins++
        if (s.players.filter(a => a.score).length === 1) totals.sole++
      }
      if (hits.size) totals.launched++
      if (fell) totals.followedByFall++
    }
    return totals
  }
  const repeats = [1, 6, 20, 30].map(contest)
  const immediate = contest('immediate'), timed = contest('timed')
  assert.ok(repeats.every(r => r.wins < 60 && r.sole < timed.sole))
  assert.ok(timed.launched >= 30 && timed.followedByFall > 15)
  assert.ok(timed.sole > immediate.sole && timed.wins > immediate.wins)
  console.log('Knuckle Springs, 60 solo starts per policy', { repeats, immediate, timed })
}
{
  const s = round('knuckle')
  const [a, b, c, d] = s.players
  place(c, 0, 0)
  d.out = 1
  while (s.tick < 150) advance(s)
  assert.ok(a.out && b.out && c.score === 5 && c.bump === -1)
  const frozen = structuredClone(s.players)
  while (s.tick < 840) advance(s, [{ x: 1 }, { action: true }, { z: 1 }])
  assert.deepEqual(s.players, frozen)
}

// Same visible hail and test pilot. Only the other three pilots swap sides.
function tilt(sign, recover = false) {
  const s = round('gimbal')
  s.tick = 150
  s.event.cleared = true
  const [p, ...crew] = s.players
  place(p, 3.75, 0)
  crew.forEach((q, i) => place(q, sign * 2.7, (i - 1) * 1.3))
  for (let n = 0; n < 47; n++) advance(s, [
    { x: recover && n > 6 ? -1 : 0 }, ...crew.map(() => ({ x: -s.event.tiltX * .7 }))
  ])
  return s
}
const left = tilt(-1), right = tilt(1)
assert.deepEqual(left.event.hail, right.event.hail)
assert.ok(left.event.tiltX < 0 && right.event.tiltX > 0)
assert.equal(left.players[0].out, 0)
assert.equal(right.players[0].out, 1)
assert.equal(tilt(1, true).players[0].out, 0)
{
  const s = round('gimbal')
  s.tick = 197
  s.event.hail = { x: .65, z: 0, at: 3.3 }
  const [a, b, c, d] = s.players
  place(a, .65, 0)
  place(b, -2.1, 0)
  place(c, -1, 2)
  place(d, -1, -2)
  advance(s)
  assert.ok(a.vx > 8 && s.event.tiltX > .7)
  assert.ok(s.event.hail.at - s.event.time >= 2)
  for (let n = 0; n < 65; n++) advance(s, [{ x: -.65 }])
  assert.ok(!a.out && a.vx < 0 && a.x < s.event.rim && !a.score)
}
{
  // React to the visible warning rather than homing on the center.
  function survives(seed, dodge) {
    const s = round('gimbal', 1, seed)
    const [p] = s.players
    while (s.tick < 840) {
      const { hail, time, blast } = s.event
      const r = hail && Math.hypot(hail.x, hail.z)
      const offset = dodge && hail && hail.at - time < 1.85 ? (blast + .2 - r) / r : 0
      advance(s, [{ x: -p.x - (hail?.x || 0) * offset, z: -p.z - (hail?.z || 0) * offset }])
    }
    return Number(p.score === 5)
  }
  let dodged = 0, centered = 0
  for (let i = 0; i < 60; i++) {
    const seed = Math.imul(912347, i)
    dodged += survives(seed, true)
    centered += survives(seed, false)
  }
  assert.ok(dodged > centered)
  console.log('Rain Barrel, 60 solo seeds', { dodged, centered })
}

// First bend left, then up. The guest adjusts from an earlier left answer
// 2.30 s after presentation, delivered .70 s later during host transit.
function bend(sequence) {
  const values = [...sequence]
  return () => values.shift() ?? .1
}
{
  // A double feint can reverse into its original direction. The same
  // held axis qualifies only when the client saw a fresh deflection.
  const s = round('vane')
  const rnd = bend([.8, .99, 0, .4, .4])
  advance(s, [axes[3], axes[3]], rnd)
  const e = s.event
  assert.equal(e.wind, 3)
  while (s.tick < 13) advance(s, [axes[3], axes[3]], rnd)
  assert.equal(e.wind, 1)
  while (s.tick < 25) advance(s, [axes[3], axes[3]], rnd)
  assert.equal(e.wind, 3)
  while (s.tick < 192) advance(s, [axes[3], axes[3]], rnd)
  advance(s, [axes[3], { ...axes[3], fresh: true, token: e.token, seq: 1, response: 2.39 }], rnd)
  assert.deepEqual(scores(s), [0, 5, 0, 0])
}
{
  const s = round('vane')
  const rnd = bend([.8, .4, .5, 0])
  const up = axes[0], left = axes[3]
  advance(s, [{}, {}, up], rnd)
  const { token } = s.event
  assert.equal(s.event.wind, 3)
  for (let n = 1; n <= 192; n++) {
    const sample = { token, seq: 1, response: .2, ...left }
    let packet
    if (n === 54) packet = sample
    if (n === 180) packet = { token, seq: 3, response: 2.3, ...up }
    if (n === 181) packet = { token, seq: 3, response: 2.3, ...left }
    if (n === 182) packet = { token, seq: 2, response: 2.31, released: true }
    if (n === 183) packet = { token: 'prior', seq: 4, response: 2.32, ...left }
    if (n === 184) packet = { token, seq: 5, response: 2.4, ...left }
    if (n === 185) packet = { token, seq: 6, response: 2.1, ...left }
    advance(s, [left, packet, up, {}], rnd)
    if (n === 144) assert.equal(s.event.phase, 'transit')
    if (n === 179) assert.equal(s.players[1].fin, 3)
    if (n === 180) assert.equal(s.players[1].fin, 0)
    if (n < 192) assert.deepEqual(scores(s), [0, 0, 0, 0])
  }
  assert.equal(s.event.wind, 0)
  assert.equal(s.players[2].fin, -1)
  assert.deepEqual(scores(s), [0, 5, 0, 0])
}
{
  // Clean left, repeated four times. A held answer needs a new deflection.
  const s = round('vane')
  const rnd = bend(Array(4).fill([.8, 0, .1]).flat())
  const left = axes[3]
  while (s.tick < 840) {
    const elapsed = s.tick % 210
    advance(s, [elapsed === 8 ? {} : left, { ...left, released: elapsed === 10 },
      elapsed > 15 ? left : {}, s.tick > 5 ? left : {}], rnd)
    assert.equal(s.event.wind, 3)
  }
  assert.deepEqual(scores(s), [5, 5, 5, 0])
  assert.equal(s.players[3].fin, -1)
}
{
  const s = round('vane')
  const rnd = bend(Array(4).fill([.8, 0, .1]).flat())
  while (s.tick < 840) {
    const input = s.tick > 8 && s.tick < 145 ? axes[3] : {}
    advance(s, [input, input], rnd)
  }
  assert.deepEqual(scores(s), [5, 5, 0, 0])
  assert.deepEqual(result(s).labels, ['Last fall', 'Last fall', 'Out', 'Out'])
}
console.log('Tremors passed: 4 games, 1–8 humans, 30/60/120 Hz reads, support, collisions, tilt, gusts and transit')
