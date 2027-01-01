// Node-only presentation, transport, replay and score checks. No browser clock.
import assert from 'node:assert/strict'
import { createTiming, usesTiming } from '../site/challenges/timing.js'
import { createPrediction, usesPrediction } from '../site/challenges/predict.js'
import { actionWave, familyFor, setupChallenge, stepChallenge, controlsFor } from '../site/challenges/index.js'
import { privateRuns } from '../site/challenges/motion.js'
import { random } from '../site/random.js'
import { branchPoint, gustAt, huskMesh } from '../site/challenges/runways.js'
import { fallingRings } from '../site/challenges/forage.js'
import { games } from '../site/catalog.js'
import { pilotGame, requiresNeutral } from '../site/input.js'
import { pilotResult, roundTitle, roundDetail } from '../site/round-results.js'

const ids = games.map(g => g.id).filter(id => ['runways', 'forage', 'squalls'].includes(familyFor(id)))
const courses = ['branchline', 'husk', 'windstitch', 'hatrack', 'softstop']
const idle = { x: 0, z: 0 }, right = { x: 1, z: 0 }, up = { x: 0, z: -1 }
const ms = t => t * 1000 / 60
const ticks = seconds => Math.floor(seconds * 60 + 1e-8)
const game = id => games.find(g => g.id === id)
assert.equal(ids.length, 12)
assert.deepEqual(ids.filter(id => privateRuns.has(id)), courses)

function room(id, n = 4) {
  const s = { id, phase: 'play', leg: 3, humans: n, seed: 1801, practice: true,
    players: Array.from({ length: Math.max(4, n) }, () => ({ gear: ['twin'] })) }
  setupChallenge(s, random)
  const host = createTiming()
  assert.ok(usesTiming(s) && host.sync(s, 0))
  assert.equal(usesPrediction(id), courses.includes(id))
  assert.equal(requiresNeutral(game(id)), true)
  const snapshot = () => JSON.parse(JSON.stringify(s, (k, v) => k === 'private' || k === 'seed' ? undefined : v))
  function step() {
    const round = s.event.roundId
    stepChallenge(s, host.drain(s), 1 / 60, random)
    assert.equal(host.sync(s, ms(s.event.tick)), false)
    assert.equal(s.event.roundId, round)
    for (const lane of s.event.private?.history ?? []) assert.ok(!lane || lane.frames.size <= 48)
    if (courses.includes(id) && s.event.tick < 840) assert.ok(s.players.every(p => !p.score))
  }
  function until(t) { while (s.event.tick < t) step() }
  return { s, host, snapshot, step, until }
}

