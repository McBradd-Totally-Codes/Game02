// node tests/timing18.mjs
// Fixed-step simulations with injected network jitter and independent presentation clocks.
import assert from 'node:assert/strict'
import { privateRuns, pulses, replayPrivate } from '../site/challenges/motion.js'
import { random } from '../site/random.js'
import { createTiming, usesTiming } from '../site/challenges/timing.js'
import { createPrediction, usesPrediction } from '../site/challenges/predict.js'
import { actionWave, hasJobs, familyFor, setupChallenge, stepChallenge } from '../site/challenges/index.js'
import * as rim from '../site/challenges/rimworks.js'
import * as hollow from '../site/challenges/hollows.js'
import * as prospectors from '../site/challenges/prospectors.js'

const { replayProspect } = prospectors
const modules = ['rimworks', 'prospectors', 'hollows']
const games = [rim, prospectors, hollow].flatMap(m => m.games)
assert.equal(games.length, 12)
const idle = { x: 0, z: 0 }, left = { x: -1, z: 0 }, right = { x: 1, z: 0 }
const up = { x: 0, z: -1 }, down = { x: 0, z: 1 }
const dirs = [up, right, down, left]
const ms = t => t * 1000 / 60
const ticks = seconds => Math.floor(seconds * 60 + 1e-8)
function room(id, n = 2, total = Math.max(4, n)) {
  const s = { phase: 'play', leg: 2, id, seed: 52, humans: n, remaining: 14,
    players: Array.from({ length: total }, () => ({})) }
  setupChallenge(s, random)
  const host = createTiming()
  assert.ok(usesTiming(s) && host.sync(s, 0), id)
  assert.equal(usesPrediction(id), !!pulses[id] || privateRuns.has(id))
  const snapshot = () => {
    const { private: hidden, ...event } = s.event
    return structuredClone({ ...s, event })
  }
  const step = () => {
    const tick = s.event.tick + 1
    s.remaining = 14 - tick / 60
    stepChallenge(s, host.drain(s), 1 / 60, random)
    assert.equal(s.event.tick, tick)
    host.sync(s, ms(tick))
  }
  function until(n) { while (s.event.tick < n) step() }
  return { s, host, snapshot, step, until }
}

// Correct a nested state at the last possible instant. The tap uses its
// original axes even when a later neutral edge crossed the wire first.
for (const lag of [0, 48, 49]) {
  const e = { tick: 0, private: {} }, p = { ball: { x: 0 }, held: 0 }
  for (e.tick = 1; e.tick <= 840; e.tick++) {
    const edges = []
    if (e.tick === 2) edges.push({ seq: 3, response: 1 / 60, ...idle })
    if (e.tick === 2 + lag) edges.push({ seq: 2, response: 1 / 60, ...right, action: true })
    if (e.tick === 1) edges.push({ seq: 1, response: 0, ...left })
    replayPrivate('pumice', e, p, 0, { edges }, (id, event, player, input, t) => {
      player.ball.x += input.x
      player.held = input.x
      if (input.action) player.tapped = [input.x, t]
    })
    assert.ok(e.private.history[0].frames.size <= 48)
  }
  assert.equal(p.ball.x, lag === 49 ? -1 : 0)
  assert.deepEqual(p.tapped, lag === 49 ? undefined : [1, 2])
  assert.equal(p.held, 0)
  assert.equal(e.private.history[0].frames.size, 0)
}

