import { readyCrew } from './ready-crew.mjs'
import assert from 'node:assert/strict'
import { games } from '../site/catalog.js'
import { actionWave, challengeCue, challengeGames, controlsFor, familyFor, hasJobs, jobIndex, role } from '../site/challenges/index.js'
import { privateRuns, pulses } from '../site/challenges/motion.js'
import { beatOpen } from '../site/events.js'
import { createParty, createPractice, jumpCue, replayPractice, stepParty } from '../site/game.js'
import { drops, finish } from '../site/planet.js'

const tick = 1 / 60
function play(state, inputs = []) {
  stepParty(state, inputs, tick)
}

function until(state, condition, input, limit = 1500, idle = false) {
  for (let frame = 0; frame < limit; frame++) {
    if (condition()) return
    play(state, input)
    if (!idle && state.phase === 'brief') readyCrew(state)
  }
  assert.fail('Game timed out in ' + state.id + ' / ' + state.phase)
}

function game(round, humans = 2) {
  const state = createParty(humans === 1, [], 'orbit', humans)
  state.seed = 7
  state.round = round
  state.lineup = [round, ...state.lineup.filter(index => index !== round)]
  const inputs = Array.from({ length: humans }, (_, i) => ({ choice: i % 2, action: true }))
  until(state, () => state.phase === 'play', inputs)
  assert.equal(state.id, games[round].id)
  return state
}

{
  const state = game(3)
  const p = state.players[0]
  Object.assign(p, state.fish[0])
  play(state, [{ action: true }])
  assert.equal(p.score, 1)
}
{
  const state = game(4)
  const p = state.players[0]
  play(state, [{ action: true }])
  assert.equal(p.score, 1)
  until(state, () => !state.green)
  play(state, [{ action: true }])
  assert.ok(p.stun)
  assert.equal(p.score, 1)
}
{
  const state = game(5)
  const p = state.players[0]
  play(state, [{ action: true }])
  until(state, () => !p.cooldown)
  play(state, [{ action: true }])
  assert.equal(p.score, 1)
  play(state, [{ alt: true }])
  assert.equal(p.score, 2)
}
{
  const state = game(6)
  assert.equal(state.it, state.board.order.find(i => i < state.humans))
  state.it = 0
  const [p, rival] = state.players
  Object.assign(rival, { x: p.x + 1, z: p.z, shield: 0 })
  play(state, [{ action: true }])
  assert.equal(p.score, 1)
  assert.equal(state.it, 1)
}
{
  const state = game(7)
  until(state, () => state.hurdle >= -.3)
  play(state, [{ action: true }])
  until(state, () => state.hurdle >= 2)
  assert.equal(state.players[0].score, 1)
  assert.ok(state.players[1].stun > 0)
}
{
  const state = game(8)
  const p = state.players[0]
  assert.equal(beatOpen(state, p), false)
  until(state, () => state.beat > .4)
  play(state, [{ action: true }])
  assert.equal(p.score, 0)
  until(state, () => state.beat > .85)
  assert.equal(beatOpen(state, p), true)
  play(state, [{ action: true }])
  assert.equal(p.score, 1)
  assert.equal(beatOpen(state, p), false)
  until(state, () => state.beat < .25)
  until(state, () => state.beat > .85)
  play(state, [{ alt: true }])
  assert.equal(p.score, 2)
}
for (const round of [0, 1]) {
  const state = game(9 + round)
  const p = state.players[0]
  const points = round === 0 ? state.gates : state.outline
  for (let frame = 0; frame < 240; frame++) {
    const goal = points[p.next]
    play(state, [{ x: goal.x - p.x, z: goal.z - p.z }])
  }
  assert.ok(p.score > 3)
}
console.log('Eight event mechanics passed')

