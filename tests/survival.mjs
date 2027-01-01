import assert from 'node:assert/strict'
import { createPractice, stepParty } from '../site/game.js'
import { cue, games, guardRadius, nearby, setup } from '../site/challenges/survival.js'

const dt = 1 / 60
function start(id, humans = 4, seed = 153789) {
  const s = createPractice(id, humans)
  s.seed = seed
  setup(s)
  stepParty(s, [], 3)
  return s
}

function advance(s, frames, play = () => ({})) {
  for (let frame = 0; frame < frames; frame++) {
    stepParty(s, s.players.slice(0, s.humans).map((p, i) => play(s, p, i)), dt)
  }
}

function steer(x, z = 0) {
  const d = Math.max(.2, Math.hypot(x, z))
  return { x: x / d, z: z / d }
}

function drive(s, p, i) {
  const e = s.event
  if (s.id === 'tempest') return { action: cue(s, i, false) === 'Jump!' }
  if (s.id === 'glacier') {
    const gate = e.gates[p.next]
    return gate ? steer(gate.x - p.x) : {}
  }
  if (s.id === 'sentry') {
    const target = i === e.sentry ? s.players[(i + 1) % s.players.length] : e.covers[i % 2]
    return steer(target.x - p.x)
  }
  const gap = b => Math.hypot(b.x - p.x, b.z - p.z)
  const baby = e.babies.filter((b, j) => !e.dangers[j].spent && !b.helpers.includes(i))
    .sort((a, b) => gap(a) - gap(b))[0]
  if (!baby) return steer(-p.x, 2.2 - p.z)
  return { ...steer(baby.x - p.x, baby.z - p.z), action: gap(baby) <= guardRadius && !p.cooldown }
}

{
  const s = start('tempest')
  const [jumper, idle] = s.players
  const rings = s.event.rings
  assert.ok(rings.every((r, i) => !i || (r.speed > rings[i - 1].speed && r.x !== rings[i - 1].x)))
  const one = (s, p, i) => i ? {} : drive(s, p, i)
  advance(s, 90, one)
  assert.ok(idle.out && !idle.score)
  assert.equal(jumper.score, 1)
  advance(s, 180, one)
  assert.equal(jumper.score, 6, 'four rings plus the sole survivor bonus')
  advance(s, 10)
  assert.ok(!idle.out && s.event.heat === 1, 'eliminated players return next heat')
  advance(s, 560, drive)
  assert.deepEqual(s.players.map(p => p.score), [14, 8, 8, 8], 'a tie for most rings in a heat gives no bonus')
  assert.deepEqual(s.winners, [0])
}

{
  const s = start('glacier')
  const gates = s.event.gates
  const first = gates[0].x
  advance(s, 15)
  assert.notEqual(gates[0].x, first, 'gaps move sideways')
  // Two racers clear everything. One misses twice and one misses three times.
  advance(s, 825, (s, p, i) => p.next < (i < 2 ? 0 : i) ? {} : drive(s, p, i))
  assert.deepEqual(s.players.map(p => p.finished), [true, true, true, false])
  assert.deepEqual(s.players.map(p => p.score), [10, 10, 8, 5])
  assert.deepEqual(s.winners, [0, 1])
  assert.ok(s.players.every(p => p.finished === (p.z < s.event.finishZ)))
  assert.equal(new Set(s.players.map(p => p.x)).size, s.players.length)
}

{
  const s = start('sentry')
  // Aim at an exposed runner and a sheltered runner in the same beam.
  const [gun, exposed, sheltered, idle] = s.players
  const direction = s.event.direction
  const play = (s, p, i) => {
    if (i === 3) return {}
    const x = i === 2 ? s.event.covers[direction > 0 ? 1 : 0].x : .14 * direction
    return steer(x - p.x)
  }
  advance(s, 158, play)
  assert.ok(s.event.locked && !s.event.fired)
  const locked = s.event.aim
  advance(s, 20, (s, p, i) => i ? play(s, p, i) : { x: -1 })
  assert.ok(s.event.fired && s.event.aim === locked, 'sentry cannot retarget after lock')
  assert.equal(gun.score, 1)
  assert.ok(exposed.stun && !exposed.score)
  assert.ok(sheltered.covered && sheltered.score === 1 && Math.abs(locked - sheltered.x) < s.event.width)
  assert.equal(idle.score, 0, 'safe but idle pilots earn no points')
  advance(s, 30)
  assert.equal(gun.score, 1, 'one score per tag')
  assert.equal(cue(s, 1, false), 'Hit!', 'keep hit feedback until next shift')
}

