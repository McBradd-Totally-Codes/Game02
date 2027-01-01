import { readyCrew } from './ready-crew.mjs'
import assert from 'node:assert/strict'
import { createParty, createPractice, stepParty } from '../site/game.js'
import { games as catalog } from '../site/catalog.js'
import {
  games, setup, step, cue, trayAt, stepGondola, stepVapor, hatchResult,
  shutterAt, bends, rootsAt, tunnels, reach
} from '../site/challenges/outposts.js'

const idle = () => ({})
const scores = s => s.players.map(p => p.score)
const winners = s => scores(s).flatMap((n, i, all) => n && n === Math.max(...all) ? [i] : [])
const close = (a, b) => assert.ok(Math.abs(a - b) <= 1e-7, a + ' ≠ ' + b)
const publicState = s => JSON.parse(JSON.stringify(s, (key, value) => key === 'private' ? undefined : value))
function round(id, humans = 4, seed = 123, pairs = false) {
  const count = Math.max(4, humans + (pairs ? humans % 2 : 0))
  const s = { id, seed, humans, remaining: 14, players: Array.from({ length: count }, () => ({})) }
  setup(s)
  return s
}

function play(s, policy = idle, end = 840, hz = 60) {
  // Render cadence changes only when we sample. Each actual host step is 1/60 s.
  for (let frame = 1; s.event.tick < end; frame++) {
    const due = Math.min(end, Math.floor(60 * frame / hz))
    while (s.event.tick < due) {
      const tick = s.event.tick + 1
      const controls = s.players.slice(0, s.humans).map((p, i) =>
        policy(p, tick, s.event.teams?.[p.crew], s, i))
      s.remaining = (840 - tick) / 60
      step(s, controls, 1 / 60)
      if (tick < 840) assert.ok(s.players.every(p => p.score === 0), 'never latch fuel from tentative standings')
    }
    if (frame % hz === 0) assert.ok(cue(s, 0, s.humans === 2))
  }
  return s
}

// A private timed input trace can also arrive as change-only packets.
function streamed(policy, delay = 42) {
  const last = [], queues = []
  return (p, tick, team, s, i) => {
    const input = policy(p, tick, team, s, i)
    const queue = queues[i] ??= []
    if (tick <= 792 && (input.action || input.x !== last[i]?.x || input.z !== last[i]?.z)) {
      queue.push({ seq: tick, response: (tick - 1) / 60, ...input })
    }
    last[i] = input
    const edges = []
    if (queue.length && queue[0].seq === tick - delay) edges.push(queue.shift(), { seq: -1 })
    if (edges.length) edges.push(edges[0])
    return { edges }
  }
}

const jump = (...ticks) => (p, tick) => ({ action: ticks.includes(tick) })
const hop = jump(37, 131, 203, 269, 335)
const late = jump(163)
const direct = (p, tick) => tick > 36 ? { z: -1 } : {}
const missed = (p, tick) => tick > 48 ? { z: -1 } : {}
const stride = p => Math.hypot(p.vx, p.vz)
const towards = (x, z, speed) => {
  const scale = Math.max(speed / 60, Math.hypot(x, z))
  return { x: x / scale, z: z / scale }
}

function walkAround(p) {
  const turns = [[-1.96, 1.79], [-1.96, 2.91], [1.96, 5.09], [1.96, 6.21], [0, 8]]
  const [x, d] = turns.find(([, end]) => -p.z < end - 1e-8) || turns.at(-1)
  return towards(x - p.x, -d - p.z, 1)
}

