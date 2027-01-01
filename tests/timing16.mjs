// node tests/timing16.mjs
// Deterministic host steps and independent presentation clocks. No browser or transport.
import assert from 'node:assert/strict'
import { random } from '../site/random.js'
import { createPractice, replayPractice, stepParty } from '../site/game.js'
import * as shipyard from '../site/challenges/shipyard.js'
import * as pursuit from '../site/challenges/pursuit.js'
import * as lifelines from '../site/challenges/lifelines.js'
import { createTiming, usesTiming } from '../site/challenges/timing.js'
import { createPrediction, usesPrediction } from '../site/challenges/predict.js'

const idle = { x: 0, z: 0 }, right = { x: 1, z: 0 }, diagonal = { x: 1, z: 1 }
const ms = t => t * 1000 / 60
const tick = seconds => Math.floor(seconds * 60 + 1e-8)
const counts = [1, 2, 3, 4, 5, 6, 7, 8, 5, 7].map((n, i) => [n, i < 8 ? Math.max(4, n) : n + 1])
function room(id, n, seats = Math.max(4, n)) {
  const sim = [shipyard, pursuit, lifelines].find(f => f.games.some(g => g.id === id))
  const s = { id, humans: n, seed: 52, phase: 'play', remaining: 14, leg: 3,
    players: Array.from({ length: seats }, () => ({})) }
  sim.setup(s, random)
  const clients = Array.from({ length: n }, () => createTiming())
  const host = clients[0]
  assert.ok(usesTiming(s) && host.sync(s, 0))
  assert.equal(usesPrediction(id), id === 'chorus')
  const snapshot = () => {
    const { private: hidden, ...event } = s.event
    return structuredClone({ id, event, phase: s.phase, leg: s.leg, players: s.players, humans: n })
  }
  function step() {
    const t = s.event.tick + 1
    s.remaining = 14 - t / 60
    sim.step(s, host.drain(s), 1 / 60, random)
    assert.equal(s.event.tick, t)
    return host.sync(s, ms(t))
  }
  return { sim, s, host, clients, snapshot, step }
}

// All shared objects use the normal host step. Even a waiting seat may
// steer. Each tap keeps its own axes if a later release arrives first.
for (const sim of [shipyard, pursuit, lifelines]) for (const { id, horizontal } of sim.games) {
  if (id === 'chorus') continue
  for (const [n, seats] of counts) {
    const { host, clients, snapshot, s } = room(id, n, seats)
    const view = snapshot(), before = structuredClone(view)
    const taps = clients.map((c, i) => {
      const start = c.present(view, i, diagonal, ms(21))
      assert.equal(start.wave, null)
      assert.ok(Math.hypot(start.x, start.z) <= 1)
      assert.equal(start.z === 0, !!horizontal)
      const tap = c.capture(i, right, 'action', ms(22))
      const release = c.capture(i, idle, undefined, ms(23))
      const enabled = sim.controlsFor(view, i).control === 'move'
      assert.equal(!!tap, enabled, id)
      assert.equal(c.capture(i, right, 'alt'), undefined)
      assert.equal(host.receive(s, i, { ...start, response: .2 }, ms(42)), false)
      if (horizontal) assert.equal(host.receive(s, i, { ...start, x: 0, z: 1 }, ms(42)), false)
      assert.ok(host.receive(s, i, release, ms(44)))
      if (enabled) {
        assert.equal(tap.wave, sim.actionWave(s, i))
        assert.equal(tap.response, undefined)
        assert.equal(host.receive(s, i, { ...tap, wave: -1 }, ms(44)), false)
        assert.ok(host.receive(s, i, tap, ms(44)))
        assert.equal(host.receive(s, i, tap, ms(44)), false)
      } else {
        const wave = sim.actionWave(s, i)
        assert.equal(host.receive(s, i, { ...start, action: true, turn: id + ':' + wave, wave }, ms(44)), false)
      }
      assert.ok(host.receive(s, i, start, ms(44)))
      return tap
    })
    assert.deepEqual(view, before)
    assert.deepEqual(snapshot(), before)
    const first = host.drain(s)
    taps.forEach((tap, i) => {
      assert.equal(first[i].action, tap?.action)
      if (tap) assert.equal(first[i].x, 1)
    })
    assert.deepEqual(host.drain(s), clients.map(() => idle))
  }
}