assert.throws(() => createPractice('missing'), RangeError)
assert.throws(() => createPractice('stars', 9), RangeError)
assert.equal(new Set(games.map(g => g.id)).size, games.length)
assert.equal(games.length, 141)
assert.equal(challengeGames.length, 124)
// Keep practice indices stable. The Crew game 'rescue' predates the Rescue family.
const families = {
  brain: ['cache', 'tracker', 'census', 'decoder'],
  flight: ['drift', 'slingshot', 'tether', 'boost'],
  crew: ['bridge', 'rescue', 'duet', 'forge'],
  clash: ['crown', 'bank', 'bluff', 'curl'],
  survival: ['tempest', 'glacier', 'sentry', 'lifeline'],
  sport: ['keeper', 'volley', 'discus', 'putt'],
  puzzle: ['conduit', 'orbitals', 'mirror', 'maze'],
  rescue: ['crater', 'spark', 'keel', 'lasso'],
  tactics: ['fault', 'auction', 'spore', 'burrow'],
  racing: ['freight', 'sling', 'quarry', 'hitch'],
  partners: ['jelly', 'flutes', 'eclipse', 'circus'],
  showdown: ['latch', 'suds', 'gobble', 'snore'],
  instinct: ['customs', 'nap', 'shutter', 'kernels'],
  fieldwork: ['choir', 'dewdrop', 'hem', 'luggage'],
  finals: ['lodestone', 'crackle', 'molt', 'springtail'],
  squads: ['snail', 'ember', 'lung', 'copper'],
  tremors: ['faultline', 'knuckle', 'gimbal', 'vane'],
  trials: ['inlay', 'caliper', 'whisker', 'spritz'],
  outposts: ['gondola', 'vapor', 'tiller', 'warren'],
  shipyard: ['chime', 'bore', 'parcelwing', 'rebound'],
  pursuit: ['wake', 'glimmer', 'reefway', 'sluice'],
  lifelines: ['seedling', 'relayreef', 'mothrun', 'chorus'],
  rimworks: ['corkscrew', 'bellows', 'pumice', 'dimple'],
  prospectors: ['scarline', 'geode', 'facet', 'prismpress'],
  hollows: ['sipper', 'drumfoot', 'tessera', 'capstan'],
  runways: ['branchline', 'husk', 'windstitch', 'barkecho'],
  forage: ['hatrack', 'sunspool', 'nectar', 'draft'],
  squalls: ['porters', 'irisrain', 'fanfold', 'softstop'],
  loomhouse: ['clasp', 'tassel', 'pleat', 'batik'],
  fairground: ['guyline', 'drumskin', 'postmark', 'skywhale'],
  masque: ['canopy', 'turncoat', 'cameo', 'silkrun']
}
const docks = [...families.shipyard, ...families.pursuit, ...families.lifelines]
const crater = [...families.rimworks, ...families.prospectors, ...families.hollows]
const orchard = [...families.runways, ...families.forage, ...families.squalls]
const fair = [...families.loomhouse, ...families.fairground, ...families.masque]
const jobs = [...families.squads, ...docks, 'bellows', 'draft', 'fanfold', 'silkrun']
assert.deepEqual(games.map(g => g.id).filter(hasJobs), jobs)
const additions = [...families.fieldwork, ...families.finals, ...families.squads,
  ...families.tremors, ...families.trials, ...families.outposts, ...docks, ...crater, ...orchard, ...fair]
