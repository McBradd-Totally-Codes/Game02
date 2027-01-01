import assert from 'node:assert/strict'
import { createParty, createPractice, stepParty } from '../site/game.js'
import { games, setup, cue } from '../site/challenges/partners.js'

const dt = 1 / 60
const short = { action: true }, long = { alt: true }, tap = short
const scores = s => s.players.map(p => p.score)
const total = s => scores(s).reduce((sum, n) => sum + n, 0)

function practice(id, humans = 4, seed = 7, pairs = false) {
  const s = createPractice(id, humans)
  if (pairs && humans > 4 && humans % 2) s.players.push(structuredClone(s.players[0]))
  s.seed = seed
  setup(s)
  stepParty(s, [], 3)
  assert.equal(s.phase, 'play')
  assert.equal(s.remaining, 14)
  return s
}

function advance(s, frames, inputs = []) {
  for (let i = 0; i < frames; i++) stepParty(s, inputs, dt)
}

{
  const s = practice('jelly'), team = s.event.teams[0]
  const tray = { ...team.tray }
  const push = { z: -1 }
  advance(s, 10, [{ x: -1 }, { x: 1 }])
  assert.deepEqual(team.tray, tray, 'opposite pulls cancel')
  advance(s, 30, [push, push])
  assert.deepEqual(scores(s), [1, 1, 0, 0])
  assert.ok(team.arrived && !team.settle)
  advance(s, 8, [{ x: 1 }, { x: -1 }])
  advance(s, 16)
  assert.equal(team.score, 1, 'must hold the squeeze')
  advance(s, 6)
  assert.equal(team.pad, 1)
  advance(s, 50)
  assert.deepEqual(scores(s), [2, 2, 0, 0], 'one bonus per saucer')
}

{
  const s = practice('jelly'), team = s.event.teams[0]
  advance(s, 48, [{ z: -1 }])
  assert.deepEqual(scores(s), [1, 0, 0, 0], 'only the active handle earns the delivery')
  advance(s, 4, [null, { z: -1 }])
  assert.deepEqual(scores(s), [1, 1, 0, 0], 'a late inward pull shares earlier points')
  advance(s, 60)
  assert.equal(team.pad, 1)
  assert.equal(team.score, 1, 'bonus expires after 0.8 seconds')
}

{
  const s = practice('flutes', 5)
  const [pair, trio] = s.event.teams
  pair.target = 3
  trio.target = 5
  advance(s, 1, [long, short, long, long, long])
  assert.equal(trio.sum, 6)
  assert.match(cue(s, 0, true), /P1 2 .* P2 1 .* 3\/3/)
  advance(s, 106)
  assert.equal(total(s), 0)
  advance(s, 1, [null, null, null, short])
  assert.equal(trio.sum, 5)
  assert.deepEqual(scores(s), [2, 2, 2, 2, 2])
  advance(s, 24, Array(5).fill(long))
  assert.ok(s.players.every(p => !p.stroke), 'a reveal tap never enters the next breath')
  assert.equal(s.event.wave, 1)
  advance(s, 708)
  assert.deepEqual(s.winners, [0, 1, 2, 3, 4], 'pairs and trios share tied wins')
}

{
  const s = practice('flutes')
  const [a, b] = s.event.teams
  a.target = 3
  b.target = 4
  advance(s, 1, [long, { action: true, alt: true }, short, short])
  advance(s, 107)
  assert.deepEqual(scores(s), [1, 0, 0, 0], 'unsubmitted, ambiguous and losing strokes do not qualify')
  advance(s, 24)
  a.target = 3
  advance(s, 108, [short, long])
  assert.deepEqual(scores(s), [3, 3, 0, 0])
}

{
  const s = practice('eclipse', 5), team = s.event.teams[1]
  advance(s, 121)
  assert.equal(s.event.split, true)
  const [left, right] = team.moths
  for (const i of team.seats) Object.assign(s.players[i], left, { focus: 1 })
  advance(s, 15)
  assert.equal(team.fill, 0, 'stacking lights on one copy does nothing')
  Object.assign(s.players[4], right)
  advance(s, 29)
  assert.equal(team.score, 0)
  advance(s, 1)
  assert.deepEqual(scores(s), [0, 0, 1, 1, 1], 'double rate, only one meter for a trio')
  advance(s, 17)
  assert.ok(!s.players[4].focus)
  assert.match(cue(s, 4, false), /Move/)
  assert.ok(!team.lit)
}

{
  const s = practice('circus'), team = s.event.teams[0]
  advance(s, 92)
  advance(s, 1, [tap, tap, tap])
  assert.deepEqual(scores(s), [1, 0, 1, 0])
  advance(s, 23)
  assert.ok(team.hoop && team.owner === 1)
  advance(s, 87)
  assert.ok(!team.hoop && team.owner === 0)
  advance(s, 48)
  advance(s, 1, [tap])
  assert.equal(team.hit, 'good')
  assert.equal(team.score, 2)
  advance(s, 39)
  advance(s, 1, [null, tap])
  assert.equal(team.hit, 'early')
  advance(s, 85, [null, tap])
  assert.equal(team.score, 2, 'mashing cannot recover an early hat')
  assert.deepEqual(team.history, ['perfect', 'miss', 'good', 'early'])
  advance(s, 463)
  assert.equal(team.history.length, 9)
}

