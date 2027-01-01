import assert from 'node:assert/strict'
import {
  games, setup, step, cue, controlsFor, role, actionWave, scarReach, scarCut, prismGrains, prismWithin,
  prismValue, prismLens, facetWall, facetHit, replayProspect
} from '../site/challenges/prospectors.js'

const scores = s => s.players.map(p => p.score)
const idle = () => ({})
const mash = () => ({ action: true })
const guest = s => JSON.parse(JSON.stringify(s, (key, v) => ['seed', 'private'].includes(key) ? undefined : v))
const directions = [[-1, 0], [0, -1], [1, 0], [0, 1]]
const ride = stone => ({ x: directions[stone][0], z: directions[stone][1], action: true })
const left = { x: -1, action: true }, right = { x: 1, action: true }

function round(id, humans = 4, seed = 0x581911, n = Math.max(4, humans)) {
  const s = { id, humans, seed, local: humans === 2, phase: 'play',
    players: Array.from({ length: n }, (_, i) => ({ points: i, badge: true, credits: 2 })) }
  setup(s)
  return s
}

// Consume an identical fixed-step trace at several presentation rates.
function play(s, drive = idle, end = 840, hz = 60) {
  const e = s.event, start = e.tick
  for (let frame = 1; e.tick < end; frame++) {
    const until = Math.min(end, start + Math.floor(frame * 60 / hz))
    while (e.tick < until) {
      const inputs = Array.from({ length: s.humans }, (_, i) => drive(e, i, e.tick % 210, s.players[i]))
      step(s, inputs, 1 / 60)
    }
  }
  if (end === 840) {
    assert.equal(e.time, 14)
    assert.equal(e.phase, 'reveal')
    assert.equal(e.private, undefined)
    for (const [i, p] of s.players.entries()) {
      assert.equal(p.badge, true)
      assert.equal(p.points, i)
      assert.equal(p.credits, 2)
      assert.ok(Number.isInteger(p.score) && p.score >= 0)
      assert.equal(controlsFor(s, i).control, 'watch')
    }
  }
  return s
}

// Force the starting order to isolate strategy, including skip and fracture.
function strip(n = 4) {
  const s = round('scarline', n)
  s.event.order = s.players.map((_, i) => i)
  s.event.faults = [4, 8, 14, 19, 24]
  return s
}
for (const n of [4, 8]) {
  const forced = strip(n), e = forced.event
  assert.deepEqual(scarReach(e, 1), [0, 1, 3])
  for (const cut of [1, 3]) assert.deepEqual(scarCut(e, 3, cut), { start: 3, cut, end: 4, lost: true })
  assert.deepEqual(scarCut(e, 2, 3), { start: 2, cut: 3, end: 4, lost: true })
  play(forced, (e, i, t) => t === 135 - 12 * i ? (i ? left : right) : {}, 192)
  assert.equal(e.trail[1].lost, true)
  assert.equal(e.trail[2].start, 4)
  assert.deepEqual(e.trail.map(hit => hit.i), e.order)
  for (const hit of e.trail) assert.ok(scarReach(e, hit.i).includes(hit.start))
  play(forced, idle, 210)
  assert.equal(e.order[0], 2)
  assert.deepEqual(e.lastFaults, [4, 8, 14, 19, 24])
  const safe = play(strip(n), () => left, 192)
  assert.equal(safe.event.trail[1].lost, false)
  const skipped = play(strip(n), (_, i) => i ? left : {}, 192)
  assert.deepEqual(skipped.event.trail[0], { i: 0, start: 0, end: 0, cut: 0, lost: true })
  assert.equal(skipped.event.trail[1].start, 0)
}
const lastCut = play(strip(), (_, i) => i === 2 ? right : i === 3 ? left : {})
assert.deepEqual(scores(lastCut), [0, 0, 5, 0])
assert.ok(lastCut.players[3].out)
assert.equal(lastCut.event.decided, 192)
const scarTie = play(strip(), (_, i) => i < 2 ? left : {})
assert.deepEqual(scores(scarTie), [5, 5, 0, 0])
assert.equal(scarTie.event.decided, 822)