// A new receiver can aim before taking over. The last receiver's tap
// cannot carry over to their next turn, even if they are eligible again.
for (const n of [5, 7]) {
  const { s, host, clients, snapshot, step } = room('chime', n)
  const wait = n - 1, old = n - 2, t = s.event.teams.at(-1)
  assert.deepEqual(t.seats, [n - 3, old, wait])
  while (s.event.tick < 180) step()
  clients[old].present(snapshot(), old, idle, ms(201))
  const late = clients[old].capture(old, right, 'action', ms(202))
  const lean = clients[wait].present(snapshot(), wait, right, ms(201))
  const release = clients[wait].capture(wait, idle, undefined, ms(203))
  while (s.event.tick < 222) step()
  assert.equal(t.owner, wait)
  assert.equal(clients[wait].capture(wait, right, 'action', ms(222)), undefined)
  assert.ok(host.receive(s, wait, lean, ms(222)))
  assert.deepEqual(host.drain(s)[wait], right)
  step()
  assert.equal(host.receive(s, old, late, ms(223)), false)
  step()
  assert.ok(host.receive(s, wait, release, ms(224)))
  assert.deepEqual(host.drain(s)[wait], idle)
  clients[wait].present(snapshot(), wait, idle, ms(245))
  const newTap = clients[wait].capture(wait, right, 'action', ms(246))
  assert.equal(newTap.wave, 1)
  while (s.event.tick < 267) step()
  assert.ok(host.receive(s, wait, newTap, ms(267)))
  step()
  assert.equal(t.result, 'broken', 'early Tune reaches shared physics on receipt')
  while (s.event.tick < 408) step()
  assert.equal(t.owner, old)
  assert.equal(host.receive(s, old, late, ms(408)), false)
}

// Eligibility must hold when displayed, received and drained. Each cutter
// owns a different opportunity even when both appear on a shared keyboard.
{
  const { s, host, snapshot } = room('bore', 2)
  for (const i of [0, 1]) host.present(snapshot(), i, idle, 0)
  const a = host.capture(0, right, 'action', 1), b = host.capture(1, right, 'action', 1)
  s.players[0].cooldown = 1
  assert.equal(host.receive(s, 0, a, 1), false)
  host.present(snapshot(), 0, idle, 2)
  s.players[0].cooldown = 0
  assert.equal(host.capture(0, right, 'action', 2), undefined)
  host.present(snapshot(), 0, idle, 3)
  assert.ok(host.receive(s, 0, host.capture(0, right, 'action', 3), 3))
  assert.ok(host.receive(s, 1, b, 3))
  s.players[0].cooldown = 1
  assert.deepEqual(host.drain(s).map(m => !!m.action), [false, true])
  s.players[0].cooldown = 0
  assert.ok(host.receive(s, 0, host.capture(0, right, 'action', 4), 4))
  s.players[0].jobWave++
  assert.deepEqual(host.drain(s), [idle, right])
  assert.ok(host.receive(s, 1, host.capture(1, right, 'action', 5), 5))
  s.leg++
  assert.ok(host.sync(s, 6))
  assert.equal(host.receive(s, 1, b, 6), false)
  assert.deepEqual(host.drain(s), [idle, idle])
}

