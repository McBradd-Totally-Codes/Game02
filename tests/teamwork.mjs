import assert from 'node:assert/strict'
import { createPractice, stepParty } from '../site/game.js'
import { random } from '../site/voyage.js'
import { setup, games, cue } from '../site/challenges/crew.js'

const dt = 1 / 60
const tap = { action: true }
const choose = bit => bit ? { alt: true } : tap
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)

function game(id, humans = 4, seed = 38127) {
  const s = createPractice(id, humans)
  s.seed = seed
  setup(s, random)
  stepParty(s, [], 3)
  assert.equal(s.phase, 'play')
  return s
}

function advance(s, frames, inputs = []) {
  for (let frame = 0; frame < frames; frame++) stepParty(s, inputs, dt)
}

{
  const s = game('bridge')
  const [a, b, c] = s.players
  const [first, second] = s.event.pads
  Object.assign(a, first)
  Object.assign(b, first)
  advance(s, 1, [tap, tap])
  assert.ok(first.lit && !second.lit)
  assert.equal(a.score + b.score, 0, 'one switch cannot complete a span')
  advance(s, 12)
  Object.assign(b, second)
  advance(s, 2, [tap, tap])
  assert.equal(a.score + b.score, 2, 'both pilots score once')
  Object.assign(c, s.event.pads[2])
  advance(s, 1, [{}, {}, tap])
  assert.equal(c.score, 1, 'late contributor')
  advance(s, 104)
  assert.equal(s.event.total, 1)
  assert.ok(s.event.pads.every(pad => !pad.lit))
}

{
  const s = game('rescue')
  const [a, b, c] = s.players
  const t = s.event.threats[0]
  const pod = { ...s.event.pod }
  Object.assign(a, { x: t.x, z: t.z })
  advance(s, 1, [tap])
  assert.ok(a.pulse && !t.dead)
  advance(s, 25)
  a.x = t.x
  a.z = t.z
  advance(s, 1, [tap])
  assert.deepEqual(t.hits, [0], 'one pilot cannot double-hit')
  assert.equal(a.score, 0)
  b.x = c.x = t.x
  b.z = c.z = t.z
  advance(s, 1, [{}, tap, tap])
  assert.equal(s.event.total, 1)
  assert.ok(t.dead && a.score === 1 && b.score + c.score === 1)
  advance(s, 82)
  assert.ok(distance(pod, s.event.pod) > .5 && s.event.flash > 0, 'unprotected threat impacts moving pod')
}

{
  const s = game('duet')
  const [a, b, c, d] = s.players
  assert.equal(a.role, 'Call')
  assert.equal(b.role, 'Reply')
  advance(s, 1, [{}, {}, tap])
  advance(s, 28)
  assert.ok(a.ready && c.missed && !b.ready)
  advance(s, 1, [tap, {}, tap])
  assert.equal(a.score, 0)
  advance(s, 59)
  assert.ok(b.ready && d.ready)
  advance(s, 2, [tap, tap, tap, tap])
  assert.deepEqual(s.players.map(p => p.score), [1, 1, 0, 1])
  advance(s, 30)
  assert.equal(a.role, 'Reply')
  assert.equal(b.role, 'Call')
}

{
  const s = game('forge', 5)
  const [a, b, c, d, extra] = s.players
  assert.equal(extra.station, a.station)
  assert.ok(a.ready && !b.ready)
  advance(s, 1, [{}, choose(a.part)])
  assert.ok(!b.hit && !b.ready, 'cannot assemble from an empty station')
  advance(s, 1, [choose(a.part), {}, choose(1 - c.part)])
  assert.ok(b.ready && c.missed && d.missed)
  assert.equal(a.score, 0)
  advance(s, 1, [{}, choose(b.part), choose(c.part)])
  assert.deepEqual(s.players.map(p => p.score), [1, 1, 0, 0, 0])
  advance(s, 1, [{}, {}, {}, {}, choose(extra.part)])
  assert.equal(extra.score, 1, 'additional supplier can still help')
  assert.equal(s.event.total, 1)
  advance(s, 102)
  assert.ok(!a.ready && b.ready)
  advance(s, 1, [{}, { action: true, alt: true }])
  assert.ok(b.missed)
}

// Taps on the last frame belong to the prompt that is still on screen.
{
  const s = game('forge')
  const [a, b] = s.players
  advance(s, 60)
  advance(s, 1, [choose(a.part)])
  advance(s, 43)
  assert.match(cue(s, 1, false), /^Build (Panel|Coil)$/)
  advance(s, 1, [{}, choose(b.part)])
  assert.deepEqual([a.score, b.score], [1, 1], 'tick 105 completes the visible build')
  assert.equal(s.event.wave, 1)
  assert.equal(b.role, 'Supply')
  assert.ok(b.ready && !b.hit && !b.missed, 'the next order is untouched')
  advance(s, 1, [{}, choose(b.part)])
  assert.ok(b.hit && a.ready, 'a fresh tap supplies the next order')
}

