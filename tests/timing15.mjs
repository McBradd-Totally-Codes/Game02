// node tests/timing15.mjs
// Deterministic 60 Hz simulations with per-seat clocks and injected delay.
// Browser and network transport checks run separately.
import assert from 'node:assert/strict'
import { games } from '../site/catalog.js'
import { createPractice, stepParty } from '../site/game.js'
import * as shipyard from '../site/challenges/shipyard.js'
import * as pursuit from '../site/challenges/pursuit.js'
import * as lifelines from '../site/challenges/lifelines.js'
import * as rimworks from '../site/challenges/rimworks.js'
import * as prospectors from '../site/challenges/prospectors.js'
import * as hollows from '../site/challenges/hollows.js'
import * as runways from '../site/challenges/runways.js'
import * as forage from '../site/challenges/forage.js'
import * as squalls from '../site/challenges/squalls.js'
import * as loomhouse from '../site/challenges/loomhouse.js'
import * as fairground from '../site/challenges/fairground.js'
import * as masque from '../site/challenges/masque.js'
import * as trials from '../site/challenges/trials.js'
import * as tremors from '../site/challenges/tremors.js'
import * as outposts from '../site/challenges/outposts.js'
import { createTiming, usesTiming } from '../site/challenges/timing.js'
import { createPrediction } from '../site/challenges/predict.js'

const idle = { x: 0, z: 0 }, right = { x: 1, z: 0 }, up = { x: 0, z: -1 }
const ms = ticks => ticks * 1000 / 60
function room(id, humans = 2) {
  const sim = [trials, tremors, outposts].find(f => f.games.some(g => g.id === id))
  const s = { id, humans, seed: 52, phase: 'play', remaining: 14, leg: 3,
    players: Array.from({ length: Math.max(humans, 4) }, () => ({})) }
  sim.setup(s)
  const clients = Array.from({ length: humans }, createTiming)
  const host = clients[0]
  let t = 0
  assert.equal(host.sync(s, 0), true)
  const draw = (i, stick = idle, at = ms(t)) => {
    const { private: hidden, ...event } = s.event
    const view = structuredClone({ ...s, event })
    const before = structuredClone(view)
    const packet = clients[i].present(view, i, stick, at)
    assert.deepEqual(view, before, 'presentation never writes to a snapshot')
    return packet
  }
  const move = (i, stick = idle, key, at = ms(t)) => clients[i].capture(i, stick, key, at)
  const accept = (i, packet, at = ms(t)) => host.receive(s, i, packet, at)
  function step() {
    const inputs = host.drain(s)
    s.remaining = 14 - ++t / 60
    sim.step(s, inputs, 1 / 60)
    return host.sync(s, ms(t))
  }
  function until(goal) {
    let synced
    while (typeof goal === 'function' ? !goal(s.event) : t < goal) {
      assert.ok(t < 840, 'missing cue before horn')
      synced = step()
    }
    return synced
  }
  return { s, host, clients, draw, move, accept, step, until, get t() { return t } }
}

const correct = e => e.bend === 0 ? 'action' : 'alt'
for (let n = 1; n <= 8; n++) {
  const r = room('whisker', n), { s, draw, move, accept, until } = r
  draw(0)
  assert.equal(move(0, idle, 'action'), undefined)
  assert.equal(until(e => e.phase === 'live'), true)
  const onset = r.t, key = correct(s.event)
  assert.equal(accept(0, move(0, idle, key)), false, 'no draw, no live reaction')
  const sent = []
  for (let i = 0; i < n; i++) {
    // Guest devices use an unrelated time origin and see the cue 350 ms late.
    const at = ms(onset) + (i ? 350 : 0) + 80000 * i
    draw(i, idle, at)
    draw(i, idle, at + 80)
    const response = i === 0 ? 410 : i % 2 ? 270 : 278
    const m = move(i, idle, key, at + response)
    assert.equal(Math.round(m.response * 1000), response)
    sent.push({ i, m, at: ms(onset) + response + (i ? 700 : 0) })
  }
  for (const { i, m, at } of sent.sort((a, b) => a.at - b.at)) {
    until(Math.floor(at * .06))
    assert.ok(accept(i, structuredClone(m), at))
    assert.equal(accept(i, m, at), false)
  }
  until(onset + 137)
  assert.ok(s.players.slice(0, n).every(p => p.claim === -2 && !p.score))
  until(onset + 138)
  assert.equal(s.event.phase, 'reveal')
  assert.equal(s.players[0].tick, 24)
  if (n >= 2) assert.deepEqual(s.players.slice(0, 2).map(p => p.score), [0, 5])
  if (n >= 4) assert.deepEqual(s.players.slice(2, 4).map(p => p.score), [5, 5])
}

