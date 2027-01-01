import assert from 'node:assert/strict'
import {
  setup, step, controlsFor, cue, actionWave, role, swapJobs, games,
  irisDeck, irisPose, irisClear, closures, advancePrivate, pressPose,
  porterDeck, porterCrates, cratePush, bridge, fanSeam, supported
} from '../site/challenges/squalls.js'

function start(id, seed, humans = 4, seats = Math.max(humans, 4), practice = true) {
  const s = { id, seed, humans, practice, phase: 'ready',
    players: Array.from({ length: seats }, (_, i) => ({ points: i, credits: i + 3, node: 42 })) }
  setup(s)
  return s
}
function until(s, tick, inputs = () => []) {
  while (s.event.tick < tick) step(s, inputs(s.event.tick, s), 1 / 60)
  return s
}
const scores = s => s.players.map(p => p.score)
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, a + ' differs from ' + b)
const result = s => ({ tick: s.event.decided || 840, scores: scores(s) })

// 1810. Swing the same opening by one clear diameter. Standing at the
// raised center misses while moving to the projected center passes.
function iris(dir, count = 1, radius = 1.15) {
  const s = start('irisrain', 1810), e = s.event
  const dx = 2 * (1.15 - irisDeck.helmet) * dir
  e.iris = { start: 0, close: closures[0], dx, holes: [
    { x: 0, z: 0, r: radius }, { x: -3.6, z: -2, r: 1 }
  ] }
  for (const p of s.players) Object.assign(p, { x: 0, z: 0 })
  const initial = irisPose(e.iris, 0)
  near(initial.holes[0].x, 0)
  const end = irisPose(e.iris, 204)
  near(end.holes[0].x, dx)
  near(end.y, irisDeck.height)
  until(s, 203, tick => s.players.map((_, i) => i < count && tick < 25 ? { x: Math.abs(dx) / (.072 * 25) } : {}))
  assert.ok(s.players.every(p => !p.out && !p.score))
  step(s)
  return s
}
const lead = iris(1), reverse = iris(-1), tiny = iris(1, 1, .32), pair = iris(1, 2)
assert.deepEqual(scores(lead), [5, 0, 0, 0])
assert.ok(lead.players[1].snag)
for (const s of [reverse, tiny]) {
  assert.ok(s.players.every(p => p.out === 204))
  assert.deepEqual(scores(s), [0, 0, 0, 0])
}
assert.equal(pair.event.decided, 0)
assert.equal(pair.players.filter(p => !p.out).length, 2)
const hole = { x: 1, z: 1, r: 1.2 }
assert.ok(irisClear({ x: 1 + 1.2 - irisDeck.helmet, z: 1 }, hole))
assert.ok(!irisClear({ x: 1 + 1.2 - irisDeck.helmet + .000001, z: 1 }, hole))
function followOpening(t, s) {
  const { iris } = s.event
  const h = irisPose(iris, iris.close).holes[0]
  return s.players.map(p => Math.abs(h.x - p.x) > .04 ? { x: Math.sign(h.x - p.x) } :
    Math.abs(h.z - p.z) > .04 ? { z: Math.sign(h.z - p.z) } : {})
}
until(pair, 840, followOpening)
assert.deepEqual(result(pair), { tick: 780, scores: [5, 5, 0, 0] })
console.log('1810 · 25 right inputs vs waiting, hinge reversed, shared opening', result(lead), result(reverse), result(pair))

