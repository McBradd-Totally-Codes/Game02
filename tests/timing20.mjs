// Fixed-step guest checks. Clocks deliberately use different origins.
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { buckle } from '../site/challenges/fairground.js'
import assert from 'node:assert/strict'
import { createTiming, usesTiming } from '../site/challenges/timing.js'
import { createPrediction, postmarkView, usesPrediction } from '../site/challenges/predict.js'
import { actionWave, familyFor, setupChallenge, stepChallenge } from '../site/challenges/index.js'
import { privateRuns } from '../site/challenges/motion.js'
import { games } from '../site/catalog.js'
import { random } from '../site/random.js'
import { pilotGame, requiresNeutral } from '../site/input.js'
import { pilotResult, roundTitle, roundDetail } from '../site/round-results.js'
import { join, fair } from './private-votes.mjs'

const courses = fair.filter(id => privateRuns.has(id))
const field = fair.filter(id => familyFor(id) === 'masque')
const idle = { x: 0, z: 0 }, right = { x: 1, z: 0 }, up = { x: 0, z: -1 }
const ms = t => t * 1000 / 60
const game = id => games.find(g => g.id === id)
assert.equal(courses.length, 8)
assert.equal(field.length, 4)

function room(id, n = 4) {
  const s = { id, phase: 'play', leg: 3, humans: n, seed: 2007, practice: true,
    players: Array.from({ length: n }, () => ({ gear: ['twin'] })) }
  setupChallenge(s, random)
  const host = createTiming()
  assert.ok(usesTiming(s) && host.sync(s, 0))
  assert.equal(usesPrediction(id), courses.includes(id))
  assert.ok(requiresNeutral(game(id)))
  const snapshot = () => JSON.parse(JSON.stringify(s, (k, v) => k === 'private' || k === 'seed' ? undefined : v))
  function step(inputs = host.drain(s)) {
    const round = s.event.roundId
    stepChallenge(s, inputs, 1 / 60, random)
    assert.equal(host.sync(s, ms(s.event.tick)), false)
    assert.equal(s.event.roundId, round)
    for (const lane of s.event.private?.history ?? []) assert.ok(!lane || lane.frames.size <= 48)
    if (s.event.tick < 840) assert.ok(s.players.every(p => !p.score))
  }
  function until(t) { while (s.event.tick < t) step() }
  return { s, host, snapshot, step, until }
}

for (const id of courses) {
  const { s, host, snapshot, until, step } = room(id)
  const client = createTiming(), preview = createPrediction(client)
  const close = id === 'postmark' ? 720 : 792
  until(76)
  const first = snapshot(), offset = 3018
  assert.deepEqual(preview.view(first, [1], ms(offset + 76)).players[1], first.players[1])
  const initial = client.present(first, 1, idle, ms(offset + 76))
  const key = game(id).action ? 'action' : undefined
  if (game(id).control === 'tap') {
    assert.equal(initial, undefined)
    assert.equal(client.capture(1, right, undefined, ms(offset + 77)), undefined)
  }
  if (id === 'batik') assert.equal(client.capture(1, right, 'action', ms(offset + 78)), undefined)
  until(close - 1)
  client.present(snapshot(), 1, idle, ms(offset + close - 1))
  const m = client.capture(1, right, key, ms(offset + close - 1))
  assert.equal(Math.round(m.response * 60), close - 1, id)
  assert.equal(client.capture(1, idle, key, ms(offset + close)), undefined)
  preview.record(1, m)
  if (id === 'postmark') {
    const visible = preview.view(snapshot(), [1], ms(offset + close - 1))
    assert.equal(pilotGame(game(id), visible, 1).control, 'watch')
    assert.equal(s.players[1].sent, null)
  }
  const due = close - 1 + 48
  until(due)
  const bad = [{ decision: '2/' + id }, { token: 'old' }, { roundId: 'old' }, { turn: 'old' },
    { observedPhase: 'transit' }, { wave: 1 }, { response: -1 }, { response: NaN }, { seq: 1.5 },
    { x: Infinity }, { z: NaN }, { z: 2 }, { response: close / 60 }, { alt: true }, { action: 1 }]
  if (game(id).control === 'tap') bad.push({ action: false }, { x: 1 })
  if (game(id).horizontal) bad.push({ x: 0, z: 1 })
  for (const change of bad) assert.equal(host.receive(s, 1, { ...m, ...change }, ms(due)), false, id)
  assert.equal(host.receive(s, s.humans, m, ms(due)), false)
  assert.equal(host.receive(s, 1, m, ms(due + 1)), false)
  assert.ok(host.receive(s, 1, { ...m, seat: 3, score: 500 }, ms(due)))
  assert.equal(host.receive(s, 1, m, ms(due)), false)
  const frame = host.drain(s)
  assert.equal(frame[1].edges.length, 1)
  assert.ok(!('seat' in frame[1].edges[0]) && !('score' in frame[1].edges[0]))
  step(frame)
  assert.equal(host.receive(s, 1, { ...m, seq: m.seq + 1 }, ms(due)), false)
  until(Math.max(s.event.tick, 792))
  const late = createTiming()
  late.present(snapshot(), 1, idle, ms(800))
  assert.equal(late.capture(1, right, key, ms(801)), undefined)
  until(840)
  if (id === 'postmark') assert.ok(s.players[1].sent === 720 && s.players[1].landing)
  if (id === 'skywhale') assert.equal(s.players[1].pumps, 1)
  assert.equal(s.players[3].score, 0)
  assert.deepEqual(s.players[1].gear, ['twin'])
  assert.equal(preview.view(s, [1], 99999), s)
  assert.equal(host.receive(s, 1, { ...m, seq: m.seq + 1 }, ms(840)), false)
  const next = room(id)
  assert.equal(next.host.receive(next.s, 1, m, ms(0)), false)
}