{
  const s = game('duet')
  const [a, b] = s.players
  advance(s, 55)
  assert.ok(a.ready)
  advance(s, 1, [tap])
  advance(s, 59)
  assert.ok(b.ready)
  advance(s, 1, [{}, tap])
  assert.deepEqual([a.score, b.score], [1, 1], 'last lit frame counts on both beats')
  advance(s, 3)
  advance(s, 1, [tap, tap])
  assert.equal(s.event.wave, 1)
  assert.ok(!a.missed && !b.missed && !a.hit && !b.hit, 'old taps cannot miss the next beat')
}

{
  const s = game('bridge')
  advance(s, 119)
  for (const i of [0, 1]) Object.assign(s.players[i], s.event.pads[i])
  advance(s, 1, [tap, tap])
  assert.equal(s.event.total, 1, 'last frame still links the visible switches')
  assert.ok(s.event.pads.every(pad => !pad.lit))
}

{
  const s = game('rescue')
  advance(s, 107)
  const { x, z } = s.event.threats[0]
  for (const i of [0, 1]) Object.assign(s.players[i], { x, z })
  advance(s, 1, [tap, tap])
  assert.equal(s.event.total, 1, 'last visible shot still defends the pod')
  advance(s, 11)
  advance(s, 1, [tap, tap])
  assert.ok(s.event.wave === 1 && s.event.threats.every(t => !t.hits.length))
}

function drive(s, p, i, frame) {
  const e = s.event
  if (s.id === 'duet') return p.ready && e.progress >= .48 ? tap : {}
  if (s.id === 'forge') return p.ready && frame % 17 === 0 ? choose(p.part) : {}
  if (frame % 120 < 12) return {}
  const bridge = s.id === 'bridge'
  let goal = e.pads?.[i]
  if (!bridge) {
    const targets = e.threats.filter(t => !t.dead && !t.hits.includes(i))
    const paired = e.threats[Math.floor(i / 2)]
    goal = targets.includes(paired) ? paired : targets[0]
  }
  if (!goal) return {}
  const d = distance(p, goal)
  if (d < (bridge ? .9 : 1.4)) return p.cooldown ? {} : tap
  return { x: (goal.x - p.x) / d, z: (goal.z - p.z) / d }
}

for (const { id } of games) {
  const alone = game(id)
  for (let frame = 0; frame < 840; frame++) {
    stepParty(alone, [drive(alone, alone.players[0], 0, frame)], dt)
  }
  assert.equal(alone.event.total, 0, id + ' requires at least two contributors')
  assert.ok(alone.players.every(p => !p.score))

  for (let humans = 1; humans <= 8; humans++) {
    const s = game(id, humans)
    for (let frame = 0; frame < 840; frame++) {
      const inputs = s.players.slice(0, humans).map((p, seat) => drive(s, p, seat, frame))
      stepParty(s, inputs, dt)
      if (frame % 30 === 0) {
        assert.ok(cue(s, 0, true).length <= 38)
        for (const [i, p] of s.players.entries()) {
          assert.ok(cue(s, i, false).length <= 24)
          assert.ok(Math.hypot(p.x, p.z) <= 5.501)
        }
      }
    }
    const label = id + ' with ' + humans + ' humans, scores ' + s.players.map(p => p.score)
    assert.equal(s.phase, 'final', label)
    assert.ok(s.players.every(p => Number.isInteger(p.score) && p.score > 0), label)
    assert.ok(s.lit[s.round], label)
    assert.equal(s.fuel, 0)
    const idle = game(id, humans)
    advance(idle, 840)
    assert.ok(idle.players.slice(0, humans).every(p => !p.score))
    assert.ok(!idle.lit[idle.round], 'bots completed ' + id + ' with ' + humans + ' idle humans')
  }
}

// Blindly alternating buttons should not perfect a job or a timing game.
for (const id of ['duet', 'forge']) {
  const s = game(id)
  for (let frame = 0; frame < 840; frame++) {
    const input = frame % 12 === 0 ? tap : id === 'forge' && frame % 12 === 6 ? { alt: true } : {}
    stepParty(s, s.players.map(() => input), dt)
  }
  assert.ok(s.players.every(p => p.score < (id === 'duet' ? 7 : 8)))
}
console.log('Four cooperative games passed scoring and idle tests for 1–8 humans')
