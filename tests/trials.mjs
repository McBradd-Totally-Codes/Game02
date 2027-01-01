import { readyCrew } from './ready-crew.mjs'
import assert from 'node:assert/strict'
import { games as catalog } from '../site/catalog.js'
import { createParty, createPractice, stepParty } from '../site/game.js'
import { games, setup, step, cue, river, nozzleSpeed, closeRadius, unpackTrace, advanceInstrument,
  spouts, rim, advanceAim, replayAim } from '../site/challenges/trials.js'

function create(id, humans = 4, seed = 73773, pairs = false) {
  const count = Math.max(4, humans + (pairs ? humans % 2 : 0))
  const s = { id, humans, frame: 0, seed, remaining: 14, players: Array.from({ length: count }, () => ({})) }
  setup(s)
  return s
}
const scores = s => s.players.map(p => p.score)
function winners(s) {
  const best = Math.max(...scores(s))
  return s.players.flatMap((p, i) => best > 0 && p.score === best ? [i] : [])
}
function play(s, frames = 1, inputs = []) {
  for (let i = 0; i < frames; i++) {
    s.remaining = 14 - ++s.frame / 60
    step(s, typeof inputs === 'function' ? inputs(s.frame - 1) : inputs, 1 / 60)
  }
}
function finish(s) {
  play(s, 840 - s.frame)
  assert.equal(s.event.phase, 'reveal')
  return scores(s)
}
function visible(s) {
  const { private: hidden, ...event } = s.event
  return { id: s.id, players: s.players, event }
}
function trace(at, count = 60, hz = 60) {
  // Each 1/6 s segment follows a chord no longer than the available speed.
  const i = Math.floor(at * 6 / hz)
  if (i >= count) return {}
  return { x: (river[i + 1].x - river[i].x) * 6 / nozzleSpeed,
    z: (river[i + 1].z - river[i].z) * 6 / nozzleSpeed }
}
const scribble = t => t < 600 ? { ...trace(t), z: t % 60 < 30 ? .85 : -.85 } : {}
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-7, a + ' differs from ' + b)