{
  const s = start('lifeline')
  const [baby, lost] = s.event.babies
  const [a, b, miss] = s.players
  for (const p of [a, b]) Object.assign(p, { x: baby.x, z: baby.z })
  assert.equal(nearby(s.event, a, 0), baby)
  advance(s, 1, () => ({ action: true }))
  assert.ok(miss.stun && !miss.score, 'out of range')
  assert.deepEqual(baby.helpers, [0, 1])
  assert.equal(nearby(s.event, a, 0), undefined, 'cannot guard the same bot twice')
  advance(s, 150)
  assert.ok(baby.guarded && !baby.dead && !baby.safe && lost.dead)
  assert.equal(a.score, 0, 'only arrivals count')
  Object.assign(miss, { x: baby.x, z: baby.z })
  advance(s, 40, () => ({ action: true }))
  assert.ok(baby.safe && !lost.safe)
  assert.deepEqual(s.players.map(p => p.score), [1, 1, 0, 0], 'both helpers score, late guards do not')
}

// These taps came from the final visible frame of the old heat or trip.
for (const [id, frames, hint] of [['lifeline', 209, 'Next trip'], ['tempest', 279, 'Next heat']]) {
  const s = start(id)
  const p = s.players[0]
  if (id === 'lifeline') Object.assign(p, { x: -1.6, z: 4.3 })
  advance(s, frames)
  assert.equal(cue(s, 0, false), hint)
  stepParty(s, [{ action: true }], dt)
  assert.equal(s.event.wave ?? s.event.heat, 1)
  assert.equal(p.cooldown, 0, id + ' consumed a stale action')
  if (id === 'lifeline') assert.deepEqual(s.event.babies[0].helpers, [])
  stepParty(s, [{ action: true }], dt)
  assert.ok(p.cooldown, id + ' ignored a fresh action')
  if (id === 'lifeline') assert.deepEqual(s.event.babies[0].helpers, [0])
}

{
  const s = start('lifeline', 1)
  advance(s, 192)
  for (const b of s.event.babies) {
    assert.ok(b.safe)
    for (const i of b.helpers) {
      const p = s.players[i]
      assert.ok(Math.hypot(p.x - b.x, p.z - b.z) > 1, 'escorts stay visible beside the baby')
    }
  }
}

for (const { id } of games) {
  for (let humans = 1; humans <= 8; humans++) {
    const s = start(id, humans)
    const shifts = new Set()
    for (let frame = 0; frame < 840; frame++) {
      if (id === 'sentry') shifts.add(s.event.sentry)
      if (humans === 2) assert.match(cue(s, 0, true), /P1 .+ · P2 .+/)
      advance(s, 1, drive)
      if (frame % 120 === 0) assert.deepEqual(JSON.parse(JSON.stringify(s)), s)
    }
    if (id === 'sentry') assert.equal(shifts.size, s.players.length)
    const label = id + ' with ' + humans + ' humans, scores ' + s.players.map(p => p.score)
    assert.equal(s.phase, 'final', label)
    assert.ok(s.lit[s.round], label)
    assert.ok(s.players.every(p => Number.isInteger(p.score) && p.score > 0), label)
    assert.ok(s.winners.some(i => i < humans), label)
    assert.deepEqual(JSON.parse(JSON.stringify(s)), s)
    assert.equal(s.fuel, 0, 'practice does not award voyage fuel')
    assert.ok(start(id, humans).players.every(p => !p.score && !p.out && !p.shield))
  }
  for (let seed = 1; seed <= 12; seed++) {
    const s = start(id, 1, seed * 153789)
    advance(s, 840)
    assert.equal(s.players[0].score, 0, id + ' rewarded an idle pilot')
    assert.ok(!s.lit[s.round], id + ' bots met the team target alone')
  }
}
console.log('Four survival games passed misses, ties, rotation, saves and 1–8 human practice rounds')