// Each pilot sees snapshots after the outbound delay, on a real display
// cadence with an unrelated time origin. Their tick comes from first draw.
function chorus(hz, delays, seats, plan, shared = false) {
  const n = delays.length
  const { s, clients, host, step, snapshot } = room('chorus', n, seats)
  const e = s.event, history = [], packets = [], start = [], seen = [], last = [], verdicts = []
  const depth = Math.max(...delays) + 1
  if (shared) clients[1] = host
  const previews = clients.map(c => createPrediction(c))
  let total = 0
  for (let frame = 0; frame < 1680; frame++) {
    const t = frame / 2
    if (!(frame % 2)) history[t % depth] = snapshot()
    for (const [i, c] of clients.entries()) {
      const lag = delays[i], now = ms(t) + (shared ? 0 : 81000 * i)
      const state = history[Math.floor(t - lag) % depth]
      if (!state) continue
      const wave = state.event.wave
      if (frame % (120 / hz) === 0) {
        const view = previews[i].view(state, [i], now)
        if (seen[i] !== wave) {
          seen[i] = wave
          start[i] = t
          assert.equal(view.event.age, 0)
          assert.equal(view.players[i].liftTick ?? null, null)
          if (last[i]) assert.equal(host.receive(s, i, last[i], ms(t)), false)
        }
        assert.equal(c.present(state, i, right, now), undefined)
      }
      const at = plan(wave, i, state.event)
      if (at == null || t - start[i] !== at) continue
      assert.equal(c.lift(i), null)
      assert.equal(c.capture(i, right, 'alt', now), undefined)
      const m = c.capture(i, right, 'action', now)
      if (at >= 114) {
        assert.equal(m, undefined)
        continue
      }
      assert.equal(tick(m.response), at)
      previews[i].record(i, m)
      assert.equal(c.lift(i), at)
      assert.equal(previews[i].view(state, [i], now).players[i].liftTick, at)
      assert.equal(state.players[i].liftTick ?? null, null)
      assert.equal(c.capture(i, idle, 'action', now + 1), undefined)
      packets.push({ i, m, due: t + lag })
      last[i] = m
    }
    if (frame % 2) continue
    for (const { i, m } of packets.filter(p => p.due === t)) {
      assert.ok(host.receive(s, i, m, ms(t)))
      assert.equal(host.receive(s, i, m, ms(t)), false)
      assert.equal(host.receive(s, i, { ...m, seq: m.seq + 1 }, ms(t)), false)
    }
    const onset = step()
    assert.equal(onset, e.tick % 168 === 0 && e.tick < 840)
    if (e.tick % 168 === 162) {
      assert.equal(e.phase, 'reveal')
      assert.equal(e.last.wave, verdicts.length)
      total += e.last.catch
      verdicts.push(structuredClone(e.last))
    }
    assert.equal(e.total, total)
    for (const p of s.players) assert.equal(p.score, total)
    assert.deepEqual(e.last, verdicts.at(-1) ?? null)
  }
  return verdicts
}

const dense = (wave, i, e) => e.shoal[2].tick
for (const [n, seats] of counts) {
  const baseline = chorus(60, Array(n).fill(0), seats, dense)
  for (const hz of [30, 60, 120]) {
    const lag = Array(n).fill(21)
    lag[0] = 0
    assert.deepEqual(chorus(hz, lag, seats, dense), baseline)
  }
}
const cases = [[42, 50, 61, 77], [42, 50, 61, 78], [113, 113, 113, 113],
  [113, 113, 113, 114], [0, 0, null, 0]]
for (const hz of [30, 60, 120]) {
  const plan = (w, i) => cases[w][i]
  const ref = chorus(hz, [0, 0, 0, 0], 4, plan, true)
  assert.deepEqual(ref.map(v => v.tick), [77, null, 113, null, null])
  assert.deepEqual(ref.map(v => v.catch), [5, 0, 0, 0, 0])
  assert.deepEqual(chorus(hz, [0, 21, 21, 21], 4, plan), ref)
  // 77 (host) arrives first, then 61, 50 and 42. 113 + 48 arrives at
  // host tick 161 and must be drained before the reveal at 162.
  const reversed = chorus(hz, [0, 12, 19, 24], 4, (w, i) => plan(w, 3 - i))
  assert.deepEqual(reversed.map(v => ({ ...v, presses: v.presses.toReversed() })), ref)
}