// A first visible draw partway through a course uses that pose and offset.
// A second sync never restarts the clock, even during host-side transit.
for (const id of courses) {
  const { s, host, snapshot, until, step } = room(id)
  const client = createTiming(), preview = createPrediction(client)
  const close = id === 'softstop' ? 744 : 792
  if (id === 'softstop') {
    s.event.press = { release: 0, rate: 1000, accel: 0, late: 480, boost: 0, start: 780000 }
    for (const p of s.players) p.gap = p.minGap = 780000
  }
  until(76)
  const first = snapshot(), offset = 21 + 3421
  assert.deepEqual(preview.view(first, [1], ms(offset + 76)).players[1], first.players[1])
  const initial = client.present(first, 1, idle, ms(offset + 76))
  const key = game(id).action ? 'action' : undefined
  if (game(id).control === 'tap') {
    assert.equal(initial, undefined)
    assert.equal(client.capture(1, right, undefined, ms(offset + 77)), undefined)
  }
  until(close)
  const late = createTiming()
  late.present(snapshot(), 1, idle, ms(offset + close))
  assert.equal(late.capture(1, right, key, ms(offset + close)), undefined)
  client.present(snapshot(), 1, idle, ms(offset + close - 1))
  const m = client.capture(1, right, key, ms(offset + close - 1))
  assert.equal(ticks(m.response), close - 1, id)
  assert.equal(client.capture(1, idle, key, ms(offset + close)), undefined)
  preview.record(1, m)
  if (id === 'softstop') {
    const visible = preview.view(snapshot(), [1], ms(offset + close - 1))
    assert.equal(pilotGame(game(id), visible, 1).control, 'watch')
    assert.equal(s.players[1].brake, 0)
  }
  const due = close - 1 + 48
  until(due)
  const bad = [{ decision: '2/' + id }, { token: 'old' }, { roundId: 'old' }, { turn: 'old' },
    { observedPhase: 'warmup' }, { wave: 1 }, { response: -1 }, { response: NaN }, { seq: 1.5 },
    { x: Infinity }, { z: NaN }, { z: 2 }, { response: close / 60 }, { alt: true }, { action: 1 }]
  if (game(id).control === 'tap') bad.push({ action: false }, { x: 1 })
  for (const change of bad) assert.equal(host.receive(s, 1, { ...m, ...change }, ms(due)), false, id)
  assert.equal(host.receive(s, s.humans, m, ms(due)), false)
  assert.equal(host.receive(s, 1, m, ms(due + 1)), false)
  assert.ok(host.receive(s, 1, { ...m, seat: 3, score: 500 }, ms(due)))
  assert.equal(host.receive(s, 1, m, ms(due)), false)
  if (id === 'softstop') assert.equal(host.receive(s, 1, { ...m, seq: m.seq + 1 }, ms(due)), false)
  step()
  until(840)
  const p = s.players[1]
  if (id === 'softstop') {
    assert.equal(p.brake, 744)
    assert.equal(p.score, 5)
    assert.equal(pilotResult(s, 1), p.mm + ' mm')
    assert.equal(roundDetail(s), 'Closest · ' + p.mm + ' mm')
  }
  if (id === 'branchline') assert.equal(p.strike, 792)
  if (id === 'husk') assert.equal(p.huskGear, 1)
  if (id === 'windstitch') assert.equal(p.side, 1)
  if (id === 'hatrack') assert.ok(p.vx > 0)
  assert.equal(s.players[3].score, 0)
  assert.deepEqual(p.gear, ['twin'])
  assert.equal(preview.view(s, [1], 99999), s)
  assert.equal(host.receive(s, 1, { ...m, seq: m.seq + 1 }, ms(840)), false)
  const next = room(id)
  assert.equal(next.host.receive(next.s, 1, m, ms(0)), false)
}

function drive(id, e, p) {
  if (p.finish || p.stun) return {}
  if (id === 'softstop') return { action: p.tick === 410 }
  if (id === 'husk') return { action: !p.huskGear || huskMesh(e, p).ready }
  if (id === 'branchline') {
    const bank = branchPoint(e, p.distance + 1.25).curve * p.speed * 25 - .6 * p.offset - 6 * p.vx
    return { x: Math.round(bank), action: p.air === 3 }
  }
  if (id === 'windstitch') {
    if (!p.side) return { x: e.short[p.junction] }
    const gust = gustAt(e, p.tick + 1)
    if (Math.abs(gust) > .25) return { x: -Math.sign(gust) }
    if (Math.abs(p.offset) > .42) return { x: -Math.sign(p.offset) }
    return up
  }
  const ring = fallingRings(e, p).find(r => r.at - 4 * p.stack > p.tick)
  const lead = 5 + 1.3 * p.stack
  return ring ? { x: ring.x - p.x - lead * p.vx, z: ring.z - p.z - lead * p.vz } : {}
}