assert.deepEqual(games.map(g => g.id), ['inlay', 'caliper', 'whisker', 'spritz'])
for (const game of games) assert.equal(game.targets.length, 8)
let traceReference
for (const hz of [30, 60, 120]) {
  const s = create('inlay')
  const [short, near, full, messy] = s.players
  for (let f = 0; f < 13.2 * hz; f++) {
    const inputs = [trace(f, 45, hz), trace(f, 58, hz), trace(f, 60, hz), scribble(f * 60 / hz)]
    s.players.forEach((p, i) => advanceInstrument(s.id, s.event, p, inputs[i], 1 / hz))
  }
  assert.deepEqual([short.preview, near.preview, full.preview], [90, 116, 120])
  assert.ok(messy.preview < short.preview && messy.stray > 0)
  assert.equal(full.quality, '2'.repeat(60))
  assert.equal(full.stray, 0)
  assert.equal(unpackTrace(full).length, 121)
  close(unpackTrace(full).at(-1).x, river.at(-1).x)
  assert.deepEqual(scores(s), [0, 0, 0, 0])
  const result = s.players.map(p => [p.quality, p.stray, p.preview])
  if (traceReference) assert.deepEqual(result, traceReference)
  traceReference = result
}
{
  const s = create('inlay')
  play(s, 600, t => [trace(t, 45), trace(t, 58), scribble(t), {}])
  const parked = structuredClone(s.players[1])
  play(s, 192)
  assert.deepEqual(s.players[1], parked)
  assert.deepEqual(scores(s), [0, 0, 0, 0])
  assert.equal(s.event.phase, 'transit')
  play(s, 48, [{ x: -1 }, { x: 1 }])
  assert.deepEqual(scores(s).slice(0, 2), [90, 116])
  assert.deepEqual(winners(s), [1])
  // Jump ahead to the last run, then backtrack across skipped marks.
  const [p] = create('inlay').players
  const move = (x, z, seconds) => advanceInstrument('inlay', {}, p, { x, z }, seconds)
  move(0, 1, 5 / nozzleSpeed)
  move(1, 0, 7.2 / nozzleSpeed)
  assert.equal(p.next, 60)
  assert.ok(p.quality.startsWith('0'.repeat(19)) && p.quality.endsWith('2'.repeat(12)))
  const earned = p.earned
  move(-1, 0, 7.2 / nozzleSpeed)
  move(0, -1, 5 / nozzleSpeed)
  move(1, 0, 6 / nozzleSpeed)
  assert.equal(p.earned, earned)
  assert.equal(p.preview, Math.max(0, earned - p.stray))
}
{
  // One mark-length outside the rim costs exactly one point, even when
  // approached slowly. Continue into empty space to exercise the zero clamp.
  for (const speed of [.5, 1]) {
    const s = create('inlay')
    const p = s.players[0]
    play(s, 100, [{ x: 1 }])
    assert.equal(p.preview, 20)
    advanceInstrument(s.id, s.event, p, { z: speed }, (closeRadius / nozzleSpeed + 1 / 6) / speed)
    assert.equal(p.stray, 1)
    assert.equal(p.preview, 19)
  }
  const s = create('inlay')
  play(s, 10, [{ x: 1 }])
  play(s, 600, t => [{ x: t % 120 < 60 ? 1 : -1, z: t < 30 ? 1 : 0 }])
  assert.ok(s.players[0].stray > s.players[0].earned)
  assert.equal(s.players[0].preview, 0)
}
{
  // Two raw scores can round to the very same displayed percentage.
  const s = create('inlay')
  play(s, 30, t => [trace(t, 3), { x: 1, z: t < 5 ? .99 : 0 }])
  assert.equal(s.players[0].preview, 6)
  const p = s.players[1]
  assert.ok(p.quality.startsWith('111'))
  // Align a second measured trace one point below the first.
  const tied = create('inlay')
  play(tied, 600, t => [trace(t, 58), trace(t, 58)])
  play(tied, 10, [{ x: 1 }, { x: .5 }])
  finish(tied)
  assert.deepEqual(scores(tied).slice(0, 2), [118, 117])
  assert.deepEqual(scores(tied).slice(0, 2).map(n => Math.round(n * 100 / 120)), [98, 98])
  assert.deepEqual(winners(tied), [0])
}

const neutral = {}
const next = { action: true }
const right = { x: 1 }, left = { x: -1 }, up = { z: -1 }, down = { z: 1 }
const diagonal = { x: Math.SQRT1_2, z: -Math.SQRT1_2 }

// Adding or releasing a second key must not move the held axis again.
// Check the predicted motion against a guest's delayed input replay.
for (const gap of [1, 2]) {
  for (const first of [right, up]) for (const last of [right, up]) {
    const s = create('caliper')
    const [local, guest] = s.players
    for (const p of [local, guest]) p.dishes[0] = [0, 0]
    const changes = [[0, first], [gap, diagonal], [gap + 6, last], [2 * gap + 6, neutral]]
    play(s, 60, t => {
      const input = changes.findLast(([at]) => at <= t)[1]
      const edges = changes.flatMap(([at, move], seq) =>
        t === at + 42 ? [{ seq, response: at / 60, ...move }] : [])
      return [input, { edges }]
    })
    assert.deepEqual(local.dishes[0], [1, 1])
    assert.deepEqual(guest, local)
  }
}
{
  const s = create('caliper')
  const [p] = s.players
  p.dishes[0] = [0, 0]
  p.dishes[1] = [2, 2]
  play(s, 2, [right])
  play(s, 18, [diagonal])
  assert.deepEqual(p.dishes[0], [1, 1])
  play(s, 2, [diagonal])
  assert.deepEqual(p.dishes[0], [2, 1])
  play(s, 1, [diagonal])
  assert.deepEqual(p.dishes[0], [2, 2])
  play(s, 10, [diagonal])
  assert.deepEqual(p.dishes[0], [3, 2])
  play(s, 1, [{ ...diagonal, action: true }])
  play(s, 45, [diagonal])
  assert.deepEqual(p.dishes[1], [2, 2], 'held axes cannot shift the new dish')
  play(s, 1, [right])
  play(s, 1, [diagonal])
  assert.deepEqual(p.dishes[1], [2, 3], 'release rearms only the released axis')
  play(s, 1, [left])
  assert.deepEqual(p.dishes[1], [1, 3], 'reversing a held direction moves immediately')
  play(s, 1, [neutral])
  play(s, 1, [diagonal])
  assert.deepEqual(p.dishes[1], [2, 4])
}