assert.deepEqual(games.slice(17).map(g => g.id), Object.values(families).flat())
for (const [family, ids] of Object.entries(families)) {
  assert.deepEqual(games.filter(g => familyFor(g.id) === family).map(g => g.id), ids)
}
assert.equal(games.length, 17 + challengeGames.length)
assert.deepEqual(games.filter(g => familyFor(g.id)), challengeGames)
for (const [round, entry] of games.entries()) {
  assert.equal(entry.targets.length, 8)
  assert.ok(entry.targets.every(n => Number.isInteger(n) && n > 0))
  for (let humans = 1; humans <= 8; humans++) {
    const s = createPractice(entry.id, humans)
    assert.equal(s.practice, true)
    assert.equal(s.id, entry.id)
    assert.equal(s.local, humans === 2)
    assert.equal(s.humans, humans)
    assert.equal(s.players.length, Math.max(4, humans))
    assert.deepEqual(s.lineup, [round])
    assert.equal(s.phase, 'ready')
    if (crater.includes(s.id) || orchard.includes(s.id) || fair.includes(s.id)) {
      assert.ok(!s.event.teams)
      if (s.id === 'bellows') assert.equal(s.event.solo, 0)
      if (s.id === 'dimple') {
        assert.equal(Boolean(s.event.ghost), s.players.length % 2 === 1)
        s.players.forEach((p, i) => assert.equal(p.rival, (i ^ 1) < s.players.length ? i ^ 1 : -1))
      }
    }
    assert.equal(s.remaining, 3)
    until(s, () => s.phase === 'play')
    assert.equal(s.remaining, 14)
    assert.equal(s.targets[round], entry.targets[humans - 1])
    assert.ok(s.players.every(p => p.score === 0))
    let peak = 0
    for (let f = 0; f < 840; f++) {
      assert.equal(s.phase, 'play')
      if (additions.includes(entry.id) && f % 15 === 0) {
        // A guest receives public cues without the host's solution or bot state.
        const { private: hidden, ...event } = s.event
        const guest = { ...s, event }
        const cue = challengeCue(guest, humans - 1, false)
        assert.equal(typeof cue, 'string', entry.id)
        assert.doesNotMatch(cue, /undefined|NaN/, entry.id)
        if (s.local) assert.doesNotMatch(challengeCue(s, 0, true), /undefined|NaN/, entry.id)
        if (docks.includes(entry.id) || crater.includes(entry.id) || orchard.includes(entry.id) || fair.includes(entry.id)) {
          const seat = humans - 1
          assert.equal(event.tick, f)
          if (hasJobs(entry.id)) assert.ok(role(guest, seat), entry.id)
          else assert.equal(role(guest, seat), '', entry.id)
          assert.ok(controlsFor(guest, seat).control, entry.id)
          const wave = actionWave(guest, seat)
          assert.ok(Number.isInteger(wave) && wave >= 0, entry.id)
          if (crater.includes(entry.id)) assert.equal(wave, pulses[entry.id] ? event.wave : 0)
        }
      }
      play(s, Array.from({ length: humans }, (_, seat) => ({
        x: seat % 2 ? -1 : 1, z: 0, action: (f + seat) % 24 === 0, alt: (f + seat) % 24 === 12
      })))
      peak = Math.max(peak, s.players.reduce((total, p) => total + p.score, 0))
      if ((privateRuns.has(s.id) || fair.includes(s.id)) && f < 839) {
        assert.equal(peak, 0, s.id + ' awarded reversible progress')
        assert.equal(s.lit[round], false)
      }
    }
    assert.equal(s.phase, 'final')
    assert.equal(s.fuel, 0)
    // Knockouts can cost a point after a team has already met its goal.
    assert.equal(s.lit[round], peak >= entry.targets[humans - 1], entry.id + ' practice target')
    assert.ok(s.players.every(p => Number.isInteger(p.score) && p.score >= 0), entry.id)
    assert.equal(s.done.filter(Boolean).length, 1)
    assert.ok(s.done[round])
    assert.ok(s.players.every(p => !p.points && !p.bonus && !p.laps && !p.node))
    const best = Math.max(...s.players.map(p => p.score))
    assert.deepEqual(s.winners, s.players.flatMap((p, i) => best > 0 && p.score === best ? [i] : []))
    const result = JSON.stringify(s)
    play(s, [{ action: true }])
    assert.equal(JSON.stringify(s), result)
    assert.deepEqual(JSON.parse(result), s)
    if (humans === 1 && jobs.includes(entry.id)) {
      assert.equal(jobIndex(s), 0)
      const starts = []
      let previous = s
      for (const [swap, job] of [[true, 1], [false, 1], [true, 0]]) {
        const next = replayPractice(previous, swap)
        assert.equal(next.id, entry.id)
        assert.equal(next.phase, 'ready')
        assert.equal(jobIndex(next), job)
        starts.push(role(next, 0))
        assert.ok(next.players.every(p => !p.score && !p.helped))
        until(next, () => next.phase === 'final')
        assert.equal(jobIndex(next), job)
        previous = next
      }
      assert.equal(starts[0], starts[1], entry.id)
      assert.notEqual(starts[0], starts[2], entry.id)
    }
  }
}
// A bot partner cannot qualify an idle human or earn them a helper badge.
for (const id of [...families.partners, ...families.showdown, ...families.instinct, ...additions]) {
  for (const humans of additions.includes(id) ? [1, 2, 3, 4, 5, 6, 7, 8] : [8]) {
    const s = createPractice(id, humans)
    until(s, () => s.phase === 'final')
    assert.ok(s.players.slice(0, humans).every(p => p.score === 0 && !p.helped), id + ' idle crew')
    if (s.players.length === humans) {
      assert.deepEqual(s.winners, [], id + ' idle winners')
      assert.equal(s.lit[s.round], false, id + ' idle target')
    }
  }
}
console.log('Practice countdown, scores, ties and frozen results passed for every game')