// Record an intentional run on one machine. Replay the same inputs on a
// clock with a different epoch and actual staggered snapshots and arrivals.
function trace(id, hz, lag, plan = []) {
  const { s, step, host, snapshot } = room(id, 8)
  const client = createTiming(), preview = createPrediction(client)
  const sends = [], ring = [], epoch = 67123, i = 7
  let start, predicted
  for (let frame = 0; frame < 1680; frame++) {
    const t = frame / 2, now = epoch + ms(t)
    if (!(t % 6)) ring[(t / 6) % 6] = snapshot()
    if (t >= lag) {
      const state = ring[Math.floor((t - lag) / 6) % 6]
      const send = m => {
        if (!m) return
        preview.record(i, m)
        // Deliberately delay actions so the next release can arrive first.
        sends.push({ due: t + lag + (lag && m.action ? 4 : 0), m })
      }
      if (!(frame % (120 / hz))) {
        start ??= t
        const view = preview.view(state, [i], now)
        const initial = client.present(state, i, idle, now)
        send(initial)
        if (view.event.tick === 792) predicted = structuredClone(view.players[i])
      }
      if (start != null && !(frame % 2) && t - start < 792) {
        const u = t - start
        const command = plan[u] ??= drive(id, s.event, s.players[i])
        send(client.capture(i, command, command.action ? 'action' : undefined, now))
      }
    }
    if (frame % 2) continue
    for (let j = sends.length - 1; j >= 0; j--) {
      const { due, m } = sends[j]
      if (due !== t) continue
      sends.splice(j, 1)
      assert.ok(host.receive(s, i, m, ms(t)), [id, t, m.seq, m.response].join('/'))
      assert.equal(host.receive(s, i, m, ms(t)), false)
    }
    step()
    if (t === 838) {
      if (id === 'softstop') delete predicted.locked
      assert.deepEqual(predicted, s.players[i], id + ' at ' + hz + ' Hz')
    }
  }
  assert.equal(sends.length, 0)
  assert.ok(s.players[i].score > 0, id)
  assert.equal(s.players[0].score, 0, id)
  return { result: s.players, plan }
}
for (const id of courses) {
  const { plan, result } = trace(id, 60, 0)
  for (const hz of [30, 60, 120]) assert.deepEqual(trace(id, hz, 21, plan).result, result, id)
}

// With Gear up taps out of order, the second tap has already started the host's
// clutch recovery. The earlier launch must still reach its original step.
{
  const { s, snapshot, host, until } = room('husk')
  const client = createTiming()
  client.present(snapshot(), 1, idle, 0)
  const launch = client.capture(1, idle, 'action', ms(0))
  const slip = client.capture(1, idle, 'action', ms(1))
  const later = client.capture(1, idle, 'action', ms(2))
  until(10)
  assert.ok(host.receive(s, 1, slip, ms(10)))
  until(11)
  assert.ok(host.receive(s, 1, later, ms(11)))
  until(12)
  assert.ok(s.players[1].cooldown)
  assert.equal(controlsFor(s, 1).control, 'watch')
  assert.equal(host.receive(s, 1, { ...launch, response: .1 }, ms(12)), false)
  assert.ok(host.receive(s, 1, launch, ms(12)))
  until(13)
  assert.equal(s.players[1].miss, 2)
  assert.equal(s.players[1].strike, 1)
  assert.equal(s.players[1].huskGear, 1)
  assert.equal(s.players[1].cooldown, 22)
}

// The stick may return to center between two host updates.
{
  const { s, host, snapshot, step } = room('barkecho')
  const guest = createTiming()
  const start = guest.present(snapshot(), 1, idle, 0)
  assert.ok(host.receive(s, 1, { ...start, flick: true }, 0))
  step()
  assert.equal(s.players[1].line, -1)
  const out = guest.capture(1, right, undefined, ms(1))
  const back = guest.capture(1, idle, undefined, ms(1.2))
  const ride = guest.capture(1, idle, 'action', ms(1.3))
  for (const m of [ride, back, out]) assert.ok(host.receive(s, 1, m, ms(1.5)))
  step()
  assert.equal(s.players[1].line, 1)
  assert.equal(s.players[1].attempt, 1)
  assert.deepEqual(host.drain(s)[1], idle)
}