{
  const { s, host, clients, snapshot, step } = room('chorus', 3)
  const c = clients[1]
  c.present(snapshot(), 1, idle, 350)
  const m = c.capture(1, idle, 'action', 350 + ms(66))
  while (s.event.tick < 114) step()
  clients[2].present(snapshot(), 2, idle, ms(114))
  assert.equal(clients[2].elapsed(2), null)
  assert.equal(clients[2].capture(2, idle, 'action', ms(114)), undefined)
  for (const bad of [{ token: 'stale' }, { action: false }, { response: NaN }, { response: Infinity },
    { response: 114 / 60 }, { response: 115 / 60 }, { observedPhase: 'cold' }, { wave: 1 }, { alt: true }])
    assert.equal(host.receive(s, 1, { ...m, ...bad }, ms(114)), false)
  assert.equal(host.receive(s, 1, m, ms(65)), false)
  assert.equal(host.receive(s, 1, m, ms(115)), false)
  assert.equal(host.receive(s, 1, m, ms(114)), true)
  host.reset()
  assert.ok(host.sync(s, ms(114)))
  assert.equal(host.receive(s, 1, m, ms(114)), false)
  assert.deepEqual(host.drain(s), [idle, idle, idle])
  s.phase = 'final'
  assert.equal(host.sync(s, ms(115)), false)
  assert.equal(host.drain(s), null)
}

// A hidden host or guest first seeing an in-progress tide must see the
// same age that will be stamped on their tap. Include sparse snapshots,
// full 350 ms delays, the last live frame and the exact 48-tick budget.
for (const [i, shown, delay, start, aim] of [
  [0, 61, 0, 61, 77], [1, 60, 1, 60, 77], [1, 61, 21, 61, 77],
  [1, 113, 21, 113, 113], [1, 6, 21, 0, 113], [1, 7, 21, 7, 113]
]) {
  const { s, host, clients, step, snapshot } = room('chorus', 2)
  const c = clients[i], preview = createPrediction(c)
  const clock = t => ms(t + delay) + i * 81000
  while (s.event.tick < shown) step()
  const state = snapshot(), first = preview.view(state, [i], clock(shown))
  assert.equal(tick(first.event.age), start)
  assert.equal(tick(state.event.age), shown)
  c.present(state, i, idle, clock(shown))
  assert.equal(tick(c.elapsed(i, clock(shown))), start)
  const at = shown + aim - start
  while (s.event.tick < at) step()
  const next = snapshot()
  assert.equal(tick(preview.view(next, [i], clock(at)).event.age), aim)
  c.present(next, i, idle, clock(at))
  const packet = c.capture(i, idle, 'action', clock(at))
  assert.equal(tick(packet.response), aim)
  preview.record(i, packet)
  assert.equal(preview.view(next, [i], clock(at)).players[i].liftTick, aim)
  while (s.event.tick < at + 2 * delay) step()
  assert.ok(host.receive(s, i, packet, ms(s.event.tick)))
  step()
  assert.equal(s.event.private.presses[i], aim)
  while (s.event.tick < 168) step()
  const fresh = snapshot(), firstDraw = preview.view(fresh, [i], clock(168))
  assert.equal(firstDraw.event.age, 0)
  assert.equal(firstDraw.players[i].liftTick ?? null, null)
  assert.ok(!firstDraw.players[i].locked)
  c.present(fresh, i, idle, clock(168))
  assert.equal(c.lift(i), null)
}