function treePlan(p, target) {
  const plan = []
  for (let i = 0; i < 4; i++) {
    const dx = target[i][0] - p.dishes[i][0], dy = target[i][1] - p.dishes[i][1]
    for (let j = 0; j < Math.abs(dx); j++) plan.push(dx > 0 ? right : left, neutral)
    for (let j = 0; j < Math.abs(dy); j++) plan.push(dy > 0 ? up : down, neutral)
    plan.push(next, neutral)
  }
  return plan
}
{
  const s = create('caliper')
  assert.ok(s.event.model.every((dish, i) => dish.some((v, k) => v !== s.players[0].dishes[i][k])))
  const perfect = treePlan(s.players[0], s.event.model)
  play(s, 792, t => [perfect[t], perfect[t - (792 - perfect.length)], next])
  assert.deepEqual(s.players.map(p => p.preview), [32, 32, 0, 0])
  assert.deepEqual(scores(s), [0, 0, 0, 0])
  assert.deepEqual(finish(s), [32, 32, 0, 0])
  assert.deepEqual(winners(s), [0, 1])
}
{
  const s = create('caliper')
  s.event.model = Array.from({ length: 4 }, () => [2, 2])
  const destinations = [
    [[2, 0], [3, 2], [2, 2], [2, 2]],
    [[2, 2], [3, 2], [2, 2], [2, 2]],
    [[2, 0], [2, 2], [2, 2], [2, 2]],
    [[2, 2], [3, 2], [2, 0], [2, 2]]
  ]
  const plans = destinations.map((goal, i) => treePlan(s.players[i], goal))
  play(s, 100, t => plans.map(plan => plan[t]))
  assert.deepEqual(finish(s), [29, 31, 30, 29])
  assert.deepEqual(s.players.map(p => p.dishes), destinations)
}

// Timestamped instrument input reproduces local predictions. Earlier movement
// may arrive after its release. Include the last admissible transit packet.
for (const id of ['inlay', 'caliper']) {
  const s = create(id)
  const edges = [
    { seq: 2, response: 0, x: 1, z: 0 },
    { seq: 3, response: .1, x: 0, z: 0 },
    { seq: 4, response: 1, x: 0, z: -1, action: true },
    { seq: 5, response: 1.2, x: 0, z: 0 },
    { seq: 6, response: 791 / 60, x: 1, z: 1, action: true }
  ]
  const arrivals = [49, 47, 102, 114, 840]
  let held = {}
  play(s, 840, t => {
    const edge = edges.find(change => Math.round(change.response * 60) === t)
    if (edge) held = { x: edge.x, z: edge.z }
    const batch = edges.filter((_, i) => arrivals[i] === t + 1)
    if (t === 48) batch.push(edges[0], { ...edges[0], seq: 1, response: -1 })
    if (t === 500) batch.push({ ...edges[2], seq: 99 })
    return [{ ...held, action: edge?.action }, { edges: batch }]
  })
  assert.deepEqual(s.players[1], s.players[0], id + ' replay differs')
}