// Hold a side tube for 15 steps. The same Ride must board whether the
// release arrives a millisecond later or after the next host update.
for (let n = 1; n <= 8; n++) for (const x of [-1, 1]) {
  for (const mode of ['later', 'release', 'reverse', 'before']) {
    const { s, host, snapshot, until, step } = room('barkecho', n)
    const i = n - 1, p = s.players[i], guest = createTiming()
    const side = { x, z: 0 }, next = mode === 'reverse' ? { x: -x, z: 0 } : idle
    assert.ok(host.receive(s, i, guest.present(snapshot(), i, side, 0), 0))
    until(15)
    assert.equal(p.x, x * 2.5)
    assert.equal(p.line, x + 1)
    if (mode === 'before') assert.ok(host.receive(s, i, guest.capture(i, idle, undefined, 249), 249))
    const tap = guest.capture(i, mode === 'before' ? idle : side, 'action', 250)
    assert.ok(host.receive(s, i, tap, 250))
    if (mode === 'release' || mode === 'reverse') {
      assert.ok(host.receive(s, i, guest.capture(i, next, undefined, 251), 251))
    }
    step()
    if (mode === 'before') {
      assert.deepEqual([p.line, p.attempt, p.ride], [-1, 0, 0])
      continue
    }
    assert.deepEqual([p.line, p.attempt, p.ride], [x + 1, 1, 69], mode)
    if (mode === 'later') assert.ok(host.receive(s, i, guest.capture(i, next, undefined, 267), 267))
    assert.equal(host.receive(s, i, { ...tap, seq: tap.seq + 2 }, 268), false)
    step()
    assert.equal(p.held, next.x)
  }
}

// Sequence order, not arrival order, decides whether the flick preceded
// a center tap. Steering after the tap cannot change its selected tube.
for (const before of [true, false]) {
  const { s, host, snapshot, step } = room('barkecho')
  const guest = createTiming()
  assert.ok(host.receive(s, 1, guest.present(snapshot(), 1, idle, 0), 0))
  const events = before ? [right, idle, 'tap', right] : ['tap', right, idle]
  const packets = events.map((event, j) => event === 'tap' ?
    guest.capture(1, idle, 'action', j) : guest.capture(1, event, undefined, j))
  for (const packet of packets.reverse()) assert.ok(host.receive(s, 1, packet, 5))
  step()
  const p = s.players[1]
  assert.equal(p.attempt, Number(before))
  if (before) assert.equal(p.line, 1)
  assert.deepEqual(host.drain(s)[1], before ? right : idle)
}

// A pilot can Fill at the edge of reach or Hop while closing on a fold,
// then immediately move away or release. Compare against separate updates.
for (const id of ['nectar', 'fanfold']) {
  for (const when of ['before', 'batched', 'later']) {
    const { s, host, snapshot, step } = room(id)
    const guest = createTiming(), p = s.players[1], e = s.event
    const left = { x: -1, z: 0 }
    const [initial, next] = id === 'nectar' ? [idle, left] : [left, idle]
    if (id === 'nectar') {
      e.flowers = [{ x: 4.3, z: 0, value: 1, slot: 0 }]
      Object.assign(p, { x: 3.5, z: 0 })
    } else {
      Object.assign(e.rack, { x: 0, dir: 1, charge: 120 })
      Object.assign(p, { x: 2.25, apron: false, active: true })
      assert.ok(host.receive(s, 0, host.present(s, 0, right, 0), 0))
    }
    assert.ok(host.receive(s, 1, guest.present(snapshot(), 1, initial, 0), 0))
    if (when === 'before') assert.ok(host.receive(s, 1, guest.capture(1, next, undefined, 1), 1))
    const tap = guest.capture(1, when === 'before' ? next : initial, 'action', 2)
    const move = guest.capture(1, next, undefined, 3)
    // Deliver the two packets in reverse order in the same host update.
    if (when === 'batched') assert.ok(host.receive(s, 1, move, 3))
    assert.ok(host.receive(s, 1, tap, 4))
    step()
    if (id === 'nectar') assert.equal(p.bulb, when === 'before' ? 0 : 1)
    else if (when === 'before') assert.ok(p.arm && !p.jump)
    else assert.deepEqual([p.jump, p.arm], [1, 0])
    if (when === 'later') assert.ok(host.receive(s, 1, move, 17))
    const x = p.x
    step()
    assert.equal(p.x, id === 'nectar' ? x - .088 : x)
  }
}