{
  const r = room('whisker'), { s, draw, move, accept, until, step } = r
  until(299)
  draw(0)
  until(300)
  assert.equal(move(0, idle, 'action'), undefined, 'late warm-up')
  draw(0)
  draw(1)
  until(e => e.phase === 'live')
  const onset = r.t
  const first = move(0, idle, 'action'), second = move(0, idle, 'alt')
  assert.ok(accept(0, second) && accept(0, first))
  assert.ok(accept(1, move(1, idle, 'action')))
  step()
  assert.ok(s.players[0].warning && !s.players[0].locked)
  step()
  assert.ok(s.players[0].locked && !s.players[1].locked)
  draw(1)
  const m = move(1, idle, correct(s.event), ms(r.t + 89))
  until(onset + 137)
  assert.ok(accept(1, m))
  step()
  assert.equal(s.players[1].score, 5, 'drain on settlement step')
  assert.equal(accept(1, { ...m, seq: 11 }), false)
}

{
  const r = room('spritz'), { s, clients, draw, move, accept, until } = r
  let previous
  for (let wave = 0; wave < 5; wave++) {
    assert.equal(until(e => e.wave === wave && e.phase === 'live'), true)
    const onset = r.t, target = trials.spouts[s.event.crack]
    if (previous) assert.equal(accept(1, previous), false)
    const flights = []
    for (let i = 0; i < 2; i++) {
      const lag = i * 350, at = ms(onset) + lag
      draw(i, idle, at)
      move(i, up, undefined, at + 1)
      move(i, target, undefined, at + 2)
      const wait = i === wave % 2 ? 500 : 600
      const shot = move(i, target, 'action', at + wait)
      assert.equal(shot.history.length, 2)
      assert.deepEqual(clients[i].aim(i, at + wait), trials.replayAim(shot.history, shot.response))
      flights.push({ i, shot, received: at + wait + lag })
      previous = shot
    }
    for (const { i, shot, received } of flights) {
      until(Math.floor(received * .06))
      for (const history of [undefined, [[0, NaN, 0]], [[1, 0, 0], [1, 1, 0]], [[90, 0, 0]]]) {
        assert.equal(accept(i, { ...shot, history }, received), false)
      }
      assert.ok(accept(i, shot, received))
    }
    until(onset + 144)
    assert.equal(s.event.phase, 'reveal')
    draw(0)
    assert.equal(move(0, target, 'action'), undefined)
  }
  assert.deepEqual(s.players.slice(0, 2).map(p => p.score), [3, 2])
}

{
  const r = room('vane', 4), { draw, move, until, s, accept, step } = r
  until(1)
  for (let i = 0; i < 3; i++) draw(i, right)
  draw(3, right, ms(22))
  assert.equal(move(0, { x: .85, z: 0 }), undefined)
  until(10)
  assert.ok(s.players.every(p => p.fin === -1))
  const release = move(1), fresh = move(1, right), flick = move(1)
  assert.ok(accept(1, flick) && accept(1, fresh) && accept(1, release))
  assert.ok(accept(2, move(2, up)))
  step()
  assert.deepEqual(s.players.map(p => p.fin), [-1, 1, 0, -1])
  until(145)
  assert.equal(s.event.phase, 'transit')
  draw(2, up)
  assert.equal(move(2, right), undefined)
  // 350 ms to the guest, 143 elapsed ticks, 350 ms to the host.
  const revision = move(3, up, undefined, ms(165))
  until(186)
  assert.ok(accept(3, revision))
  step()
  assert.equal(s.players[3].fin, 0)
  assert.equal(accept(3, { ...revision, seq: 0 }), false)
}