// Starting on the pier, the same takeoff x can succeed or fail just 0.7 s apart.
{
  close(trayAt(1, 2.7).x, 0)
  close(trayAt(1, 3.4).x, 1.6)
  const s = play(round('gondola'), (p, tick, t, s, i) => [
    jump(121)(p, tick), late(p, tick), { action: tick === 163, x: tick <= 34 ? 1 : 0 },
    { action: tick === 142, x: tick <= 24 ? 1 : 0 }
  ][i])
  assert.deepEqual(scores(s), [1, 0, 1, 0])
  assert.equal(s.players[1].fallen, 204)
  assert.equal(s.players[3].fallen, 183)
  assert.ok(trayAt(1, 183 / 60).steep)
  assert.equal(cue(s, 0), 'Farthest crossing')
  assert.equal(s.event.teams, undefined)
  for (let tray = 1; tray <= 4; tray++) {
    let gap = 0
    for (let tick = 42; tick <= 792; tick++) {
      const deck = trayAt(tray, tick / 60)
      gap = !deck.steep && Math.abs(deck.x) < deck.half / 2 ? 0 : gap + 1
      assert.ok(gap <= 132)
    }
  }
  // On one continuous crossing, every takeoff has at least an eleven-tick
  // window, with less than 2.2 seconds of waiting on each surface.
  const route = [32, 137, 209, 274, 335]
  for (let i = 0; i < route.length; i++) {
    assert.ok(route[i] - (i ? route[i - 1] + 41 : 0) <= 132)
    for (let offset = -5; offset <= 5; offset++) {
      const times = route.slice()
      times[i] += offset
      const p = round('gondola').players[0]
      for (let k = 1; k <= times[i] + 41; k++) stepGondola(p, { action: times.includes(k) }, k)
      assert.equal(p.tray, i + 1)
    }
  }
  const plans = [hop, hop, jump(110,217,287,354,431), jump(130,187,287,354,433),
    jump(194,301,371,438,515), jump(278,385,455,522,599), late, idle]
  const race = (p, tick, t, s, i) => plans[i](p, tick)
  const finish = play(round('gondola', 8), race)
  assert.deepEqual(finish.players.map(p => p.finish), [376, 376, 472, 474, 556, 640, null, null])
  assert.deepEqual(scores(finish), [6, 6, 5, 5, 5, 5, 0, 0])
  assert.deepEqual(winners(finish), [0, 1])
  assert.deepEqual(publicState(play(round('gondola', 8), streamed(race))), publicState(finish))
  // Landing coverage changes at the exact half width.
  for (const [x, success] of [[.8, true], [.80001, false]]) {
    const p = { ...round('gondola').players[0], x }
    for (let tick = 121; tick <= 162; tick++) stepGondola(p, { action: tick === 121 }, tick)
    assert.equal(p.tray, Number(success))
  }
}

{
  const s = play(round('vapor'), (p, tick, t, s, i) => [direct, walkAround, missed, idle][i](p, tick))
  assert.deepEqual(s.players.map(p => p.finish), [516, 726, null, null])
  assert.deepEqual(scores(s), [5, 5, 0, 0])
  assert.deepEqual(winners(s), [0, 1])
  assert.deepEqual(s.players.map((_, i) => cue(s, i)), ['Escaped', 'Escaped', 'Caught', 'Caught'])
  assert.equal(s.players[2].caught, 'water')
  assert.equal(s.players[3].caught, 'frost')
  const boat = play(round('vapor'), direct, 155)
  const p = boat.players[0], x = p.x
  assert.equal(p.rider, 0)
  close(p.vz, -3)
  close(p.vx, 0)
  stepVapor(p, {}, 156)
  close(p.x - x, shutterAt(0, 156 / 60) - shutterAt(0, 155 / 60))
  close(stride(p), 0)
  // Exact contact ties safely, including a sideways step at the lip.
  assert.equal(hatchResult(0, 0, 7.99, 8.01, 7.98, 8.02), 'escaped')
  assert.equal(hatchResult(.43, .41, 8, 8, 7.99, 8.01), 'escaped')
  assert.equal(hatchResult(.43, .41, 8, 8, 7.995, 8.015), 'frost')
  assert.equal(hatchResult(.43, .41, 8, 8, 7.985, 8.005), 'escaped')
  const edge = play(round('vapor'), idle, 787)
  Object.assign(edge.players[0], { caught: null, caughtTick: null, x: 0, z: -7.984 })
  Object.assign(edge.players[1], { caught: null, caughtTick: null, x: .75, z: -8.14 })
  play(edge, (p, t, team, s, i) => !i && t >= 790 ? { z: -1 } : {})
  assert.equal(edge.players[0].caught, 'frost')
  assert.equal(edge.players[0].caughtTick, 789)
  assert.equal(edge.players[1].caught, 'timeout')
  assert.deepEqual(winners(edge), [])
  assert.deepEqual(publicState(play(round('vapor'), direct)), publicState(play(round('vapor'), streamed(direct, 48))))
  const noOpeningPackets = play(round('vapor'), (p, tick) => tick === 79
    ? { edges: [{ seq: 1, response: .6, z: -1 }] } : {})
  assert.deepEqual(publicState(noOpeningPackets), publicState(play(round('vapor'), direct)))
  // The dry path also works on keyboard or D-pad without analog aiming.
  const keyboard = (p, k) => {
    if (k <= 154) return { x: -1, z: -1 }
    if (k <= 220) return { z: -1 }
    if (k <= 304) return { x: 1 }
    if (k <= 492) return { x: 1, z: -1 }
    if (k <= 557) return { z: -1 }
    return { x: -1, z: -1 }
  }
  assert.equal(play(round('vapor'), keyboard).players[0].finish, 709)
  // A later release may arrive before the preceding movement. Stale,
  // duplicate, malformed, and future packets cannot override it.
  const packets = {
    6: [{ seq: 2, response: 5 / 60, x: 0, z: 0 }],
    43: [{ seq: 1, response: 0, x: 1, z: 0 }],
    45: [{ seq: 1, response: .5, x: -1 }, { seq: 3, response: NaN }, { seq: 4, response: 1 }],
    60: [{ seq: 5, response: 0, z: -1 }]
  }
  const replay = play(round('vapor'), (p, tick) => ({ edges: packets[tick] || [] }), 70)
  close(replay.players[0].x, 5 / 60)
  close(replay.players[0].z, 0)
}

