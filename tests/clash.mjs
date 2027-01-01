import assert from 'node:assert/strict'
import { createPractice, stepParty } from '../site/game.js'
import { cue, games, limits, setup } from '../site/challenges/clash.js'
import { random } from '../site/voyage.js'

const dt = 1 / 60
const tap = { action: true }
const alt = { alt: true }
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const nearest = (p, items) => items.reduce((a, b) => distance(p, a) < distance(p, b) ? a : b)

function game(id, humans = 4, seed = 42563) {
  const s = createPractice(id, humans)
  s.seed = seed
  s.board.order = s.players.map((_, i) => i)
  setup(s, random)
  stepParty(s, [], 3)
  assert.equal(s.phase, 'play')
  return s
}

function advance(s, frames, inputs = []) {
  for (let i = 0; i < frames; i++) stepParty(s, inputs, dt)
}

const scores = s => s.players.map(p => p.score)

{
  const s = game('crown')
  const [a, b] = s.players
  const h = s.event.halos[0]
  const origin = { ...h }
  advance(s, 12)
  assert.ok(distance(origin, h) > .1)
  Object.assign(a, { x: h.x, z: h.z })
  advance(s, 1, [tap])
  assert.equal(h.owner, 0)
  Object.assign(b, { x: a.x + 1, z: a.z })
  advance(s, 1, [{}, tap])
  assert.equal(h.owner, 0, 'the first grab shields the halo')
  advance(s, 28)
  assert.equal(a.score, 1)
  advance(s, 45)
  advance(s, 1, [tap, tap])
  assert.equal(h.owner, 0, 'a guard blocks a same-frame steal')
  advance(s, 70)
  advance(s, 1, [{}, tap])
  assert.equal(h.owner, 1)
  const held = a.score
  advance(s, 29)
  assert.deepEqual(scores(s), [held, 1, 0, 0])
}

for (const guard of ['existing', 'simultaneous', 'both', 'out of reach', 'free']) {
  const s = game('crown', 5)
  const positions = [0, -1, guard === 'out of reach' ? 2 : 1.15, -4, 4]
  positions.forEach((x, i) => Object.assign(s.players[i], { x, z: 0 }))
  s.event.halos = [{ owner: 1, x: -1, z: 0 }, { owner: guard === 'free' ? -1 : 2, x: positions[2], z: 0 }]
  if (guard !== 'simultaneous') s.players[1].shield = .4
  if (guard === 'both') s.players[2].shield = .4
  const blocked = guard === 'both' || guard === 'out of reach'
  const hint = blocked ? 'Wait for shield to fade' : guard === 'free' ? 'Pulse to claim!' : 'Pulse to steal!'
  assert.equal(cue(s, 0, false), hint, guard)
  advance(s, 1, guard === 'simultaneous' ? [tap, tap] : [tap])
  assert.deepEqual(s.event.halos.map(h => h.owner), [1, blocked ? 2 : 0], guard)
}

{
  const s = game('bank')
  const { gems, banks, cargo } = s.event
  const [a, b] = s.players
  Object.assign(a, { x: 0, z: 0 })
  gems.splice(0, gems.length, ...Array.from({ length: 6 }, () => ({ x: 0, z: 0 })))
  advance(s, 1)
  assert.equal(cargo[0], 5)
  assert.equal(a.score, 0)
  s.event.gems = []
  Object.assign(b, { x: -1.1, z: 0 })
  advance(s, 1, [{}, { x: 1, action: true }])
  assert.equal(cargo[0], 4)
  assert.ok(a.shield && a.stun)
  assert.ok(cargo[1] || s.event.gems.some(g => distance(a, g) < 1.2), 'the dropped gem can be recovered')
  Object.assign(a, { x: banks[2].x, z: banks[2].z })
  advance(s, 1)
  assert.equal(a.score, 4)
  assert.equal(cargo[0], 0)
  cargo[0] = 2
  Object.assign(a, { x: 0, z: 0 })
  s.remaining = dt
  advance(s, 1)
  assert.equal(a.score, 4, 'unbanked gems expire')
}

{
  const s = game('bluff')
  const e = s.event
  advance(s, 1, [{ action: true, alt: true }])
  assert.equal(e.locked[0], false)
  advance(s, 1, [tap, alt, alt, alt])
  advance(s, 1, [alt, tap])
  assert.deepEqual(e.locked, [true, true, true, true])
  assert.deepEqual(e.shown, [-1, -1, -1, -1])
  assert.deepEqual(e.counts, [0, 0])
  const guest = structuredClone(s)
  delete guest.event.picks
  assert.equal(cue(guest, 1, false), cue(s, 0, false), 'guest cues hide locked choices')
  advance(s, 108)
  assert.deepEqual(e.shown, [0, 1, 1, 1])
  assert.deepEqual(scores(s), [2, 0, 0, 0])
  advance(s, 57, [tap])
  assert.ok(e.locked.every(x => !x), 'taps during reveal do not lock the next round')
  advance(s, 111, [tap, tap, alt, alt])
  assert.deepEqual(scores(s), [3, 1, 1, 1])
  advance(s, 168, [tap, tap, tap, tap])
  assert.deepEqual(e.awards, [0, 0, 0, 0])
  advance(s, 168, [alt, tap])
  assert.deepEqual(e.awards, [1, 1, 0, 0], 'absentees do not join the vote or score')
  advance(s, 225)
  assert.deepEqual(scores(s), [4, 2, 1, 1])
}