// Each human's delayed edge list must produce the identical per-pilot result
// as the zero-delay reference, including tick zero and the last allowed tick.
for (const id of ['gondola', 'vapor', 'caliper', 'inlay']) {
  const r = room(id, 4), { s, move, draw, accept, until } = r
  const events = []
  for (const [i, lag] of [0, 21, 24, 2].entries()) {
    const tap = ['gondola', 'caliper'].includes(id) ? 'action' : undefined
    const first = draw(i, right, ms(lag))
    const send = (tick, m) => events.push({ i, m, tick: tick + 2 * lag })
    send(0, first)
    send(4, move(i, idle, undefined, ms(lag + 4)))
    send(6, move(i, right, tap, ms(lag + 6)))
    send(11, move(i, idle, undefined, ms(lag + 11)))
    send(791, move(i, right, tap, ms(lag + 791)))
    assert.equal(move(i, idle, undefined, ms(lag + 792)), undefined)
  }
  for (const { i, tick, m } of events.sort((l, r) => l.tick - r.tick)) {
    until(tick)
    assert.ok(accept(i, m))
    assert.equal(accept(i, m), false)
  }
  until(840)
  for (const p of s.players.slice(1)) assert.deepEqual(p, s.players[0], id)
  if (id === 'caliper') assert.equal(s.players[0].dish, 2)
}

// A tab hidden for the first second opens on the moving course as it is
// now. The visible snapshot is already 60 steps into the round. Start the
// host and two guests there, including a full 48 ticks of network delay.
for (const id of ['gondola', 'vapor', 'caliper', 'inlay']) {
  const { s, clients, until, accept } = room(id, 4)
  until(60)
  const expected = [], messages = []
  for (const [i, lag] of [0, 21, 24].entries()) {
    const client = clients[i], preview = createPrediction(client)
    const at = t => ms(t + lag) + i * 50000
    const initial = preview.view(s, [i], at(60))
    const send = (t, m) => {
      assert.ok(m)
      assert.equal(Math.floor(m.response * 60 + 1e-8), t, id + ' first visible course tick')
      preview.record(i, m)
      messages.push({ i, m, receipt: t + 2 * lag })
    }
    send(60, client.present(s, i, right, at(60)))
    assert.equal(initial.event.time, 1)
    assert.deepEqual(initial.players[i], s.players[i])
    const tap = id === 'gondola' || id === 'caliper' ? 'action' : undefined
    send(72, client.capture(i, idle, tap, at(72)))
    send(90, client.capture(i, right, undefined, at(90)))
    send(120, client.capture(i, idle, undefined, at(120)))
    assert.equal(client.present(structuredClone(s), i, idle, at(121)), undefined)
    send(791, client.capture(i, right, tap, at(791)))
    assert.equal(client.capture(i, idle, undefined, at(792)), undefined)
    expected[i] = preview.view(s, [i], at(792)).players[i]
  }
  for (const { i, m, receipt } of messages.sort((a,b) => a.receipt - b.receipt)) {
    until(receipt)
    assert.ok(accept(i, m), id + ' movement rejected after refocus')
  }
  assert.equal(clients[3].present(s, 3, right, ms(839)), undefined)
  assert.equal(clients[3].elapsed(3, ms(839)), null)
  until(840)
  expected.forEach((pilot, i) => {
    for (const key of ['x', 'y', 'z', 'tray', 'fallen', 'caught', 'trace', 'dishes', 'dish', 'preview']) {
      assert.deepEqual(pilot[key], s.players[i][key], id + ' prediction mismatch on ' + key)
    }
    if (id === 'inlay' || id === 'caliper') {
      assert.ok(pilot.preview > 0)
      assert.equal(s.players[i].score, pilot.preview)
    }
  })
}

for (const id of ['tiller', 'knuckle', 'warren', 'faultline', 'gimbal']) {
  const { s, host, draw, accept, move } = room(id)
  const early = draw(1, right)
  const release = move(1), steering = move(1, right)
  const before = structuredClone(s)
  assert.ok(accept(1, steering) && accept(1, early))
  assert.deepEqual(host.drain(s)[1], right)
  assert.equal(accept(1, release), false)
  const stale = move(1)
  for (const invalid of [{ wave: -1 }, { turn: '' }, { roundId: '' }, { decision: '4/' + id },
    { seq: 1.5 }, { x: NaN }, { z: Infinity }, { x: 1, z: 1 }, { alt: true }]) {
    assert.equal(accept(1, { ...stale, ...invalid }), false)
  }
  assert.deepEqual(host.drain(s)[1], right)
  assert.ok(accept(1, stale))
  assert.deepEqual(host.drain(s)[1], idle)
  assert.deepEqual(s, before, 'input lane must be private')
  if (id === 'knuckle' || id === 'tiller') {
    const tap = move(1, right, 'action')
    assert.ok(accept(1, tap))
    if (id === 'knuckle') s.players[1].hop++
    else s.event.teams[s.players[1].crew].wave++
    assert.deepEqual(host.drain(s)[1], idle)
    assert.equal(accept(1, { ...tap, seq: 20 }), false)
    assert.ok(accept(1, draw(1, right)), 'resync held input')
    assert.deepEqual(host.drain(s)[1], right)
  }
  const pending = move(1, up)
  assert.ok(accept(1, pending))
  host.reset()
  assert.equal(host.sync(s), true)
  assert.equal(accept(1, pending), false)
  assert.deepEqual(host.drain(s)[1], idle)
}

