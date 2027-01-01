import assert from 'node:assert/strict'
import {
  games, setup, step, advancePrivate, controlsFor, actionWave, cue, role, branchPoint,
  hullRadius, huskMesh, ribPoint, gustAt, bootRadius, barkPoint, rideTicks
} from '../site/challenges/runways.js'

const none = () => ({})
const inventory = ['dial', 'twin', 'guard']
function start(id, seed, humans = 4, wingmates = false) {
  const n = Math.max(4, humans + (wingmates && humans % 2 ? 1 : 0))
  const players = Array.from({ length: n }, (_, i) => ({
    credits: 15 + i, cores: 3, points: 32, gear: [...inventory]
  }))
  const s = { id, seed, humans, players }
  setup(s)
  return s
}

// Controllers read only public surfaces and their own pilot.
function run(s, drive = none, stop = 840) {
  while (s.event.tick < stop) {
    const inputs = s.players.slice(0, s.humans).map((p, i) => drive(s.event, p, i))
    step(s, inputs, 1 / 60)
  }
  return s.players
}
function guest(s) {
  return JSON.parse(JSON.stringify(s, (k, v) => {
    if (k === 'private' || k === 'seed') return undefined
    assert.ok(v !== undefined && !(v instanceof Map))
    if (typeof v === 'number') assert.ok(Number.isFinite(v))
    return v
  }))
}
const bank = (e, p) => branchPoint(e, p.distance + 1.25).curve * p.speed * 25 - .6 * p.offset - 6 * p.vx
const results = s => s.players.map(p => [p.finish, p.score])

// 1801. Reproduce the same bend, load and entry speed in each lane.
{
  const s = start('branchline', 1801)
  const [clean, empty, wide] = s.players
  for (const p of s.players) {
    const { x, y, z } = branchPoint(s.event, 12.3, -1.4)
    Object.assign(p, { distance: 12.3, offset: -1.4, speed: .14, air: 1, x, y, z })
  }
  function drive(e, p, i) {
    const x = p.tick < 75 ? (i === 2 ? 0 : .44) : bank(e, p)
    return { x, action: (i === 1 && p.tick === 0) || (p.tick >= 110 && p.tick % 55 === 0) }
  }
  let folded = 0, contact = 0
  for (let t = 1; t <= 110; t++) {
    const wasFolded = empty.fold > 0
    run(s, drive, t)
    if (wasFolded || empty.fold > 0) folded++
    assert.equal(empty.fold, Math.max(0, 78 - t))
    if (empty.rub) {
      assert.equal(empty.offset, hullRadius - branchPoint(s.event, empty.distance).width)
      contact ||= t
    }
    assert.equal(empty.air, Math.floor((t - 1) / 54))
    assert.equal(clean.air, Math.min(3, 1 + Math.floor(t / 54)))
    if (t < 78) assert.equal(controlsFor(s, 1).control, 'steer')
  }
  assert.equal(folded, 78)
  assert.equal(controlsFor(s, 1).action, 'Puff')
  run(s, drive)
  assert.ok(contact && clean.miss < 0 && wide.miss === 75)
  assert.deepEqual(results(s).slice(0, 3), [[491, 6], [528, 5], [542, 5]])
  const exit = start('branchline', 1801)
  for (const p of exit.players) Object.assign(p, { distance: 24.2, speed: .14 })
  run(exit, (e, p, i) => ({ x: bank(e, p), action: !i && !p.tick }))
  assert.deepEqual(results(exit).slice(0, 2), [[477, 6], [491, 5]])
  console.log('1801 first outside rub', contact, 'bend, straight', results(s), results(exit))
}