// 1809. Record a single shoulder slide, then add a second closing row.
// Only the time of the 30-tick lateral move differs in the last two runs.
function traffic(side, order, move, second = true) {
  const s = start('porters', 1809)
  const row = (id, sign, gap) => ({ id, at: 120 + 95 * id, side: sign * side, gap, sway: 0, give: [0, 0, 0] })
  s.event.rows = [row(0, 1, 1)]
  s.event.private.rows = second ? [row(1, -1, 1.95)] : []
  s.players.forEach((p, i) => {
    p.x = side * [-.1, .8, 1.5, 2.2][order[i]]
    p.z = order[i] ? 2.4 : 0
  })
  const input = t => order.map(j => ({ x: !j && t >= move && t < move + 30 ? -.88 * side : 0, z: -.024 / .081 }))
  const p = s.players[order.indexOf(0)]
  until(s, 206, input)
  assert.ok(!p.out && p.x * side > .17 && p.z > .29 && p.z < .38)
  assert.ok(s.event.rows[0].give.some(v => v !== 0))
  until(s, 840, input)
  return order.map((_, i) => {
    const q = s.players[order.indexOf(i)]
    return { x: side * q.x, z: q.z, out: q.out, score: q.score }
  })
}
const normal = [0, 1, 2, 3]
const slide = traffic(1, normal, 334, false)
const late = traffic(1, normal, 334), early = traffic(1, normal, 232)
assert.ok(slide.every(p => p.score === 5))
assert.ok(late[0].out === 338 && late[0].z > 4.8 && !late[0].score)
assert.ok(!early[0].out && early[0].score === 5)
for (const side of [-1, 1]) {
  for (const [when, ref] of [[334, late], [232, early]]) {
    traffic(side, [3, 2, 0, 1], when).forEach((p, i) => {
      for (const key of ['x', 'z', 'out', 'score']) near(p[key], ref[i][key])
    })
  }
}
for (const count of [0, 1, 2]) {
  const s = start('porters', 1809)
  s.event.rows = s.event.private.rows = []
  s.players.forEach((p, i) => Object.assign(p, { active: true, z: i < count ? 0 : 4.79 }))
  until(s, 840, () => s.players.map((_, i) => i < count ? { z: -.024 / .081 } : {}))
  assert.equal(s.event.decided, count === 2 ? 840 : 1)
  assert.equal(s.players.filter(p => p.score === 5).length, count)
}
const c = { x: 0, z: 0, hx: 1.5, hz: .53, r: .2 }
assert.equal(cratePush({ x: 1.75, z: .78 }, c), null)
const corner = cratePush({ x: 1.59, z: .62 }, c)
assert.ok(corner.x > 0 && corner.z > 0)
near(corner.x, corner.z)
near(porterDeck(-4.8), 3.3)
near(porterDeck(4.8), 4.5)
console.log('1809 · single slide, 334 late, 232 early', slide[0], late[0], early[0])

// 1811. The other six runners make identical moves in both runs. Move
// only the seventh tap. Check the actual landing before advancing time.
function bridgeInput(t, s, hop, reverse = Infinity) {
  return s.players.map((p, i) => i === 0 ? { x: t < reverse ? -1 : 1 } :
    { x: t < 13 ? -1 : 0, action: i === 7 && t === hop - 1, wave: 0 })
}
function dance(hop, end = 840, reverse) {
  const s = start('fanfold', 1811, 8)
  return until(s, end, (t, state) => bridgeInput(t, state, hop, reverse))
}
const clear = dance(175), fall = dance(146)
assert.deepEqual(scores(clear), [0, 5, 5, 5, 5, 5, 5, 5])
assert.equal(clear.players.at(-1).cross, true)
assert.equal(clear.event.falls, 6)
assert.deepEqual(scores(fall), [5, 0, 0, 0, 0, 0, 0, 0])
assert.equal(fall.event.decided, 146 + bridge.air)
assert.ok(!supported(fall.players.at(-1).x, fanSeam(fall.event)))
const turn = dance(175, 175)
const runner = turn.players.at(-1)
assert.equal(runner.arm, 186)
assert.match(cue(turn, 7), /Hop queued/)
assert.equal(actionWave(turn, 7), 1)
assert.equal(controlsFor(turn, 7).control, 'steer')
step(turn, [{ x: 1 }])
assert.ok(!runner.arm && !runner.jump)
assert.equal(actionWave(turn, 7), 2)
const repeat = t => [{ x: 1 }, {}, {}, {}, {}, {}, {}, { x: t < 180 ? -1 : 0, action: true, wave: 1 }]
until(turn, 187, repeat)
assert.match(cue(turn, 7), /reversal cancels/)
assert.equal(fanSeam(turn.event).half, 0)
assert.equal(runner.vx, 0)
assert.ok(!runner.jump && runner.x < -.9)
until(turn, 223, repeat)
near(fanSeam(turn.event).x, 1.76)
assert.equal(turn.event.rack.bend, 0)
until(turn, 278, () => [{ x: -1 }])
assert.ok(turn.event.rack.speed < 0)
until(turn, 840, () => [{ x: -1 }])
assert.equal(turn.event.falls, 7)
assert.equal(turn.players[0].score, 5)
const spent = dance(175, 186)
assert.match(cue(spent, 7), /steer away.*recharges/)
assert.equal(controlsFor(spent, 7).control, 'steer')
assert.equal(actionWave(spent, 7), 2)
until(spent, 280, () => [{ x: -1 }, {}, {}, {}, {}, {}, {}, { action: true, wave: 0 }])
assert.equal(spent.players[7].jump, 0)
assert.equal(spent.players[7].cooldown, 0)
assert.equal(actionWave(spent, 7), 2)
const idleCrew = until(start('fanfold', 1811), 840, () => [{ x: 1 }])
assert.equal(idleCrew.event.decided, bridge.retract)
assert.deepEqual(scores(idleCrew), [0, 0, 0, 0])
const windup = start('fanfold', 1811)
const rethink = t => [{ x: t < 45 ? 1 : -1 }, { x: t < 12 ? -1 : 0 }]
until(windup, 164, rethink)
assert.equal(fanSeam(windup.event).charge, 119)
assert.equal(fanSeam(windup.event).half, 0)
until(windup, 180, rethink)
assert.ok(fanSeam(windup.event).x < bridge.end)
assert.equal(fanSeam(windup.event).dir, -1)
console.log('1811 · hop 175, hop 146, reverse 176', result(clear), result(fall), result(turn))

