import assert from 'node:assert/strict'
import * as rim from '../site/challenges/rimworks.js'

const compass = [{ z: -1 }, { x: 1 }, { z: 1 }, { x: -1 }]
const scores = s => s.players.map(p => p.score)
const idle = () => ({})
const sweep = t => ({ x: t % 36 < 18 ? -1 : 1 })
const next = (s, input) => rim.step(s, input, 1 / 60)
const fields = ['x', 'y', 'z', 'vx', 'vz', 'angle', 'score']
const competition = id => id !== 'bellows'
function create(id, humans = 4, seed = 79, pairs = false, practice = true) {
  const n = Math.max(4, humans + (pairs ? humans % 2 : 0))
  const players = Array.from({ length: n }, (_, i) => ({ badge: i, credits: 12, points: 25 }))
  const s = { id, humans, players, seed, phase: 'ready', practice }
  rim.setup(s)
  return s
}

function inspect(s) {
  const { private: hidden, ...event } = s.event
  const view = JSON.parse(JSON.stringify({ ...s, seed: undefined, event }))
  assert.match(rim.cue(view, 0, true), /^P1 .+ · P2 .+/)
  s.players.forEach((p, i) => {
    assert.equal(p.badge, i)
    assert.equal(p.credits, 12)
    assert.equal(p.points, 25)
    assert.ok(fields.every(k => Number.isFinite(p[k])))
    assert.equal(rim.actionWave(view, i), 0)
    assert.equal(rim.role(view, i), rim.role(s, i))
    assert.deepEqual(rim.controlsFor(view, i), rim.controlsFor(s, i))
    assert.equal(rim.cue(view, i), rim.cue(s, i))
    if (s.id === 'dimple') for (const b of p.balls) {
      assert.ok(Math.hypot(b.x, b.z) <= 2.31 + 1e-8)
      assert.ok(Number.isFinite(b.vx + b.vz))
    }
  })
  return JSON.stringify(view).length
}

function play(s, drive, hz = 60, check) {
  const e = s.event
  s.phase = 'play'
  for (let frame = 1; frame <= hz * 14; frame++) {
    while (e.tick < Math.floor(frame * 60 / hz)) {
      const inputs = Array.from({ length: s.humans }, (_, i) => drive(s.players[i], e.tick, i, s))
      next(s, inputs)
      if (check) check(s)
      if (competition(s.id) && e.tick < 840) assert.ok(s.players.every(p => p.score === 0))
      if (e.tick === 792) assert.equal(e.phase, competition(s.id) ? 'transit' : 'live')
    }
  }
  assert.equal(e.tick, 840)
  assert.equal(e.time, 14)
  assert.equal(e.phase, 'reveal')
  assert.equal(e.private, undefined)
  assert.ok(s.players.every(p => Number.isInteger(p.score) && p.score >= 0 && (!p.score || p.helped)))
  inspect(s)
  const end = JSON.stringify(s)
  next(s, [])
  assert.equal(JSON.stringify(s), end)
  return s
}

function batch(id, humans, driver, check) {
  let reference
  for (const hz of [30, 60, 120]) {
    const s = play(create(id, humans), driver(), hz, check)
    if (reference) assert.deepEqual(s, reference)
    reference = s
  }
  return reference
}

// Use a cardinal key every 200 ms. Brake about nine ticks before the aim
// point and steer the second bead only after the first has settled.
function steer(p) {
  if (p.finish || p.flip) return {}
  const i = p.balls.findIndex(b => b.seat < 0)
  const b = p.balls[i], h = rim.dimpleFace(p.face).holes[i]
  const x = h.x - b.x - .15 * b.vx, z = h.z - b.z - .15 * b.vz
  return Math.abs(x) > Math.abs(z) ? { x: Math.sign(x) } : { z: Math.sign(z) }
}

function careful() {
  const held = []
  return (p, t, i, s) => {
    if (s.id === 'corkscrew') return p.lift && !p.cooldown && t % 24 === 0 ? compass[p.next] : {}
    if (s.id === 'bellows') return sweep(t)
    if (s.id === 'pumice') return { x: p.side, action: p.ready && p.air % 30 === 15 }
    if (t % 12 === 0) held[i] = steer(p)
    return held[i]
  }
}

// The first eight deliberate folds pass identically at key, touch drag
// and D-pad magnitudes. A twenty-change two-direction waggle stalls.
const cape = batch('corkscrew', 4, () => {
  let first
  return (p, t, i) => {
    first ??= p.next
    if (t < 48 || t >= 288) return {}
    const k = i === 3 ? Math.floor((t - 48) / 12) % 2 : Math.floor((t - 48) / 30)
    const { x = 0, z = 0 } = compass[(first + k) % 4]
    const scale = [1, .53, .95, 1][i]
    return { x: x * scale, z: z * scale }
  }
})
assert.deepEqual(scores(cape), [8, 8, 8, 2])
assert.equal(cape.players[0].angle, 4 * Math.PI)
const fresh = create('corkscrew')
const corner = fresh.players[0].next
for (let t = 0; t < 445; t++) next(fresh, [compass[corner]])
assert.equal(fresh.players[0].turns, 0)
next(fresh, [{}])
next(fresh, [compass[corner]])
assert.equal(fresh.players[0].turns, 1)
for (let k = 0; k < 15; k++) next(fresh, [{}])
next(fresh, [compass[(corner + 1) % 4]])
assert.equal(fresh.players[0].turns, 1)
next(fresh, [{}])
next(fresh, [compass[(corner + 1) % 4]])
assert.equal(fresh.players[0].turns, 2)
console.log('Corkscrew seed 79, steps 49–288', scores(cape))