// A late first draw must show the same pose that it timestamps, including
// replacement snapshots. A first draw after closure cannot reopen the cue.
for (const game of games) {
  const { id, horizontal } = game
  assert.ok(modules.includes(familyFor(id)))
  assert.equal(hasJobs(id), id === 'bellows')
  const { s, host, until, step, snapshot } = room(id)
  const client = createTiming(), preview = createPrediction(client)
  const pulse = pulses[id], motion = privateRuns.has(id)
  const close = pulse || (id === 'prismpress' ? 774 : 792)
  const key = game.control === 'steer' ? undefined : 'action'
  until(70)
  const state = snapshot(), copy = structuredClone(state)
  const local = preview.view(state, [1], ms(91))
  const initial = client.present(state, 1, idle, ms(91))
  if (initial) preview.record(1, initial)
  assert.deepEqual(state, copy)
  assert.equal(actionWave(s, 1) ?? 0, 0)
  if (!pulse && !motion) {
    assert.equal(usesPrediction(id), false)
    assert.equal(initial.wave, null)
    assert.equal(client.capture(1, right, 'action', 2000), undefined)
    const move = client.capture(1, { x: 1, z: 1 }, undefined, ms(92))
    assert.equal(move.response, undefined)
    assert.equal(move.z === 0, !!horizontal)
    assert.equal(host.receive(s, 1, { ...move, response: 0 }, ms(113)), false)
    assert.ok(host.receive(s, 1, move, ms(113)))
    assert.deepEqual(host.drain(s)[1], { x: move.x, z: move.z })
    assert.ok(host.receive(s, 1, client.capture(1, idle, undefined, ms(93)), ms(114)))
    assert.deepEqual(host.drain(s)[1], idle)
    continue
  }
  assert.equal(ticks(pulse ? local.event.age : local.event.time), 70, id)
  assert.equal(ticks(client.elapsed(1, ms(91))), 70)
  client.present(snapshot(), 1, idle, ms(97))
  assert.equal(ticks(client.elapsed(1, ms(97))), 76)
  if (pulse) {
    assert.equal(initial, undefined)
    if (id !== 'facet') assert.equal(client.capture(1, idle, key, ms(98)), undefined)
    assert.equal(client.capture(1, left, undefined, ms(99)), undefined)
  }
  const first = createTiming()
  until(close)
  first.present(snapshot(), 1, idle, ms(close + 21))
  assert.equal(first.capture(1, right, key, ms(close + 21)), undefined)
  client.present(snapshot(), 1, idle, ms(close + 20))
  // The live snapshot clock remains continuous even on a delayed draw.
  const m = client.capture(1, right, key, ms(close + 20))
  assert.ok(m, id)
  assert.equal(ticks(m.response), close - 1)
  assert.equal(client.capture(1, left, key, ms(close + 21)), undefined)
  preview.record(1, m)
  if (id === 'prismpress') {
    const pending = preview.view(snapshot(), [1], ms(close + 20))
    assert.equal(pending.players[1].locked, true)
    assert.equal(pending.players[1].seal, -1)
    assert.equal(s.players[1].locked, false)
  }
  if (pulse) {
    const predicted = preview.view(snapshot(), [1], ms(close + 22))
    assert.equal(predicted.players[1].lockTick, close - 1)
    assert.equal(predicted.players[1].aim, replayProspect(id, state.event, m.history, close - 1))
    assert.equal(s.players[1].locked ?? false, false)
  }
  const due = close - 1 + 48
  until(due)
  const invalid = [{ roundId: 'old' }, { token: 'old' }, { decision: 'old' }, { wave: 1 },
    { turn: 'old' }, { observedPhase: 'cold' }, { alt: true }, { response: NaN }, { response: close / 60 },
    { seq: -1 }, { x: 2 }, { z: Infinity }, { x: NaN }]
  if (pulse) invalid.push({ history: [] }, { history: [[close - 1, -1, 0]] },
    { history: [null, [close - 1, 1, 0]] }, { history: [[0, 0, 2], [close - 1, 1, 0]] })
  for (const patch of invalid) assert.equal(host.receive(s, 1, { ...m, ...patch }, ms(due)), false, id)
  assert.equal(host.receive(s, 2, m, ms(due)), false)
  assert.equal(host.receive(s, 1, m, ms(due + 1)), false)
  assert.ok(host.receive(s, 1, m, ms(due)), id)
  assert.equal(host.receive(s, 1, m, ms(due)), false)
  if (pulse || id === 'prismpress') assert.equal(host.receive(s, 1, { ...m, seq: m.seq + 1 }, ms(due)), false)
  step()
  if (pulse) assert.equal(s.event.phase, 'reveal')
  if (id === 'prismpress') assert.equal(s.players[1].seal, 774)
  until(840)
}

// Both players draw and submit from the same clock and prediction object.
// The shared screen may confirm submission but never disclose a stone.
for (const id of ['scarline', 'geode', 'facet', 'tessera']) {
  const { s, host, snapshot, until } = room(id)
  const preview = createPrediction(host), seats = [0, 1]
  const viewed = snapshot()
  preview.view(viewed, seats, 0)
  for (const i of seats) {
    const send = (packet, t) => {
      if (!packet) return
      preview.record(i, packet)
      assert.ok(host.receive(s, i, packet, ms(t)))
    }
    send(host.present(viewed, i, idle, 0), 0)
    send(host.capture(i, i ? left : right, undefined, ms(1)), 1)
  }
  until(36)
  for (const i of seats) {
    const m = host.capture(i, i ? left : right, 'action', ms(36))
    preview.record(i, m)
    assert.ok(host.receive(s, i, m, ms(36)))
    const release = host.capture(i, idle, undefined, ms(36))
    if (release) {
      preview.record(i, release)
      assert.ok(host.receive(s, i, release, ms(36)))
    }
  }
  until(37)
  const state = snapshot()
  const predicted = preview.view(state, seats, ms(37))
  if (id === 'tessera') {
    assert.deepEqual(predicted.players, s.players)
    assert.notEqual(s.players[0].lastArm, s.players[1].lastArm)
  } else {
    for (const i of seats) {
      assert.equal(predicted.players[i].locked, true)
      assert.equal(!!state.players[i].locked, false)
      if (id === 'geode') assert.equal(predicted.players[i].aim, null)
      else assert.equal(predicted.players[i].aim, s.event.private.lanes[i].lock.aim)
    }
    until(210)
    if (!s.event.decided) {
      const next = preview.view(snapshot(), seats, ms(210))
      assert.ok(next.players.every(p => !p.locked))
      assert.equal(next.event.age, 0)
    }
  }
}