// 1812. Start the cable with 59.3 mm left at displayed tick 700 and
// 3 mm/step speed. The same pad geometry and late acceleration serve all.
function press() {
  const s = start('softstop', 1812)
  const c = s.event.press = { release: 0, rate: 1400, accel: 1, late: 400, boost: 3,
    start: 59300 + 700 * 1400 + 700 * 701 / 2 + 3 * 300 * 301 / 2 }
  for (const p of s.players) p.gap = p.minGap = c.start
  return s
}
const stop = press(), taps = [699, 700, 701, 700]
const brakes = t => taps.map(u => ({ action: t === u || t === 730 }))
// The ruler shows a coarse speed estimate well before the last 40 mm.
// At equal speed a changed gap must not move the estimated travel mark.
until(stop, 560, brakes)
const preview = stop.players[1], firstBand = pressPose(preview).coast
assert.ok(firstBand > 0 && pressPose(preview).gap > .2)
near(pressPose({ ...preview, gap: 100 }).coast, firstBand)
near(pressPose({ ...preview, speed: preview.speed + 1 }).coast, firstBand)
assert.match(cue(stop, 1), /stripes/)
until(stop, 700, brakes)
const quick = structuredClone(stop.players[1])
assert.ok(pressPose(quick).coast > firstBand)
assert.equal(pressPose(stop.players[0]).coast, 0)
assert.equal(quick.speed, 3000)
assert.equal(quick.gap, 59300)
quick.speed += 100
for (let t = 701; t <= 792; t++) advancePrivate('softstop', stop.event, quick, { action: t === 701 }, t)
assert.ok(quick.hit && pressPose(quick).gap === 0)
until(stop, 792, brakes)
assert.equal(stop.event.phase, 'transit')
assert.deepEqual(stop.players.map(p => p.brake), taps.map(t => t + 1))
assert.deepEqual(stop.players.map(p => p.mm), [4, 1, 0, 1])
assert.deepEqual(scores(stop), [0, 0, 0, 0])
const best = pressPose(stop.players[1])
near(best.minimum, .0008)
assert.ok(best.gap > best.minimum)
assert.equal(pressPose(stop.players[2]).gap, 0)
until(stop, 840)
assert.deepEqual(scores(stop), [3, 5, 0, 5])
assert.ok(cue(stop, 1, false).includes('1 mm'))
console.log('1812 · displayed ticks', taps, 'micrometers', stop.players.map(p => p.minGap), result(stop))

// Use the actual private replay helper. Only admissible time-stamped
// responses can reach the brake while the contact is still reversible.
function delayed(u, delay) {
  const s = press()
  s.event.press = { release: 0, rate: 1000, accel: 0, late: 480, boost: 0, start: 780000 }
  for (const p of s.players) p.gap = p.minGap = 780000
  const tap = { seq: 2, response: u / 60, x: 0, z: 0, action: true }
  until(s, 840, t => [{ edges: t === u + delay ? [tap, tap, { ...tap, seq: 1, action: false }] : [] }])
  return s.players[0]
}
for (const u of [0, 743]) {
  const direct = delayed(u, 0)
  assert.equal(direct.brake, u + 1)
  assert.equal(direct.score, 5)
  for (const d of [42, 48]) assert.deepEqual(delayed(u, d), direct)
  assert.equal(delayed(u, 49).score, 0)
}
assert.equal(delayed(744, 0).brake, 0)
const edge = press()
Object.assign(edge.event.press, { rate: 100, accel: 0, boost: 0 })
until(edge, 743)
assert.equal(controlsFor(edge, 0).action, 'Brake')
step(edge, [{}, { action: true }])
assert.equal(controlsFor(edge, 0).control, 'watch')
assert.equal(pressPose(edge.players[0]).coast, 0)
assert.equal(edge.players[1].brake, 744)
assert.equal(edge.players[0].brake, 0)
const ordered = press()
until(ordered, 840, t => [{ edges: t === 710 ? [{ seq: 2, response: 701 / 60, action: true }] :
  t === 742 ? [{ seq: 1, response: 700 / 60, action: true }] : [] }])
assert.equal(ordered.players[0].brake, 701)
assert.equal(ordered.players[0].mm, 1)