// A guest sees frame zero after 21 steps. The downlink then speeds up:
// host transit arrives while the pilot can still act at displayed step 779.
for (const id of courses) {
  const { s, snapshot, host, until } = room(id)
  // Keep a qualified pleater's board open until the last Flip.
  if (id === 'pleat') Object.assign(s.players[1], { qualified: true, drop: 790 })
  const client = createTiming(), preview = createPrediction(client), clock = t => 51327 + ms(t)
  const first = snapshot()
  preview.view(first, [1], clock(21))
  const initial = client.present(first, 1, idle, clock(21))
  until(42)
  if (initial) assert.ok(host.receive(s, 1, initial, ms(42)))
  until(792)
  const raw = snapshot()
  assert.equal(raw.event.phase, 'transit')
  until(800)
  const view = preview.view(raw, [1], clock(800))
  client.present(raw, 1, idle, clock(800))
  assert.equal(view.event.tick, 779)
  assert.equal(view.event.phase, 'live')
  const prompt = pilotGame(game(id), view, 1)
  if (id === 'postmark') {
    assert.equal(prompt.control, 'watch')
    assert.equal(client.capture(1, right, 'action', clock(800)), undefined)
    continue
  }
  assert.equal(prompt.control, game(id).control, id)
  assert.equal(prompt.action, game(id).action, id)
  const m = client.capture(1, right, prompt.action ? 'action' : undefined, clock(800))
  assert.equal(m.observedPhase, view.event.phase, id)
  assert.equal(Math.round(m.response * 60), 779)
  preview.record(1, m)
  const next = preview.view(raw, [1], clock(801))
  if (id === 'skywhale') assert.equal(next.players[1].pumps, 1)
  if (id === 'drumskin') assert.equal(next.players[1].swung[7], 780)
  const release = client.capture(1, idle, undefined, clock(801))
  if (prompt.control !== 'tap') {
    assert.equal(release.observedPhase, 'live')
    preview.record(1, release)
  }
  const settled = preview.view(raw, [1], clock(813))
  assert.equal(pilotGame(game(id), settled, 1).control, 'watch')
  assert.equal(client.capture(1, right, prompt.action ? 'action' : undefined, clock(813)), undefined)
  until(821)
  assert.equal(host.receive(s, 1, { ...m, observedPhase: 'transit' }, ms(821)), false)
  assert.ok(host.receive(s, 1, m, ms(821)), id)
  until(822)
  if (release) assert.ok(host.receive(s, 1, release, ms(822)), id)
  until(839)
  assert.deepEqual(s.players[1], settled.players[1], id)
  until(840)
  if (id === 'skywhale') assert.equal(s.players[1].score, 5)
}