// A normal first draw can use the spare six ticks. With a longer pause,
// timestamp the displayed pass in progress. Never restart on a second draw.
for (const id of Object.keys(pulses)) for (const t of [6, 7, 123]) {
  const { until, snapshot, host, s } = room(id)
  const client = createTiming(), preview = createPrediction(client)
  until(t)
  const live = snapshot(), at = ms(t + 21)
  const viewed = preview.view(live, [1], at)
  assert.equal(ticks(viewed.event.age), t > 6 ? t : 0)
  client.present(live, 1, right, at)
  client.present(snapshot(), 1, right, at + ms(2))
  const tap = client.capture(1, right, 'action', at + ms(3))
  assert.equal(ticks(tap.response), ticks(viewed.event.age) + 3)
  until(t + 45)
  assert.ok(host.receive(s, 1, tap, ms(t + 45)))
}

// The divider and the crust are shared. Input takes effect exactly when
// received, including neutral releases, with no rollback or local simulation.
for (const id of ['bellows', 'drumfoot']) for (let n = 1; n <= 8; n++) {
  const { s, host, snapshot, step } = room(id, n)
  const direct = structuredClone(s), clients = Array.from({ length: n }, createTiming)
  const held = Array(n).fill(idle), opening = snapshot()
  for (let t = 0; t < 840; t++) {
    for (const [i, c] of clients.entries()) {
      const delay = i ? 21 : 0, age = t - 2 * delay
      if (age < 0 || age % 12) continue
      const sample = id === 'bellows' ? [left, idle, right][age / 12 % 3] :
        [up, idle, down, right, left, idle][age / 12 % 6]
      const now = ms(t - delay) + i * 81000
      const packet = age ? c.capture(i, sample, undefined, now) : c.present(opening, i, sample, now)
      assert.equal(packet.wave, null)
      assert.equal(packet.response, undefined)
      assert.ok(host.receive(s, i, packet, ms(t)))
      held[i] = sample
    }
    step()
    stepChallenge(direct, held, 1 / 60, random)
    if (t % 12 === 0 || t === 839) {
      assert.deepEqual(s.players, direct.players)
      assert.equal(s.event.divider, direct.event.divider)
    }
  }
}

function commands(id, e, p, t, mode) {
  if (mode === 1 || t < 3 || t >= 792) return []
  const wrong = mode === 2, spam = mode === 3
  const tap = dir => [[dir, 'action'], [idle]]
  if (spam && t % 7 === 0) return tap(dirs[t % 4])
  if (id === 'corkscrew' && t % 21 === 0) return [[p.lift ? dirs[(p.next + Number(wrong)) % 4] : idle]]
  if (id === 'pumice' && p.ready) return tap((p.side < 0) !== wrong ? left : right)
  if (id === 'prismpress' && t === (wrong ? 89 : 64)) return tap(idle)
  if (id === 'sipper' && t % (wrong ? 81 : 104) === 5) return tap(left)
  if (id === 'tessera' && t % 41 === 0 && !p.finish) {
    const c = e.carvings[p.fitted]
    const arm = c.arms.findIndex(a => hollow.fits(c, a))
    return tap([right, down, left, up][(arm + Number(wrong)) % 4])
  }
  if (id === 'capstan' && t % 9 === 0) {
    const turn = Math.round(p.turn * 2 / Math.PI) + 20
    return [[[down, left, up, right][(turn + 2 * wrong) % 4]]]
  }
  if (id === 'dimple' && t % 12 === 0 && !p.finish) {
    const j = p.balls.findIndex(b => b.seat < 0)
    if (j < 0) return [[idle]]
    const b = p.balls[j], h = rim.dimpleFace(p.face).holes[j]
    const axis = (d, v) => Math.abs(d) < .34 && Math.abs(v) < 1.2 ? 0 : Math.sign(d - .15 * v)
    return [[wrong ? left : { x: axis(h.x - b.x, b.vx), z: axis(h.z - b.z, b.vz) }]]
  }
  return []
}