// 1802. A tap uses the teeth shown one step earlier. Vary only the
// second shift, except for P4 whose entire run starts 30 ticks later.
{
  const s = start('husk', 1802)
  s.event.teeth = [0, 114, 258, 340]
  const [early, on, late, delayed] = s.players
  assert.deepEqual(controlsFor(s, 0), { control: 'tap', action: 'Gear up' })
  assert.equal(cue(s, 0), 'Tap to launch · 0 m')
  const mesh = p => huskMesh(s.event, p)
  const drive = (e, p, i) => ({
    action: !p.huskGear ? p.tick === (i === 3 ? 30 : 0) :
      p.huskGear === 2 && p.miss < 0 ? p.tick === [257, 258, 291, 288][i] : mesh(p).ready
  })
  run(s, drive, 257)
  assert.match(cue(s, 0), /^Wait · /)
  assert.ok(!mesh(early).ready && !mesh(early).late)
  run(s, drive, 258)
  assert.equal(early.miss, 258)
  assert.equal(early.cooldown, 33)
  assert.ok(mesh(on).ready && !mesh(delayed).ready)
  assert.match(cue(s, 1), /^Gear up! · /)
  assert.equal(controlsFor(s, 0).control, 'watch')
  const before = early.y
  for (let t = 259; t <= 291; t++) {
    assert.equal(early.cooldown, 292 - t)
    const inputs = s.players.map((p, i) => i ? drive(s.event, p, i) : { action: true })
    step(s, inputs, 1 / 60)
    assert.equal(early.huskGear, 2)
    assert.equal(early.rpm, 0)
    assert.equal(mesh(late).ready, t <= 290)
    if (t === 259) assert.equal(on.rpm, 41)
    if (t === 288) assert.ok(mesh(delayed).ready)
  }
  assert.ok(mesh(late).late && early.y < before && !early.cooldown)
  assert.match(cue(s, 2), /^Late · Gear up · /)
  assert.equal(controlsFor(s, 0).action, 'Gear up')
  run(s, drive, 292)
  assert.equal(late.rpm, 1)
  run(s, drive)
  assert.ok(early.finish > on.finish && late.finish > on.finish)
  for (const p of s.players) {
    assert.equal(p.huskGear, 4)
    assert.deepEqual(p.gear, inventory)
  }
  assert.equal(delayed.finish, on.finish + 30)
  assert.deepEqual(s.players.map(p => p.score), [5, 6, 5, 5])
  console.log('1802 early, meshed, late, delayed launch', results(s))
}

function walk(e, p, shortcut, tick = p.tick + 1) {
  if (!p.side) return { x: e.short[p.junction] * (shortcut ? 1 : -1) }
  const w = gustAt(e, tick)
  if (Math.abs(w) > .25) return { x: -Math.sign(w) }
  if (Math.abs(p.offset) > .42) return { x: -Math.sign(p.offset) }
  return { z: -1 }
}

// A stationary lean selects the rib before the first forward step.
{
  const s = start('windstitch', 1803, 2)
  s.event.gusts = []
  s.event.short[0] = 1
  const [left, right] = s.players
  assert.equal(cue(s, 0), '1/3 · Choose a rib')
  step(s, [{ x: -1 }], 1 / 60)
  assert.deepEqual([left.side, left.distance], [-1, 0])
  assert.equal(cue(s, 0, true), 'P1 1/3 · Walk ↑ · P2 1/3 · Choose a rib')
  step(s, [{}, { x: 1 }], 1 / 60)
  assert.deepEqual([right.side, right.distance], [1, 0])
  assert.equal(cue(s, 1), '1/3 · Walk ↑')
  step(s, [{ z: -1 }], 1 / 60)
  assert.ok(left.distance > 0)
  assert.equal(cue(s, 0), '1/3 · Walk ↑')
  run(s, (e, p, i) => i ? {} : { z: -1 }, 197)
  assert.equal(cue(s, 0, true), 'P1 2/3 · Choose a rib · P2 1/3 · Walk ↑')
  step(s, [{}, { z: -1 }], 1 / 60)
  run(s, (e, p, i) => i ? { x: 1 } : {}, 215)
  assert.equal(cue(s, 1), '1/3 · Center')
}