// The first guest frame takes seven steps to paint. Keep the receipt
// epoch, but stamp the opening held direction when it actually goes out.
for (const id of courses) {
  const { s, host, snapshot, until } = room(id)
  const client = createTiming(), preview = createPrediction(client), clock = t => 17443 + ms(t)
  const first = snapshot()
  preview.view(first, [1], clock(21))
  const initial = client.present(first, 1, up, clock(28), clock(21))
  const key = game(id).action ? 'action' : undefined
  const press = client.capture(1, right, key, clock(36))
  const release = client.capture(1, idle, undefined, clock(40))
  assert.ok(press)
  assert.equal(!!initial, game(id).control !== 'tap')
  for (const [t, m] of [[28, initial], [36, press], [40, release]]) {
    if (!m) continue
    assert.equal(Math.round(m.response * 60), t - 21, id)
    preview.record(1, m)
    until(t + 21)
    assert.ok(host.receive(s, 1, m, ms(t + 21)), id)
  }
  until(120)
  const shown = preview.view(snapshot(), [1], clock(141))
  assert.deepEqual(shown.players[1], s.players[1], id)
  if (id === 'postmark') assert.ok(shown.players[1].locked && s.players[1].landing)
}

// A queued first delivery can itself be stale. Recover on the next
// fresh opening snapshot, without pulling the clock back on a late one.
{
  const { s, snapshot, host, until } = room('skywhale')
  const client = createTiming(), preview = createPrediction(client)
  const first = snapshot()
  preview.view(first, [1], ms(28))
  client.present(first, 1, idle, ms(28))
  until(9)
  client.present(snapshot(), 1, idle, ms(30))
  until(12)
  client.present(snapshot(), 1, idle, ms(42))
  const m = client.capture(1, idle, 'action', ms(58))
  assert.equal(Math.round(m.response * 60), 37)
  until(79)
  assert.ok(host.receive(s, 1, m, ms(79)))
  until(80)
  assert.equal(s.players[1].pumps, 1)
}

// A single Send is final, but earlier movement can correct the launch.
// Five displayed ticks of tightening take the letter from 390 to 400 cm.
{
  const { s, snapshot, host, until } = room('postmark')
  Object.assign(s.event, { wind: 0, seal: { x: 0, z: -4 } })
  s.players[1].range = 3.9
  const client = createTiming(), preview = createPrediction(client)
  preview.view(snapshot(), [1], 0)
  const start = client.present(snapshot(), 1, idle, 0)
  const steer = client.capture(1, up, undefined, ms(1))
  const send = client.capture(1, idle, 'action', ms(6))
  for (const m of [start, steer, send]) preview.record(1, m)
  assert.equal(client.capture(1, right, 'action', ms(7)), undefined)
  assert.equal(client.capture(1, right, undefined, ms(7)), undefined)
  assert.ok(host.receive(s, 1, start, 0))
  until(45)
  assert.ok(host.receive(s, 1, send, ms(45)))
  until(46)
  assert.equal(s.players[1].range, 3.9)
  assert.equal(host.receive(s, 1, { ...send, seq: 4 }, ms(46)), false)
  assert.equal(host.receive(s, 1, { ...steer, seq: 5 }, ms(46)), false)
  assert.equal(host.receive(s, 1, { ...steer, response: 7 / 60 }, ms(46)), false)
  assert.ok(host.receive(s, 1, steer, ms(46)))
  until(79)
  assert.equal(s.players[1].cm, 0)
  assert.deepEqual(preview.view(snapshot(), [1], ms(79)).players[1], s.players[1])
  until(840)
  assert.equal(s.players[1].score, 6)
  assert.equal(pilotResult(s, 1), '0 cm')
}