function readyDuel(s) {
  while (s.event.phase !== 'live') play(s)
  return s.event
}
function answer(e, response, correct = true) {
  const fan = correct ? e.bend === 1 : e.bend !== 1
  return { token: e.token, wave: e.wave, observedPhase: 'live', action: !fan, alt: fan, response }
}
{
  const s = create('whisker', 8)
  play(s, 300)
  assert.equal(s.event.phase, 'cold')
  const early = { wave: 0, observedPhase: 'cold', action: true, seq: 1 }
  play(s, 1, [{ ...early, observedPhase: 'warmup', wave: -1 }, {}, {}, {}, early, early])
  play(s, 1, [{ ...early, observedPhase: 'warmup' }, {}, {}, {}, early, { ...early, seq: 2 }])
  assert.ok(!s.players[0].warning && s.players[4].warning && !s.players[4].locked && s.players[5].locked)
  const e = readyDuel(s)
  assert.ok(e.time >= 7 && e.time <= 10.5)
  play(s, 138, t => {
    const key = t + 1 - Math.round(e.private.onset * 60)
    const inputs = []
    if (key === 7) inputs[2] = answer(e, .12, false)
    if (key === 14) inputs[2] = answer(e, .23)
    if (key === 25) inputs[0] = answer(e, .41)
    if (key === 27) inputs[3] = answer(e, .45)
    if (key === 30) inputs[4] = answer(e, .5, false)
    if (key === 32) inputs[5] = answer(e, .53)
    if (key === 58) inputs[1] = answer(e, .27)
    if (key === 89) inputs[6] = answer(e, 1.485)
    if (key === 132) inputs[7] = answer(e, 1.49)
    if (key === 137) {
      assert.deepEqual(scores(s), Array(8).fill(0))
      assert.ok(visible(s).players.every(p => p.claim === -2 && p.choice === -1))
    }
    return inputs
  })
  assert.equal(e.phase, 'reveal')
  assert.deepEqual(s.players.map(p => p.claim), [24, 16, -1, 27, -1, -1, 89, 89])
  assert.deepEqual(finish(s), [0, 5, 0, 5, 0, 0, 5, 5])
  const old = e.token
  s.frame = 0
  setup(s)
  assert.ok(!s.event.token && s.players.every(p => !p.warning && !p.score && !p.locked))
  const replay = readyDuel(s)
  assert.notEqual(old, replay.token)
  play(s, 1, [{ ...answer(replay, 0), token: old, seq: 98 }])
  assert.ok(!s.players[0].locked)
  play(s, 1, [{ ...answer(replay, 1 / 60), seq: 1 }])
  assert.ok(s.players[0].locked)
}
for (const count of [5, 7]) {
  const s = create('whisker', count)
  const e = readyDuel(s)
  assert.ok(e.rival)
  play(s, 7)
  play(s, 1, s.players.map((_, i) => answer(e, .12, i === count - 1)))
  finish(s)
  assert.equal(s.players.length, count)
  assert.deepEqual(winners(s), [count - 1])
  assert.equal(e.rival.score, undefined)
  const paired = create('whisker', count, 19, true)
  assert.equal(paired.players.length, count + 1)
  assert.equal(paired.event.rival, undefined)
}
{
  const s = create('whisker')
  const e = readyDuel(s)
  play(s, 1, [answer(e, 1), answer(e, NaN), answer(e, -.1), answer(e, '0')])
  play(s, 88)
  play(s, 1, [answer(e, .1), answer(e, 1.5), { ...answer(e, 1.4), wave: 1 }])
  assert.deepEqual(finish(s), [0, 0, 0, 0])
}