// 1803. Keep a frame-by-frame input recording and reverse only the gust.
{
  const s = start('windstitch', 1803)
  s.event.gusts = [{ start: 128, dir: 1 }, { start: 404, dir: -1 }]
  s.event.short = [1, -1, 1]
  const reverse = structuredClone(s)
  reverse.event.gusts[0].dir *= -1
  const [lean, straight] = s.players
  const trace = []
  function drive(e, p, i) {
    const input = i === 1 && p.tick >= 127 && p.tick < 175 ? { z: -1 } : walk(e, p, i !== 2)
    if (!i) trace.push(input)
    assert.ok(!input.x || !input.z)
    return input
  }
  run(s, drive, 148)
  assert.equal(straight.miss, 148)
  assert.equal(cue(s, 0), '1/3 · Lean ←')
  assert.equal(cue(s, 1), '1/3 · Rescue')
  assert.ok(straight.offset + bootRadius > ribPoint(s.event, 0, 1, straight.distance).width)
  assert.ok(lean.distance < straight.distance && !lean.stun)
  run(s, drive, 195)
  assert.equal(straight.stun, 1)
  run(s, drive, 196)
  assert.deepEqual([straight.stun, straight.junction, straight.distance, straight.side], [0, 0, 0, 0])
  assert.equal(cue(s, 1), '1/3 · Choose a rib')
  run(s, drive)
  run(reverse, (e, p) => trace[p.tick], 149)
  assert.equal(reverse.players[0].miss, 149)
  assert.deepEqual(results(s).slice(0, 3), [[545, 6], [698, 5], [695, 5]])
  console.log('1803 corrected, straight, sheltered', results(s), 'opposite wind slip', reverse.players[0].miss)
}

// 1804. Scout and follower can both take the same route. An untested
// line never appears in the guest view, even after the race is over.
{
  function escape(center) {
    const s = start('barkecho', 1804)
    s.event.private.rises = [0, 0, 0]
    const [scout, follower] = s.players
    function drive(e, p, i) {
      if (i >= 2 || p.ride || p.finish) return {}
      if (!i && e.tick < 15) return { x: !center || !e.tick ? -1 : 0, action: e.tick === 14 }
      if (i && e.tick < 42) return {}
      return { x: -1, action: true }
    }
    run(s, drive, 14)
    assert.ok(guest(s).event.marks.flat().every(m => m === null))
    run(s, drive, 15)
    const line = center ? 1 : 0
    assert.deepEqual(s.event.marks[0][line], { start: 15, rise: !center })
    assert.equal(actionWave(s, 0), 1)
    run(s, drive, 42)
    const pos = barkPoint(0, line, !center, 1 - (rideTicks - 27) / rideTicks)
    assert.deepEqual({ x: scout.x, y: scout.y, z: scout.z }, pos)
    assert.equal(follower.attempt, 0)
    run(s, drive, 84)
    assert.equal(scout.junction, center ? 0 : 1)
    assert.equal(scout.ride, 0)
    assert.equal(scout.line, -1)
    run(s, drive)
    assert.equal(s.event.marks[0][2], null)
    assert.equal(follower.finish, 288)
    assert.equal(scout.attempt, center ? 4 : 3)
    return results(s)
  }
  const loop = escape(true), rise = escape(false)
  assert.deepEqual(loop.slice(0, 2).map(r => r[1]), [5, 6])
  assert.deepEqual(rise.slice(0, 2).map(r => r[1]), [6, 5])
  const s = start('barkecho', 1804, 8)
  s.event.private.rises = [2, 0, 1]
  const same = () => ({ x: -1, wave: 0, action: true })
  run(s, same, 83)
  assert.deepEqual(s.event.marks[0][0], { start: 13, rise: false })
  assert.ok(s.players.every(p => !p.steered && p.attempt === 1))
  run(s, () => ({ wave: 0, action: true }), 84)
  run(s, same, 97)
  assert.ok(s.players.every(p => p.line === 0 && p.attempt === 1 && !p.ride))
  run(s, () => ({ x: -1, wave: 1, action: true }), 98)
  assert.ok(s.players.every(p => p.attempt === 2 && p.ride === 69))
  console.log('1804 scout loops, scout rises', loop, rise)
}