// Respond to the first visible jump prompt on each pass. No early or duplicate hits.
for (const size of [4, 5, 6, 7, 8]) {
  for (const id of ['laser', 'runner']) {
    const s = createPractice(id, size)
    until(s, () => s.phase === 'play')
    while (s.phase === 'play') play(s, s.players.map(p => ({ action: jumpCue(s, p) })))
    assert.deepEqual(s.players.map(p => p.score), Array(size).fill(id === 'laser' ? 6 : 11))
    assert.ok(s.lit[s.round])
    assert.deepEqual(s.winners, s.players.map((_, i) => i))
  }
}

{
  const s = game(0, 4)
  const [p] = s.players
  s.stars = [{ x: p.x + 1.8, z: p.z }]
  play(s, [{ action: true, x: 1 }])
  until(s, () => !p.dash)
  assert.ok(p.score >= 1 && p.cooldown)
}
{
  const s = game(2, 4)
  const [p, rival] = s.players
  Object.assign(p, { x: 2, z: 0 })
  Object.assign(rival, { x: 3.3, z: 0 })
  play(s, [{ action: true, x: 1 }])
  until(s, () => rival.out)
  assert.equal(p.score, 1)
  assert.equal(rival.score, 0)
  assert.ok(s.lit[s.round])
  p.x = 7
  play(s)
  assert.equal(p.score, 0)
  assert.ok(s.lit[s.round])
}
{
  const s = game(3, 4)
  const before = structuredClone(s.fish)
  play(s)
  s.fish.forEach((fish, i) => assert.ok(Math.hypot(fish.x - before[i].x, fish.z - before[i].z) < .1))
  const fish = s.fish[0]
  s.players[0].x = s.players[1].x = fish.x
  s.players[0].z = s.players[1].z = fish.z
  s.board.order = [1, 0, 2, 3]
  play(s, [{ action: true }, { action: true }])
  assert.deepEqual(s.players.map(p => p.score), [0, 1, 0, 0])
}
{
  const s = game(6, 4)
  assert.equal(s.it, s.board.captain)
  s.it = 0
  const [p, far, near] = s.players
  Object.assign(far, { x: p.x + 1.45, z: p.z })
  Object.assign(near, { x: p.x + .9, z: p.z })
  play(s, Array(4).fill({ action: true }))
  assert.equal(s.it, 2)
  assert.deepEqual(s.players.map(p => p.score), [1, 0, 0, 0])
}
console.log('Jump cues, dash scoring, knockouts, simultaneous catches and nearest tags passed')