function masked(s) {
  const guest = JSON.parse(JSON.stringify(s, (k, v) => k === 'private' || k === 'seed' ? undefined : v))
  guest.players.forEach((p, i) => {
    for (const fn of [cue, controlsFor, role, actionWave]) assert.deepEqual(fn(guest, i), fn(s, i))
    assert.ok(cue(guest, i).length <= 100)
    assert.ok(Number.isSafeInteger(actionWave(guest, i)) && actionWave(guest, i) >= 0)
    assert.deepEqual([p.points, p.credits, p.node], [i, i + 3, 42])
    for (const key of ['x', 'y', 'z', 'vx', 'vz', 'angle', 'score']) assert.ok(Number.isFinite(p[key]))
  })
  assert.match(cue(guest, 0, true), /^P1 .+ · P2 .+/)
  assert.ok(!('teams' in guest.event))
}
const job = start('fanfold', 1811, 1)
const fresh = structuredClone(job)
swapJobs(job)
assert.equal(role(job, 0), 'Runner')
assert.equal(role(job, 1), 'Operator')
assert.equal(controlsFor(job, 1).control, 'steer')
assert.equal(controlsFor(job, 0).action, 'Hop')
assert.equal(job.seed, fresh.seed)
masked(job)
swapJobs(job)
assert.deepEqual(job, fresh)
swapJobs(job)
until(job, 840, t => [{ x: t < 12 ? 1 : 0, action: t === 172 }])
assert.ok(job.players[0].active)
assert.ok(job.players[1].active)
assert.equal(swapJobs(job).event.solo, 1)

for (let h = 1; h <= 8; h++) {
  for (const n of new Set([Math.max(4, h), Math.max(4, h + h % 2)])) {
    for (const { id } of games) {
      const s = start(id, 451 * h + 97 * n, h, n, false)
      masked(s)
      if (id === 'porters') {
        assert.equal(porterCrates(s.event).length, 3)
        assert.equal(porterCrates(s.event)[0].eta, 120)
      }
      until(s, 180)
      masked(s)
      until(s, 840)
      masked(s)
      assert.ok(s.players.slice(0, h).every(p => p.score === 0))
      const frozen = structuredClone(s)
      step(s, s.players.map(() => ({ x: 1, z: 1, action: true })))
      assert.deepEqual(s, frozen)
    }
  }
}
for (const { id } of games) {
  const s = start(id, 43210, 8)
  until(s, 840, () => s.players.map(() => ({ action: true, wave: 0 })))
  if (id === 'softstop') {
    assert.ok(s.players.every(p => p.brake === 1 && p.score === 5))
  } else assert.ok(!scores(s).some(Boolean))
}

for (let seed = 1; seed <= 40; seed++) {
  const rain = start('irisrain', seed * 6579, 8)
  until(rain, 840, followOpening)
  assert.ok(rain.players.every(p => p.score === 5))
  const press = start('softstop', seed * 2357, 8)
  until(press, 792)
  assert.ok(press.players.every(p => p.hit > 0 && p.hit < 792 && !p.mm))
  const carrier = start('porters', seed * 8339, 8)
  const rows = [...carrier.event.rows, ...carrier.event.private.rows]
  assert.equal(rows.length, 7)
  for (const row of rows) {
    for (const delta of [0, 32, 64, 96, 128]) {
      const crates = porterCrates({ rows: [row] }, row.at + delta).sort((a, b) => a.x - b.x)
      const z = crates[0].z
      const openings = crates.slice(1).map((c, i) =>
        Math.min(porterDeck(z), c.x - c.hx) - Math.max(-porterDeck(z), crates[i].x + crates[i].hx))
      assert.ok(Math.max(...openings) > 1.3)
    }
  }
}
// One human, three simulated seats. Every family should permit both
// bot successes and mistakes. The bridge host sweeps on a fixed rhythm.
for (const { id } of games) {
  let successful = 0, mistakes = 0, operatorWins = 0
  for (let seed = 0; seed < 40; seed++) {
    const s = start(id, seed, 1)
    until(s, 840, t => id === 'fanfold' ? [{ x: Math.floor((t + 12) / 170) % 2 ? 1 : -1 }] : [])
    successful += s.players.slice(1).filter(p => p.score).length
    mistakes += s.players.slice(1).filter(p => p.out || p.hit).length
    operatorWins += Number(s.players[0].score === 5)
  }
  assert.ok(successful > 0 && mistakes > 0)
  if (id === 'fanfold') assert.ok(operatorWins > 0 && operatorWins < 40)
  console.log(id, 'solo trials · bot awards', successful, 'falls or hits', mistakes)
}
console.log('Squalls passed. Replay 0/42/48/49, stale attempts, idle and spam, both jobs, 1–8 humans, Wingmates fill, guests, frozen scores, 40 course seeds.')