for (const target of spouts) {
  const origin = { x: 0, z: 0 }
  const aim = advanceAim(origin, target.x, target.z, .5)
  assert.ok(Math.hypot(aim.x - target.x, aim.z - target.z) < rim)
  assert.deepEqual(origin, { x: 0, z: 0 })
  assert.deepEqual(replayAim([[0, target.x, target.z], [30, 0, 0]], .55), aim)
  assert.deepEqual(replayAim([[30, target.x, target.z]], .5), origin)
}
for (const bad of [true, [[-1, 0, 0]], [[0, 1, 0], [0, 1, 0]], [[1, 1, 0], [0, 1, 0]],
  [[31, 1, 0]], [[0, 1, NaN]], [[0, 4, -1]], [[0, 1, 0, 1]], [[.5, 1, 0]]]) {
  assert.equal(replayAim(bad, .5), null)
}
function spray(e, response, correct = true) {
  const target = spouts[(e.crack + (correct ? 0 : 1)) % spouts.length]
  return { action: true, observedPhase: 'live', wave: e.wave, token: e.token, response,
    history: [[0, target.x, target.z], [30, 0, 0]] }
}
for (const lagged of [0, 1]) {
  const s = create('spritz')
  play(s, 60)
  let duplicate
  for (let wave = 0; wave < 5; wave++) {
    const e = s.event
    assert.equal(e.wave, wave)
    close(e.age, 0)
    assert.equal(e.phase, 'live')
    assert.ok(s.players.every(p => p.aim.x === 0 && p.aim.z === 0 && !p.locked))
    const inputs = [spray(e, wave % 2 ? .8 : .6), spray(e, wave % 2 ? .6 : .8), spray(e, .6, false)]
    play(s, 144, t => {
      const age = t + 1 - (60 + wave * 156)
      const batch = inputs.map((tap, i) => age === Math.round(tap.response * 60) + (i === lagged ? 42 : 0) ? tap : {})
      if (age === 2 && duplicate) batch[lagged] = duplicate
      if (age === 50) batch[2] = spray(e, .8)
      if (age === 86) batch[lagged] = inputs[lagged]
      return batch
    })
    duplicate = inputs[lagged]
    assert.equal(e.phase, 'reveal')
    assert.equal(s.players[wave % 2].won, true)
    assert.equal(s.players[2].claim, -1)
    play(s, 12)
  }
  assert.deepEqual(scores(s), [3, 2, 0, 0])
}
{
  const s = create('spritz')
  play(s, 1, [{ action: true, observedPhase: 'cold' }])
  play(s, 59)
  const e = s.event
  play(s, 137)
  play(s, 1, [spray(e, 1.59), spray(e, 1.59), spray(e, 1.594), spray(e, 1.6)])
  play(s, 6)
  assert.deepEqual(scores(s), [0, 1, 1, 0])
}

// Rendering cadence may change the number of cue reads, never the outcome.
for (const game of games) {
  let reference
  for (const hz of [30, 60, 120]) {
    const s = create(game.id)
    const plan = game.id === 'caliper' ? treePlan(s.players[0], s.event.model) : []
    for (let f = 0; f < 14 * hz; f++) {
      while (s.frame < Math.floor((f + 1) * 60 / hz)) {
        const e = s.event
        let inputs = []
        if (s.id === 'inlay') inputs = [trace(s.frame), scribble(s.frame)]
        if (s.id === 'caliper') inputs = [plan[s.frame], right]
        if (e.phase === 'live' && Math.round(e.age * 60) === 36) {
          if (s.id === 'whisker') inputs = [answer(e, .6), answer(e, .6, false)]
          if (s.id === 'spritz') inputs = [spray(e, .6), spray(e, .6, false)]
        }
        play(s, 1, inputs)
      }
      assert.ok(cue(visible(s), 0, false))
      assert.ok(cue(visible(s), 0, true))
    }
    assert.deepEqual(winners(s), [0])
    assert.equal(s.players[2].score, 0)
    const outcome = { scores: scores(s), winners: winners(s), results: s.players }
    if (reference) assert.deepEqual(outcome, reference)
    reference = outcome
  }
  for (let n = 1; n <= 8; n++) {
    const s = create(game.id, n)
    finish(s)
    assert.ok(s.players.slice(0, n).every(p => p.score === 0))
    assert.deepEqual(s.players, JSON.parse(JSON.stringify(s.players)))
    if (n === 1) {
      const repeated = create(game.id, 1)
      finish(repeated)
      assert.deepEqual(s.players, repeated.players)
      assert.ok(s.players.some(p => p.score))
    }
  }
}