{
  const s = practice('circus')
  advance(s, 92)
  advance(s, 1, [tap, null, tap])
  advance(s, 86)
  advance(s, 1, [null, tap, null, tap])
  assert.deepEqual(scores(s), [3, 3, 3, 3], 'the new helper shares the initial hat and hoop')
  advance(s, 660)
  assert.deepEqual(s.winners, [0, 1, 2, 3])
}

// Delay the pilot's entire movement history, including changes of direction.
// Use only the team's visible target and the public landing cue.
function order(s, p, i, last, keys = false) {
  const e = s.event, team = e.teams[p.crew]
  if (s.id === 'flutes' || s.id === 'circus') {
    if (last[i] === e.wave) return {}
    if (s.id === 'circus' && (team.owner !== i || e.landing - e.time > .38)) return {}
    last[i] = e.wave
    if (s.id === 'circus') return tap
    return team.seats.indexOf(i) < team.target - team.seats.length ? long : short
  }
  const target = s.id === 'jelly' ? team.pads[team.pad] : team.moths[i % team.moths.length]
  const x = target.x - p.x, z = target.z - p.z
  if (keys) return { x: Math.abs(x) > .21 ? Math.sign(x) : 0, z: Math.abs(z) > .21 ? Math.sign(z) : 0 }
  const scale = Math.max(1, Math.hypot(x, z))
  return { x: x / scale, z: z / scale }
}

{
  const s = practice('eclipse', 1)
  advance(s, 35, [{ z: -1 }])
  advance(s, 805)
  assert.equal(s.players[0].score, 0, 'parking a pool under the flight path cannot earn a point')
  const chase = practice('eclipse', 1)
  const queue = [], last = []
  for (let frame = 0; frame < 840; frame++) {
    queue.push(order(chase, chase.players[0], 0, last, true))
    advance(chase, 1, frame < 21 ? [] : [queue.shift()])
  }
  assert.ok(chase.players[0].score >= 5, 'a 350 ms keyboard response can keep up with the moth')
}

const board = {
  points: 2, node: 4, laps: 1, bonus: 1, badge: true, cores: 2, credits: 19,
  gear: ['dial'], guard: true, miles: 7, assists: 2, visits: 1, wins: 3, hits: 4
}

function run(id, humans, delay, pairs) {
  const s = practice(id, humans, Math.imul(2654435769, humans * 73 + delay) >>> 0, pairs)
  for (const p of s.players) Object.assign(p, structuredClone(board))
  setup(s)
  const locals = s.players.slice(0, humans)
  const queue = [], last = []
  assert.deepEqual(s.event.teams.flatMap(t => t.seats), s.players.map((_, i) => i))
  assert.equal(s.event.teams.at(-1).seats.length, 2 + s.players.length % 2)
  const teams = s.event.teams.map(t => t.seats.slice())
  for (let frame = 0; frame < 840; frame++) {
    assert.equal(s.phase, 'play')
    if (frame % 30 === 0) assert.ok(cue(s, 0, humans === 2))
    if (delay) queue.push(locals.map((p, i) => order(s, p, i, last, humans === 2)))
    stepParty(s, delay && frame >= delay ? queue.shift() : [], dt)
  }
  const trial = [id, humans, delay, pairs, scores(s)].join(' / ')
  assert.equal(s.phase, 'final')
  assert.equal(s.fuel, 0)
  assert.equal(s.lit[s.round], total(s) >= s.targets[s.round])
  assert.ok(locals.every(p => delay ? p.score > 0 : !p.score && !p.helped), trial)
  if (delay) assert.ok(s.lit[s.round], trial)
  assert.deepEqual(s.event.teams.map(t => t.seats), teams)
  for (const p of s.players) {
    assert.equal(p.score, p.helped ? s.event.teams[p.crew].score : 0)
    for (const [k, value] of Object.entries(board)) assert.deepEqual(p[k], value)
  }
  setup(s)
  assert.ok(s.players.every(p => !p.score && !p.helped))
  assert.ok(s.event.teams.every(t => !t.score))
}

for (const { id } of games) {
  for (let humans = 1; humans <= 8; humans++) {
    for (const delay of [0, 12, 15, 18, 21]) run(id, humans, delay, false)
    if (humans === 5 || humans === 7) run(id, humans, 21, true)
  }
}

// On the board the threshold counts every contributing pilot, including
// the third seat, even though the team only earns the event once.
for (const humans of [5, 7]) {
  const s = createParty(false, [], 'orbit', humans)
  s.round = createPractice('flutes').round
  s.id = 'flutes'
  s.phase = 'play'
  s.remaining = 14
  setup(s)
  const last = []
  advance(s, 240)
  for (let frame = 240; frame < 840; frame++) {
    const before = total(s), fuel = s.fuel
    stepParty(s, s.players.map((p, i) => order(s, p, i, last)), dt)
    const crosses = before < s.targets[s.round] && total(s) >= s.targets[s.round]
    assert.equal(s.fuel - fuel, crosses ? 2 : 0)
  }
  assert.equal(s.fuel, 2)
  assert.ok(s.players.every(p => p.bonus === 1 && p.wins === 1))
  assert.equal(s.phase, 'break')
}

console.log('Partners passed for 1–8 humans, shared controls, odd teams, idle, ties and 200–350 ms delays')
