import assert from 'node:assert/strict'
import { createPractice, stepParty } from '../site/game.js'
import { cue, games, setup, uncoupleNow } from '../site/challenges/racing.js'

const tap = { action: true }, alt = { alt: true }
const dt = 1 / 60
const scores = s => s.players.map(p => p.score)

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

function advance(s, frames, actions = []) {
  for (let i = 0; i < frames; i++) stepParty(s, actions, dt)
}

{
  const s = practice('freight', 5)
  advance(s, 1, [tap, tap, alt, alt, { ...tap, ...alt }])
  advance(s, 58, [alt, alt, tap, tap])
  assert.match(cue(s, 0, true), /P1 Locked .* P2 Locked/)
  assert.equal(s.event.load, 0, 'no leak before reveal')
  assert.equal(s.players[4].choice, -1)
  advance(s, 1)
  assert.equal(s.event.load, 2)
  assert.equal(s.event.sunk, false)
  advance(s, 72, [null, null, null, null, tap])
  assert.deepEqual(scores(s), [1, 1, 0, 0, 0])
  advance(s, 78, [alt, alt, alt, alt, alt])
  assert.ok(s.players.every(p => p.choice === -1), 'reveal taps never lock the next trip')
  for (let i = 0; i < 3; i++) advance(s, 210, [tap, tap, alt, alt, alt])
  assert.deepEqual(s.players.map(p => p.travel), [4.8, 4.8, 7.2, 7.2, 5.4])
  assert.deepEqual(s.players.map(p => p.rank), [1, 1, 3, 3, 0])
  assert.deepEqual(scores(s), [9, 9, 7, 7, 3])
  assert.deepEqual(s.winners, [0, 1])
}

{
  const s = practice('freight')
  advance(s, 59)
  advance(s, 1, [tap, tap, tap, alt])
  assert.ok(s.event.sunk)
  advance(s, 143)
  assert.deepEqual(scores(s), [0, 0, 0, 1])
  advance(s, 1)
  assert.deepEqual(s.players.map(p => p.travel), [2.4, 2.4, 2.4, 1.8])
}

{
  const s = practice('sling')
  const [p, rival] = s.players
  advance(s, 41)
  assert.ok(p.charge < 1 && p.charge > .9)
  advance(s, 1)
  assert.match(cue(s, 0, true), /P1 Burst!/)
  advance(s, 1, [tap, tap])
  assert.ok(rival.stun && !rival.burst, 'empty tap stalls charging')
  assert.ok(p.burst && !p.charge)
  advance(s, 16, [tap])
  assert.equal(p.score, 0, 'the rival must stay behind for 0.3 s')
  assert.equal(p.bursts, 1)
  advance(s, 49)
  assert.equal(p.score, 2, 'a third rival cannot pay on the same burst')
  advance(s, 312)
  assert.equal(s.event.wave, 1)
  assert.ok(s.players.every(q => !q.charge && !q.burst && !q.passes.length && q.wake === -1))
  assert.deepEqual(scores(s), [2, 0, 0, 0])
}

{
  const s = practice('sling')
  advance(s, 42)
  const [p, rival] = s.players
  rival.z = p.z - .05
  advance(s, 1, [tap])
  advance(s, 12)
  assert.ok(p.z < rival.z && p.score === 0)
  rival.z = -3.4
  advance(s, 6)
  assert.equal(p.score, 0, 'recrossing interrupts a pending pass')
  const mash = practice('sling')
  advance(mash, 840, [tap, tap, tap, tap])
  assert.deepEqual(scores(mash), [0, 0, 0, 0])
}

{
  const s = practice('sling')
  s.players.forEach((p, i) => Object.assign(p, { x: i % 2 ? 3 : -3, z: i < 2 ? 3 : 1 }))
  advance(s, 42)
  advance(s, 1, [tap, tap])
  advance(s, 797)
  assert.deepEqual(scores(s), [2, 2, 0, 0])
  assert.deepEqual(s.winners, [0, 1])
}

{
  const s = practice('quarry')
  const [p, follower, missed] = s.players
  const stair = s.event.ledges[0][0]
  advance(s, 1, [{}, {}, tap])
  assert.ok(missed.cut && missed.stun)
  for (const q of [p, follower, missed]) Object.assign(q, { x: stair.x, z: stair.z })
  advance(s, 1)
  assert.match(cue(s, 0, true), /P1 Cut! .* P2 Cut!/)
  advance(s, 1, [tap, {}, tap])
  assert.equal(stair.owner, 0)
  advance(s, 35, [tap, tap, tap])
  assert.deepEqual(scores(s), [0, 0, 0, 0])
  advance(s, 1)
  assert.ok(stair.used)
  assert.deepEqual(scores(s), [2, 1, 1, 0])
  assert.ok(!p.cut && p.level === 1)
  advance(s, 20)
  assert.deepEqual(scores(s), [2, 1, 1, 0], 'only the first follower earns the cutter a bonus')
}

{
  const s = practice('quarry')
  advance(s, 160, [tap, tap, tap, tap])
  const stair = s.event.ledges[0][0]
  assert.equal(stair.owner, -2)
  assert.equal(stair.progress, 1)
  assert.deepEqual(scores(s), [0, 0, 0, 0], 'an emergency stair never pays idle pilots')
}