for (const n of [4, 8]) {
  const equal = batch('bellows', n, () => (_, t) => sweep(t), s => assert.equal(s.event.divider, 0))
  assert.equal(equal.event.winner, 'held')
  assert.deepEqual(scores(equal), Array(n).fill(2))
  const lead = play(create('bellows', n), (_, t, i) => i && t < 72 ? {} : sweep(t))
  assert.equal(lead.event.winner, 'held')
  assert.ok(Math.abs(lead.event.divider - .76) < .0001)
  const win = play(create('bellows', n), (_, t, i) => i ? { x: t % 2 ? .5 : -.5 } : sweep(t))
  assert.equal(win.event.winner, 'solo')
  assert.equal(win.players[0].strokes, 3)
  assert.deepEqual(scores(win), [5, ...Array(n - 1).fill(0)])
  const crew = play(create('bellows', n), (_, t, i) => i > 1 ? sweep(t) : {})
  assert.equal(crew.event.winner, 'crew')
  assert.deepEqual(scores(crew), [0, 0, ...Array(n - 2).fill(5)])
  const one = play(create('bellows', n), (_, t, i) => i === 1 && t < 36 ? sweep(t) : {})
  assert.deepEqual(scores(one), [0, 2, ...Array(n - 2).fill(0)])
  console.log('Bellows seed 79, seats', n, 'held lead', lead.event.divider.toFixed(2), 'solo stop', win.event.decided)
}
const swap = create('bellows', 1)
assert.equal(rim.role(swap, 0), 'Operator')
rim.swapJobs(swap)
assert.equal(rim.role(swap, 0), 'Crew')
assert.equal(swap.event.solo, 1)
play(swap, careful())
rim.swapJobs(swap)
assert.equal(swap.event.solo, 1)
const tour = create('bellows', 8, 43, false, false)
const assignment = new Set([tour.event.solo])
for (let k = 1; k < 8; k++) {
  rim.setup(tour)
  assignment.add(tour.event.solo)
}
assert.equal(assignment.size, 8)

// First two pilots launch identically. Only one changes sides at the
// first landing. Last two add the same single stroke at opposite ends.
const skip = batch('pumice', 4, () => (p, t, i) => {
  const flex = i < 2 ? p.flight < 2 : p.flight === (i === 2 ? 0 : 3)
  return { x: p.side * (i === 1 && p.flight === 1 ? -1 : 1), action: flex && p.air === 15 }
}, s => {
  const [a, b] = s.players
  if (s.event.tick <= 234) assert.equal(a.distance, b.distance)
  assert.ok(s.players.every(p => p.y === a.y))
  if ([234, 396, 558, 720].includes(s.event.tick)) assert.equal(a.y, 0)
})
assert.deepEqual(skip.players.map(p => p.strokes), [2, 1, 1, 1])
assert.ok(skip.players[0].score > skip.players[1].score)
assert.ok(skip.players[1].miss > 234)
assert.ok(skip.players[2].score > skip.players[3].score)
assert.ok(skip.players.every(p => p.score === Math.floor(p.distance * 10)))
console.log('Pumice seed 79, first landing 234, dm', scores(skip))

// Identical launches diverge at tick 36. Braking catches the first bead,
// accelerating past it vaults the lip. The seated bead stays fixed.
const brake = create('dimple')
let vaulted = false
for (let t = 0; t < 75; t++) {
  next(brake, [{ x: 1 }, { x: t < 35 ? 1 : -1 }])
  const [fast, slow] = brake.players
  if (t < 35) assert.deepEqual(fast.balls, slow.balls)
  if (fast.balls[0].vault > 0) vaulted = true
  if (t >= 50) {
    assert.equal(fast.balls[0].seat, -1)
    assert.equal(slow.balls[0].seat, 0)
    assert.equal(slow.balls[0].x, rim.dimpleFace(0).holes[0].x)
  }
}
assert.ok(vaulted)
const duel = batch('dimple', 4, () => {
  const drive = careful()
  return (p, t, i, s) => {
    if (i === 0 && p.face === 1 && t < 300 || i === 1 && t < 48 || i === 3) return {}
    return drive(p, t, i, s)
  }
}, s => {
  if (s.event.tick === 135) assert.ok(s.players[0].face > s.players[1].face)
})
assert.deepEqual(scores(duel), [0, 5, 5, 0])
assert.ok(duel.players[1].finish > duel.players[2].finish)
assert.ok(duel.players[0].finish > duel.players[1].finish)
const band = create('dimple', 8)
band.event.tick = 839
;[23, 24, 24, 47, 48, 47, null, null].forEach((finish, i) => { band.players[i].finish = finish })
next(band, [])
assert.deepEqual(scores(band), [5, 0, 5, 5, 0, 5, 0, 0])
console.log('Dimple seed 79, first seated', brake.players[1].strike, 'finishes', duel.players.map(p => p.finish))