// First collect a deterministic plan on a zero-delay simulation, then
// replay identical inputs with independent clocks and reversed edge order.
function trace(id, n, total, hz, delay, plan = null) {
  const { s, host, snapshot, step } = room(id, n, total)
  const shared = n === 2 && !delay
  const clients = Array.from({ length: n }, (_, i) => !i || shared ? host : createTiming())
  const views = clients.map(c => createPrediction(c)), ring = [], pending = [], starts = []
  const commandsBySeat = plan ?? clients.map(() => new Map())
  const previous = [], predicted = [], verdicts = []
  const pulse = pulses[id], live = pulse || 792
  for (let frame = 0; frame < 1680; frame++) {
    const t = frame / 2
    if (t % 6 === 0) ring[(t / 6) % 6] = snapshot()
    for (const [i, client] of clients.entries()) {
      const lag = i ? delay : 0, now = ms(t) + (shared ? 0 : 52000 * i)
      if (t < lag) continue
      const state = ring[Math.floor((t - lag) / 6) % 6]
      const e = state.event, wave = e.wave, local = views[i]
      const send = m => {
        if (!m) return
        local.record(i, m)
        const jitter = lag && m.action ? 4 : 0
        pending.push({ due: t + lag + jitter, m, i })
        previous[i] = m
      }
      if (frame % (120 / hz) === 0) {
        const view = local.view(state, [i], now)
        if (starts[i]?.wave !== wave) {
          starts[i] = { wave, at: t }
          if (pulse) {
            assert.equal(view.event.age, 0)
            assert.equal(!!view.players[i].locked, false)
            if (previous[i]) assert.equal(host.receive(s, i, previous[i], ms(t)), false)
          }
        }
        send(client.present(state, i, idle, now))
        if (!pulse && view.event.tick === 792) predicted[i] = structuredClone(view.players[i])
      }
      if (frame % 2 || !starts[i]) continue
      const age = t - starts[i].at
      if (age >= live || e.phase === 'reveal') continue
      const k = wave * 840 + age
      if (!plan) {
        let list
        if (pulse) {
          const stick = id === 'geode' ? [left, up, right][i % 3] : i % 2 ? left : right
          list = age === 5 ? [[stick]] : age === 35 ? [[idle]] :
            age === (i === 0 ? 143 : 51 + i) ? [[idle, 'action'], [right, 'action']] : []
        } else list = commands(id, s.event, s.players[i], age, i % 4)
        if (list.length) commandsBySeat[i].set(k, list)
      }
      for (const [stick, key] of commandsBySeat[i].get(k) ?? []) send(client.capture(i, stick, key, now))
    }
    if (frame % 2) continue
    for (let j = pending.length - 1; j >= 0; j--) {
      const { due, i, m } = pending[j]
      if (due !== t) continue
      pending.splice(j, 1)
      assert.ok(host.receive(s, i, m, ms(t)), [id, i, t, m.response, m.seq].join('/'))
      assert.equal(host.receive(s, i, m, ms(t)), false)
    }
    step()
    if (pulse && s.event.tick === s.event.trailTick) verdicts.push(structuredClone(s.event.trail))
    if (!pulse && t === 838) for (const [i, p] of s.players.slice(0, n).entries()) {
      if (id === 'prismpress' && p.seal >= 0) {
        assert.equal(predicted[i].locked, true)
        predicted[i].locked = p.locked
      }
      assert.deepEqual(predicted[i], p, [id, i, hz, delay].join('/'))
    }
  }
  assert.equal(pending.length, 0)
  return { plan: commandsBySeat, result: { verdicts, pilots: s.players } }
}

const courses = games.map(g => g.id).filter(id => privateRuns.has(id))
assert.equal(courses.length, 7)
for (const id of [...courses, ...Object.keys(pulses)]) {
  for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 5.5, 7.5]) {
    const count = Math.floor(n), total = Math.max(4, Math.ceil(n))
    const base = trace(id, count, total, 60, 0)
    for (const hz of n === 8 || n === 2 ? [30, 60, 120] : [60]) {
      const replay = trace(id, count, total, hz, 21, base.plan)
      assert.deepEqual(replay.result, base.result, [id, count, total, hz].join('/'))
    }
    if (n === 8 && privateRuns.has(id)) {
      const scores = base.result.pilots.map(p => p.score)
      assert.ok(scores[0] > 0, id + ' deliberate')
      assert.equal(scores[1], 0, id + ' idle')
      console.log(id, scores.join(','))
    }
  }
}


console.log('Crater clocks passed 12 games, 1–8 seats, Wingmates fill, 30/60/120 Hz, 350 ms each way, reverse order, late draws and tick 48/49.')