// Private prediction, direct stepping and a delayed edge must feed the
// same leg animation. Swept platforms, airborne steering and blocked feet
// must not produce a running cycle.
{
  for (const [id, advance, input] of [
    ['gondola', stepGondola, { x: .5 }],
    ['vapor', stepVapor, { x: .3, z: -.4 }]
  ]) {
    const pilot = round(id).players[0]
    for (let t = 1; t <= 45; t++) advance(pilot, input, t)
    close(stride(pilot), 1.5)
    assert.deepEqual(pilot, play(round(id), () => input, 45).players[0])
    assert.deepEqual(pilot, play(round(id), streamed(() => input), 45).players[0])
    advance(pilot, {}, 46)
    close(stride(pilot), 0)
    advance(pilot, input, 792)
    close(stride(pilot), 0)
  }
  const rider = play(round('gondola'), jump(121), 162).players[0]
  const x = rider.x
  stepGondola(rider, {}, 163)
  assert.notEqual(rider.x, x)
  close(stride(rider), 0)
  stepGondola(rider, { x: -1 }, 164)
  close(rider.vx, -3)
  stepGondola(rider, { x: 1, action: true }, 165)
  close(stride(rider), 0)
  close(stride(play(round('gondola'), () => ({ x: 1 }), 60).players[0]), 0)
  const running = (p, tick) => tick === 1 || tick === 180 ? { x: 1, z: -1 } : {}
  const guards = play(round('warren'), running, 1)
  close(stride(guards.players[0]), 3)
  play(guards, running, 2)
  close(stride(guards.players[0]), 0)
  play(guards, running, 180)
  assert.ok(guards.players.every(p => stride(p) === 0))
  const boat = play(round('tiller'), () => ({ x: 1, action: true }), 30)
  assert.ok(boat.event.teams[0].distance > 0)
  assert.ok(boat.players.every(p => stride(p) === 0))
}