// A first cutter can force ejections without paying the risk of taking
// three when the preceding moves are unknown.
const tactics = [() => 1, () => -1, e => e.order[0] === 0 ? 1 : -1]
const records = tactics.map(choose => {
  let survives = 0, alone = 0
  for (let j = 1; j <= 64; j++) {
    const s = round('scarline', 1, Math.imul(j, 1747417))
    play(s, (e, i, t) => ({ action: t === 53, x: choose(e) }))
    if (s.players[0].score) {
      survives++
      if (s.players.slice(1).every(p => !p.score)) alone++
    }
  }
  return { survives, alone }
})
for (const fixed of records.slice(0, 2)) {
  assert.ok(records[2].survives > fixed.survives)
  assert.ok(records[2].alone > fixed.alone)
}

// Only the concealed stone or the committed choices differ. Public poses,
// clocks, forecasts, controls and cues stay the same until the reveal.
for (const id of ['geode', 'scarline', 'facet']) {
  const a = round(id), b = round(id)
  if (id === 'geode') {
    a.event.private.hollow = 0
    b.event.private.hollow = 1
  }
  const linked = (_, i, t) => t === 10 + 27 * i ? ride(i === 3 ? 1 : 0) : {}
  play(a, id === 'geode' ? linked : (e, i, t) => ({ x: -1, action: t === 30 }), 191)
  play(b, id === 'geode' ? linked : (e, i, t) => ({ x: 1, action: t === 30 }), 191)
  assert.deepEqual(guest(a), guest(b))
  assert.deepEqual(guest(a), guest(play(round(id), idle, 191)))
  for (const state of [a, b]) {
    const view = guest(state)
    assert.equal(cue(state, 0, true), cue(view, 0, true))
    assert.equal(controlsFor(view, 0).control, 'move')
    assert.equal(role(view, 0), '')
    assert.equal(actionWave(view, 0), 0)
    if (id !== 'facet') {
      const original = cue(view, 0, true)
      Object.assign(view.players[0], { aim: 3, locked: true })
      assert.equal(cue(view, 0, true), original)
    }
  }
  play(a, idle, 192)
  play(b, idle, 192)
  if (id === 'geode') {
    assert.deepEqual(scores(a), [0, 0, 0, 5])
    assert.deepEqual(b.players.map(p => p.out), [false, false, false, true])
    assert.deepEqual(a.event.trail.map(h => h.stone), [0, 0, 0, 1])
  } else assert.notDeepEqual(a.event.trail, b.event.trail)
}

const wipe = round('geode')
wipe.event.private.hollow = 3
assert.deepEqual(scores(play(wipe, () => ride(3))), [0, 0, 0, 0])
assert.equal(wipe.event.decided, 192)
const tie = round('geode')
for (let wave = 0; wave < 4; wave++) {
  const e = tie.event
  assert.equal(e.count, wave < 2 ? 4 : 3)
  assert.equal(e.hollow, -1)
  if (wave) assert.equal(e.lastHollow, 1)
  e.private.hollow = 1
  play(tie, (_, i) => ride(i < 2 ? 0 : 1), 210 * (wave + 1))
}
assert.deepEqual(scores(tie), [5, 5, 0, 0])
assert.equal(replayProspect('geode', tie.event, [[0, 0, 1]], 1), null)