{
  const s = practice('quarry')
  const [left, right] = s.event.ledges[0]
  Object.assign(s.players[0], { x: left.x, z: left.z })
  Object.assign(s.players[1], { x: right.x, z: right.z })
  advance(s, 1)
  advance(s, 1, [tap, tap])
  advance(s, 838)
  assert.deepEqual(scores(s), [1, 1, 0, 0])
  assert.deepEqual(s.winners, [0, 1])
}

{
  const s = practice('hitch')
  advance(s, 446)
  assert.equal(s.event.post, 4)
  assert.equal(s.event.heat, s.event.limit)
  assert.match(cue(s, 0, false), /Uncouple!/)
  advance(s, 112, [tap, tap])
  assert.ok(s.event.vent)
  assert.deepEqual(scores(s), [5, 5, 0, 0])
  advance(s, 282, [tap, tap, tap, tap])
  assert.deepEqual(scores(s), [5, 5, 0, 0])
  assert.deepEqual(s.winners, [0, 1])
}

{
  const s = practice('hitch')
  advance(s, 1, [tap, tap])
  advance(s, 779)
  assert.ok(s.event.bell)
  assert.equal(s.event.heat, 14)
  advance(s, 60, [tap, tap, tap])
  assert.deepEqual(scores(s), [1, 1, 8, 0], 'a finish still requires a fresh tap')
  assert.deepEqual(s.winners, [2])
}

{
  const s = practice('hitch', 1, 7)
  advance(s, 780)
  assert.ok(s.event.bell && s.event.heat === s.event.limit)
  assert.deepEqual(scores(s), [0, 3, 4, 5], 'a solo pilot can reach the bell')
  advance(s, 59)
  advance(s, 1, [tap])
  assert.deepEqual(scores(s), [8, 3, 4, 5])
}

// Read a public cue and delay both motion and the resulting tap. Send a
// single press per decision and discard taps for an expired decision.
function command(s, p, i) {
  const e = s.event
  if (s.id === 'freight') {
    const lift = (i + e.wave) % s.players.length < e.capacity
    return { action: lift, alt: !lift, token: e.wave }
  }
  if (s.id === 'hitch') return { action: p.riding && uncoupleNow(e), token: e.post }
  if (s.id === 'sling') {
    const hint = cue(s, i, false)
    return { x: hint.includes('←') ? -1 : hint.includes('→') ? 1 : 0,
      action: p.charge === 1, token: e.wave + '/' + p.bursts }
  }
  const seam = e.ledges[p.level]?.[i % 2]
  if (!seam) return {}
  return { x: Math.max(-1, Math.min(1, seam.x - p.x)), z: -1,
    action: p.near === i % 2 && seam.owner === -1 && !p.cut, token: p.level }
}

const board = {
  points: 5, node: 4, laps: 1, bonus: 1, badge: true, cores: 2, credits: 19,
  gear: ['dial'], guard: true, miles: 7, assists: 2, visits: 1, wins: 3, hits: 4
}

function run(id, humans, delay, pairs = false) {
  const seed = Math.imul(2654435769, humans * 73 + delay) >>> 0
  const s = practice(id, humans, seed, pairs)
  s.players.forEach(p => Object.assign(p, structuredClone(board)))
  setup(s)
  const locals = s.players.slice(0, humans)
  const queues = locals.map(() => [])
  const last = []
  for (let frame = 0; frame < 840; frame++) {
    assert.equal(s.phase, 'play')
    const inputs = delay ? locals.map((p, i) => {
      const now = command(s, p, i)
      queues[i].push(now)
      if (frame < delay) return {}
      const next = queues[i].shift()
      if (next.action || next.alt) {
        if (next.token === last[i] || next.token !== now.token) return { x: next.x, z: next.z }
        last[i] = next.token
      }
      return next
    }) : []
    if (frame % 30 === 0) assert.ok(cue(s, 0, humans === 2))
    stepParty(s, inputs, dt)
  }
  const trial = [id, humans, delay, pairs, scores(s)].join(' / ')
  assert.equal(s.phase, 'final')
  assert.equal(s.fuel, 0)
  assert.equal(s.lit[s.round], scores(s).reduce((a, b) => a + b, 0) >= s.targets[s.round])
  assert.ok(locals.every(p => delay ? p.score > 0 : p.score === 0), trial)
  if (delay) assert.ok(s.lit[s.round], trial)
  for (const p of s.players) {
    assert.ok(Number.isInteger(p.score) && p.score >= 0)
    for (const [k, value] of Object.entries(board)) assert.deepEqual(p[k], value)
  }
}

for (const { id, targets } of games) {
  for (let humans = 1; humans <= 8; humans++) {
    const s = practice(id, humans)
    s.practice = false
    s.players[0].score = targets[humans - 1] - 1
    advance(s, 1)
    assert.equal(s.fuel, 0)
    s.players[0].score++
    advance(s, 2)
    assert.equal(s.fuel, 2, 'award fuel only once at the exact target')
    for (const delay of [0, 12, 15, 18, 21]) run(id, humans, delay)
    if (humans === 5 || humans === 7) run(id, humans, 21, true)
  }
}
console.log('Racing passed for 1–8 humans, idle crews, Wingmates and 200–350 ms input delays')