const row = (skip, partner = 1) => (p, tick, t, s, i) => ({
  x: (bends[t.bends]?.turn ?? 0) * (i % 2 ? partner : 1),
  action: tick % 84 === 1 && Math.floor(tick / 84) !== skip
})
const coast = row(4), race = row(-1), leanAway = row(4, -1)
{
  const crews = (a, b) => (p, tick, t, s, i) => (p.crew ? b : a)(p, tick, t, s, i)
  const turns = play(round('tiller'), crews(race, coast))
  assert.deepEqual(turns.event.teams.map(t => [t.scrapes, t.finish]), [[1, 685], [0, 667]])
  assert.deepEqual(scores(turns), [5, 5, 6, 6])
  const away = play(round('tiller'), crews(race, leanAway))
  assert.deepEqual(winners(away), [0, 1])
  assert.equal(away.event.teams[1].scrapes, 3)
  const straight = play(round('tiller'), crews(race, row(0)), 78)
  assert.ok(straight.event.teams[0].distance > straight.event.teams[1].distance)
  const split = play(round('tiller'), (p, tick, t, s, i) =>
    ({ action: tick === 1 + (i % 2) * (p.crew ? 22 : 21) }), 30)
  assert.ok(split.event.teams[0].speed > split.event.teams[1].speed)
  const once = play(round('tiller'), (p, tick) => ({ action: true, wave: 0 }), 90)
  assert.ok(once.players.every(p => p.pump === 1))
  const one = play(round('tiller'), (p, tick, t, s, i) => i % 2 ? {} : race(p, tick, t, s, i))
  assert.deepEqual(scores(one), [1, 0, 1, 0])
  const leanOnly = play(round('tiller'), (p, tick, t, s, i) => i % 2 ? {x:-1} : race(p, tick, t, s, i))
  assert.ok(leanOnly.players.every(p => p.helped))
  for (const size of [5, 7]) {
    const s = play(round('tiller', size), coast)
    assert.equal(s.event.teams.at(-1).seats.length, 3)
    assert.ok(s.event.teams.every(t => t.finish === 667 && t.score === 6))
    assert.deepEqual(winners(s), s.players.map((_, i) => i))
    for (const count of [1, 90, 190, 420]) {
      const teams = play(round('tiller', size), race, count).event.teams
      close(teams[0].distance, teams.at(-1).distance)
      close(teams[0].speed, teams.at(-1).speed)
    }
  }
}

// Each crew starts together and may reposition freely. Act late enough
// that doubling up at second six leaves no time to fix a missed tunnel.
function defend(stop = Infinity, duplicate = false) {
  return (p, tick, t, s, i) => {
    const role = t.seats.indexOf(i)
    const deadlines = [180, 360, 540, 660, 828]
    const wave = deadlines.findIndex(d => d >= tick)
    if (wave < 0 || deadlines[wave] >= stop) return {}
    const lanes = t.seats.length === 3 && wave ? [0, 1, 2] :
      [[1], [0, duplicate ? 0 : 2], [1, 2], [0, 1], [0, 2]][wave]
    const lane = lanes[role]
    if (lane == null) return {}
    const target = tunnels[lane]
    const move = towards(target.x - p.x, target.z - p.z, 1.25 / .7)
    return { ...move, action: tick === deadlines[wave] - 30 }
  }
}
const protect = defend(), double = defend(Infinity, true)
{
  const compete = (a, b) => (p, tick, t, s, i) => (p.crew ? b : a)(p, tick, t, s, i)
  const s = play(round('warren'), compete(double, protect))
  assert.deepEqual(s.event.teams.map(t => t.breach), [360, null])
  assert.deepEqual(scores(s), [0, 0, 6, 6])
  const same = play(round('warren'), double, 331)
  assert.ok(same.players.every(p => p.cooldown > .9))
  assert.equal(same.players[1].helped, false)
  assert.deepEqual(rootsAt(same.event.teams[0], 331).map(r => r.lane), [2])
  assert.equal(same.event.teams[0].retract[0], 450)
  assert.ok(Math.hypot(same.players[1].x + 1, same.players[1].z) < reach)
  const last = play(round('warren'), compete(defend(540), defend(660)))
  assert.deepEqual(last.event.teams.map(t => t.breach), [540, 660])
  assert.deepEqual(scores(last), [0, 0, 5, 5])
  assert.deepEqual(scores(play(round('warren'), defend(540))), [5, 5, 5, 5])
  assert.deepEqual(scores(play(round('warren'), compete(defend(360), idle))), [5, 0, 0, 0])
  assert.deepEqual(scores(play(round('warren'), protect)), [6, 6, 6, 6])
  for (const size of [5, 7]) {
    const teams = play(round('warren', size), protect, 260).event.teams
    assert.equal(rootsAt(teams.at(-1), 260).length, 3)
    assert.equal(rootsAt(teams[0], 260).length, 2)
    assert.ok(rootsAt(teams.at(-1), 260).every(r => r.due - r.start >= 144))
    const all = play(round('warren', size), protect)
    assert.ok(all.players.every(p => p.score === 6))
    assert.ok(all.event.teams.every(t => t.score === 6))
    assert.notEqual(all.event.teams[0].cuts, all.event.teams.at(-1).cuts)
  }
}