function mission(humans, shared = false) {
  const s = createParty(humans === 1, [], 'orbit', humans)
  s.local = shared
  s.seed = 53
  const input = Array.from({ length: humans }, (_, i) => ({ choice: i % 2, action: true }))
  const count = Math.max(4, humans)
  const boardFields = Object.keys(s.players[0]).sort()
  assert.equal(s.players.length, count)
  assert.deepEqual(s.targets, games.map(game => game.targets[humans - 1]))
  assert.equal(new Set(s.lineup).size, games.length)
  assert.equal(s.fuelGoal, Math.round((20 + Math.max(0, humans - 4) * 2) * games.length / 11))
  assert.equal(s.board.captain, s.board.order[0])
  assert.equal(s.board.initiative[s.board.captain], Math.max(...s.board.initiative))
  play(s, input)
  for (let i = 0; i < humans; i++) assert.equal(s.players[i].node, drops[i % 2])
  let pursuits = 0, boilers = 0
  for (let leg = 0; leg < games.length; leg++) {
    assert.equal(s.leg, leg)
    assert.equal(s.round, s.lineup[leg])
    assert.equal(s.done[s.round], false)
    assert.equal(s.phase, 'board')
    assert.equal(s.pursuitCount ?? 0, pursuits)
    assert.equal(s.bellowsCount ?? 0, boilers)
    assert.equal(s.id, games[s.round].id)
    for (const key of ['stars', 'fish', 'gates', 'outline', 'zones', 'cells', 'docks', 'code', 'pads', 'event']) {
      assert.ok(!(key in s), 'Board retained ' + key)
    }
    for (const p of s.players) assert.deepEqual(Object.keys(p).sort(), boardFields, 'Board retained minigame state')
    assert.deepEqual(JSON.parse(JSON.stringify(s)), s)
    const bonus = s.players.map(p => p.bonus)
    until(s, () => s.phase === 'play', input)
    assert.equal(s.id, games[s.round].id)
    assert.deepEqual(s.board.bonus, bonus)
    assert.ok(s.board.die.every(n => n >= 1 && n <= 6))
    assert.deepEqual(s.board.arrived, s.board.die.map((n, i) => n + bonus[i] + s.board.extra[i]))
    assert.ok(s.board.remaining.every(n => !n))
    assert.ok(s.players.every(p => s.board.seen[p.node]))
    const points = s.players.map(p => p.points)
    const fuel = s.fuel
    const positions = s.players.map(p => p.node)
    const gear = s.players.map(p => {
      assert.ok(Array.isArray(p.gear), s.id + ' replaced board inventory')
      return p.gear.slice()
    })
    if (s.id === 'draft' || s.id === 'fanfold') {
      assert.equal(s.event.solo, s[s.id + 'Start'])
      assert.equal(s[s.id + 'Count'], 1)
    }
    const challenge = familyFor(s.id)
    if (challenge === 'pursuit') {
      assert.equal(s.event.solo, (s.pursuitStart + pursuits) % count)
      pursuits++
    }
    if (s.id === 'bellows') {
      assert.equal(s.event.solo, s.bellowsStart)
      assert.equal(role(s, s.event.solo), 'Operator')
      boilers++
    }
    assert.equal(s.bellowsCount ?? 0, boilers)
    assert.equal(s.pursuitCount ?? 0, pursuits)
    if (challenge) {
      assert.ok(s.event && s.players.every(p => p.score === 0), s.id + ' should start fresh')
    }
    let frames = 0, peak = 0
    while (s.phase === 'play' && frames < 850) {
      play(s, input.map((_, seat) => ({
        x: Math.cos(frames / 40 + seat), z: Math.sin(frames / 40 + seat),
        action: frames % 24 === 0, alt: frames % 24 === 12
      })))
      // Spitting out a rock in Magma Mouth can lower the score after the target lights.
      peak = Math.max(peak, s.players.reduce((sum, p) => sum + p.score, 0))
      frames++
    }
    assert.equal(frames, 840)
    if (crater.includes(s.id) || orchard.includes(s.id) || fair.includes(s.id)) {
      assert.equal(s.event.tick, 840)
      assert.equal(s.event.phase, 'reveal')
      assert.equal(s.players.length, count)
    }
    if (docks.includes(s.id) || s.id === 'bellows') {
      assert.equal(s.event.tick, 840)
      assert.ok(s.players.every(p => !p.score || p.helped), s.id)
    }
    if (challenge) {
      assert.ok(s.players.every(p => Number.isInteger(p.score) && p.score >= 0), s.id)
      assert.equal(s.lit[s.round], peak >= s.targets[s.round], s.id + ' team target')
    }
    assert.deepEqual(s.players.map(p => p.node), positions)
    assert.deepEqual(s.players.map(p => p.gear), gear)
    assert.equal(s.fuel - fuel, s.lit[s.round] ? 2 : 0)
    assert.ok(s.done[s.round])
    // Only the last leg uses board standings. Keep all ties through each tiebreak.
    let leaders = s.players.map((_, i) => i)
    for (const stat of s.phase === 'final' ? ['cores', 'credits', 'points'] : ['score']) {
      const best = Math.max(...leaders.map(i => s.players[i][stat]))
      leaders = leaders.filter(i => s.players[i][stat] === best)
    }
    if (s.phase === 'break' && !s.players.some(p => p.score > 0)) leaders = []
    assert.deepEqual(s.winners, leaders, s.id)
    s.players.forEach((p, i) => {
      assert.equal(p.points - points[i], s.players.filter(rival => rival.score < p.score).length)
      assert.equal(p.bonus, Number(p.score > 0 && p.score === Math.max(...s.players.map(q => q.score))))
      assert.ok(Number.isFinite(p.x + p.y + p.z + p.score))
    })
    assert.deepEqual(JSON.parse(JSON.stringify(s)), s)
    if (s.phase === 'break') {
      const standings = s.players.map(({ score, points, bonus, laps, node }) => ({ score, points, bonus, laps, node }))
      until(s, () => s.phase === 'board')
      assert.deepEqual(s.players.map(({ score, points, bonus, laps, node }) => ({ score, points, bonus, laps, node })), standings)
    }
  }
  assert.equal(s.phase, 'final')
  assert.equal(pursuits, families.pursuit.length)
  assert.equal(boilers, 1)
  assert.ok(s.done.every(Boolean) && s.winners.length)
  assert.equal(s.success, s.launch && s.fuel >= s.fuelGoal)
  const snapshot = JSON.stringify(s)
  play(s, input)
  assert.equal(JSON.stringify(s), snapshot)
  const next = createParty(humans === 1, s.winners, 'orbit', humans)
  assert.equal(next.pursuitStart, undefined)
  assert.equal(next.pursuitCount, undefined)
  assert.equal(next.bellowsStart, undefined)
  assert.equal(next.bellowsCount, undefined)
  assert.deepEqual(next.players.map(p => p.badge), s.players.map((_, i) => s.winners.includes(i)))
  assert.equal(next.fuel, 0)
  assert.ok(next.players.every(p => !p.points && !p.laps))
}