for (const id of ['scarline', 'geode', 'facet']) {
  const s = round(id), e = s.event, token = e.token
  play(s, idle, 143)
  const tap = { ...left, wave: 0, token, history: [[0, -1, 0], [143, -1, 0]], response: 143 / 60 }
  step(s, [tap, {}, {}, { ...tap, wave: 2 }])
  assert.equal(e.phase, 'transit')
  play(s, idle, 191)
  step(s, [{ ...right, history: [[0, 1, 0]], response: 143 / 60 }, tap,
    { ...tap, response: 142 / 60, history: [[0, -1, 0]] }, { ...tap, response: 144 / 60 }])
  const results = e.trail.slice().sort((a, b) => a.i - b.i)
  const field = id === 'scarline' ? 'cut' : id === 'geode' ? 'stone' : 'x'
  const hit = id === 'scarline' ? 1 : id === 'geode' ? 0 : -2.35
  const miss = id === 'geode' ? -1 : 0
  assert.deepEqual(results.map(h => h[field]), [hit, hit, miss, miss])
  if (!e.decided) {
    play(s, idle, 210)
    assert.notEqual(e.token, token)
    step(s, [{ ...left, token }, { ...left, wave: 0 }])
    assert.ok(e.private.lanes.every(lane => !lane.lock))
  }
}

// Strike the same rolling choices in different orders. Hold the right
// position to take a critical multiplier on its blank reverse instead.
const sequences = [[5, -2, 2, -2], [-2, 5, -2, 2], [5, -2, 2, -2], [5, -2, 2, -2]]
const facet = round('facet')
for (let wave = 0; wave < 4; wave++) {
  const e = facet.event
  e.faces = [2, 5, -2, 5, 2].map(value => ({ value, offset: -Math.PI }))
  play(facet, (e, i, t) => {
    const value = sequences[i][wave]
    return { x: t < 32 ? value === 5 ? -.5 : value === 2 ? -1 : 0 : 0,
      action: t >= (i === 2 && wave === 1 ? 108 : 54) }
  }, (wave + 1) * 210)
  if (wave === 1) {
    assert.equal(e.trail[2].index, e.trail[0].index)
    assert.equal(e.trail[2].value, 0)
    assert.equal(e.trail[0].value, -2)
  }
}
assert.deepEqual(scores(facet), [24, 12, 14, 24])
assert.equal(replayProspect('facet', {}, [[0, 1, 0], [2, 0, 0]], 70), .13)
for (const history of [[], [[1, 0, 0], [1, 1, 0]], [[3, 0, 0]], [[1, 1, 1]], [[1, NaN, 0]]])
  assert.equal(replayProspect('facet', {}, history, 2), null)

// Verify reachability using the same speed cap and live cycle as the host.
function chip(e, value) {
  for (let t = 38; t < 144; t++) {
    const face = facetWall(e, t).find(f => f.open && f.value === value)
    if (!face) continue
    const history = [[0, face.x / (.065 * t), 0], [t, 0, 0]]
    const x = replayProspect('facet', e, history, t)
    assert.ok(Math.abs(x - face.x) < 1e-8)
    assert.equal(facetWall(e, t)[facetHit(e, t, x)].value, value)
    return { history, action: true, response: t / 60, at: t }
  }
  assert.fail('Missing reachable face ' + value)
}
const plans = new WeakMap()
function compound(e, i, t) {
  if (t === 0 && i === 0) {
    const five = chip(e, 5), double = chip(e, -2)
    plans.set(e, e.wave ? double : five)
  }
  const plan = plans.get(e)
  return t === plan.at ? plan : {}
}
assert.deepEqual(scores(play(round('facet'), compound)), [40, 40, 40, 40])

for (const coord of ['x', 'y', 'z']) {
  const g = { x: 0, y: 0, z: 0, [coord]: prismLens[coord] }
  assert.ok(prismWithin(g))
  assert.ok(!prismWithin({ ...g, [coord]: g[coord] * 1.0001 }))
}
assert.ok(!prismWithin({ x: .9, y: .3, z: .6 }))
const parcel = (...values) => values.map(value => ({ value, inside: true }))
assert.ok(prismValue(parcel(1, 1, 1)) < prismValue(parcel(4)))
assert.equal(prismValue(parcel(1, 4, 1)), 6)
const press = round('prismpress', 8)
press.event.flow = [[100, .28, 0, .065, 1], [100, -.28, 0, .065, 1], [100, .1, .36, -.065, 4]]
play(press, (e, i) => ({ action: e.tick >= (i === 7 ? 99 : 81) }), 99)
assert.ok(press.players.every(p => !p.preview))
play(press, mash, 101)
assert.deepEqual(press.players.map(p => p.preview), [6, 6, 6, 6, 6, 6, 6, 0])
assert.ok(scores(press).every(v => !v))
play(press, mash)
assert.deepEqual(scores(press), [6, 6, 6, 6, 6, 6, 6, 0])
assert.deepEqual(press.players.map(p => p.seal), [82, 82, 82, 82, 82, 82, 82, 100])