const traces = { gondola: [hop, late], vapor: [direct, missed], tiller: [coast, leanAway], warren: [protect, double] }

// Exercise the actual challenge dispatch and score settlement. For voyages
// put this game first in the shuffled lineup, then walk the normal board.
function registeredRound(id, humans, mode, policy) {
  const s = mode ? createParty(false, [], mode, humans) : createPractice(id, humans)
  if (mode) {
    const slot = s.lineup.findIndex(i => catalog[i].id === id)
    assert.ok(slot >= 0)
    const first = s.lineup[0]
    s.round = s.lineup[0] = s.lineup[slot]
    s.lineup[slot] = first
    s.id = id
    s.seed = 42
    const rolls = Array.from({ length: humans }, (_, i) => ({ choice: i % 2, action: true }))
    for (let i = 0; s.phase === 'board' && i < 1200; i++) stepParty(s, rolls, 1 / 60)
    readyCrew(s)
  }
  assert.equal(s.phase, 'ready')
  assert.equal(s.id, id)
  stepParty(s, [], 3)
  const fuel = s.fuel
  for (let tick = 1; tick <= 840; tick++) {
    assert.equal(s.fuel, fuel)
    assert.equal(s.phase, 'play')
    const inputs = s.players.slice(0, humans).map((p, i) => policy(p, tick, s.event.teams?.[p.crew], s, i))
    stepParty(s, inputs, 1 / 60)
  }
  assert.equal(s.phase, mode ? 'break' : 'final')
  assert.deepEqual(s.winners, winners(s))
  assert.deepEqual(JSON.parse(JSON.stringify(s)), s)
  const hit = scores(s).reduce((a, b) => a + b, 0) >= s.targets[s.round]
  assert.equal(s.lit[s.round], hit)
  assert.equal(s.fuel - fuel, mode && hit ? 2 : 0)
  if (humans >= 4) assert.equal(hit, policy !== idle)
  if (mode) {
    const earned = s.fuel
    stepParty(s, [], 3)
    assert.equal(s.phase, 'board')
    assert.equal(s.event, undefined)
    assert.equal(s.fuel, earned)
    assert.ok(s.players.every(p => !('helped' in p || 'crew' in p || 'finish' in p)))
  }
}

for (const game of games) {
  const { id } = game
  assert.equal(game.targets.length, 8)
  for (const policy of [...traces[id], idle]) {
    const sixty = play(round(id), policy)
    assert.ok(sixty.players.every(p => stride(p) === 0))
    for (const fps of [30, 120]) {
      const result = play(round(id), policy, 840, fps)
      assert.deepEqual(publicState(result), publicState(sixty))
      assert.deepEqual(winners(result), winners(sixty))
    }
    if (policy === idle) assert.deepEqual(winners(sixty), [])
    if (policy === traces[id][0]) assert.ok(winners(sixty).length)
  }
  for (let humans = 1; humans <= 8; humans++) {
    registeredRound(id, humans, null, traces[id][0])
    if (humans === 5 || humans === 7) {
      registeredRound(id, humans, 'orbit', traces[id][0])
      registeredRound(id, humans, 'pairs', traces[id][0])
    }
    for (const pairs of [false, true]) {
      const run = () => play(round(id, humans, 42, pairs), traces[id][0])
      const s = run()
      assert.deepEqual(publicState(s), publicState(run()))
      assert.ok(s.players.every(p => Number.isInteger(p.score) && p.score >= 0 && p.score <= 6))
      assert.equal(s.event.tick, 840)
      assert.ok(JSON.stringify(publicState(s).event).length < 1600)
      const old = scores(s)
      step(s, [], 1 / 60)
      assert.deepEqual(scores(s), old)
      s.seed = 42
      setup(s)
      assert.deepEqual(publicState(s).players, publicState(round(id, humans, 42, pairs)).players)
    }
  }
  registeredRound(id, 8, 'orbit', idle)
  assert.ok([1, 2, 3, 4].some(seed => {
    const solo = play(round(id, 1, seed))
    return solo.players[0].score === 0 && solo.players.slice(1).some(p => p.score)
  }))
  console.log(game.title + ' passed')
}