for (let humans = 1; humans <= 8; humans++) {
  mission(humans)
  const s = game(5, humans)
  for (let frame = 0; frame < 60; frame++) play(s)
  for (const [i, p] of s.players.entries()) assert.equal(p.score > 0, i >= humans)
  play(s, Array(humans).fill({ action: true }))
  for (const p of s.players.slice(0, humans)) assert.equal(p.score, 1)

  const laser = game(1, humans)
  const input = Array(humans).fill({})
  input[humans - 1] = { action: true }
  play(laser, input)
  for (let i = 0; i < humans; i++) assert.equal(laser.players[i].y > 0, i === humans - 1)
}
mission(2, true)
console.log('All ' + games.length + ' rounds, bot fill, rematches and scores passed for every crew size and shared play')

function route(start, die) {
  const s = createParty(false, [], 'orbit', 4)
  play(s, Array(4).fill({ choice: 0 }))
  s.players.forEach((p, i) => { p.node = start[i] })
  s.board.die = [...die]
  s.board.remaining = [...die]
  s.board.rolled = true
  s.remaining = tick
  return s
}

{
  const s = route([6, 6, 4, 24], [1, 1, 1, 1])
  play(s)
  assert.equal(s.board.stage, 'fork')
  play(s, [{ choice: 0 }, { choice: 1 }])
  until(s, () => s.phase === 'ready')
  assert.deepEqual(s.players.map(p => p.node), [7, 26, 8, 2])
  assert.equal(s.fuel, 1)
  assert.deepEqual(s.board.effects, ['Fuel +1', '+6 cr', 'Boost', '-3 cr'])
}
{
  const s = route([3, 3, 2, 23], [1, 1, 2, 1])
  s.board.order = [2, 1, 0, 3]
  until(s, () => s.phase === 'ready')
  assert.deepEqual(s.players.map(p => p.points), [0, 1, 0, 3])
  assert.equal(s.players[3].node, finish)
  assert.equal(s.players[3].laps, 1)
  assert.equal(s.launch, true)
}
{
  const s = route([23, 23, 23, 23], [3, 3, 3, 3])
  until(s, () => s.board.stage === 'fork')
  play(s, [{ choice: 0 }, { choice: 1 }, { choice: 0 }, { choice: 1 }])
  until(s, () => s.phase === 'ready')
  assert.deepEqual(s.players.map(p => p.node), [2, 24, 2, 24])
  assert.ok(s.players.every(p => p.laps === 1 && p.points === 3))
}
{
  const s = createParty(false, [], 'orbit', 8)
  s.seed = 42
  // Each step can have a core or shop stop followed by a fork for another pilot.
  const timeout = 8 + games.length * (8 + .8 + 7 * (16 + .27) + 2 + 30 + 3 + 14 + 3)
  until(s, () => s.phase === 'final', [], Math.ceil(timeout / tick), true)
  assert.ok(s.done.every(Boolean))
  assert.equal(s.success, s.launch && s.fuel >= s.fuelGoal)
}
{
  const s = route([6, 6, 6, 6], [1, 1, 1, 1])
  play(s)
  play(s, Array(4).fill({ choice: 0 }))
  until(s, () => s.phase === 'play')
  until(s, () => s.phase === 'board')
  assert.deepEqual(s.board.choices, [-1, -1, -1, -1])
  s.players.forEach(p => { p.node = 6 })
  s.board.die.fill(1)
  s.board.remaining.fill(1)
  s.board.rolled = true
  s.remaining = tick
  play(s)
  assert.equal(s.board.stage, 'fork')
  play(s, Array(4).fill({ choice: 1 }))
  until(s, () => s.phase === 'ready')
  assert.ok(s.players.every(p => p.node === 5))
}
for (const shared of [false, true]) {
  const s = createParty(!shared)
  s.local = shared
  const inputs = Array(s.humans).fill({ choice: 0 })
  for (let frame = 0; frame < 600; frame++) play(s)
  assert.equal(s.board.stage, 'drop')
  assert.ok(s.board.votes.slice(0, s.humans).every(v => v === -1))
  play(s, inputs)
  for (let frame = 0; frame < 600; frame++) play(s)
  assert.equal(s.board.stage, 'roll')
  assert.ok(s.board.die.slice(0, s.humans).every(n => n === 0))
  s.players.forEach(p => { p.node = 6 })
  play(s, inputs.map(() => ({ action: true })))
  until(s, () => s.board.stage === 'fork')
  for (let frame = 0; frame < 600; frame++) play(s)
  assert.equal(s.board.stage, 'fork')
  play(s, inputs)
  until(s, () => s.phase === 'play', inputs)
}
console.log('Forks, warps, fuel, contested VIP, lap and timeout checks passed')

for (let size = 5; size <= 8; size++) {
  const bash = game(2, size)
  for (const p of bash.players) p.x += 12
  play(bash)
  assert.ok(bash.players.every(p => p.out > 0))
  until(bash, () => bash.players.every(p => !p.out))
  for (const p of bash.players) {
    assert.ok(Math.hypot(p.x, p.z) < bash.radius)
    assert.ok(bash.players.every(rival => rival === p || Math.hypot(p.x - rival.x, p.z - rival.z) >= .96))
  }
  const tag = game(6, size)
  const it = new Set()
  while (tag.phase === 'play') {
    it.add(tag.it)
    play(tag)
  }
  assert.equal(it.size, size)
  for (const round of [9, 10]) {
    const turbo = game(round, size)
    const points = round === 9 ? turbo.gates : turbo.outline
    for (let frame = 0; frame < 240; frame++) {
      play(turbo, turbo.players.map(p => {
        const goal = points[p.next]
        return { x: goal.x - p.x, z: goal.z - p.z }
      }))
    }
    assert.ok(turbo.players.every(p => p.score > 3))
  }
}
console.log('Large crews passed respawns, tag rotation and steering')