{
  const { s, draw, move, accept, until } = room('whisker')
  until(e => e.phase === 'live')
  const onset = ms(s.event.time * 60)
  draw(1)
  const m = move(1, idle, 'action', onset + 300)
  for (const bad of [{ token: 'old' }, { response: NaN }, { response: Infinity },
    { response: -.1 }, { response: 1.5 }, { observedPhase: 'warmup' }, { alt: true }]) {
    assert.equal(accept(1, { ...m, ...bad }, onset + 400), false)
  }
  assert.equal(accept(1, m, onset + 280), false)
  assert.equal(accept(1, m, onset + 1120), false)
  assert.equal(accept(1, m, onset + 1100), true)
}

// A guest may press near the end of their own visible interval, after a
// transit snapshot has arrived. A new device cannot start a clock there.
for (const hz of [30, 60, 120]) {
  const r = room('whisker'), { s, draw, move, accept, until, clients } = r
  until(e => e.phase === 'live')
  const start = r.t, onset = ms(start)
  const visible = onset + Math.ceil(350 * hz / 1000) * 1000 / hz
  draw(1, idle, visible)
  until(start + 90)
  draw(1, idle, visible + 1300)
  draw(0)
  assert.equal(clients[0].elapsed(0), null)
  assert.equal(move(0, idle, 'action'), undefined)
  assert.equal(clients[1].elapsed(1, visible + 1400), 1.4)
  const m = move(1, idle, correct(s.event), visible + 1490)
  assert.equal(m.observedPhase, 'transit')
  const received = visible + 1490 + 350
  until(Math.floor(received * .06))
  assert.ok(accept(1, m, received))
  until(start + 138)
  assert.equal(s.players[1].tick, 89)
  assert.equal(s.players[1].score, 5)
}

{
  // A shared keyboard uses both local seats on a single timing instance.
  const { s, host, clients, draw, move, accept, until } = room('whisker')
  clients[1] = host
  until(e => e.phase === 'live')
  const onset = s.event.time * 1000
  draw(0)
  draw(1)
  const curl = move(0, idle, 'action', onset + 210)
  const fan = move(1, idle, 'alt', onset + 210)
  assert.equal(curl.seq, fan.seq)
  assert.ok(accept(0, curl, onset + 210) && accept(1, fan, onset + 210))
  until(e => e.phase === 'reveal')
  assert.deepEqual(s.players.slice(0, 2).map(p => p.choice), [0, 1])
  assert.equal(s.players[s.event.bend].score, 5)
}

{
  const { s, host, draw, move, accept, until, step } = room('caliper')
  const initial = draw(1, right)
  const release = move(1, idle, undefined, ms(4))
  const steer = move(1, up, undefined, ms(8))
  until(10)
  assert.ok(accept(1, steer))
  step()
  assert.equal(accept(1, { ...release, response: 9 / 60 }), false, 'reversed timestamps')
  assert.ok(accept(1, release))
  assert.equal(accept(1, { ...release, seq: 4 }), false, 'rewritten release')
  step()
  assert.ok(accept(1, initial))
  step()
  assert.equal(s.players[1].up, 1, 'older release cannot override the newer deflection')
  const oldId = s.event.roundId
  s.leg++
  assert.ok(host.sync(s, ms(12)))
  assert.notEqual(s.event.roundId, oldId)
  assert.equal(accept(1, { ...steer, decision: s.leg + '/' + s.id }), false)
  assert.deepEqual(host.drain(s)[1], { edges: [] })
}