// Tick 773 affects step 774. Even when that edge arrives during transit,
// the completed compression lands at 792 and is credited once at the horn.
const close = round('prismpress')
close.event.flow = [[792, 0, .12, .05, 4]]
play(close, (e, i) => {
  const at = i === 3 ? 774 : 773
  const delay = [0, 48, 49, 0][i]
  if (e.tick === 821 && i === 1) assert.equal(controlsFor(close, i).control, 'tap')
  return { edges: e.tick === at + delay ? [{ seq: 1, action: true, response: at / 60 }] : [] }
})
assert.deepEqual(scores(close), [4, 4, 0, 0])

function scoop(e) {
  // Only extrapolate grains already visible, as a player would do.
  const visible = prismGrains(e, e.tick)
  const future = visible.map(g => ({ ...g, inside: prismWithin({ ...g, x: g.x + 19 * e.flow[g.id][3] }) }))
  return { action: prismValue(future) >= (e.tick < 570 ? 6 : 3) }
}
const drivers = {
  scarline: (e, i, t) => ({ action: t === 46, x: e.order[0] === i && e.faults[0] === 4 ? 1 : -1 }),
  geode: (e, i, t) => t === 54 ? ride((i + e.wave) % e.count) : {},
  facet: compound,
  prismpress: scoop
}
const late = e => e.tick % 210 === 144 ? left : {}
const size = 8
for (const { id, targets } of games) {
  assert.ok(targets.length === 8 && targets.every(v => v > 0 && Number.isInteger(v)))
  for (const drive of [drivers[id], idle, mash, id === 'prismpress' ? e => ({ action: e.tick === 774 }) : late]) {
    const trace = hz => play(round(id, size), drive, 840, hz)
    const baseline = trace(60)
    assert.deepEqual(baseline, trace(30))
    assert.deepEqual(baseline, trace(120))
    const frozen = structuredClone(baseline)
    step(baseline, [right])
    assert.deepEqual(baseline, frozen)
  }
  for (let humans = 1; humans <= 8; humans++) {
    const n = Math.max(4, humans)
    for (const count of new Set([n, n + n % 2])) {
      const quiet = play(round(id, humans, 14241, count))
      assert.ok(scores(quiet).slice(0, humans).every(v => !v))
      const active = play(round(id, humans, 14241, count), drivers[id])
      assert.deepEqual(active, play(round(id, humans, 14241, count), drivers[id]))
      assert.equal(active.players.length, count)
    }
  }
}

let early = 0
for (let seed = 1; seed <= 12; seed++) {
  const e = round('prismpress', 1, Math.imul(seed, 2654435761)).event
  const values = Array.from({ length: 774 }, (_, t) => prismValue(prismGrains(e, t + 19)))
  if (values.indexOf(Math.max(...values)) < 180) early++
}
assert.ok(early && early < 12)

for (const { id } of games) {
  let deliberate = 0, tapping = 0, fuel = 0
  for (let seed = 1; seed <= 24; seed++) {
    const trial = drive => play(round(id, 1, Math.imul(seed, 2654435761)), drive)
    const active = trial(drivers[id]), mashed = trial(mash)
    const total = scores(active).reduce((sum, v) => sum + v)
    fuel += Number(total >= games.find(g => g.id === id).targets[0])
    deliberate += active.players[0].score
    tapping += mashed.players[0].score
  }
  assert.ok(deliberate > tapping, id)
  console.log(id, { deliberate, tapping, fuel, trials: 24 })
}
console.log('Prospectors passed · 1–8 humans · private choices · 30/60/120 Hz · transit · reversals')