// Delayed final valid response. Neutral release after the tap must leave
// the tap's own direction intact. A future frame and repeats do nothing.
for (const id of ['branchline', 'husk', 'windstitch']) {
  function playback(at, delay) {
    const s = start(id, 714)
    const first = { response: at / 60, x: 1, z: 0, action: true, seq: 2 }
    const release = { ...first, x: 0, action: false, seq: 3 }
    for (let tick = 1; tick <= 840; tick++) {
      const edges = tick === at + delay + 1 ? [release, first, first] : []
      if (tick === 1) edges.push({ ...first, response: 792 / 60, seq: 19 })
      step(s, [{ edges }], 1 / 60)
      if (tick < 840) {
        assert.equal(s.event.phase, tick >= 792 ? 'transit' : 'live')
        assert.ok(s.players.every(p => !p.score))
      }
    }
    return s.players[0]
  }
  for (const at of [0, 100, 790, 791]) {
    const direct = start(id, 714)
    const predicted = guest(direct).players[0]
    const frozen = Object.freeze({ ...guest(direct).event, time: 5000, tick: 999 })
    for (let t = 1; t <= 792; t++) {
      const input = at === t - 1 ? { x: 1, action: true } : {}
      advancePrivate(id, frozen, predicted, input, t)
      step(direct, [input], 1 / 60)
    }
    run(direct)
    predicted.score = direct.players[0].score
    assert.deepEqual(predicted, direct.players[0])
    for (const delay of [0, 42, 48]) assert.deepEqual(playback(at, delay), predicted)
    assert.deepEqual(playback(at, 49), run(start(id, 714))[0])
    assert.notDeepEqual(playback(at, 49), predicted)
  }
}

// Score reconciliation uses the final possible correction, including a
// gear transfer which tips the carriage across the finish on step 792.
{
  function close(delay) {
    const s = start('husk', 702)
    run(s, () => ({ edges: [] }), 791)
    const p = s.players[0]
    Object.assign(p, { y: s.event.height - .151, huskGear: 3, shaft: s.event.teeth[3], rpm: 60 })
    for (let t = 792; t <= 840; t++) {
      const edges = t === 792 + delay ? [{ seq: 1, response: 791 / 60, action: true }] : []
      step(s, [{ edges }], 1 / 60)
      if (t < 840) assert.equal(p.score, 0)
    }
    assert.deepEqual(p.gear, inventory)
    return results(s)[0]
  }
  assert.deepEqual(close(48), [792, 6])
  assert.deepEqual(close(49), [null, 0])
}

function deliberate(id, e, p) {
  if (p.finish || p.stun) return {}
  if (id === 'branchline') return { x: Math.round(bank(e, p)), action: p.air === 3 }
  if (id === 'husk') return { action: !p.huskGear || huskMesh(e, p).ready }
  if (id === 'windstitch') return walk(e, p, true)
  if (p.ride) return {}
  const marks = e.marks[p.junction]
  let pick = marks.findIndex(m => m?.rise)
  if (pick < 0) pick = marks.indexOf(null)
  return { x: pick === 1 && !p.steered ? 1 : pick - 1, action: p.line === pick }
}