{
  const s = game('curl')
  const e = s.event
  advance(s, 29)
  advance(s, 1, [tap])
  assert.ok(e.pucks[0].fired)
  advance(s, 35, [tap])
  advance(s, 1, [{}, {}, tap])
  advance(s, 167)
  assert.deepEqual(scores(s), [0, 0, 0, 0], 'no live points while shots are in play')
  advance(s, 1)
  assert.ok(distance(e.target, e.pucks[0]) > e.target.r, 'a late hard hit can clear the center')
  assert.deepEqual(scores(s), [0, 0, 3, 0])
  advance(s, 46)
  assert.ok(e.pucks.every(p => !p.fired))
  advance(s, 148)
  advance(s, 90, [tap])
  assert.ok(e.pucks.every(p => !p.fired), 'late taps cannot launch')
  assert.deepEqual(e.awards, [0, 0, 0, 0])
}

// Equal simultaneous shots must not favor a seat in a crowded collision.
for (let n = 4; n <= 8; n++) {
  const s = game('curl', n)
  for (let i = 0; i < 840; i++) {
    stepParty(s, s.event.pucks.map(p => Math.abs(p.power - .5) < .055 ? tap : {}), dt)
  }
  assert.deepEqual(scores(s), Array(n).fill(9))
}

function drive(s, p, i) {
  const e = s.event
  if (s.id === 'bluff') {
    if (e.locked[i] || e.reveal || e.progress < .2) return {}
    return (i + e.round) % s.players.length < Math.floor(s.players.length / 2) ? tap : alt
  }
  if (s.id === 'curl') {
    const shot = .5 + ((i + e.round) % s.players.length % 2) + ((i + e.round) % 4 - 2) * .045
    return { action: !e.pucks[i].fired && e.progress * limits.launch >= shot }
  }

  let goal, action = false
  if (s.id === 'crown') {
    if (e.halos.some(h => h.owner === i)) {
      const angle = Math.atan2(p.z, p.x) + .9
      goal = { x: 4.5 * Math.cos(angle), z: 4.5 * Math.sin(angle) }
      action = !p.cooldown && !p.shield
    } else {
      goal = nearest(p, e.halos)
      action = distance(p, goal) < 1.52 && !s.players[goal.owner]?.shield && !p.cooldown
    }
  } else {
    const bank = nearest(p, e.banks)
    const deposit = e.cargo[i] >= 4 || e.cargo[i] && (distance(p, bank) < 2.2 || s.remaining < 1.5)
    goal = deposit ? bank : nearest(p, e.gems)
  }
  const d = Math.max(.05, distance(p, goal))
  return { x: (goal.x - p.x) / d, z: (goal.z - p.z) / d, action }
}

for (const { id } of games) {
  for (let humans = 1; humans <= 8; humans++) {
    const s = game(id, humans)
    for (let frame = 0; frame < 840; frame++) {
      const inputs = s.players.slice(0, humans).map((p, i) => drive(s, p, i))
      stepParty(s, inputs, dt)
      assert.ok(s.players.every(p => Math.hypot(p.x, p.z) <= 5.501))
      assert.ok(cue(s, humans - 1, false).length <= 24)
      assert.ok(cue(s, 0, true).length <= 30)
    }
    const label = id + ' with ' + humans + ' humans, scores ' + scores(s)
    assert.equal(s.phase, 'final', label)
    assert.ok(scores(s).every(n => Number.isInteger(n) && n >= 0), label)
    assert.ok(scores(s).slice(0, humans).some(n => n > 0), label)
    assert.ok(s.lit[s.round], label)
    assert.equal(s.fuel, 0)
    assert.deepEqual(JSON.parse(JSON.stringify(s.event)), s.event)
  }
  let idleWins = 0
  for (let sample = 1; sample <= 12; sample++) {
    const s = game(id, 1, 48277 + 67361 * sample)
    advance(s, 840)
    assert.equal(s.players[0].score, 0, 'idle human in ' + id)
    assert.ok(scores(s).some(n => n > 0), 'bots play ' + id)
    if (s.lit[s.round]) idleWins++
  }
  assert.ok(idleWins <= 3, id + ' bots carried an idle pilot ' + idleWins + ' of 12 times')
}
console.log('Clash rules, collision symmetry and 14-second practice passed for 1–8 humans')