{
  const { s, draw, move, accept, step, until } = room('tiller')
  draw(1)
  const pump = move(1, right, 'action'), release = move(1)
  until(42)
  assert.equal(s.players[1].pump, -84)
  assert.ok(accept(1, release) && accept(1, pump))
  step()
  assert.equal(s.players[1].pump, 43)
  assert.equal(s.players[1].lean, 1)
  step()
  assert.equal(s.players[1].lean, 0)
}

// The pilot still sees the old stroke at 350 ms each way. Its Pump has
// expired on the host, but leaning and letting go must remain continuous.
{
  const { s, draw, move, accept, step, until } = room('tiller')
  until(48)
  draw(1, idle, ms(69))
  const lean = move(1, right, undefined, ms(69))
  const pump = move(1, right, 'action', ms(70))
  const release = move(1, idle, undefined, ms(71))
  until(90)
  assert.equal(s.event.teams[0].wave, 1)
  assert.equal(accept(1, { ...lean, action: true }), false)
  assert.ok(accept(1, lean))
  step()
  assert.equal(s.players[1].lean, 1)
  assert.equal(accept(1, pump), false)
  step()
  assert.ok(accept(1, release))
  step()
  assert.equal(s.players[1].lean, 0)
  assert.equal(s.players[1].pump, -84)
  assert.equal(accept(1, lean), false)
}

for (const id of ['knuckle', 'faultline', 'gimbal']) {
  const { s, host, draw, move, accept } = room(id)
  const deflect = draw(1, right), release = move(1)
  assert.ok(accept(1, deflect))
  assert.deepEqual(host.drain(s)[1], right)
  if (id === 'knuckle') s.players[1].hop++
  else s.event.wave++
  assert.ok(accept(1, release))
  assert.deepEqual(host.drain(s)[1], idle)
  assert.equal(accept(1, deflect), false)
}

{
  const { s, draw, accept, move, step, until } = room('knuckle')
  draw(1)
  until(71)
  assert.ok(accept(1, move(1, idle, 'action')))
  step()
  assert.equal(s.players[1].hop, 1)
  assert.equal(s.players[1].planted, false)
  draw(1)
  assert.ok(accept(1, move(1, idle, 'action')))
  step()
  assert.equal(s.players[1].planted, true)
}

{
  const { host, s, draw, accept, until } = room('vapor')
  const m = draw(1, { x: 1, z: 1 })
  assert.ok(Math.hypot(m.x, m.z) <= 1)
  const late = draw(0, right)
  assert.equal(accept(2, m), false, 'no input lane for a bot')
  assert.ok(accept(1, { ...m, seat: 0, score: 99, edges: [late] }))
  const [first, second] = host.drain(s)
  assert.deepEqual(first.edges, [])
  assert.equal(second.edges.length, 1)
  for (const key of ['seat', 'score', 'edges']) assert.equal(key in second.edges[0], false)
  until(49)
  assert.equal(accept(0, late), false, 'no changes beyond 48 replay steps')
}

// Exercise the release registry and the ready → play → final transitions.
// All pre-existing games keep their inputs and unmodified event state.
const timing = createTiming()
const timedIds = new Set([trials, tremors, outposts, shipyard, pursuit, lifelines, rimworks, prospectors, hollows, runways, forage, squalls, loomhouse, fairground, masque]
  .flatMap(f => f.games.map(g => g.id)))
for (const { id } of games) {
  const s = createPractice(id, 2)
  assert.equal(usesTiming({ id, phase: 'board' }), false)
  assert.equal(timing.sync(s, 0), false)
  stepParty(s, [], 3)
  assert.equal(s.phase, 'play')
  const timed = timedIds.has(id)
  assert.equal(timing.sync(s, 0), timed, id)
  if (!timed) {
    assert.equal(s.event?.roundId, undefined)
    assert.equal(timing.drain(s), null)
    continue
  }
  for (let t = 0; t < 840; t++) {
    for (const i of [0, 1]) {
      const m = timing.present(s, i, idle, ms(t))
      if (m) assert.ok(timing.receive(s, i, m, ms(t)))
    }
    stepParty(s, timing.drain(s), 1 / 60)
    timing.sync(s, ms(t + 1))
  }
  assert.equal(s.phase, 'final')
  assert.equal(timing.drain(s), null)
  assert.equal(timing.capture(0, right), undefined)
}
console.log('Weather timing passed 12 simulations and checked the full timing registry, 1–8 humans, 350 ms each way and 48-tick transit.')