// Interrupted drawing must not retime a cue that was already visible.
// A first glimpse during transit stays closed, including on later draws.
{
  const { s, clients, snapshot, step } = room('chorus', 2)
  const [host, guest] = clients
  const preview = createPrediction(host), late = createPrediction(guest)
  while (s.event.tick < 3) step()
  assert.equal(preview.view(s, [0], ms(3)).event.age, 0)
  host.present(s, 0, idle, ms(3))
  while (s.event.tick < 61) step()
  assert.equal(tick(preview.view(s, [0], ms(61)).event.age), 58)
  host.present(s, 0, idle, ms(61))
  assert.equal(tick(host.elapsed(0, ms(61))), 58)
  while (s.event.tick < 117) step()
  for (const time of [117, 121]) {
    const state = snapshot()
    for (const [i, client, view] of [[0, host, preview], [1, guest, late]]) {
      assert.equal(view.view(state, [i], ms(time)).event.phase, 'transit')
      client.present(state, i, idle, ms(time))
      assert.equal(client.capture(i, idle, 'action', ms(time)), undefined)
      assert.equal(client.lift(i), null)
    }
    assert.equal(guest.elapsed(1, ms(time)), null)
  }
}

// A delayed draw can still leave a few local live ticks after a transit
// snapshot arrives. Replay uses the same game and wave, with a fresh epoch.
{
  const { s, host, clients, snapshot, step } = room('chorus', 2)
  const guest = clients[1]
  guest.present(snapshot(), 1, idle, ms(24))
  while (s.event.tick < 114) step()
  guest.present(snapshot(), 1, idle, ms(135))
  const m = guest.capture(1, idle, 'action', ms(137))
  assert.equal(m.observedPhase, 'transit')
  assert.equal(tick(m.response), 113)
  while (s.event.tick < 158) step()
  assert.ok(host.receive(s, 1, m, ms(158)))
  step()
  assert.equal(s.event.private.presses[1], 113)
  assert.equal(snapshot().event.last, null)
  assert.equal(host.receive(s, 1, { ...m, seq: 2 }, ms(159)), false)
  const replay = room('chorus', 2)
  assert.ok(host.sync(replay.s, ms(200)))
  guest.present(replay.snapshot(), 1, idle, ms(221))
  assert.equal(guest.lift(1), null)
  const fresh = guest.capture(1, idle, 'action', ms(221))
  assert.equal(fresh.seq, 1)
  assert.notEqual(fresh.roundId, m.roundId)
  assert.equal(host.receive(replay.s, 1, { ...m, response: 0 }, ms(242)), false)
  assert.ok(host.receive(replay.s, 1, fresh, ms(242)))
  assert.equal(host.drain(replay.s)[1].response, 0)
}

// Replay the same game on the same four input lanes. The first pilot
// resends a valid packet from the previous round instead of pressing again.
{
  const timing = createTiming()
  let s = createPractice('chorus', 4), stale
  for (const replay of [false, true]) {
    if (replay) s = replayPractice(s)
    stepParty(s, [], 3)
    assert.ok(timing.sync(s, 0))
    for (let t = 0; t < 840; t++) {
      for (let i = 0; i < 4; i++) {
        timing.present(s, i, idle, ms(t))
        if (t % 168 !== s.event.shoal[2].tick) continue
        if (replay && !i) {
          assert.equal(timing.receive(s, i, stale, ms(t)), false)
          continue
        }
        const m = timing.capture(i, idle, 'action', ms(t))
        stale ??= m
        assert.ok(timing.receive(s, i, m, ms(t)))
      }
      stepParty(s, timing.drain(s), 1 / 60)
      timing.sync(s, ms(t + 1))
    }
    assert.equal(s.phase, 'final')
    assert.deepEqual(s.winners, replay ? [] : [0, 1, 2, 3])
    assert.ok(s.players.every(p => p.score === (replay ? 0 : 25)))
    assert.equal(s.fuel, 0)
    assert.equal(timing.lift(0), null)
  }
}
console.log('Docks timing passed 12 games, 1–8 humans, trios, Wingmates fill, shared keys, 30/60/120 Hz, 350 ms each way, reversed arrivals and 48/49 ticks.')