// Compare complete guest packets with an identical idle control, including
// the transit and landing frames. No rival can infer that a Send occurred.
const wires = await join(8)
try {
  for (const actor of [0, 7]) {
    const shot = room('postmark', 8), idleRun = room('postmark', 8)
    const client = createTiming()
    const steering = client.present(shot.snapshot(), actor, up, 0)
    assert.ok(shot.host.receive(shot.s, actor, steering, 0))
    for (const t of [1, 45, 46, 118, 720, 792, 839, 840]) {
      shot.until(t)
      idleRun.until(t)
      if (t === 45) assert.ok(shot.host.receive(shot.s, actor, client.capture(actor, idle, 'action', ms(t)), ms(t)))
      const shared = postmarkView(shot.s, [0, 1])
      assert.deepEqual(shared.players.slice(0, 2), shot.s.players.slice(0, 2))
      if (t !== 840) {
        assert.ok(!shared.event.private && !('seed' in shared))
        assert.ok(shared.players.slice(2).every(p => !('sent' in p) && !('cm' in p)))
        assert.ok(postmarkView(shot.s, [0]).players.slice(1).every(p => !('range' in p)))
      }
      const snapshots = [shot, idleRun].map(({ s }) => wires.sync(s))
      snapshots[0].forEach((g, i) => {
        const other = snapshots[1][i]
        assert.ok(!('private' in g.event))
        assert.deepEqual(g.players[i + 1], shot.s.players[i + 1])
        if (t === 840) return assert.ok(g.players[actor].landing)
        if (i + 1 === actor) return
        other.event.roundId = g.event.roundId
        assert.deepEqual(g, other)
        for (const key of ['bearing', 'range', 'sent', 'cm', 'landing', 'locked', 'tick']) {
          assert.ok(!(key in g.players[actor]), key)
        }
        assert.equal(g.players[actor].strike, -99)
        assert.equal(g.players[actor].miss, -99)
      })
    }
  }
} finally { wires.close() }

// Send one active pilot's recorded edges through an independent presentation
// clock and a ring of delayed snapshots. Other pilots stay at rest.
function sample(id, e, t) {
  if (id === 'skywhale') return { action: t % 9 === 0 }
  if (id === 'postmark') return t < 45 ? up : { action: t === 719 }
  if (id === 'drumskin') return { action: e.lines.some(line => line.at === t + 11) }
  if (id === 'guyline') return { x: e.rungs[1 + Math.floor(t / 36)].side, action: !(t % 36) }
  if (id === 'batik') return [right, up, { x: -1 }, { z: 1 }][Math.floor(t / 50) % 4]
  return { x: t % 30 < 3 ? t % 90 === 0 ? 1 : -1 : 0, action: t % 30 === 2 }
}
function trace(id, hz, lag) {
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
        sends.push({ due: t + lag + (lag && m.action ? 4 : 0), m })
      }
      if (!(frame % (120 / hz))) {
        start ??= t
        const view = preview.view(state, [i], now)
        send(client.present(state, i, idle, now))
        if (view.event.tick === 792) predicted = structuredClone(view.players[i])
      }
      if (start != null && !(frame % 2) && t - start < 792) {
        const command = sample(id, state.event, t - start)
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
    if (t === 838) assert.deepEqual(predicted, s.players[i], id + ' at ' + hz + ' Hz')
  }
  assert.equal(sends.length, 0)
  assert.equal(s.players[0].score, 0)
  if (id === 'skywhale') assert.equal(s.players[i].pumps, 88)
  if (id === 'postmark') assert.equal(s.players[i].sent, 720)
  if (id === 'drumskin') assert.equal(s.players[i].count, 8)
  if (id === 'guyline') assert.equal(s.players[i].grip, 22)
  return s.players
}
for (const id of courses) {
  const result = trace(id, 60, 0)
  for (const hz of [30, 60, 120]) assert.deepEqual(trace(id, hz, 21), result, id)
}