// No leaked paths, other pilots' states or host time needed for input,
// public readouts, or replay. Try both fills at every human count.
for (const { id, targets } of games) {
  const quiet = start(id, 1, 8)
  run(quiet)
  assert.ok(quiet.event.noFinish && quiet.players.every(p => !p.score && !p.finish))
  assert.equal(cue(quiet, 0), 'No finish')
  assert.equal(targets.length, 8)
  // Simulate fixed-step batches for three presentation rates. The
  // fixture samples the same inputs on the same simulation steps.
  function batch(hz) {
    const s = start(id, 7432, 2)
    for (let frame = 1; frame <= hz * 14; frame++) {
      run(s, (e, p) => deliberate(id, e, p), Math.floor(frame * 60 / hz))
    }
    return guest(s)
  }
  const normal = batch(60)
  assert.deepEqual(batch(30), normal)
  assert.deepEqual(batch(120), normal)
  for (let humans = 1; humans <= 8; humans++) for (const pairs of [false, true]) {
    const s = start(id, 7711 + humans, humans, pairs)
    for (const to of [0, 42, 173, 421, 792, 839, 840]) {
      run(s, (e, p) => deliberate(id, e, p), to)
      const view = guest(s)
      assert.equal(view.event.private, undefined)
      assert.equal(view.seed, undefined)
      for (const [i, p] of s.players.entries()) {
        assert.deepEqual([p.credits, p.cores, p.points], [15 + i, 3, 32])
        assert.deepEqual(p.gear, inventory)
        assert.equal(role(view, i), '')
        assert.deepEqual(controlsFor(view, i), controlsFor(s, i))
        assert.equal(actionWave(view, i), actionWave(s, i))
        assert.equal(cue(view, i), cue(s, i))
        assert.ok(cue(view, i).length <= 100)
        assert.match(cue(view, i, true), /^P1 .+ · P2 .+/)
        if (to < 840) assert.equal(p.score, 0)
      }
    }
    assert.ok(s.players.slice(0, humans).every(p => p.score > 0), id + ' ' + humans)
    assert.equal(s.event.phase, 'reveal')
    const before = structuredClone(s)
    step(s, [{ x: 1, action: true }], 1 / 60)
    assert.deepEqual(s, before)
  }
}

// Compare blind patterns with visible cues on identical courses. Rotate
// the five strategies through human seats, including small crews. The
// second pass measures fuel with every human actually trying to finish.
for (const { id, targets } of games) {
  function strategy(e, p, i) {
    if (i === 0) return deliberate(id, e, p)
    if (i === 1) return {}
    if (i === 2) return id === 'windstitch' ? { z: -1 } : { x: 1 }
    if (i === 3) return { action: true }
    const t = e.tick
    return { action: id === 'husk' ? [0, 124, 258, 375].includes(t) : t % 54 === 0,
      x: t % 144 < 12 ? -1 : 0, z: t % 144 >= 12 ? -1 : 0 }
  }
  const fuel = Array(8).fill(0), total = [0, 0, 0, 0, 0]
  let botFinishes = 0
  for (let humans = 1; humans <= 8; humans++) {
    const finishes = [0, 0, 0, 0, 0]
    for (let seed = 1801; seed <= 1840; seed++) {
      for (let offset = 0; offset < 5; offset += humans) {
        const s = start(id, seed, humans)
        run(s, (e, p, i) => strategy(e, p, (offset + i) % 5))
        for (let i = 0; i < humans && offset + i < 5; i++) {
          if (s.players[i].score) finishes[offset + i]++
        }
      }
      const crew = start(id, seed, humans)
      run(crew, (e, p) => deliberate(id, e, p))
      const bots = crew.players.slice(humans)
      const botScore = bots.reduce((n, p) => n + p.score, 0)
      if (humans === 1) botFinishes += bots.filter(p => p.finish).length
      assert.ok(botScore < targets[humans - 1])
      if (crew.players.reduce((n, p) => n + p.score, 0) >= targets[humans - 1]) fuel[humans - 1]++
    }
    finishes.forEach((n, i) => { total[i] += n })
    assert.equal(finishes[1], 0)
    assert.ok(finishes[0] >= 38 && finishes[0] > Math.max(...finishes.slice(1)))
    assert.ok(fuel[humans - 1] >= 30)
  }
  console.log(id, '40 seeds × 8 sizes. Finishes (cue, idle, held, repeated, cadence)', total,
    'fuel by crew size', fuel, 'solo bots finished', botFinishes, '/ 120')
}
console.log('Runways passed. Private correction, four races, public state, both fills and fixed-step scoring.')