// A shared attempt is spent by one action. Reject a delayed tap from the
// previous opportunity while keeping its *separate* release and new stick.
for (const id of ids.filter(id => !courses.includes(id))) {
  const { s, host, snapshot, step, until } = room(id)
  const i = 1, client = createTiming(), p = s.players[i]
  if (id === 'nectar') Object.assign(p, { x: s.event.flowers[0].x, z: s.event.flowers[0].z })
  const first = client.present(snapshot(), i, right, ms(21))
  assert.equal(first.wave, null)
  assert.equal(first.response, undefined)
  const frozen = structuredClone(p)
  if (id === 'draft') {
    const operator = client.present(snapshot(), 0, { x: 1, z: 1 }, ms(21))
    assert.equal(operator.x, 1)
    assert.equal(operator.z, 0)
    assert.equal(host.receive(s, 0, { ...operator, x: 0, z: 1 }, ms(42)), false)
    assert.ok(host.receive(s, 0, operator, ms(42)))
  }
  until(42)
  const prev = structuredClone(p)
  assert.equal(host.receive(s, i, { ...first, response: .2 }, ms(42)), false)
  assert.ok(host.receive(s, i, first, ms(42)))
  assert.deepEqual(p, prev)
  if (id === 'draft') assert.deepEqual(frozen, prev)
  step()
  if (id === 'barkecho') until(56)
  const now = s.event.tick
  const tap = client.capture(i, right, 'action', ms(now))
  if (!game(id).action) assert.equal(tap, undefined)
  else {
    assert.equal(tap.wave, 0)
    assert.ok(host.receive(s, i, tap, ms(now)))
    step()
    assert.equal(actionWave(s, i), 1, id)
    const old = client.capture(i, right, 'action', ms(now + 1))
    const released = client.capture(i, idle, undefined, ms(now + 2))
    assert.equal(host.receive(s, i, old, ms(now + 3)), false)
    assert.ok(host.receive(s, i, released, ms(now + 3)))
    assert.deepEqual(host.drain(s)[i], idle)
    // Force a fresh attempt with a held direction across the new wave.
    if (id === 'nectar') p.bulb = 0
    else if (id === 'fanfold') p.arm = p.cooldown = 0
    else p.ride = 0
    const held = client.present(snapshot(), i, right, ms(now + 4))
    assert.ok(held.seq > released.seq)
    assert.ok(host.receive(s, i, held, ms(now + 5)))
    assert.deepEqual(host.drain(s)[i], right)
    assert.equal(host.receive(s, i, { ...old, seq: held.seq + 1 }, ms(now + 6)), false)
  }
  const release = client.capture(i, idle, undefined, ms(now + 7))
  assert.ok(host.receive(s, i, release, ms(now + 8)))
  assert.deepEqual(host.drain(s)[i], idle)
  assert.equal(host.receive(s, i, first, ms(now + 9)), false)
}

for (const id of ids) {
  const { s, until } = room(id)
  until(840)
  assert.ok(!s.event.private, id)
  s.winners = []
  assert.ok(s.players.every(p => !p.score))
  const title = roundTitle(s, [], 0, false)
  if (familyFor(id) === 'runways') assert.equal(title, 'No finish')
  for (const result of [title, roundDetail(s), ...s.players.map((_, i) => pilotResult(s, i))]) {
    assert.ok(result.length)
    assert.doesNotMatch(result, /undefined|NaN|Infinity/)
  }
}
console.log('Orchard timing passed 12 games, 30/60/120 Hz prediction, 350 ms each way, tick 48/49, reordering, job axes and neutral releases.')