// Partial work should sometimes beat the bots. Completing the job must
// improve the odds, and the team target should still reward active play.
for (const id of ['inlay', 'caliper']) {
  const game = games.find(g => g.id === id)
  for (const humans of [1, 2]) {
    let partialWins = 0, outrightPerfect = 0, fueled = 0
    for (let seed = 0; seed < 32; seed++) {
      const s = create(id, humans, Math.imul(seed, 912347) >>> 0)
      const p = s.players[0], model = s.event.model
      if (model) {
        model.forEach(([x, y], i) => {
          const [u, v] = p.dishes[i]
          assert.ok([3, 4].includes(Math.abs(x - u) + Math.abs(y - v)))
        })
      }
      const plan = model ? treePlan(p, model) : []
      play(s, 840, t => {
        const input = model ? p.dish === 2 ? {} : plan[t] : trace(t, 45)
        return Array(humans).fill(input)
      })
      const bots = scores(s).slice(humans)
      const target = game.targets[humans - 1]
      assert.ok(bots.reduce((a, b) => a + b, 0) < target)
      if (winners(s).includes(0)) partialWins++
      if (Math.max(...bots) < (model ? 32 : 120)) outrightPerfect++
      if (scores(s).reduce((a, b) => a + b, 0) >= target) fueled++
    }
    assert.ok(partialWins >= 4 && partialWins <= 28, id + ' partial wins: ' + partialWins)
    assert.ok(outrightPerfect >= 24)
    assert.ok(fueled >= 26)
  }
}

// Exercise actual registration, the fuel latch, Practice isolation and the
// next board turn. All human pilots take the same successful route.
for (const { id } of games) {
  for (const humans of [4, 5, 7, 8]) {
    const practice = humans === 4
    const s = practice ? createPractice(id, humans) : createParty(false, [], 'pairs', humans)
    if (!practice) {
      const round = catalog.findIndex(game => game.id === id)
      assert.ok(round >= 0)
      s.lineup[s.lineup.indexOf(round)] = s.lineup[0]
      s.round = s.lineup[0] = round
      s.seed = 73773
      s.board.stage = 'land'
      s.remaining = 0
      stepParty(s, [], 1 / 60)
      readyCrew(s)
      assert.equal(s.players.length, humans + humans % 2)
    }
    stepParty(s, [], 3)
    assert.equal(s.id, id)
    assert.equal(s.phase, 'play')
    const e = s.event
    const plan = id === 'caliper' ? treePlan(s.players[0], e.model) : []
    for (let t = 0; t < 840; t++) {
      let input = {}
      if (id === 'inlay') input = trace(t)
      if (id === 'caliper') input = plan[t] ?? {}
      if (e.phase === 'live' && Math.round(e.age * 60) === 36) {
        if (id === 'whisker') input = answer(e, .6)
        if (id === 'spritz') input = spray(e, .6)
      }
      stepParty(s, Array(humans).fill(input), 1 / 60)
      if (t < 839 && (id === 'inlay' || id === 'caliper')) assert.equal(s.fuel, 0)
    }
    assert.equal(s.lit[s.round], true)
    assert.equal(s.fuel, practice ? 0 : 2)
    assert.equal(s.phase, practice ? 'final' : 'break')
    assert.deepEqual(s.winners, winners(s))
    if (practice) {
      assert.deepEqual(s.winners, [0, 1, 2, 3])
      const replay = createPractice(id, humans)
      assert.ok(replay.players.every(p => !p.score && !p.preview && !p.locked))
    } else {
      stepParty(s, [], 3)
      assert.equal(s.phase, 'board')
      assert.equal(s.leg, 1)
      assert.equal(s.event, undefined)
      assert.ok(s.players.every(p => !('dishes' in p || 'trace' in p || 'claim' in p)))
    }
  }
}
console.log('Trials passed: 45/58/full, tree 29/31/30, guest wins 16 vs 24, 3–2 both packet orders, 30/60/120 Hz, 1–8 humans, Practice and Wingmates fuel')