// Private steering corrections arrive after the pose on the host. The
// untouched neighbor must not rewind, including on the last drain.
function record(id) {
  const drive = careful(), s = create(id), trace = new Map()
  let stick = {}, seq = 0
  for (let t = 0; t < 792; t++) {
    const sample = drive(s.players[0], t, 0, s)
    const { x = 0, z = 0, action = false } = sample
    if (x !== stick.x || z !== stick.z || action) {
      trace.set(t, [{ x, z, action, seq: ++seq, response: t / 60 }])
      stick = { x, z }
    }
    next(s, [sample])
  }
  return trace
}

for (const id of ['corkscrew', 'pumice', 'dimple']) {
  const trace = record(id)
  const replay = delay => play(create(id), (p, t, i) => i > 0 ? {} : { edges: trace.get(t - delay) ?? [] })
  const direct = replay(0)
  assert.ok(direct.players[0].score > 0)
  for (const delay of [42, 48]) assert.deepEqual(replay(delay), direct)
  assert.equal(replay(49).players[0].score, 0)
}
const last = create('dimple')
for (let t = 0; t < 840; t++) {
  const edge = { x: -1, z: 0, seq: 1, response: 791 / 60 }
  next(last, [{ edges: t === 839 ? [edge, edge] : [] }, { edges: [] }])
}
assert.equal(last.players[0].tiltX, -1)
assert.equal(last.players[1].tiltX, 0)
assert.equal(last.players[0].tick, 792)
const tap = create('pumice')
const x = tap.players[0].side
for (let t = 0; t <= 137; t++) {
  const press = { x, z: 0, seq: 1, action: true, response: 87 / 60 }
  const release = { ...press, x: 0, seq: 2, action: false }
  next(tap, [{ edges: t === 134 ? [release] : t === 135 ? [press, press] : [] }])
}
assert.equal(tap.players[0].strokes, 1)
assert.equal(tap.players[0].lean, 0)

// Four simultaneous traces at each display rate. A held direction, idle
// input and button mashing cannot defeat an accurate player.
const mash = (p, t) => ({ x: t % 2 ? 1 : -1, action: true })
for (const { id, targets, control, action } of rim.games) {
  assert.equal(targets.length, 8)
  assert.ok(targets.every(n => Number.isInteger(n) && n > 0))
  const s = create(id)
  assert.deepEqual(rim.controlsFor(s, 0), { control, action })
  if (id !== 'bellows') {
    const original = structuredClone(s)
    rim.swapJobs(s)
    assert.deepEqual(s, original)
  }
  const mixed = batch(id, 4, () => {
    const drive = careful()
    return (p, t, i, state) => i === 0 ? drive(p, t, i, state) :
      i === 1 ? mash(p, t) : i === 2 ? { x: 1, action: t % 6 === 0 } : {}
  })
  assert.ok(mixed.players.slice(1).every(p => p.score < mixed.players[0].score))
  assert.equal(mixed.players[3].score, 0)
  console.log(id, 'deliberate / mash / held with taps / idle', scores(mixed))

  let peak = 0
  const totals = []
  for (let humans = 1; humans <= 8; humans++) {
    const seed = 32471 * humans
    const run = () => play(create(id, humans, seed), careful(), 60, state => {
      if (state.event.tick % 60 === 0) peak = Math.max(peak, inspect(state))
    })
    const active = run()
    assert.deepEqual(run(), active)
    const quiet = play(create(id, humans, seed), idle)
    assert.ok(quiet.players.slice(0, humans).every(p => p.score === 0))
    assert.ok(active.players[0].score > 0)
    const total = scores(active).reduce((a, b) => a + b)
    totals.push(total)
    assert.ok(total >= targets[humans - 1], id + ' target unachieved with ' + humans + ' humans')
    if (humans === 5 || humans === 7) {
      const pairs = play(create(id, humans, seed, true, false), careful())
      assert.equal(pairs.players.length, humans + 1)
      if (id === 'dimple') {
        assert.equal(pairs.event.ghost, undefined)
        assert.equal(active.players.at(-1).rival, -1)
        assert.equal(active.event.ghost.rival, humans - 1)
        assert.equal(active.event.ghost.score, 0)
        assert.equal(active.players.length, humans)
      }
    }
    rim.setup(active)
    assert.ok(active.players.every(p => !p.score && !p.helped && p.tick === 0))
    assert.equal(active.event.tick, 0)
  }
  console.log(id, 'active sums at 1–8 humans', totals.join('/'), 'largest sampled simulation JSON', peak)
}
console.log('Rimworks passed. Fixed steps, paired verdicts, masked getters, delayed motion and active targets.')