// A tap and release in one host step preserve the attack heading and
// update the held axes independently. Reject old attempts after spending.
for (const id of field) {
  const { s, host, snapshot, step, until } = room(id)
  const i = 1, client = createTiming()
  const start = client.present(snapshot(), i, idle, ms(21))
  assert.equal(start.wave, null)
  const steer = client.capture(i, right, undefined, ms(22))
  const press = client.capture(i, right, 'action', ms(22))
  const release = client.capture(i, idle, undefined, ms(22))
  until(42)
  assert.ok(host.receive(s, i, start, ms(42)))
  for (const patch of [{ wave: 1 }, { roundId: 'x' }, { decision: 'x' }, { turn: 'x' },
    { token: 'x' }, { observedPhase: 'reveal' }, { response: 1 }]) {
    assert.equal(host.receive(s, i, { ...steer, ...patch }, ms(43)), false)
  }
  assert.ok(host.receive(s, i, release, ms(43)))
  if (id === 'turncoat') assert.equal(press, undefined)
  else assert.ok(host.receive(s, i, { ...press, tapX: -1, tapZ: 1 }, ms(43)))
  assert.ok(host.receive(s, i, steer, ms(43)))
  const frame = host.drain(s)
  assert.deepEqual([frame[i].x, frame[i].z], [0, 0])
  if (press) assert.deepEqual([frame[i].tapX, frame[i].tapZ], [1, 0])
  step(frame)
  if (press) {
    assert.equal(actionWave(s, i), 1, id)
    const old = client.capture(i, idle, 'action', ms(45))
    assert.equal(host.receive(s, i, old, ms(66)), false)
    const held = client.present(snapshot(), i, up, ms(46))
    assert.ok(held.seq > release.seq)
    assert.ok(host.receive(s, i, held, ms(67)))
    assert.deepEqual(host.drain(s)[i], up)
    assert.equal(host.receive(s, i, { ...old, seq: held.seq + 1 }, ms(68)), false)
    const back = client.capture(i, idle, undefined, ms(48))
    assert.ok(host.receive(s, i, back, ms(69)))
    assert.deepEqual(host.drain(s)[i], idle)
    assert.equal(host.receive(s, i, release, ms(70)), false)
  }
  host.reset()
  assert.equal(host.drain(s), null)
  assert.equal(host.receive(s, i, steer, ms(71)), false)
}

for (const id of fair) {
  const { s, until } = room(id)
  until(840)
  assert.ok(!s.event.private, id)
  s.winners = []
  assert.ok(s.players.every(p => !p.score), id)
  for (const result of [roundTitle(s, [], 0, false), roundDetail(s), ...s.players.map((_, i) => pilotResult(s, i))]) {
    assert.ok(result.length, id)
    assert.doesNotMatch(result, /undefined|NaN|Infinity/)
  }
}
console.log('Fair timing passed 12 games, 30/60/120 Hz, 350 ms each way, 48/49 steps, reordered Send, masking, tap direction and releases.')

// Ribbon Rise reuses both sides of the same tower. At the center the
// pointer must release, and aiming at a loop must always choose its side.
{
  const source = path => readFileSync(new URL('../site/' + path, import.meta.url), 'utf8').replaceAll('\r', '')
  const transform = source('challenges/fairground-world.js').match(/    f\.pointer\.sx\/=1\.59\n    f\.pointer\.x=[^\n]+/)[0]
  const adjust = runInNewContext('(f,p)=>{' + transform + '}')
  const callback = source('main.js').match(/  point\(x, y\) \{[\s\S]*?\n  \}(?=\n\}\))/)[0]
  const { s } = room('guyline')
  s.round = games.findIndex(g => g.id === s.id)
  const point = runInNewContext('({' + callback + '}).point', {
    games, pilotGame, squad: new Set(), displayed: null, party: s, seat: 0, canvas: {},
    groundPoint: (canvas, x, z) => ({ x, z })
  })
  const p = s.players[0]
  for (const sx of [.5, 1, 1.7]) for (const grip of [0, 1, 3, 7]) {
    p.x = buckle(s.event, grip).x
    const f = { pointer: { sx, x: -.3 } }
    adjust(f, p)
    for (const side of [-1, 0, 1]) {
      const cursor = (.3 + side * 1.35 * 1.59) / sx
      assert.equal(Math.sign(point(cursor * f.pointer.sx + f.pointer.x, 0).x), side)
    }
  }
}
console.log('Ribbon Rise mouse retained the selected side through 36 projected grip, scale and direction checks.')
